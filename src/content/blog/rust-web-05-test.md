---
title: "[Guide] Rust Web 前後端｜不用占用連接埠，驗證筆記 API"
description: "讓測試把 HTTP request 直接交給 Router，檢查新增、拒絕與查詢結果，練習讀第一次失敗。"
pubDate: 2026-12-07
category: "Full-stack"
series: rust-web
seriesOrder: 5
tags: ["Rust","Axum","Leptos"]
draft: false
references:
  - title: "Tower · ServiceExt::oneshot"
    url: "https://docs.rs/tower/latest/tower/trait.ServiceExt.html"
  - title: "Axum · Routing, extractors and responses"
    url: "https://docs.rs/axum/0.8/axum/"
---

想知道改動有沒有弄壞 API，不需要每次開兩個終端輸入三次 curl。把剛剛成功的新增、失敗的新增、最後的列表寫在一個測試，每次改程式就能重跑。

## 1. 建一份每次都空白的資料庫

在 `rust-web/server` 輸入 `cargo test --test notes`。找結果 `create_reject_and_list ... ok`。開 `server/tests/notes.rs`，從這行開始讀：

```rust
let api = app(database("sqlite::memory:").await.unwrap());
```

括號從裡面往外看。`database` 建立測試資料庫，`.await` 等連線完成，`unwrap()` 在設定失敗時讓測試立刻中止。`app` 接下連線池，做出與正式程式相同的 Router。這個測試用單連線記憶體資料庫，跑完就丟掉，不會讀到你前一篇留下的筆記。

## 2. 送出一個真的 HTTP request 物件

在同一檔案找到這三行。實際程式用迴圈送兩次，這裡只看送出後怎麼讀回應。

```rust
let res = api.clone().oneshot(req).await.unwrap();
assert_eq!(res.status(), expected);
```

`req` 有方法、路徑、標頭和 body。`oneshot(req)` 把它直接交給一份 Router，沒有開網路連接埠。`assert_eq!(左, 右)` 比較實際與預期，不相等就標紅。最後一次 GET 也會解開 JSON 比內容，能抓到「狀態碼正確、卻把空白標題存進去」的問題。這一層涵蓋路由、解析、驗證與資料庫；瀏覽器和代理會在最後一篇另外走一遍。

## 3. 補一筆原本漏測的輸入

把測試中陣列改成下面三組，保留後面 GET 與原本的預期清單。

```rust
[(" 看 Rust ", StatusCode::CREATED),
 ("   ", StatusCode::BAD_REQUEST),
 ("", StatusCode::BAD_REQUEST)]
```

再跑一次應該仍然通過。接著暫時把 `server/src/lib.rs` 裡 `if title.is_empty()` 改成 `if title == "x"`。先猜測試會在哪一筆停下。重新測時會在空白標題那筆看到實際 201、預期 400；`trim()` 已讓它成為空字串，但新判斷沒有攔住。還原成 `is_empty()`，讓測試回到綠色。若根本找不到測試，先確認指令是在有 `tests/notes.rs` 的 `server` 目錄執行。

[下載本系列練習檔（ZIP）](../../downloads/rust-web-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-web)

[上一篇 · 寫進 SQLite](../rust-web-04-sqlite/) · [系列目錄](../../series/rust-web/) · [下一篇 · 輸入框與狀態](../rust-web-06-form/)
