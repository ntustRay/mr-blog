---
title: "[Guide] PostgreSQL 查紐約一整天，為什麼加 24 小時會漏掉最後一筆？"
description: "用六筆事件重現夏令時間讓日報多算或漏算的情況。從日期和 IANA 時區算出兩個午夜，再用事件 ID 驗證 PostgreSQL 的查詢結果。"
pubDate: 2026-12-19
category: Data & Visualization
tags: ["PostgreSQL", "SQL", "Timezone"]
references:
  - title: PostgreSQL 19｜Date/Time Functions and Operators
    url: https://www.postgresql.org/docs/19/functions-datetime.html
  - title: React DateTime Range Picker｜時間區間與顯示時區
    url: https://github.com/ntustRay/react-datetime-range-picker/blob/00fcf767fd5b4d46a7e28f49a2311bf6e2f63999/README.md
  - title: DateTime Range Picker Playground
    url: https://ntustray.github.io/react-datetime-range-picker/
draft: false
---

紐約時間 2024 年 11 月 3 日晚上 11 點半有一筆訂單。查當天的日報，訂單卻沒出現。SQL 明明用了 `>= start` 和 `< end`，怎麼還會漏？

那天紐約結束夏令時間，凌晨 1 點那一小時過了兩次。從午夜往後數 24 小時，只走到當晚 11 點。**查當地一整天，要先在日曆上找到隔天，再把兩天的午夜各自換成時間點。**

## 先看 API 收到什麼

[React DateTime Range Picker](https://ntustray.github.io/react-datetime-range-picker/) 讓人選起訖時間，按下 Apply 後交出兩個 epoch 毫秒值。[先前的篩選器範例](../datetime-02-draft-and-apply/)已經有兩個端點，後端保留這段區間就好。即使把圖表改用台北時間顯示，查到的訂單也應該相同。

換成日報的「查整天」按鈕，API 可能只收到 `2024-11-03` 和 `America/New_York`。這時後端得自己算終點。紐約在春、秋兩次調整時鐘時，固定加 24 小時會出現相反的錯誤。

| 紐約日期 | 當天午夜對應的 UTC | 隔天午夜對應的 UTC | 相隔 |
| --- | --- | --- | --- |
| 2024-03-10 | 03-10 05:00 | 03-11 04:00 | 23 小時 |
| 2024-11-03 | 11-03 04:00 | 11-04 05:00 | 25 小時 |

春天若多查一小時，隔天凌晨的訂單就會跑進今天的日報。秋天則會少查一小時。兩天加總，筆數甚至可能剛好對得上。

## 1. 先把兩個午夜印出來

開一個 PostgreSQL 連線，以下 SQL 在同一個連線依序執行。範例用 Node.js 24.24.0 和 PGlite 0.6.3 內建的 PostgreSQL 19.0 驗證。暫存表只在這個連線裡使用。

```sql
SET TIME ZONE 'UTC';

CREATE TEMP VIEW day_bounds AS
SELECT d,
       d::timestamp AT TIME ZONE zone AS lo,
       (d + 1)::timestamp AT TIME ZONE zone AS hi
FROM (VALUES
  (DATE '2024-03-10', 'America/New_York'),
  (DATE '2024-11-03', 'America/New_York')
) AS input(d, zone);

SELECT d, lo, hi, hi - lo AS elapsed,
       lo + interval '24 hours' AS fixed_end
FROM day_bounds ORDER BY d;
```

先看秋天那列。`hi` 是 UTC 11 月 4 日 05:00，`fixed_end` 卻是 04:00。漏掉的訂單就落在這兩個時間點之間。

這裡的順序很重要。`d` 是 `date`，所以 `d + 1` 先得到下一個日期。轉成 `timestamp` 後，兩個值都只寫著各自日期的 00:00，還沒指定時區。接著 [AT TIME ZONE](https://www.postgresql.org/docs/19/functions-datetime.html#FUNCTIONS-DATETIME-ZONECONVERT) 按紐約當時的規則分別解讀它們，得到兩個可以直接和訂單時間比較的 `timestamptz`。

為什麼不寫 `lo + interval '1 day'`？對 `timestamptz` 做這個運算時，PostgreSQL 會依連線的時區推算日曆日。上面刻意把連線設成 UTC，UTC 那天正好有 24 小時。若報表可以選不同地區，直接在 SQL 指定報表時區，就不用跟著每次請求調整連線設定。

## 2. 用事件 ID 找出多算和漏算的訂單

下列時間都寫成 UTC。春天的 B 剛好在隔天午夜。秋天的 C、D 在紐約都顯示為凌晨 01:30，卻是兩筆相隔一小時的訂單。E 就是開頭那筆晚上 11 點半的訂單。

```sql
CREATE TEMP TABLE orders (id text PRIMARY KEY, paid_at timestamptz);
INSERT INTO orders VALUES
  ('A', '2024-03-10 05:00+00'),
  ('B', '2024-03-11 04:00+00'),
  ('C', '2024-11-03 05:30+00'),
  ('D', '2024-11-03 06:30+00'),
  ('E', '2024-11-04 04:30+00'),
  ('F', '2024-11-04 05:00+00');

SELECT d,
  array_agg(id ORDER BY paid_at) FILTER (WHERE paid_at < hi) AS local_day,
  array_agg(id ORDER BY paid_at) FILTER (
    WHERE paid_at < lo + interval '24 hours'
  ) AS fixed_24h
FROM day_bounds
JOIN orders ON paid_at >= lo
  AND paid_at < greatest(hi, lo + interval '24 hours')
GROUP BY d ORDER BY d;
```

為了讓兩種算法都拿得到有爭議的訂單，`JOIN` 先取比較晚的終點，再由兩個 `FILTER` 各自決定要留下哪些 ID。實跑結果如下。

| 日期 | 當地整天 | 固定 24 小時 |
| --- | --- | --- |
| 03-10 | A | A、B |
| 11-03 | C、D、E | C、D |

兩欄合計都是四筆。只比總數會放過這個錯誤。把 B 和 F 放在各自的隔天午夜，還能驗出另一種錯誤：如果把右端改成 `<= hi`，兩筆都會提前一天入帳。

## 3. 把查詢接回日報

實際查訂單只需要一組邊界。在同一個連線用 `PREPARE` 模擬 API 綁定參數，第一個參數是報表日期，第二個是報表時區。

```sql
PREPARE daily_orders(date, text) AS
SELECT id FROM orders
WHERE paid_at >= ($1::timestamp AT TIME ZONE $2)
  AND paid_at <  (($1 + 1)::timestamp AT TIME ZONE $2)
ORDER BY paid_at, id;

EXECUTE daily_orders('2024-11-03', 'America/New_York');
EXECUTE daily_orders('2024-11-04', 'America/New_York');
```

第一段拿到 C、D、E，第二段只拿到 F。再把連線切成 `SET TIME ZONE 'Asia/Taipei';`，重跑最後兩行，兩份清單都應該維持原樣。

這段查詢假設 `paid_at` 記的是付款發生的時間點，而且範例中的當地午夜都能唯一對應到一個時間點。要支援午夜就換時區偏移的地區，還得確認遇到重複或不存在的午夜時，資料庫的解讀是否符合結帳規則。

如果按鈕寫的是「最近 24 小時」，固定時長才符合需求。驗收時可以把它和「紐約昨天」放在一起測，將查詢截止時間固定在紐約 11 月 4 日午夜。往回推 24 小時會從 11 月 3 日第一次凌晨 1 點（UTC−04:00）開始，整天的日報則要從午夜開始。
