---
title: "[Guide] PostgreSQL 面試題：兩個請求同時建立標籤，怎麼拿到同一個 ID？"
description: "從 PostgreSQL 19 的 ON CONFLICT DO SELECT 解 get-or-create，拆解唯一鍵、Read Committed snapshot，以及 PostgreSQL 18 的相容寫法。"
pubDate: 2026-11-29
category: "Data & Visualization"
tags: [interview, SQL, PostgreSQL]
draft: false
references:
  - title: "PostgreSQL 19 發布公告"
    url: "https://www.postgresql.org/about/news/postgresql-19-released-3449/"
  - title: "PostgreSQL 19 INSERT"
    url: "https://www.postgresql.org/docs/19/sql-insert.html"
  - title: "PostgreSQL 19 Transaction Isolation"
    url: "https://www.postgresql.org/docs/19/transaction-iso.html"
  - title: "PostgreSQL 18 Transaction Isolation"
    url: "https://www.postgresql.org/docs/18/transaction-iso.html"
  - title: "PostgreSQL 18 Data-Modifying Statements in WITH"
    url: "https://www.postgresql.org/docs/18/queries-with.html#QUERIES-WITH-MODIFYING"
---

## 題目

看板 API 同時收到兩個「取得或建立 `bug` 標籤」的請求。兩個請求成功時都要拿到同一個標籤 ID，後到的請求也不能改掉先寫入的標籤名稱。資料庫已經有唯一鍵，為什麼用 `INSERT ... ON CONFLICT DO NOTHING RETURNING id` 還會拿到空結果？PostgreSQL 19 怎麼解？如果環境還在 18 呢？

### 必要假設

- 一個 workspace 裡，同一個 `slug` 只對應一筆標籤。API 已檢查 workspace 權限並正規化 slug。
- 兩個請求都打同一個 PostgreSQL primary，使用 `READ COMMITTED`。題目只考慮建立，既有標籤在請求期間不會被刪除或改唯一鍵。
- 第二個請求即使帶了不同的顯示名稱，也應拿到資料庫已存的那筆。

### 評分項目（100 分，練習參考）

| 項目 | 分數 | 要講清楚的事 |
| --- | ---: | --- |
| 唯一鍵與回傳契約 | 25 | 唯一鍵要涵蓋 workspace 和 slug，兩邊最後回同一個 ID |
| PostgreSQL 19 寫法 | 30 | 用 `DO SELECT ... RETURNING` 回傳既有列，保留顯示名稱 |
| 舊版做法與併發問題 | 30 | 說明 `DO NOTHING` 回空列的原因，以及為什麼要用下一個 statement 查 |
| 驗證方式 | 15 | 用兩條連線測同時建立，檢查兩邊的回傳值與表內資料 |

## 四級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「用 `UNIQUE (workspace_id, slug)`。19 用 `ON CONFLICT (workspace_id, slug) DO SELECT RETURNING id, name`。18 如果 `DO NOTHING RETURNING` 回空，就發下一個 `SELECT`。同一個 statement 裡的 CTE fallback 可能看不到剛提交的列。開兩條連線，讓 B 確實等到 A 提交，再驗證兩邊拿到相同的 ID 和名稱。」 | 新舊版都能回答，講得出 snapshot 問題和併發測法。 |
| 好 | 「加複合唯一鍵。19 用 `DO SELECT RETURNING`，18 拿不到列就再查一次。」 | 做法符合題目，但還沒說清楚為什麼要分兩個 statement，也沒驗證併發。 |
| 普通 | 「加唯一鍵，用 `DO NOTHING RETURNING id`，讓第二個請求略過寫入。」 | 保住唯一性。衝突時回空列，少了 API 承諾回傳的 ID。 |
| 差 | 「先查有沒有，沒有就直接插入。」 | 兩個請求可以同時查到沒有。即使資料庫有唯一鍵，其中一個仍可能收到唯一鍵衝突。 |

## PostgreSQL 19 一個 statement 就能回傳 ID

**來源事實** PostgreSQL 19 在 2026 年 11 月 19 日發布，新增 `INSERT ... ON CONFLICT DO SELECT`。這個寫法必須指定衝突目標及 `RETURNING`。唯一鍵有衝突時，`RETURNING` 會讀出既有列的值。[發布公告](https://www.postgresql.org/about/news/postgresql-19-released-3449/) · [PostgreSQL 19 INSERT](https://www.postgresql.org/docs/19/sql-insert.html)

在測試資料庫用 `psql` 執行下面兩段 SQL。正式 API 可把 `VALUES` 裡的值換成 driver 的綁定參數。

```sql
CREATE TABLE labels (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  workspace_id bigint NOT NULL,
  slug text NOT NULL,
  name text NOT NULL,
  UNIQUE (workspace_id, slug)
);
```

```sql
INSERT INTO labels (workspace_id, slug, name)
VALUES (42, 'bug', 'Bug')
ON CONFLICT (workspace_id, slug) DO SELECT
RETURNING id, name;
```

例如 A 已插入 `(42, 'bug', 'Bug')` 但還沒提交，B 用同一個 key 帶 `Bug Report` 進來。B 等 A 結束。A 提交後，B 會拿到 A 的 ID 和 `Bug`。如果 A 回滾，而且沒有其他請求搶先插入，B 就會寫入並回傳自己的資料。在 `READ COMMITTED` 下，衝突列即使在 B 的 statement 開始時還看不到，`DO SELECT` 仍能在 A 提交後回傳它。[PostgreSQL 19 Transaction Isolation](https://www.postgresql.org/docs/19/transaction-iso.html#XACT-READ-COMMITTED)

## PostgreSQL 18 為什麼要再送一次查詢？

PostgreSQL 18 可先執行 `INSERT ... ON CONFLICT (workspace_id, slug) DO NOTHING RETURNING id, name`。有回傳列就直接用。回空列時，在同一台 primary 上發新的 `SELECT id, name FROM labels WHERE workspace_id = 42 AND slug = 'bug'`。在 `READ COMMITTED` 下，新的 statement 會取新的 snapshot，因此能看見剛提交的標籤。[PostgreSQL 18 Transaction Isolation](https://www.postgresql.org/docs/18/transaction-iso.html#XACT-READ-COMMITTED)

把兩步塞進同一個 statement，會遇到下面的 snapshot 問題。

```sql
WITH inserted AS (
  INSERT INTO labels (workspace_id, slug, name)
  VALUES (42, 'bug', 'Bug Report')
  ON CONFLICT (workspace_id, slug) DO NOTHING
  RETURNING id, name
)
SELECT id, name FROM inserted
UNION ALL
SELECT id, name FROM labels
WHERE workspace_id = 42 AND slug = 'bug'
LIMIT 1;
```

**推論** 如果 B 開始這段 SQL 時 A 還沒提交，B 的 snapshot 看不到 A 那筆。唯一鍵檢查仍會等 A。A 提交後，`DO NOTHING` 會略過寫入，所以 `inserted` 是空的。後半段 `SELECT` 仍使用同一份 snapshot，整句也可能回空。可以把 snapshot 想成這句 SQL 查表時所看到的已提交資料範圍。唯一鍵要擋住同一個 key 的併發寫入，會等另一個 transaction 的結果。[PostgreSQL 18 的資料修改 CTE](https://www.postgresql.org/docs/18/queries-with.html#QUERIES-WITH-MODIFYING)

舊版也能用 `DO UPDATE SET name = labels.name` 兜出回傳值。這條路會走 UPDATE，有 update trigger 的表可能因此執行更新邏輯。題目只需要取回既有標籤，18 可接受衝突時多發一個 statement，19 可直接用 `DO SELECT`。[PostgreSQL 19 INSERT](https://www.postgresql.org/docs/19/sql-insert.html)

## 用兩條連線驗證

1. 先建立上面的表，再開兩個連到同一個測試資料庫的 `psql`。每次換一個新 slug，避免上一輪的資料影響結果。
2. 在 A 執行 `BEGIN ISOLATION LEVEL READ COMMITTED;`，再用普通 `INSERT ... RETURNING id, name` 建立 `Bug`。先保留 transaction，記下 ID。
3. 在 B 用同一個 slug 執行對應場景的 SQL，名稱改為 `Bug Report`。等 B 卡在查詢，再回 A 執行 `COMMIT`。
4. 19 的 `DO SELECT` 應回 A 的 ID 和 `Bug`。CTE 寫法在上述時序會回空列。用另一個新 slug 重跑，讓 B 改用單獨的 `DO NOTHING RETURNING`。它會先回空列，再送出的 `SELECT` 就能拿到 A 的 ID 和 `Bug`。每輪都查表確認該 workspace 和 slug 只存了一列。

**實測** 在本機 Debian 13 用 PostgreSQL 18.7 和 19.0 測試。測試先從 `pg_stat_activity` 看到 B 在等 lock，再讓 A 提交。兩版的 CTE 都回空列，另發的 `SELECT` 都拿到 A 的 ID 和 `Bug`。19.0 的 `DO SELECT` 則直接回 A 的 ID 和 `Bug`。再跑一輪讓 A 回滾，B 寫進去的是自己的 `Bug Report`。每輪最後都確認同一個 key 只存一筆。

如果產品允許另一個請求在兩步之間刪掉標籤，舊版的第二次查詢也可能找不到資料。此時要先定義刪除後能否重建，再決定是否重試。若改用 `REPEATABLE READ` 或 `SERIALIZABLE`，也要處理可能的序列化失敗，從整筆 transaction 重試。[PostgreSQL 19 Transaction Isolation](https://www.postgresql.org/docs/19/transaction-iso.html)
