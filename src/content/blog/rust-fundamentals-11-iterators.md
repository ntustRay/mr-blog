---
title: "[Guide] Rust 深入淺出｜從 for 迴圈走到 filter，一筆一筆追篩選結果"
description: "先用 for 印出未完成待辦，再把判斷搬進 closure，對照 filter、map 和 count 各自會留下什麼。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 11
tags: ["Rust","Iterators"]
draft: false
references:
  - title: "Processing a Series of Items with Iterators"
    url: "https://doc.rust-lang.org/book/ch13-02-iterators.html"
---

現在要從三行待辦裡只印 `open`。先用熟悉的 `for` 和 `if` 寫一次，確認要留下哪兩行，再把同一個判斷移到 `filter`。

## 1. 用 for 看每一行怎麼走

```rust
fn main() {
    let input = "open|補測試\ndone|寫筆記\nopen|驗證 CLI";
    for line in input.lines() {
        if line.starts_with("open|") {
            println!("{line}");
        }
    }
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20input%20%3D%20%22open%7C%E8%A3%9C%E6%B8%AC%E8%A9%A6%5Cndone%7C%E5%AF%AB%E7%AD%86%E8%A8%98%5Cnopen%7C%E9%A9%97%E8%AD%89%20CLI%22%3B%0A%20%20%20%20for%20line%20in%20input.lines%28%29%20%7B%0A%20%20%20%20%20%20%20%20if%20line.starts_with%28%22open%7C%22%29%20%7B%0A%20%20%20%20%20%20%20%20%20%20%20%20println%21%28%22%7Bline%7D%22%29%3B%0A%20%20%20%20%20%20%20%20%7D%0A%20%20%20%20%7D%0A%7D%0A)

```text
open|補測試
open|驗證 CLI
```

`\n` 寫在字串裡代表換行。`input.lines()` 讓 `for` 逐行取得文字。`starts_with("open|")` 回答「這一行是不是從指定前綴開始」，其結果是 `bool`。這裡先假設資料已經通過上一章的格式檢查。

## 2. 把那個 if 條件交給 filter

```rust
fn main() {
    let input = "open|補測試\ndone|寫筆記\nopen|驗證 CLI";
    let selected = input.lines().filter(|line| line.starts_with("open|"));

    for line in selected {
        println!("{line}");
    }
    println!("全部 {} 筆", input.lines().count());
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20input%20%3D%20%22open%7C%E8%A3%9C%E6%B8%AC%E8%A9%A6%5Cndone%7C%E5%AF%AB%E7%AD%86%E8%A8%98%5Cnopen%7C%E9%A9%97%E8%AD%89%20CLI%22%3B%0A%20%20%20%20let%20selected%20%3D%20input.lines%28%29.filter%28%7Cline%7C%20line.starts_with%28%22open%7C%22%29%29%3B%0A%0A%20%20%20%20for%20line%20in%20selected%20%7B%0A%20%20%20%20%20%20%20%20println%21%28%22%7Bline%7D%22%29%3B%0A%20%20%20%20%7D%0A%20%20%20%20println%21%28%22%E5%85%A8%E9%83%A8%20%7B%7D%20%E7%AD%86%22%2C%20input.lines%28%29.count%28%29%29%3B%0A%7D%0A)

```text
open|補測試
open|驗證 CLI
全部 3 筆
```

`|line| line.starts_with("open|")` 是一個小函式，Rust 稱為 **closure**。前面兩條直線夾住參數名 `line`，右邊的 expression 算出這筆要不要留下。這裡同一個符號有兩個位置：引號外的 `|line|` 屬於 Rust 語法，引號內的 `"open|"` 是要尋找的文字。

`filter` 記下篩選規則，等 `for` 取下一筆時才一行行檢查，這稱為 lazy evaluation。`for` 會用掉這一次的 iterator。要統計原始資料時再呼叫一次 `input.lines()`，就會從頭走訪，連 `done` 那筆也算進去。

## 3. 把通過的資料換成另一個值

```rust
fn main() {
    let input = "open|補測試\ndone|寫筆記\nopen|驗證 CLI";
    let titles = input.lines()
        .filter(|line| line.starts_with("open|"))
        .map(|line| line.trim_start_matches("open|"));

    for title in titles {
        println!("{title}");
    }
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20input%20%3D%20%22open%7C%E8%A3%9C%E6%B8%AC%E8%A9%A6%5Cndone%7C%E5%AF%AB%E7%AD%86%E8%A8%98%5Cnopen%7C%E9%A9%97%E8%AD%89%20CLI%22%3B%0A%20%20%20%20let%20titles%20%3D%20input.lines%28%29%0A%20%20%20%20%20%20%20%20.filter%28%7Cline%7C%20line.starts_with%28%22open%7C%22%29%29%0A%20%20%20%20%20%20%20%20.map%28%7Cline%7C%20line.trim_start_matches%28%22open%7C%22%29%29%3B%0A%0A%20%20%20%20for%20title%20in%20titles%20%7B%0A%20%20%20%20%20%20%20%20println%21%28%22%7Btitle%7D%22%29%3B%0A%20%20%20%20%7D%0A%7D%0A)

```text
補測試
驗證 CLI
```

`filter` 決定「留哪一筆」，`map` 決定「下游收到什麼」。在這組測資裡，`trim_start_matches` 移去開頭的狀態，產生標題。這個方法會反覆移除開頭吻合的文字；若標題本身也以 `open|` 開頭，應只移除一次。把 `.map(...)` 改成 `.map(|line| line.strip_prefix("open|").unwrap_or(line))`，再將第一筆改成 `"open|open|補測試"`。現在第一行應保留 `open|補測試`。`strip_prefix` 只取掉一次，`unwrap_or(line)` 表示若沒有該前綴就取原本那行。

[系列目錄](../../series/rust-fundamentals/) · [下一篇 · 把 main.rs 拆成兩個入口，寫下第一個測試](../rust-fundamentals-12-modules-testing-cli/)
