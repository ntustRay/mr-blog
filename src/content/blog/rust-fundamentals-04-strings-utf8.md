---
title: "[Guide] Rust 深入淺出｜String 和 &str 怎麼處理中文"
description: "用 split_once 拆出 UTF-8 欄位，理解 Rust 的字串 ownership、byte offset 和 Unicode scalar value。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 4
tags: ["Rust","Unicode"]
draft: false
references:
  - title: "The Rust Book｜UTF-8 字串"
    url: "https://doc.rust-lang.org/book/ch08-02-strings.html"
  - title: "標準函式庫｜str"
    url: "https://doc.rust-lang.org/std/primitive.str.html"
---

`open|補上測試 | CLI` 裡有兩個 `|`，但格式規則只用第一個分隔狀態與標題。`split_once('|')` 一次切出兩段 `&str`，直接借用原本的文字。

## 1. 先把一行拆成兩個欄位

把練習專案的 `src/main.rs` 換成以下程式，執行 `cargo run --offline`。

```rust title="src/main.rs"
fn main() {
    let text = String::from("open|補上測試 | CLI");
    let Some((status, title)) = text.split_once('|') else {
        eprintln!("Missing separator");
        return;
    };
    let title = title.trim();
    println!("{status} → {title}");

    let sample = "補A";
    println!("bytes={}, chars={}", sample.len(), sample.chars().count());

    assert_eq!(sample.get(..1), None);
    assert_eq!(sample.get(..3), Some("補"));
}
```

```text
open → 補上測試 | CLI
bytes=4, chars=2
```

| 型別 | 用途 | 在 CLI 的位置 |
| --- | --- | --- |
| `String` | 擁有可增長的 UTF-8 buffer | 持有完整的檔案內容 |
| `&str` | 借用一段有效 UTF-8 文字 | 從原始資料借出狀態和標題 |

函式只需要讀取時，`&str` 可以接字面值或借用 `String`。`trim()` 回傳的也是 slice，取掉前後空白時不需要複製標題。

## 2. 驗證中文的邊界

`"補A"` 用了四個 bytes。`補` 本身就佔三個，所以 `get(..1)` 的終點落在編碼中間，回傳 `None`。如果改成 `&sample[..1]`，程式執行時會 panic。`chars()` 走訪的是 Unicode scalar values，例如 `"e\u{301}"` 有兩個 scalar values，使用者通常視為一個帶重音的字形。這次的 CLI 用分隔符找欄位邊界，不必自己算中文字的 byte 位置。 [標準函式庫｜str](https://doc.rust-lang.org/std/primitive.str.html)

最後把 `text` 改成 `"open 補上測試"`。執行時會進入 `else` 並印出 `Missing separator`。後續再把同一條失敗路徑改成會附行號的 `Result`。

[上一篇 · 先用型別和控制流程算出待辦數](../rust-fundamentals-03-types-control-flow/) · [系列目錄](../../series/rust-fundamentals/) · [下一篇 · Ownership 從 E0382 看出誰持有資料](../rust-fundamentals-05-ownership/)
