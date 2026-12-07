---
title: "[Guide] Rust 深入淺出｜從一筆算到三筆，讀懂 mut、if、for 和回傳值"
description: "先把計數加一，再走訪三筆狀態，最後將同一段程式放進函式，讀懂參數型別和回傳箭頭。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 3
tags: ["Rust","Type System"]
draft: false
references:
  - title: "Control Flow"
    url: "https://doc.rust-lang.org/book/ch03-05-control-flow.html"
  - title: "Functions"
    url: "https://doc.rust-lang.org/book/ch03-03-how-functions-work.html"
---

有三件待辦，狀態依序是「未完成、已完成、未完成」。人可以直接數出兩件。程式則要記住目前數到幾件。

## 1. 讓變數可以累加

```rust
fn main() {
    let mut open = 0;
    open += 1;
    println!("{open}");
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20mut%20open%20%3D%200%3B%0A%20%20%20%20open%20%2B%3D%201%3B%0A%20%20%20%20println%21%28%22%7Bopen%7D%22%29%3B%0A%7D%0A)

```text
1
```

`let mut open = 0;` 先把計數設為零。`mut` 表示這個變數之後可以改值。`open += 1` 與 `open = open + 1` 在這裡得到相同結果。試著拿掉 `mut` 再跑，compiler 會指出 `open` 已經有值，這次卻又要寫入。

## 2. 將三筆狀態逐一交給 if

```rust
fn main() {
    let rows = [true, false, true];
    let mut open = 0;

    for is_open in rows {
        if is_open {
            open += 1;
        }
    }
    println!("未完成 {open} 件");
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20rows%20%3D%20%5Btrue%2C%20false%2C%20true%5D%3B%0A%20%20%20%20let%20mut%20open%20%3D%200%3B%0A%0A%20%20%20%20for%20is_open%20in%20rows%20%7B%0A%20%20%20%20%20%20%20%20if%20is_open%20%7B%0A%20%20%20%20%20%20%20%20%20%20%20%20open%20%2B%3D%201%3B%0A%20%20%20%20%20%20%20%20%7D%0A%20%20%20%20%7D%0A%20%20%20%20println%21%28%22%E6%9C%AA%E5%AE%8C%E6%88%90%20%7Bopen%7D%20%E4%BB%B6%22%29%3B%0A%7D%0A)

```text
未完成 2 件
```

方括號 `[ ]` 把三個值放在同一個陣列裡。這次約定 `true` 代表未完成，`false` 代表已完成，兩者都是 `bool` 型別。`for is_open in rows` 念成「從 rows 一次拿一個值，這一輪叫它 is_open」。`if is_open` 只在值為 `true` 時執行內層大括號。

| 這一輪拿到的值 | 做了什麼 | open |
| --- | --- | --- |
| `true` | 加一 | 1 |
| `false` | 跳過加法 | 1 |
| `true` | 加一 | 2 |

## 3. 從一個小函式讀懂冒號和箭頭

現在把「碰到未完成就算一件」抽出來，單獨寫成可呼叫的函式。

```rust
fn points(is_open: bool) -> usize {
    if is_open { 1 } else { 0 }
}

fn main() {
    let mut open = 0;
    for state in [true, false, true] {
        open += points(state);
    }
    println!("未完成 {open} 件");
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20points%28is_open%3A%20bool%29%20-%3E%20usize%20%7B%0A%20%20%20%20if%20is_open%20%7B%201%20%7D%20else%20%7B%200%20%7D%0A%7D%0A%0Afn%20main%28%29%20%7B%0A%20%20%20%20let%20mut%20open%20%3D%200%3B%0A%20%20%20%20for%20state%20in%20%5Btrue%2C%20false%2C%20true%5D%20%7B%0A%20%20%20%20%20%20%20%20open%20%2B%3D%20points%28state%29%3B%0A%20%20%20%20%7D%0A%20%20%20%20println%21%28%22%E6%9C%AA%E5%AE%8C%E6%88%90%20%7Bopen%7D%20%E4%BB%B6%22%29%3B%0A%7D%0A)

```text
未完成 2 件
```

`is_open: bool` 左邊是參數的名字，冒號右邊是允許的型別。`-> usize` 說函式要交回一個適合表示數量的非負整數。`points(false)` 會走到 `else`，把 `0` 交回給加法。函式中最後一個 `if ... else ...` 沒有分號，所以整個判斷算出的值就是回傳值。加上分號再跑一次，會看到預期 `usize` 卻得到 `()`（沒有要交回的資料）。

自己把中間那個 `false` 改成 `true`。改完先在紙上算一遍，再按 Run，應該會得到 `未完成 3 件`。

[系列目錄](../../series/rust-fundamentals/) · [下一篇 · 同一個「補」字，為什麼 len() 得到 3？](../rust-fundamentals-04-strings-utf8/)
