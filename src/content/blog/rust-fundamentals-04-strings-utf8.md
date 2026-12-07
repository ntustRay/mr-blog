---
title: "[Guide] Rust 深入淺出｜同一個「補」字，為什麼 len() 得到 3？"
description: "從字面值、String::from 和點號開始讀字串，再用中文觀察 byte 長度與字元數的差別。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 4
tags: ["Rust","Unicode"]
draft: false
references:
  - title: "Storing UTF-8 Encoded Text with Strings"
    url: "https://doc.rust-lang.org/book/ch08-02-strings.html"
---

`"補"` 看起來是一個字。把它交給 Rust，`len()` 卻回傳 `3`。要知道原因，先拆開這行常見寫法：`let title = String::from("補");`。

## 1. 從文字建立可以增長的 String

```rust
fn main() {
    let mut title = String::from("補");
    title.push_str("測試");
    println!("{title}");
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20mut%20title%20%3D%20String%3A%3Afrom%28%22%E8%A3%9C%22%29%3B%0A%20%20%20%20title.push_str%28%22%E6%B8%AC%E8%A9%A6%22%29%3B%0A%20%20%20%20println%21%28%22%7Btitle%7D%22%29%3B%0A%7D%0A)

```text
補測試
```

| 寫法 | 在這行做什麼 |
| --- | --- |
| `"補"` | 程式內寫好的文字，型別是 `&str`，讀作「字串切片的參考」。先把它想成可以讀的一段文字 |
| `String::from("補")` | 到 `String` 這個型別底下找 `from`，建立一份由程式持有、可增長的文字 |
| `title.push_str("測試")` | 點號左邊是目前這份字串，右邊的方法將文字接到末尾 |
| `mut` | 允許上面那個方法修改 `title` |

`::` 在這裡從型別找到功能；`.` 則讓功能作用在已有的值上。末尾的 `()` 表示呼叫；即使沒有參數，像 `title.len()`，圓括號也要寫出來。

## 2. 把 byte 數和字元數印在一起

```rust
fn main() {
    let title = "補A";
    let bytes = title.len();
    let characters = title.chars().count();

    println!("bytes={bytes}");
    println!("chars={characters}");
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20title%20%3D%20%22%E8%A3%9CA%22%3B%0A%20%20%20%20let%20bytes%20%3D%20title.len%28%29%3B%0A%20%20%20%20let%20characters%20%3D%20title.chars%28%29.count%28%29%3B%0A%0A%20%20%20%20println%21%28%22bytes%3D%7Bbytes%7D%22%29%3B%0A%20%20%20%20println%21%28%22chars%3D%7Bcharacters%7D%22%29%3B%0A%7D%0A)

```text
bytes=4
chars=2
```

Rust 字串用 UTF-8 儲存。`補` 用三個 bytes，`A` 用一個。`len()` 量這段資料佔幾個 bytes。`chars().count()` 可以從左往右念成「把文字逐一讀成 Unicode scalar value，再數有幾個」。組合重音或某些 emoji 可能由數個這樣的值組成，因此這個數和人眼看到的字數有時不同。

**換你預測。** 把 `"補A"` 改成 `"補AB"`，結果應該是 `5` 和 `3`。再改成 `"補中"`，兩個數字會是 `6` 和 `2`。之後切待辦欄位時會用分隔符號，這樣遇到中文也不必自己猜 byte 位置。

[系列目錄](../../series/rust-fundamentals/) · [下一篇 · 為什麼多寫一行 let，原本的 title 就不能印了？](../rust-fundamentals-05-ownership/)
