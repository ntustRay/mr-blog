---
title: "[Guide] Rust 深入淺出｜回傳 &str 時，那段文字能用到什麼時候？"
description: "從 trim 回傳的小段文字開始，用內外兩層大括號看出來源何時消失，再讀懂 lifetime 標註 'a。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 7
tags: ["Rust","Ownership","Type System"]
draft: false
references:
  - title: "Validating References with Lifetimes"
    url: "https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html"
---

假設使用者打了 `"  補上測試  "`，你想把前後空白拿掉。`trim()` 會回傳原文字中間的那一段。問題來了：如果原本持有文字的變數先消失，還能到哪裡讀這一段？

## 1. 先看來源活得夠久的寫法

```rust
fn clean(line: &str) -> &str {
    line.trim()
}

fn main() {
    let input = String::from("  補上測試  ");
    let title = clean(&input);
    println!("[{title}]");
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20clean%28line%3A%20%26str%29%20-%3E%20%26str%20%7B%0A%20%20%20%20line.trim%28%29%0A%7D%0A%0Afn%20main%28%29%20%7B%0A%20%20%20%20let%20input%20%3D%20String%3A%3Afrom%28%22%20%20%E8%A3%9C%E4%B8%8A%E6%B8%AC%E8%A9%A6%20%20%22%29%3B%0A%20%20%20%20let%20title%20%3D%20clean%28%26input%29%3B%0A%20%20%20%20println%21%28%22%5B%7Btitle%7D%5D%22%29%3B%0A%7D%0A)

```text
[補上測試]
```

簽名左側的 `&str` 是借進來的文字，箭頭右邊的 `&str` 是借出去的片段。函式只有一個輸入參考，Rust 可以自動將兩者關聯起來。這裡的 lifetime 描述「這個參考可以在哪段程式範圍內使用」。程式印出 `title` 的時候，`input` 還在。

## 2. 用一對大括號讓來源先結束

```rust
fn main() {
    let title;
    {
        let input = String::from("  補上測試  ");
        title = input.trim();
    }
    println!("{title}");
}
```

[在 Rust Playground 執行（觀察 E0597）](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20title%3B%0A%20%20%20%20%7B%0A%20%20%20%20%20%20%20%20let%20input%20%3D%20String%3A%3Afrom%28%22%20%20%E8%A3%9C%E4%B8%8A%E6%B8%AC%E8%A9%A6%20%20%22%29%3B%0A%20%20%20%20%20%20%20%20title%20%3D%20input.trim%28%29%3B%0A%20%20%20%20%7D%0A%20%20%20%20println%21%28%22%7Btitle%7D%22%29%3B%0A%7D%0A)

`let title;` 先宣告名字，下一步才給值。內層 `{ }` 建立較短的作用範圍。走到內層 `}` 時，`input` 就會被釋放，外面的 `println!` 卻需要從它讀文字。編譯器會在這段程式報 `E0597`。

試兩種修法。第一種把 `println!` 移到內層 `}` 上方，趁來源還在就印。第二種保留列印位置，把賦值改成 `title = input.trim().to_owned();`。在這裡 `to_owned()` 會複製一份由 `title` 自己持有的 `String`，所以離開內層仍能印。

## 3. 第一次讀 `'a`

如果標題是空字串，要改用備用標題。現在回傳的文字可能來自兩處，函式的簽名要寫出這個關係。

```rust
fn choose<'a>(title: &'a str, fallback: &'a str) -> &'a str {
    if title.is_empty() { fallback } else { title }
}

fn main() {
    let backup = String::from("未命名");
    let selected = choose("", &backup);
    println!("{selected}");
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20choose%3C%27a%3E%28title%3A%20%26%27a%20str%2C%20fallback%3A%20%26%27a%20str%29%20-%3E%20%26%27a%20str%20%7B%0A%20%20%20%20if%20title.is_empty%28%29%20%7B%20fallback%20%7D%20else%20%7B%20title%20%7D%0A%7D%0A%0Afn%20main%28%29%20%7B%0A%20%20%20%20let%20backup%20%3D%20String%3A%3Afrom%28%22%E6%9C%AA%E5%91%BD%E5%90%8D%22%29%3B%0A%20%20%20%20let%20selected%20%3D%20choose%28%22%22%2C%20%26backup%29%3B%0A%20%20%20%20println%21%28%22%7Bselected%7D%22%29%3B%0A%7D%0A)

```text
未命名
```

英文單引號加字母 `'a` 是一個 lifetime 名字。`choose<'a>` 在尖括號中宣告它。`&'a str` 的意思仍是借來的文字，現在把可使用的期間取名為 `'a`。兩個輸入和回傳值都標上同一個名字，呼叫者就知道回傳值可在兩份來源都有效的期間使用。標註不會延長變數的生命。

把 `choose("", &backup)` 改成 `choose("驗證 CLI", &backup)`。兩次呼叫的簽名完全相同，`if` 選到的來源不同，輸出的文字也跟著變。

[系列目錄](../../series/rust-fundamentals/) · [下一篇 · 把一件待辦寫成型別，讀懂 enum、struct 和 match](../rust-fundamentals-08-modeling/)
