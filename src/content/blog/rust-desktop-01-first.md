---
title: "[Guide] Rust UI／App｜先看懂三行待辦，再開桌面視窗"
description: "從一段多行字串讀懂 let 和 for，先在瀏覽器練習，再認識兩種桌面視窗如何共用計數規則。"
pubDate: 2026-12-07
category: "Frontend"
series: rust-desktop
seriesOrder: 1
tags: ["Rust","egui","Tauri"]
draft: false
references:
  - title: "Rust Book · Installation"
    url: "https://doc.rust-lang.org/book/ch01-01-installation.html"
  - title: "egui · Immediate mode"
    url: "https://github.com/emilk/egui"
  - title: "Tauri · Calling Rust from the frontend"
    url: "https://v2.tauri.app/develop/calling-rust/"
---

把三行狀態貼進視窗，按一下按鈕，應該看到 `Open: 2`。先用眼睛數：第一件和第三件是 `open`，中間的 `done` 已完成。即使沒裝 Rust，也可以先試程式怎麼讀到那三行。

```rust
fn main() {
    let text = "open\ndone\nopen";
    for line in text.lines() {
        println!("{line}");
    }
}
```

[開啟 Rust Playground，按 Run 看輸出](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20text%20%3D%20%22open%5Cndone%5Cnopen%22%3B%0A%20%20%20%20for%20line%20in%20text.lines%28%29%20%7B%0A%20%20%20%20%20%20%20%20println%21%28%22%7Bline%7D%22%29%3B%0A%20%20%20%20%7D%0A%7D%0A)

`fn main()` 是程式開始執行的地方。`let text = ...` 給這段文字取名。引號裡的 `\n` 表示換行，所以畫面上會看到三行，不會印出反斜線。`text.lines()` 把這段文字依行交出來，`for line in ...` 可以念成「每次拿一行，暫時叫它 line」。大括號內的 `println!` 印出這次拿到的那行。自己把第二行改成 `open` 再跑一次，確認順序沒有變。

## 這三行字會經過什麼地方？

| 按下按鈕之後 | egui 版 | Tauri 版 |
| --- | --- | --- |
| 取得輸入 | Rust 讀取視窗裡的文字 | React 讀取 textarea |
| 計算 | 把輸入交給背景執行緒 | WebView 把輸入送到 Rust command |
| 顯示結果 | 更新 egui 的標籤 | 把回傳的數字放到 React 畫面 |

兩個視窗用同一個 Rust 函式計數。「空行要不要算」只需要在一個地方決定。先讓它通過測試，再用兩種方式把按鈕接上去。

<figure>
  <img src="../../images/rust-course/tauri.webp" width="620" height="420" alt="桌面視窗內有三行狀態，計算後顯示 Open: 2" loading="lazy" decoding="async" />
  <figcaption>Tauri 版的實際視窗。三行輸入中只有兩筆 open。</figcaption>
</figure>

## 在電腦上找到第一支小程式

1. [下載本系列練習檔（ZIP）](../../downloads/rust-desktop-lab.zip)，解壓後找 `rust-desktop/core`。`core` 是共用規則，`native` 是 egui 視窗，`shell` 是 Tauri 與 React。對第一次看到 `fn` 的讀者，[先讀懂三行 Rust](../rust-fundamentals-01-intro/) 也能逐個對符號。
2. 依 [Rust 官方安裝說明](https://doc.rust-lang.org/book/ch01-01-installation.html) 安裝目前 stable，重新開終端，確認 `rustc --version` 和 `cargo --version` 都有輸出。
3. 在 `rust-desktop/core` 輸入 `cargo run --example first`。你剛在網頁看到的三行，現在會出現在自己的終端。這一步不用 Node，也不用圖形環境。

桌面章節要能開視窗。使用 Windows 可以直接在原生 Windows 工具鏈執行；使用 Linux 要有圖形工作階段。若平常用 WSL，命令列的核心練習可以照跑，要開視窗則需 WSLg 或改在原生桌面執行。

[系列目錄](../../series/rust-desktop/) · [下一篇 · 共用規則](../rust-desktop-02-core/)
