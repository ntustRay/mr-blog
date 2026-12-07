---
title: "[Guide] Rust 深入淺出｜Borrowing 怎麼同時保留資料與修改權"
description: "重現 E0502，觀察共享借用的最後一次使用如何影響 push_str。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 6
tags: ["Rust","Ownership"]
draft: false
references:
  - title: "The Rust Book｜References and Borrowing"
    url: "https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html"
---

手上有一個 `String`。先讀出幾筆，再附加一筆。讀取函式接 `&str`，附加函式接 `&mut String`。兩個呼叫都使用同一份資料，compiler 要檢查它們的有效範圍有沒有重疊。

## 1. 先看借用衝突發生在哪

把範例貼到練習專案的 `src/main.rs`，執行 `cargo check --offline`。預期得到 `E0502`。

```rust title="src/main.rs"
fn main() {
    let mut input = String::from("open|補上測試");
    let first = &input[..];
    input.push_str("\ndone|整理筆記");
    println!("{first}");
}
```

`first` 指向 `input` 裡的文字。`push_str` 需要 `&mut self`，容量不夠時可能重新配置 buffer。後面的 `println!` 還要讀 `first`，所以 `push_str` 所在的位置已經有一個有效的共享借用，不能再獨佔借用同一份資料。

## 2. 在最後一次讀取後再更新

```rust title="src/main.rs"
fn row_count(input: &str) -> usize {
    input.lines().count()
}

fn append_task(input: &mut String) {
    input.push_str("\ndone|整理筆記");
}

fn main() {
    let mut input = String::from("open|補上測試");
    let first = &input[..];
    println!("before={}", row_count(first));

    append_task(&mut input);
    println!("after={}", row_count(&input));
}
```

執行 `cargo run --offline`，應看到以下結果。

```text
before=1
after=2
```

`row_count` 回傳 `usize`，結果沒有借用文字。`first` 在呼叫 `append_task` 之前用完，後續就能把 `input` 獨佔借出，更新後再重新讀取。

把 `println!("{first}");` 加到 `append_task` 後方，確認 `E0502` 回來。雖然變數 `first` 的 scope 沒改，最後一次使用往後移了，借用也就重新與修改重疊。 [The Rust Book｜References and Borrowing](https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html)

[上一篇 · Ownership 從 E0382 看出誰持有資料](../rust-fundamentals-05-ownership/) · [系列目錄](../../series/rust-fundamentals/) · [下一篇 · Lifetime 怎麼決定函式能回傳哪個參考](../rust-fundamentals-07-lifetimes/)
