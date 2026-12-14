---
title: "[Insight] PostgreSQL 面試題：明明改名成功，為什麼重新整理還看到舊名稱？"
description: "用看板改名拆解 PostgreSQL 的複寫延遲，練習選擇讀 primary、等待 standby replay，以及逾時後的處理。"
pubDate: 2026-12-14
category: "Data & Visualization"
tags: [interview, PostgreSQL, Database]
draft: false
references:
  - title: "PostgreSQL 19 發布公告"
    url: "https://www.postgresql.org/about/news/postgresql-19-released-3449/"
  - title: "PostgreSQL 19 WAIT"
    url: "https://www.postgresql.org/docs/19/sql-wait.html"
  - title: "PostgreSQL 19 Read-Your-Writes Consistency"
    url: "https://www.postgresql.org/docs/19/warm-standby.html#READ-YOUR-WRITES-CONSISTENCY"
  - title: "PostgreSQL 19 Recovery Control Functions"
    url: "https://www.postgresql.org/docs/19/functions-admin.html#FUNCTIONS-RECOVERY-CONTROL"
---

## 題目

看板卡片原名是「待整理」。使用者改成「準備驗收」，`PATCH /cards/42` 回傳成功，重新整理後，`GET /cards/42` 卻還回「待整理」。寫入走 PostgreSQL primary，讀取平常分散到非同步 replica。怎麼保證修改者下一次讀取能看到自己的修改，又能讓一般讀取繼續走 replica？

### 必要假設

- `PATCH` 等交易提交才回成功。這次只看修改者的後續讀取，期間沒有人再改這張卡。
- 題目先假設 primary 與 replica 都在同一條 WAL timeline，略過 HTTP 與應用程式快取。故障切換另外討論。
- 讀取有總逾時預算。只有在可確認寫入已經套用時，才回傳資料並滿足這次讀取的一致性要求。
- 這是原創練習題，延伸自 2026 年 11 月 19 日發布的 PostgreSQL 19。該版新增 `WAIT FOR LSN`。 [PostgreSQL 19 發布公告](https://www.postgresql.org/about/news/postgresql-19-released-3449/)

### 評分項目（100 分，練習用）

| 項目 | 分數 | 要交代的事 |
| --- | ---: | --- |
| 找出舊資料來源 | 25 | 說清楚 primary 提交與 standby 套用之間的時間差 |
| 設計讀取路由 | 30 | 說明何時直接讀 primary，何時等 standby，以及要等到哪個位置 |
| 處理逾時與切換 | 25 | 設等待上限，維持讀取承諾，知道 timeline 改變時要重新確認 |
| 驗證 | 20 | 能讓 replica 確實落後，驗證舊值、逾時與追上後的新值 |

## 四級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「先把修改後要求新資料的讀取送到 primary。若這類讀取也需要分流，提交後取 WAL 位置，讓後續請求帶著它。讀 replica 時先在要查詢的同一台 standby 等到 replay 達標，再取新的 snapshot 查詢。等待逾時就用剩餘預算讀 primary。測試時暫停 replay，分別確認逾時和追上後的結果。遇到切換，要確認新 primary 確實有這筆寫入。」 | 把可見性的條件、失敗處理與可重現的測法接在一起。 |
| 好 | 「修改後第一次讀卡片就走 primary。一般瀏覽照常走 replica。」 | 題目的下一次讀取有解。若修改者後續也要持續看到自己的修改，還要說明何時可以切回 replica。 |
| 普通 | 「儲存成功先用 PATCH 回傳的新名稱更新畫面，過一秒再查 replica。」 | 畫面能先顯示新名稱。重新整理後仍要看 replica 的實際進度，一秒無法提供保證。 |
| 差 | 「交易已經提交，隨便挑一台 replica 都會有新名稱。再送一次 GET 就好。」 | 重送可能再次讀到尚未套用這筆交易的 replica。 |

## 提交後，還要等哪一步？

Primary 提交後，就可以在該 primary 上開新查詢讀取變更。非同步 standby 要把這筆交易的 WAL 重播進資料庫，新的查詢才看得到。WAL 是記錄資料庫變更的日誌，LSN（Log Sequence Number）是它在日誌中的位置。要求「修改者讀得到自己的寫入」稱為 **read-your-writes**。如果只有少量讀取有這個要求，直接送 primary 就能解題，代價是增加 primary 的讀取負載。 [PostgreSQL 19：Read-Your-Writes Consistency](https://www.postgresql.org/docs/19/warm-standby.html#READ-YOUR-WRITES-CONSISTENCY)

如果這類讀取也要分流，可以在提交後從 primary 取得一個已涵蓋該交易的 WAL 位置。這個位置可能順帶涵蓋其他交易，所以 standby 有時會比只等待該筆交易多等一段。用應用程式的 session 記錄這個位置，讓後續需要讀到修改的請求能找到它。每次選定 standby 後，先等該台套用到目標位置，再從同一台讀。兩次查詢若分別從負載平衡連線池獨立挑機器，等到的那台可能和實際讀的那台不同。 [PostgreSQL 19：WAIT](https://www.postgresql.org/docs/19/sql-wait.html)

## 用 SQL 走一次

用 `psql` 分別連線到測試環境的 primary 與 standby。假設 `cards(id, title)` 已有 ID 為 42 的卡片。

先在 primary 提交改名，再擷取 LSN。取樣若放在 `COMMIT` 前，目標位置可能還沒涵蓋這筆交易的 commit record。

```sql
BEGIN;
UPDATE cards SET title = '準備驗收' WHERE id = 42;
COMMIT;

SELECT pg_current_wal_insert_lsn();
```

把回傳的 LSN 貼到 standby 的同一個 `psql` 連線。範例用 `0/3000000` 佔位，設定等待上限為 `100ms`。實際上限要從整個讀取請求的預算中分配。

```sql
\set write_lsn '0/3000000'
WAIT FOR LSN :'write_lsn' WITH (
  MODE 'standby_replay', TIMEOUT '100ms', NO_THROW
);
```

收到 `success` 後，用同一連線執行新的查詢 `SELECT title FROM cards WHERE id = 42;`。把 `WAIT` 放在取得讀取 snapshot 之前，例如直接在交易區塊外執行。即使 WAL 已在 standby 落盤，replay 仍可能落後，所以這裡選 `standby_replay`。 [PostgreSQL 19：WAIT 模式及交易限制](https://www.postgresql.org/docs/19/sql-wait.html)

收到 `timeout` 時，用請求的剩餘預算改讀 primary。這條路也無法完成時，回傳可重試的讀取錯誤。讀取端要記錄等待時間與改讀 primary 的比例，因為 replica 普遍落後時，轉送的請求會一起增加 primary 的負載。若使用 18 或更早版本，這題可先用相同路由策略，直接把有一致性要求的讀取送到 primary。 [PostgreSQL 19：WAIT 回傳狀態](https://www.postgresql.org/docs/19/sql-wait.html)

遇到 `not in recovery`、連線中斷或拓撲切換時，重新確認讀取目標與寫入是否仍存在。LSN 是數字位置，`WAIT` 本身不比對 timeline。如果非同步 standby 尚未收到那筆更新就被升為 primary，原本已回成功的交易仍可能遺失。這時改讀新 primary 也無法補回那筆寫入。 [PostgreSQL 19：WAIT 的 timeline 限制](https://www.postgresql.org/docs/19/sql-wait.html)

## 驗證時先讓 replica 真的落後

在可重建的測試環境先確認兩台都能讀到「待整理」。用有權限的連線在 standby 執行 `SELECT pg_wal_replay_pause();`，並用 `pg_get_wal_replay_pause_state()` 確認狀態為 `paused`。接著在 primary 執行前面的交易並取 LSN。

1. 暫停期間直接查 standby，應得到「待整理」。執行 `WAIT` 應回 `timeout`，此時改查 primary 應得到「準備驗收」。
2. 在 standby 執行 `SELECT pg_wal_replay_resume();`。若第一次等待仍逾時，等 replay 追上後再試一次。確認 `WAIT` 回 `success`，並在同一連線讀到「準備驗收」。
3. 在應用程式整合測試中，刻意打到進度不同的兩台 standby，確認 `WAIT` 與 `SELECT` 綁在同一台。另以切換場景驗證舊 timeline 的讀取要求會被重新判定。

暫停與恢復 replay 的函式請參考 [PostgreSQL 19：Recovery Control Functions](https://www.postgresql.org/docs/19/functions-admin.html#FUNCTIONS-RECOVERY-CONTROL)。

在 Debian 13 的 PostgreSQL 19.0，以兩個本機執行個體實跑前兩項。暫停時 standby 回「待整理」，`WAIT` 回 `timeout`，primary 已回「準備驗收」。恢復 replay 後，standby 在同一條連線先回 `success`，再讀到新名稱。多台 standby 的連線池與故障切換是應用程式端的驗收情境。
