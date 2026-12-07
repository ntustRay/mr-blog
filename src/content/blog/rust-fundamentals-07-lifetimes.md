---
title: "[Guide] Rust 深入淺出｜Lifetime 怎麼決定函式能回傳哪個參考"
description: "從一個字串切出標題，再加上第二個來源，親手驗證 lifetime elision 和 scope。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 7
tags: ["Rust","Ownership","Type System"]
draft: false
references:
  - title: "The Rust Book｜Validating References with Lifetimes"
    url: "https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html"
---

`title_of(&input)` 回傳原始資料裡的標題 slice。`input` 還有效時可以印出標題。如果當初讀檔的 `String` 已經離開 scope，`&str` 就沒有有效的來源。Lifetime 用來描述並檢查這段關係。

## 1. 從單一來源切出標題

把這段程式放進練習專案的 `src/main.rs`，執行 `cargo run --offline`。

```rust title="src/main.rs"
fn title_of(line: &str) -> Option<&str> {
    line.split_once('|').map(|(_, title)| title.trim())
}

fn title_or<'a>(line: &'a str, fallback: &'a str) -> &'a str {
    title_of(line).unwrap_or(fallback)
}

fn main() {
    let input = String::from("open|驗證 CLI");
    let fallback = String::from("未命名");

    println!("{}", title_or(&input, &fallback));
    println!("{}", title_or("open", &fallback));
}
```

```text
驗證 CLI
未命名
```

`title_of` 只有一個輸入 reference。Lifetime elision 會把輸出綁到這個輸入，等價於 `fn title_of<'a>(line: &'a str) -> Option<&'a str>`。

`title_or` 有兩個可能來源。相同的 `'a` 表示回傳值能在兩個輸入 borrow 都有效的期間使用。兩個 `String` 本身可以活得一長一短，這次使用只需要一段共同有效的期間。 [The Rust Book｜Lifetime Syntax](https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html)

## 2. 親手觸發 E0106 和 E0597

1. 把 `title_or` 的 signature 換成 `fn title_or(line: &str, fallback: &str) -> &str`。執行 `cargo check --offline`，應得到 `E0106`。函式簽名缺少輸入和輸出 reference 的關係。改回原簽名後再進下一步。
2. 把 `src/main.rs` 暫時換成下面的程式，再執行 `cargo check --offline`。

```rust title="src/main.rs"
fn main() {
    let title;
    {
        let input = String::from("open|驗證 CLI");
        title = input.split_once('|').unwrap().1;
    }
    println!("{title}");
}
```

`input` 到內層 block 結束就會 drop，外層還在用 `title`，所以會得到 `E0597`。只在當下需要標題，就將 `println!` 移進 block。需要把標題留到 block 之外，則把那一行改成 `title = input.split_once('|').unwrap().1.to_owned();`。兩種修法都能印出 `驗證 CLI`，第二種會多複製一份標題。

[上一篇 · Borrowing 怎麼同時保留資料與修改權](../rust-fundamentals-06-borrowing/) · [系列目錄](../../series/rust-fundamentals/) · [下一篇 · 用 struct、enum 和 Option 表達待辦](../rust-fundamentals-08-modeling/)
