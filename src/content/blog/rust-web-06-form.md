---
title: "[Guide] Rust Web 前後端｜先讓網頁跟著打字，用 Leptos 顯示草稿"
description: "從一個輸入框認識 component、signal 與事件，將 Rust 編成 WebAssembly，在瀏覽器逐字顯示草稿。"
pubDate: 2026-12-07
category: "Full-stack"
series: rust-web
seriesOrder: 6
tags: ["Rust","Axum","Leptos"]
draft: false
references:
  - title: "The Leptos Book · Forms and Inputs"
    url: "https://book.leptos.dev/view/05_forms.html"
  - title: "The Leptos Book · A Basic Component"
    url: "https://book.leptos.dev/view/01_basic_component.html"
---

打字時先讓畫面同步出現「草稿：看 Rust」。這個小練習只在瀏覽器裡運算，先把輸入和顯示接起來，資料庫可以先關掉。

## 1. 編譯一個只有輸入框的版本

在 `rust-web/client` 執行以下指令，使用 macOS、Linux 或 WSL 的終端。`src/main.rs` 原本放完整連線版，先留一份副本，下篇會用到。

```bash
rustup target add wasm32-unknown-unknown
cargo install --locked trunk
cp src/main.rs connected.rs
cp stages/form.rs src/main.rs
trunk serve
```

WebAssembly 是瀏覽器能載入的程式格式。`target add` 讓 Rust 可以產出這種格式。Trunk 讀取 `index.html` 的 `data-trunk` 標記，編譯 Rust 並啟動開發網站。瀏覽器開 `http://127.0.0.1:8080`，輸入「看 Rust」，觀察輸入框下方的草稿。若第一次下載工具失敗，先回到這個終端確認是哪一項下載中斷。若曾做過本章，從新解壓的範例取回完整 `src/main.rs`，再建立副本。

## 2. 看懂哪一行管文字，哪一行管畫面

開目前的 `client/src/main.rs`，`#[component]` 標出一個元件。`fn App() -> impl IntoView` 可以先念成「App 回傳 Leptos 能顯示的內容」。`view!` 裡看起來像 HTML，夾在 `{ }` 裡的則是 Rust 運算。

```rust
let title = RwSignal::new(String::new());
```

這行建立初始值是空字串的 signal。signal 是一個能被讀寫、也能通知畫面更新的值。鍵盤輸入時，`on:input=move |ev| title.set(event_target_value(&ev))` 把欄位的當前文字存進去。`|ev|` 表示這個小函式收到一個事件。

```rust
<p>"草稿：" {move || title.get()}</p>
```

這行屬於 `view!` 裡面。`||` 說這是一個不收參數的小函式，`move` 把要用的 signal handle 帶進去。Leptos 追蹤小函式裡的 `title.get()`。換一個字，這段顯示就會重算。

## 3. 多做一個字數提示

在同一個 `<main>` 裡、草稿的 `</p>` 後面加一行：

```rust
<p>"字數：" {move || title.get().chars().count()}</p>
```

存檔，等 Trunk 重建。輸入「看 Rust」會看到 6，因為空格也占一個；清空後回到 0。輸入「補」時是 1。這裡數 Rust 的 `char`，某些由多個符號組成的 emoji 可能大於 1。自己重新整理頁面，草稿也會清空。下一篇才會把打好的標題送到磁碟。

[下載本系列練習檔（ZIP）](../../downloads/rust-web-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-web)

[上一篇 · 測試 API](../rust-web-05-test/) · [系列目錄](../../series/rust-web/) · [下一篇 · 串起前後端](../rust-web-07-connect/)
