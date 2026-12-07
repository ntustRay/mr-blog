---
title: "[Guide] Rust Web 前後端｜關掉 server 再打開，筆記還在嗎？"
description: "建立 SQLite 表格，把一筆標題寫入磁碟。用兩次查詢和一次重啟確認資料留在哪裡。"
pubDate: 2026-12-07
category: "Full-stack"
series: rust-web
seriesOrder: 4
tags: ["Rust","Axum","Leptos"]
draft: false
references:
  - title: "SQLx · Runtime SQL queries"
    url: "https://github.com/launchbadge/sqlx"
  - title: "SQLite · In-memory databases"
    url: "https://www.sqlite.org/inmemorydb.html"
---

如果 POST 只把筆記印出來，程式關掉之後，就沒有地方能找回那行字。這次把標題寫進 `notes.db`。SQLite 把資料表放在本機檔案，練習不用另開資料庫服務。

## 1. 先認出存檔的位置

停止 echo，在 `rust-web/server` 執行 `cargo run`。終端出現 `API: http://127.0.0.1:3000/api/notes` 後，從第二個終端送出下列請求。用全新解壓的練習目錄開始時，第一個 GET 應得到 `[]`。

```bash
curl -s http://127.0.0.1:3000/api/notes
curl -i http://127.0.0.1:3000/api/notes -H 'Content-Type: application/json' -d '{"title":" 看 Rust "}'
curl -s http://127.0.0.1:3000/api/notes
```

第二個請求回 201。第三個回 `[{"id":1,"title":"看 Rust"}]`。`[]` 是清單，裡面的 `{}` 才是一筆筆記；重做練習時原有資料和編號會保留。

## 2. 從輸出的 id 往回追

先開 `server/src/main.rs`，找到 `database("sqlite://notes.db?mode=rwc")`。`rwc` 允許讀寫，也能在檔案不存在時建立它。相對路徑從啟動程式的目錄算起。開 `server/src/lib.rs`，在 `database` 裡找 `CREATE TABLE IF NOT EXISTS`，這一行決定每筆有整數 `id` 和文字 `title`。

```rust
let result = sqlx::query("INSERT INTO notes (title) VALUES (?)")
    .bind(&title).execute(&pool).await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
```

SQL 字串裡的 `?` 是「把一個值填在這個位置」。`.bind(&title)` 把標題以資料交給 SQLite，因此就算標題裡有引號，也會完整存成文字。程式最右端的 `?` 才是 Rust 的錯誤傳遞。`pool` 管理資料庫連線。`State(pool)` 讓每次請求取用建立 app 時交進去的 pool。寫入完成後用 `result.last_insert_rowid()` 取得這次成功寫入的編號。

## 3. 用重啟查證，再改查詢順序

在原目錄按 Ctrl+C，重新 `cargo run`，再 GET 一次。那筆「看 Rust」仍在，證明資料有離開程式記憶體。若重開後空了，先核對 `pwd` 與 `notes.db` 的位置。

再新增一筆「寫測試」。將 `list` 中 SQL 的 `ORDER BY id` 改成 `ORDER BY id DESC`，重啟並查詢。現在先看到較大的 id，兩筆都在。把順序改回原樣再往下做，後續的測試與畫面都以較早的筆記排在前面。

[下載本系列練習檔（ZIP）](../../downloads/rust-web-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-web)

[上一篇 · JSON 與驗證](../rust-web-03-json/) · [系列目錄](../../series/rust-web/) · [下一篇 · 測試 API](../rust-web-05-test/)
