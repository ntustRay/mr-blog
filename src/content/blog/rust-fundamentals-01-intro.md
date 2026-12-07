---
title: "[Guide] Rust 深入淺出｜先讀懂三行 Rust，讓螢幕印出一件待辦"
description: "在瀏覽器執行第一支 Rust 程式。看懂 fn、main、括號、大括號、驚嘆號和分號，再自己加上第二行輸出。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 1
tags: ["Rust","CLI","Cargo"]
draft: false
references:
  - title: "Hello, World!"
    url: "https://doc.rust-lang.org/book/ch01-02-hello-world.html"
---

先讓螢幕印出「補上測試」。這個練習只需要瀏覽器。點下面的「在 Rust Playground 執行」，程式碼會出現在編輯器裡；按上方的 **Run**，到輸出區找那四個字。

```rust
fn main() {
    println!("補上測試");
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20println%21%28%22%E8%A3%9C%E4%B8%8A%E6%B8%AC%E8%A9%A6%22%29%3B%0A%7D%0A)

```text
補上測試
```

## 第一行要怎麼念？

把 `fn main() {` 念成「定義一個叫 main 的函式，從這裡開始寫它要做的事」。函式就是一段有名字、可以執行的程式。如果你寫過 JavaScript，可以先把 `fn` 對到 `function`。Rust 執行這支程式時會從 `main` 開始。

| 眼睛看到 | 這裡怎麼讀 |
| --- | --- |
| `fn` | 接下來要定義函式 |
| `main` | 函式的名字。這支程式從這個名字找到入口 |
| `()` | 圓括號裡放函式接收的參數。這裡留空，所以沒有參數 |
| `{` 和最後一行的 `}` | 兩個大括號夾住這個函式的內容 |

## 第二行真的印了哪些字？

在 `println!("補上測試");` 裡，雙引號標出文字的頭尾。`println!` 會把引號裡的文字印出來，然後換行。名字後的 `!` 告訴 Rust 這裡用的是 macro；目前只要認得 `println!` 這個寫法就能繼續。括號包住要交給它的東西，末尾的 `;` 讓這一行成為一個獨立敘述。畫面上只會出現 `補上測試`。

**現在自己加一行。** 在最後的 `}` 上方按 Enter，輸入 `println!("整理筆記");`，再按 Run。先猜兩筆待辦會出現在同一行，還是分成兩行。

```text
補上測試
整理筆記
```

若輸出區是一段紅字，先對照新加的那一行。程式裡的括號、引號和分號都要輸入半形字元；雙引號裡的中文可以照常寫。

整個系列最後會把這兩筆待辦改成從文字檔讀取，做出一支能列出未完成項目的 `taskscan`。你現在已經做完其中最小的一步，讓 Rust 照順序把兩件事印出來。

[系列目錄](../../series/rust-fundamentals/) · [下一篇 · 把程式放進自己的電腦，用 let 替文字取名字](../rust-fundamentals-02-cargo/)
