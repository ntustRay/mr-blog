---
title: "[Guide] Rust 深入淺出｜把程式放進自己的電腦，用 let 替文字取名字"
description: "用 Cargo 建一個小專案，分清終端指令和 Rust 程式，再用 let 和 println! 印出變數的內容。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 2
tags: ["Rust","Cargo","CLI"]
draft: false
references:
  - title: "Hello, Cargo!"
    url: "https://doc.rust-lang.org/book/ch01-03-hello-cargo.html"
  - title: "Variables and Mutability"
    url: "https://doc.rust-lang.org/book/ch03-01-variables-and-mutability.html"
---

上一篇把標題放在 `println!` 的引號裡。現在把它存到一個叫 `title` 的變數，讓兩行輸出都能用同一份文字。你可以先在瀏覽器跑下面的範例，再移到自己的電腦。

```rust
fn main() {
    let title = "補上測試";
    println!("今天要做：{title}");
    println!("下一件事：{title}");
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20title%20%3D%20%22%E8%A3%9C%E4%B8%8A%E6%B8%AC%E8%A9%A6%22%3B%0A%20%20%20%20println%21%28%22%E4%BB%8A%E5%A4%A9%E8%A6%81%E5%81%9A%EF%BC%9A%7Btitle%7D%22%29%3B%0A%20%20%20%20println%21%28%22%E4%B8%8B%E4%B8%80%E4%BB%B6%E4%BA%8B%EF%BC%9A%7Btitle%7D%22%29%3B%0A%7D%0A)

```text
今天要做：補上測試
下一件事：補上測試
```

`let title = "補上測試";` 從右往左看很好懂。右邊給一段文字，`=` 把值交給左邊這個名字，`let` 宣告這是新變數。到了 `println!`，格式字串裡的 `{title}` 會換成變數的值。注意大括號的位置：`main` 後面的用來包程式碼，引號內的 `{title}` 則是 `println!` 的格式語法。

## 1. 在自己的電腦建立練習目錄

先開終端。Windows 可以用 PowerShell；如果用 WSL，就在 Ubuntu 的終端完成下面所有步驟。輸入：

```sh
rustc --version
cargo --version
```

`rustc` 是把 Rust 程式翻譯成可執行檔的編譯器；`cargo` 幫你建立專案、呼叫編譯器、執行程式和測試。如果找不到指令，依系統安裝 Rustup，重新開終端再跑一次。Windows 的 MSVC toolchain 也需要安裝指南列出的 C++ build tools。本系列的專案採 Rust 2024 Edition，請用 Rust 1.85 或更新的版本。[安裝 Rust](https://rust-lang.org/tools/install/)

在你平常放練習程式的資料夾執行：

```sh
cargo new rust-taskscan-lab --edition 2024 --vcs none
cd rust-taskscan-lab
```

第一行建立 `rust-taskscan-lab`，第二行讓終端進到這個資料夾。打開它會看到 `Cargo.toml` 和 `src/main.rs`。前者記錄專案設定，後者才是要寫 Rust 的檔案。

## 2. 把同一支程式交給 Cargo

1. 用編輯器打開 `src/main.rs`，把整份內容換成上面的五行，儲存。
2. 回到有 `Cargo.toml` 的目錄，在終端執行 `cargo run --offline`。Cargo 會先編譯，再顯示剛才的兩行文字。只想看程式的輸出，可以用 `cargo run --offline --quiet`。
3. 把 `let title` 右邊的文字改成 `"整理筆記"`，再跑一次。兩行都應跟著改。只改到其中一行時，檢查另一行是否仍把舊文字直接寫在引號內。

後面看到「替換 `src/main.rs`」，指的都是這個練習專案。`cargo ...` 寫在終端，`fn main()` 寫在檔案。

[系列目錄](../../series/rust-fundamentals/) · [下一篇 · 從一筆算到三筆，讀懂 mut、if、for 和回傳值](../rust-fundamentals-03-types-control-flow/)
