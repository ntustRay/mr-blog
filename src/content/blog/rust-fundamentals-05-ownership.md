---
title: "[Guide] Rust 深入淺出｜為什麼多寫一行 let，原本的 title 就不能印了？"
description: "親手觸發 E0382，沿著兩個變數追蹤同一份 String，決定什麼時候移交、什麼時候複製。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 5
tags: ["Rust","Ownership"]
draft: false
references:
  - title: "What Is Ownership?"
    url: "https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html"
---

先猜這支程式會印幾行。`title` 有一份文字，`staged` 從它取得值，接著各印一次。按 Run 後，連第一行都沒印出來。看看錯誤訊息提到哪個名字。

```rust
fn main() {
    let title = String::from("補上測試");
    let staged = title;
    println!("{staged}");
    println!("{title}");
}
```

[在 Rust Playground 執行（觀察 E0382）](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20title%20%3D%20String%3A%3Afrom%28%22%E8%A3%9C%E4%B8%8A%E6%B8%AC%E8%A9%A6%22%29%3B%0A%20%20%20%20let%20staged%20%3D%20title%3B%0A%20%20%20%20println%21%28%22%7Bstaged%7D%22%29%3B%0A%20%20%20%20println%21%28%22%7Btitle%7D%22%29%3B%0A%7D%0A)

## 1. 沿著等號追那一份文字

| 做完哪一行 | 誰可以使用原來那份 String？ |
| --- | --- |
| `let title = String::from("補上測試");` | `title` |
| `let staged = title;` | `staged` 接手。`title` 已被移出 |
| `println!("{title}");` | 這裡又用到移出後的 `title`，編譯器回報 `E0382` |

這次賦值發生 **move**，也就是 ownership（所有權）交給另一個變數。這個 `String` 包含一塊存文字的記憶體。讓新的持有者接手後，等它用完離開作用範圍，就由它負責釋放。錯誤是在編譯時發現的，整支程式還沒開始執行。

![String 的持有者由 source 轉給 staged；圖中的 source 對應範例的 title。](../../assets/rust-fundamentals/string-move.webp)

**先修最少的一行。** 刪掉 `println!("{title}");`，再按 Run。只留下接手後的那個變數，就能印出 `補上測試`。

## 2. 如果真的要兩份各自修改的標題

```rust
fn main() {
    let title = String::from("補上測試");
    let mut draft = title.clone();
    draft.push_str("（草稿）");
    println!("{title}");
    println!("{draft}");
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20title%20%3D%20String%3A%3Afrom%28%22%E8%A3%9C%E4%B8%8A%E6%B8%AC%E8%A9%A6%22%29%3B%0A%20%20%20%20let%20mut%20draft%20%3D%20title.clone%28%29%3B%0A%20%20%20%20draft.push_str%28%22%EF%BC%88%E8%8D%89%E7%A8%BF%EF%BC%89%22%29%3B%0A%20%20%20%20println%21%28%22%7Btitle%7D%22%29%3B%0A%20%20%20%20println%21%28%22%7Bdraft%7D%22%29%3B%0A%7D%0A)

```text
補上測試
補上測試（草稿）
```

`title.clone()` 另建一份 `String`，連文字一起複製。`push_str` 只改 `draft` 那份。這適合要保存原稿又要編輯副本的情境；字串越長，複製的文字也越多。

## 3. 為什麼數字可以再用？

```rust
fn main() {
    let total = 3;
    let snapshot = total;
    println!("{total} / {snapshot}");
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20total%20%3D%203%3B%0A%20%20%20%20let%20snapshot%20%3D%20total%3B%0A%20%20%20%20println%21%28%22%7Btotal%7D%20%2F%20%7Bsnapshot%7D%22%29%3B%0A%7D%0A)

```text
3 / 3
```

整數實作 `Copy`。賦值時數值可以直接複製，兩個變數之後都能使用。在 `String` 的例子裡，如果第二段程式只需要看標題，還有一個更合適的寫法：讓它暫時借用原稿。下一篇會把借用寫在函式的參數上。

[系列目錄](../../series/rust-fundamentals/) · [下一篇 · 函式只想讀標題，參數前面為什麼加 &？](../rust-fundamentals-06-borrowing/)
