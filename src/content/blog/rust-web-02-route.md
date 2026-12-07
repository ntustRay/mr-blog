---
title: "[Guide] Rust Web 前後端｜把 ready 放上網址，寫出第一條 Axum 路由"
description: "在本機啟動 HTTP server，替它加一條路由，從 200 與 404 驗證瀏覽器實際打到哪裡。"
pubDate: 2026-12-07
category: "Full-stack"
series: rust-web
seriesOrder: 2
tags: ["Rust","Axum","Leptos"]
draft: false
references:
  - title: "Axum · Routing, extractors and responses"
    url: "https://docs.rs/axum/0.8/axum/"
  - title: "Tokio · Hello Tokio"
    url: "https://tokio.rs/tokio/tutorial/hello-tokio"
---

這次讓別人能用網址取得 `ready`。你需要兩個終端：A 跑 server，B 扮演送請求的人。兩個都在自己的電腦，`127.0.0.1` 就是指這台電腦，冒號後的 `3000` 是這支程式監聽的連接埠。

## 1. 先開一條能打的網址

在解壓的 `rust-web/server` 打開終端 A，輸入：

```bash
cargo run --example hello
```

看到 `Running` 之後游標不會回來。程式正在等連線。瀏覽器打開 `http://127.0.0.1:3000/health`，畫面應該只有 `ready`。在 B 用 `curl -i http://127.0.0.1:3000/health` 看完整回應，第一行有 `200 OK`。Windows PowerShell 可用 `curl.exe`。

## 2. 把這個網址對回程式

開 `server/examples/hello.rs`。最先要讀的是這兩段：

```rust
async fn health() -> &'static str {
    "ready"
}
```

```rust
let app = Router::new().route("/health", get(health));
```

`fn health()` 定義一個不接參數的函式。箭頭右邊是交回去的型別。這裡的 `&'static str` 可以讀成「借用直接寫在程式裡、整段執行期間都有效的文字」。最後的 `"ready"` 沒有分號，因此是這個函式交回去的值。`async` 讓呼叫端可以等待這個函式的結果。

`Router::new()` 做出一份空的路由表。`.route` 加上一條規則：如果請求的方法是 GET、路徑是 `/health`，就交給 `health`。`get(health)` 放的是函式本身。當讀者真的打開網址，Axum 才去呼叫它。

檔案底部的 `TcpListener::bind(...).await?` 會等待連接埠開好。`.await` 取得等待結果，`?` 遇到失敗就回傳錯誤。`#[tokio::main]` 在入口幫你建立執行非同步程式的環境。

## 3. 加一個自己的網址

先在 B 打 `/hello`，確認是 404。在 A 按 Ctrl+C 停掉服務，把建路由的那行改成：

```rust
let app = Router::new()
    .route("/health", get(health))
    .route("/hello", get(|| async { "hi" }));
```

`||` 是一個不收參數的小函式，裡面的 `async { "hi" }` 提供回應。再跑相同的 Cargo 指令。`/hello` 現在是 200，內容是 `hi`，原本的 `/health` 也應該還在。若看到 `Address already in use`，先找還在監聽 3000 的舊終端，停掉它再重跑。

[下載本系列練習檔（ZIP）](../../downloads/rust-web-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-web)

[上一篇 · 第一個回應](../rust-web-01-first/) · [系列目錄](../../series/rust-web/) · [下一篇 · JSON 與驗證](../rust-web-03-json/)
