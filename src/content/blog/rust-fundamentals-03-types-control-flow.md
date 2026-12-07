---
title: "[Guide] Rust 深入淺出｜先用型別和控制流程算出待辦數"
description: "用 slice、for 和 if 做出第一個計數函式，觀察 Rust 的 expression 怎麼回傳值。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 3
tags: ["Rust","Type System"]
draft: false
references:
  - title: "The Rust Book｜Control Flow"
    url: "https://doc.rust-lang.org/book/ch03-05-control-flow.html"
  - title: "The Rust Book｜Data Types"
    url: "https://doc.rust-lang.org/book/ch03-02-data-types.html"
---

三筆已知狀態只有兩筆是 `open`。先用 `true` 表示未完成、`false` 表示完成，寫一個接資料、回傳筆數的小函式。之後把資料改成檔案輸入時，計數仍可以用同一個思路。

## 1. 寫出第一個計數函式

在前一章的 `rust-taskscan-lab` 裡，將 `src/main.rs` 換成以下程式，再執行 `cargo run --offline`。

```rust title="src/main.rs"
fn count_open(rows: &[bool]) -> usize {
    let mut open = 0;

    for &is_open in rows {
        if is_open {
            open += 1;
        }
    }

    open
}

fn main() {
    let rows = [true, false, true];
    let total = rows.len();
    let open = count_open(&rows);
    let label = if open == 0 { "all done" } else { "has open tasks" };

    println!("total={total}, open={open}, {label}");
    assert_eq!(count_open(&[]), 0);
}
```

```text
total=3, open=2, has open tasks
```

| 語法 | 在這段程式的用途 |
| --- | --- |
| `&[bool]` | 借來的一段布林值。可傳入陣列的 slice，長度由呼叫時決定 |
| `usize` | 長度與索引常用型別。和 `rows.len()` 的回傳型別一致 |
| `let mut open` | 允許在迴圈裡修改這個 binding |
| `for &is_open in rows` | 每次取得 `&bool`，pattern 裡的 `&` 拆開 reference，讀出可複製的 `bool` |
| 尾端的 `open` | 將 expression 的值交給呼叫端 |

## 2. 改兩行，看 compiler 怎麼檢查

1. 把 `rows` 改成 `[false; 3]`。重跑後應得到 `total=3, open=0, all done`。
2. 把函式最後的 `open` 改成 `open;`，執行 `cargo check --offline`。分號使這個 block 的回傳值變成 `()`，和 signature 宣告的 `usize` 不符。還原分號後再跑一次。

`if` 本身可以算出一個值。`label` 的兩個分支都回傳 `&str`，條件位置則要是 `bool`。從 TypeScript 的 truthy 判斷過來時，可以寫成 `open == 0` 這種明確條件。

[上一篇 · 用 Cargo 建立並執行第一支程式](../rust-fundamentals-02-cargo/) · [系列目錄](../../series/rust-fundamentals/) · [下一篇 · String 和 &str 怎麼處理中文](../rust-fundamentals-04-strings-utf8/)
