---
title: "[Guide] Rust 深入淺出｜函式只想讀標題，參數前面為什麼加 &？"
description: "將同一個呼叫從傳入 String 改成借用 &str，再用 &mut String 改動呼叫端的原始文字。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 6
tags: ["Rust","Ownership"]
draft: false
references:
  - title: "References and Borrowing"
    url: "https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html"
---

要寫一個 `show` 函式，先印出標題，再回到 `main` 印一次。上篇的 move 也會發生在傳參數的那一刻。先試這段：

```rust
fn show(title: String) {
    println!("{title}");
}

fn main() {
    let title = String::from("補上測試");
    show(title);
    println!("{title}");
}
```

[在 Rust Playground 執行（觀察 E0382）](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20show%28title%3A%20String%29%20%7B%0A%20%20%20%20println%21%28%22%7Btitle%7D%22%29%3B%0A%7D%0A%0Afn%20main%28%29%20%7B%0A%20%20%20%20let%20title%20%3D%20String%3A%3Afrom%28%22%E8%A3%9C%E4%B8%8A%E6%B8%AC%E8%A9%A6%22%29%3B%0A%20%20%20%20show%28title%29%3B%0A%20%20%20%20println%21%28%22%7Btitle%7D%22%29%3B%0A%7D%0A)

`show(title)` 把外層的 `String` 交給參數 `title: String`。兩個函式裡的名字剛好相同，各自都是自己的區域變數。`show` 結束後，`main` 想再使用交出去的值，於是得到 `E0382`。

## 1. 改兩個位置，讓 show 只借來看

```rust
fn show(title: &str) {
    println!("{title}");
}

fn main() {
    let title = String::from("補上測試");
    show(&title);
    println!("{title}");
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20show%28title%3A%20%26str%29%20%7B%0A%20%20%20%20println%21%28%22%7Btitle%7D%22%29%3B%0A%7D%0A%0Afn%20main%28%29%20%7B%0A%20%20%20%20let%20title%20%3D%20String%3A%3Afrom%28%22%E8%A3%9C%E4%B8%8A%E6%B8%AC%E8%A9%A6%22%29%3B%0A%20%20%20%20show%28%26title%29%3B%0A%20%20%20%20println%21%28%22%7Btitle%7D%22%29%3B%0A%7D%0A)

```text
補上測試
補上測試
```

`title: &str` 是**參數的型別**，承諾這裡只透過它讀一段文字。`show(&title)` 裡的 `&` 是**呼叫時的動作**，向現成的值取一個參考。Rust 可以將借來的 `String` 轉為 `show` 需要的 `&str`。原來的文字仍由 `main` 持有。

## 2. 允許函式改動原本的字串

```rust
fn finish(title: &mut String) {
    title.push_str(" ✓");
}

fn main() {
    let mut title = String::from("補上測試");
    finish(&mut title);
    println!("{title}");
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20finish%28title%3A%20%26mut%20String%29%20%7B%0A%20%20%20%20title.push_str%28%22%20%E2%9C%93%22%29%3B%0A%7D%0A%0Afn%20main%28%29%20%7B%0A%20%20%20%20let%20mut%20title%20%3D%20String%3A%3Afrom%28%22%E8%A3%9C%E4%B8%8A%E6%B8%AC%E8%A9%A6%22%29%3B%0A%20%20%20%20finish%28%26mut%20title%29%3B%0A%20%20%20%20println%21%28%22%7Btitle%7D%22%29%3B%0A%7D%0A)

```text
補上測試 ✓
```

從外向內讀有三個位置。`let mut title` 允許擁有者改值。`&mut title` 是這一次把修改權借出去。`title: &mut String` 告訴 `finish` 它收到的是能修改原字串的參考。回到 `main` 再印時，看得到剛加的勾。

**做個會失敗的實驗。** 在 `finish(&mut title);` 上一行加入 `let before = &title;`，下一行加入 `println!("{before}");`。跑一次會收到 `E0502`。程式打算在修改後還用先前借出的讀取參考，兩段借用重疊了。把 `println!("{before}");` 移到 `finish` 之前再跑，會先看到原標題，再看到打勾的標題。

[系列目錄](../../series/rust-fundamentals/) · [下一篇 · 回傳 &str 時，那段文字能用到什麼時候？](../rust-fundamentals-07-lifetimes/)
