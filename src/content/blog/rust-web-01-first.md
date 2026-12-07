---
title: "[Guide] Rust Web 前後端｜瀏覽器要一份資料，Rust 要回什麼？"
description: "用三行程式印出 ready，認識字串與函式，再看一筆筆記如何從瀏覽器走到 SQLite。"
pubDate: 2026-12-07
category: "Full-stack"
series: rust-web
seriesOrder: 1
tags: ["Rust","Axum","Leptos"]
draft: false
references:
  - title: "Rust Book · Installation"
    url: "https://doc.rust-lang.org/book/ch01-01-installation.html"
  - title: "Axum · Routing, extractors and responses"
    url: "https://docs.rs/axum/0.8/axum/"
---

在網址列輸入 `/health`，希望看到 `ready`。做這件事有兩步：先讓 Rust 產生那五個字，再讓一個一直開著的程式把字交給瀏覽器。先試第一步，現在只需要瀏覽器。

```rust
fn main() {
    let reply = "ready";
    println!("{reply}");
}
```

[開啟 Rust Playground，按 Run 看輸出](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20reply%20%3D%20%22ready%22%3B%0A%20%20%20%20println%21%28%22%7Breply%7D%22%29%3B%0A%7D%0A)

按 **Run**，在 Standard Output 找 `ready`。第一行可以念成「定義一個叫 main 的函式」，Rust 從這裡開始跑。大括號包住要做的事。`let` 替右邊的值取名，雙引號標出文字的頭尾。`println!` 負責印一行，`{reply}` 會換成變數裡的文字。自己把 `"ready"` 改成 `"online"`，再跑一次。終端裡應該只有 `online`，連引號都不會印出來。

## 之後要把哪一行接上網頁？

試著想像你在筆記本輸入「看 Rust」，按下新增，隔天重開仍要看得到。這個過程有三個位置，各自能用不同方法檢查。

| 位置 | 做的事 | 你會用什麼確認 |
| --- | --- | --- |
| 瀏覽器裡的 Leptos 表單 | 記住尚未送出的標題 | 打一個字，草稿預覽就變 |
| Axum 後端 | 接收 HTTP 請求，檢查標題 | 傳空白標題，收到狀態碼 400 |
| SQLite 資料庫 | 把標題寫進檔案 | 關掉程式再查，標題還在 |

第二篇只接第一個網址。等後端能獨立收發資料，才寫前端，這樣表單沒反應時可以單獨測其中一邊。

<figure>
  <img src="../../images/rust-course/web.webp" width="1000" height="480" alt="筆記本已從後端載回一筆「看 Rust」" loading="lazy" decoding="async" />
  <figcaption>成品的瀏覽器截圖。清單裡的「看 Rust」是新增後重整頁面載回的資料。</figcaption>
</figure>

## 為下一篇準備本機

1. [下載本系列練習檔（ZIP）](../../downloads/rust-web-lab.zip)，解壓後找 `rust-web/server/Cargo.toml`。`server` 放後端，旁邊的 `client` 放瀏覽器程式。本系列中的檔案路徑都從 `rust-web` 算起。
2. 依 [Rust 官方安裝說明](https://doc.rust-lang.org/book/ch01-01-installation.html) 安裝 stable。Windows 原生環境依提示裝 C++ Build Tools；若選 WSL，後續指令都留在同一個 Linux 終端執行。Cargo 是跟著 Rust 安裝的建置工具。
3. 重新開終端，分別輸入 `rustc --version` 和 `cargo --version`。兩者都要印出版本號。`rustup update stable` 可更新較舊工具鏈。第一次執行 `cargo run` 需要連網下載套件，之後才會看到程式自己的輸出。

如果連 `println!` 那行還讀不順，[先讀懂三行 Rust](../rust-fundamentals-01-intro/) 有逐個符號的練習。能把回應改成 `online`，就可以進下一篇。

[系列目錄](../../series/rust-web/) · [下一篇 · HTTP 與路由](../rust-web-02-route/)
