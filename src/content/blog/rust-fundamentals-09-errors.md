---
title: "[Guide] Rust 深入淺出｜從 open|補測試 取出標題，失敗時用 Result 說原因"
description: "用 split_once 拆一行文字，從 Some、None 改成 Ok、Err，再把親手寫過的錯誤傳遞縮成問號。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 9
tags: ["Rust","Error Handling","CLI"]
draft: false
references:
  - title: "Recoverable Errors with Result"
    url: "https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html"
---

檔案裡有一行 `open|補測試`，你只想取出右邊的標題。如果使用者漏打中間那一條直線，函式要能講出原因。先看切文字那一步實際回傳什麼。

## 1. 拆開 Some 裡的兩個值

```rust
fn main() {
    let line = "open|補測試";
    match line.split_once('|') {
        Some((status, title)) => println!("{status} → {title}"),
        None => println!("少了分隔符號"),
    }
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20line%20%3D%20%22open%7C%E8%A3%9C%E6%B8%AC%E8%A9%A6%22%3B%0A%20%20%20%20match%20line.split_once%28%27%7C%27%29%20%7B%0A%20%20%20%20%20%20%20%20Some%28%28status%2C%20title%29%29%20%3D%3E%20println%21%28%22%7Bstatus%7D%20%E2%86%92%20%7Btitle%7D%22%29%2C%0A%20%20%20%20%20%20%20%20None%20%3D%3E%20println%21%28%22%E5%B0%91%E4%BA%86%E5%88%86%E9%9A%94%E7%AC%A6%E8%99%9F%22%29%2C%0A%20%20%20%20%7D%0A%7D%0A)

```text
open → 補測試
```

`'|'` 用單引號寫一個字元。`split_once` 找到第一個分隔符後，回傳 `Some(("open", "補測試"))`。內層圓括號把兩個值組成一對，Rust 稱為 **tuple**。`Some((status, title))` 看起來有兩層括號，因為要先打開 `Some`，再把裡面那一對拆出來。把 `line` 改成 `"open補測試"`，就會走到 `None`。

## 2. 讓呼叫者決定怎麼顯示錯誤

```rust
fn title_of(line: &str) -> Result<&str, &str> {
    match line.split_once('|') {
        Some((_, title)) => Ok(title.trim()),
        None => Err("少了分隔符號"),
    }
}

fn main() {
    match title_of("open 補測試") {
        Ok(title) => println!("標題是 {title}"),
        Err(reason) => println!("第 1 行：{reason}"),
    }
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20title_of%28line%3A%20%26str%29%20-%3E%20Result%3C%26str%2C%20%26str%3E%20%7B%0A%20%20%20%20match%20line.split_once%28%27%7C%27%29%20%7B%0A%20%20%20%20%20%20%20%20Some%28%28_%2C%20title%29%29%20%3D%3E%20Ok%28title.trim%28%29%29%2C%0A%20%20%20%20%20%20%20%20None%20%3D%3E%20Err%28%22%E5%B0%91%E4%BA%86%E5%88%86%E9%9A%94%E7%AC%A6%E8%99%9F%22%29%2C%0A%20%20%20%20%7D%0A%7D%0A%0Afn%20main%28%29%20%7B%0A%20%20%20%20match%20title_of%28%22open%20%E8%A3%9C%E6%B8%AC%E8%A9%A6%22%29%20%7B%0A%20%20%20%20%20%20%20%20Ok%28title%29%20%3D%3E%20println%21%28%22%E6%A8%99%E9%A1%8C%E6%98%AF%20%7Btitle%7D%22%29%2C%0A%20%20%20%20%20%20%20%20Err%28reason%29%20%3D%3E%20println%21%28%22%E7%AC%AC%201%20%E8%A1%8C%EF%BC%9A%7Breason%7D%22%29%2C%0A%20%20%20%20%7D%0A%7D%0A)

```text
第 1 行：少了分隔符號
```

`Result<T, E>` 的兩個位置依序是成功值的型別、錯誤值的型別。這次兩個位置剛好都是 `&str`，用名字區分就很清楚：`Ok(title)` 裝標題，`Err(reason)` 裝原因。`Some((_, title))` 略過前半段的狀態，只取標題。`title_of` 找得到問題的原因，呼叫它的地方才知道這是第幾行。

## 3. 先手寫提早回傳，再把它縮成問號

現在要多檢查「標題不能空白」。下面是完整程式，可以直接跑。

```rust
fn title_of(line: &str) -> Result<&str, &str> {
    let parts = line.split_once('|').ok_or("少了分隔符號");
    let (_, title) = match parts {
        Ok(pair) => pair,
        Err(reason) => return Err(reason),
    };
    let title = title.trim();
    if title.is_empty() {
        return Err("標題是空的");
    }
    Ok(title)
}

fn main() {
    for line in ["open|補測試", "open|  ", "open 補測試"] {
        match title_of(line) {
            Ok(title) => println!("OK {title}"),
            Err(reason) => println!("ERR {reason}"),
        }
    }
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20title_of%28line%3A%20%26str%29%20-%3E%20Result%3C%26str%2C%20%26str%3E%20%7B%0A%20%20%20%20let%20parts%20%3D%20line.split_once%28%27%7C%27%29.ok_or%28%22%E5%B0%91%E4%BA%86%E5%88%86%E9%9A%94%E7%AC%A6%E8%99%9F%22%29%3B%0A%20%20%20%20let%20%28_%2C%20title%29%20%3D%20match%20parts%20%7B%0A%20%20%20%20%20%20%20%20Ok%28pair%29%20%3D%3E%20pair%2C%0A%20%20%20%20%20%20%20%20Err%28reason%29%20%3D%3E%20return%20Err%28reason%29%2C%0A%20%20%20%20%7D%3B%0A%20%20%20%20let%20title%20%3D%20title.trim%28%29%3B%0A%20%20%20%20if%20title.is_empty%28%29%20%7B%0A%20%20%20%20%20%20%20%20return%20Err%28%22%E6%A8%99%E9%A1%8C%E6%98%AF%E7%A9%BA%E7%9A%84%22%29%3B%0A%20%20%20%20%7D%0A%20%20%20%20Ok%28title%29%0A%7D%0A%0Afn%20main%28%29%20%7B%0A%20%20%20%20for%20line%20in%20%5B%22open%7C%E8%A3%9C%E6%B8%AC%E8%A9%A6%22%2C%20%22open%7C%20%20%22%2C%20%22open%20%E8%A3%9C%E6%B8%AC%E8%A9%A6%22%5D%20%7B%0A%20%20%20%20%20%20%20%20match%20title_of%28line%29%20%7B%0A%20%20%20%20%20%20%20%20%20%20%20%20Ok%28title%29%20%3D%3E%20println%21%28%22OK%20%7Btitle%7D%22%29%2C%0A%20%20%20%20%20%20%20%20%20%20%20%20Err%28reason%29%20%3D%3E%20println%21%28%22ERR%20%7Breason%7D%22%29%2C%0A%20%20%20%20%20%20%20%20%7D%0A%20%20%20%20%7D%0A%7D%0A)

```text
OK 補測試
ERR 標題是空的
ERR 少了分隔符號
```

`ok_or("少了分隔符號")` 把 `Some(pair)` 變成 `Ok(pair)`，把 `None` 變成寫著原因的 `Err`。`return` 會立刻離開當前函式。這裡 `match parts` 的工作只有兩件：成功就拿到那一對值，失敗就把錯誤交回去。

**只改這一處。** 從 `let (_, title) = match parts {` 到對應的 `};`，整段換成 `let (_, title) = parts?;`。再按 Run，三行輸出應完全相同。以後看到 `?`，就先把它讀回剛才那兩個分支。

[系列目錄](../../series/rust-fundamentals/) · [下一篇 · 讓自己的型別能用 {} 印出來](../rust-fundamentals-10-traits/)
