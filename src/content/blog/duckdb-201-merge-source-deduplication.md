---
title: '[News] DuckDB 2.0.1 改了 MERGE 的多筆匹配行為，批次更新前先挑定來源列'
description: 用同一批合成資料比較 DuckDB 2.0.0 和 2.0.1 的 MERGE，再用 ROW_NUMBER 明確選出每個 key 要更新的資料。
pubDate: 2026-11-30
category: 'Data & Visualization'
tags: [DuckDB, SQL]
references:
  - title: DuckDB 2.0.1 LTS 發布公告（2026-11-20）
    url: https://duckdb.org/2026/11/20/announcing-duckdb-201
  - title: DuckDB 回退多筆匹配去重的 PR
    url: https://github.com/duckdb/duckdb/pull/28701
  - title: DuckDB 的 QUALIFY 語法
    url: https://duckdb.org/docs/stable/sql/query_syntax/qualify
---

假設你用 DuckDB 更新圖表的資料表。同一批收到三筆 `point_id = 1` 的資料，圖上只應該留觀測時間最新的值。若 SQL 只用 `point_id` 做 `MERGE`，同一筆目標資料就會匹配三筆來源。DuckDB 2.0.0 在這種情況會報錯。2026 年 11 月 20 日發布的 **2.0.1 LTS** 改回接受多筆匹配，查詢成功也可能讓圖表留下非預期的值。[DuckDB 2.0.1 公告](https://duckdb.org/2026/11/20/announcing-duckdb-201)

如果你正要升級用 DuckDB 整理資料的工具，先找 `MERGE` 的 `ON` 用到哪些欄位。同一批來源可能因重送或補資料而有相同的 key。假如資料規則是「觀測時間較晚的值優先，時間相同時取較晚收到的那筆」，就在 `USING` 裡把這個規則寫清楚，再把選出的資料交給 `MERGE`。

## 同一個 key 為什麼會回傳三列？

官方公告指出，2.0.1 回退了 `MERGE` 和 `UPDATE ... FROM` 的多筆匹配去重行為。維護者在 PR 裡說明，原先的 in-place `UPDATE ... FROM` 實作要透過一把共用鎖登記已更新的 row ID，大型更新因此被序列化。回退後，公告指出同一筆目標可能更新多次，`RETURNING` 也可能回傳同一個 key 多次。若 TypeScript 程式直接用回傳陣列的長度顯示「更新了 N 個資料點」，就可能把同一點算進去好幾次。[回退 PR](https://github.com/duckdb/duckdb/pull/28701) · [發布公告](https://duckdb.org/2026/11/20/announcing-duckdb-201)

## 用兩個版本跑同一個批次

需要 Python 3.12。把下方範例存成 `repro.py`，再用兩個 virtual environments 裝固定版本。範例用 in-memory database，只有一筆目標列，且目標表沒有 primary key 或 index。三筆來源中，後兩筆的觀測時間相同，由唯一的 `ingest_seq` 決定哪一筆較晚收到。

```bash
python3.12 -m venv .venv-200
python3.12 -m venv .venv-201
.venv-200/bin/python -m pip install duckdb==2.0.0
.venv-201/bin/python -m pip install duckdb==2.0.1
.venv-200/bin/python repro.py
.venv-201/bin/python repro.py
```

```python title="repro.py"
import duckdb

with duckdb.connect() as db:
    print(db.execute("SELECT version()").fetchone()[0])
    db.execute("""
        CREATE TABLE chart_points (point_id INTEGER, value INTEGER);
        INSERT INTO chart_points VALUES (1, 0);
        CREATE TABLE incoming (
            point_id INTEGER,
            value INTEGER,
            observed_at TIMESTAMP NOT NULL,
            ingest_seq BIGINT NOT NULL UNIQUE
        );
        INSERT INTO incoming VALUES
            (1, 10, TIMESTAMP '2026-11-30 08:00:00', 101),
            (1, 20, TIMESTAMP '2026-11-30 08:01:00', 102),
            (1, 30, TIMESTAMP '2026-11-30 08:01:00', 103);
    """)

    try:
        rows = db.execute("""
            MERGE INTO chart_points AS target
            USING incoming AS source ON target.point_id = source.point_id
            WHEN MATCHED THEN UPDATE SET value = source.value
            RETURNING point_id, value
        """).fetchall()
        print("raw:", sorted(rows))
    except duckdb.InvalidInputException as exc:
        if "cannot affect the same target row more than once" not in str(exc):
            raise
        print("raw: multiple source matches")

    db.execute("UPDATE chart_points SET value = 0")
    rows = db.execute("""
        MERGE INTO chart_points AS target
        USING (
            SELECT point_id, value
            FROM incoming
            QUALIFY row_number() OVER (
                PARTITION BY point_id
                ORDER BY observed_at DESC, ingest_seq DESC
            ) = 1
        ) AS source ON target.point_id = source.point_id
        WHEN MATCHED THEN UPDATE SET value = source.value
        RETURNING point_id, value
    """).fetchall()
    stored = db.execute("SELECT point_id, value FROM chart_points").fetchall()
    print("deduplicated:", rows)
    print("stored:", stored)
    assert rows == stored == [(1, 30)]
```

在 Linux x86-64 上以 Python client 執行，原始查詢的結果如下。輸出為了比較有排序。最後兩欄同時檢查 `RETURNING` 與實際存值。

| DuckDB | 原始查詢的 `raw` | 去重後的 `RETURNING` | 去重後的存值 |
| --- | --- | --- | --- |
| 2.0.0 | `multiple source matches` | `[(1, 30)]` | `[(1, 30)]` |
| 2.0.1 | `[(1, 10), (1, 20), (1, 30)]` | `[(1, 30)]` | `[(1, 30)]` |

把範例目標表的 `point_id INTEGER` 換成 `point_id INTEGER PRIMARY KEY` 再跑一次，可觀察到 2.0.1 的原始查詢只回傳 `[(1, 10)]`，存值也變成 10。這個差異足以說明，原始 `RETURNING` 的列數和內容都會受目標表定義影響。兩種表定義在來源先去重後都回傳並存下 30。

## 先定義哪筆資料該留下

`PARTITION BY point_id` 把同一個 key 的來源列分到一組。先按 `observed_at` 由晚到早排，時間相同就比唯一的 `ingest_seq`。DuckDB 的 `QUALIFY` 可以直接用 window function 的結果過濾，所以只剩每組編號為 1 的那筆。如果你的 `ON` 是用 `series_id` 和 `point_id` 一起比對，分組也要用這兩欄，才能保留每條線上各自的點。[DuckDB QUALIFY 文件](https://duckdb.org/docs/stable/sql/query_syntax/qualify)

如果重複的 key 應該觸發資料品質檢查，可以先對同一份 staging batch 用 `GROUP BY point_id HAVING count(*) > 1` 找出衝突，有結果就中止整批。若來源原本就允許多筆，而且產品規則已定義誰優先，才採用 `row_number()`。它會增加排序工作，大批資料需要用自己的 batch 大小量查詢時間和記憶體。範例只處理同批資料的排序。如果下一批也可能收到更舊的事件，目標表需要一起存版本或時間，更新時再與已存版本比較。

這次驗證限於 Python client 和合成資料。如果實際使用 DuckDB-Wasm 或 Node.js client，先在應用程式執行 `SELECT version()` 確認 engine 版本，再用同一批資料驗證回傳列和最終值。這兩項比單看查詢有沒有報錯，更能回答圖上的點會被改成什麼。
