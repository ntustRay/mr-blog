---
title: "[Guide] Rust 深入淺出｜Ownership 從 E0382 看出誰持有資料"
description: "親手觸發 move 後再次使用的編譯錯誤，理解何時要移交、借用或複製資料。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 5
tags: ["Rust","Ownership"]
draft: false
references:
  - title: "The Rust Book｜What Is Ownership?"
    url: "https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html"
  - title: "rustc｜E0382"
    url: "https://doc.rust-lang.org/error_codes/E0382.html"
---

`let staged = source` 跑完還能用 `source` 嗎？用 `String` 試一次，再換成 `usize`。編譯器會根據型別判斷這次賦值是否轉移 ownership。

## 1. 重現 move 後再使用

把練習專案的 `src/main.rs` 換成這段，再執行 `cargo check --offline`。預期得到 `E0382`。

```rust title="src/main.rs"
fn main() {
    let source = String::from("open|補上測試");
    let staged = source;
    println!("{source}");
    println!("{staged}");
}
```

![String move 圖示。source 將原本的 buffer 交給 staged，之後無法再使用 source。](../../assets/rust-fundamentals/string-move.webp)

`staged` 接手原來的 `String`，heap 上的文字沒有再複製一份。原本的 `source` binding 已經不能使用。把 `String` 直接傳給 `fn store(text: String)`，ownership 也會移到被呼叫的函式。回傳 `String` 則可以把 ownership 往呼叫端交。 [The Rust Book｜Ownership](https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html)

## 2. 拿兩份資料比較

改成以下程式，再執行 `cargo run --offline`。

```rust title="src/main.rs"
fn main() {
    let count = 3_usize;
    let snapshot_count = count;

    let source = String::from("open|補上測試");
    let mut snapshot = source.clone();
    snapshot.push_str(" (copy)");

    println!("{count}/{snapshot_count}");
    println!("{source}");
    println!("{snapshot}");
}
```

```text
3/3
open|補上測試
open|補上測試 (copy)
```

| 寫法 | 效果 | 用在什麼情況 |
| --- | --- | --- |
| `let snapshot_count = count` | `usize` 實作 `Copy`，兩個 binding 都能讀取各自的數值 | 計數、索引 |
| `let staged = source` | `staged` 接手 `String` | 要交由另一個變數或函式持有 |
| `source.clone()` | 複製字串內容，兩邊可以獨立修改 | 要保存一份獨立快照 |

把 clone 的那行換成 `let mut snapshot = source;`，再執行 `cargo check --offline`。`E0382` 會回到印出 `source` 的位置。下一章改用借用，讓 parser 讀得到文字，原呼叫端仍持有 `String`。

[上一篇 · String 和 &str 怎麼處理中文](../rust-fundamentals-04-strings-utf8/) · [系列目錄](../../series/rust-fundamentals/) · [下一篇 · Borrowing 怎麼同時保留資料與修改權](../rust-fundamentals-06-borrowing/)
