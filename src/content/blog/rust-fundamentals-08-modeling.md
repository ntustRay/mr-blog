---
title: "[Guide] Rust 深入淺出｜用 struct、enum 和 Option 表達待辦"
description: "把兩種狀態轉為 enum，讓找不到未完成待辦時有清楚的回傳值。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 8
tags: ["Rust","Type System"]
draft: false
references:
  - title: "The Rust Book｜Enums 與 Option"
    url: "https://doc.rust-lang.org/book/ch06-01-defining-an-enum.html"
---

檔案裡的 `open` 和 `done` 先以文字進來。轉成 `Status` 後，程式內就能用兩個 variant 表達有效狀態。找第一筆未完成待辦時，沒有找到也可以用一個型別回報。

## 1. 把欄位變成資料模型

把這段放進練習專案的 `src/main.rs`，執行 `cargo run --offline`。

```rust title="src/main.rs"
#[derive(Debug, PartialEq, Eq)]
enum Status {
    Open,
    Done,
}

impl Status {
    fn from_token(token: &str) -> Option<Self> {
        match token {
            "open" => Some(Self::Open),
            "done" => Some(Self::Done),
            _ => None,
        }
    }
}

struct Task<'a> {
    status: Status,
    title: &'a str,
}

fn first_open_title<'a>(tasks: &[Task<'a>]) -> Option<&'a str> {
    for task in tasks {
        if task.status == Status::Open {
            return Some(task.title);
        }
    }
    None
}

fn main() {
    let title = String::from("補上測試");
    let tasks = [Task { status: Status::Open, title: &title }];
    match first_open_title(&tasks) {
        Some(title) => println!("Next: {title}"),
        None => println!("No open tasks"),
    }

    assert_eq!(Status::from_token("done"), Some(Status::Done));
    assert_eq!(Status::from_token("later"), None);
    assert_eq!(first_open_title(&[]), None);
}
```

```text
Next: 補上測試
```

`struct` 把狀態和標題裝進同一筆資料。`enum` 限制狀態只有兩個 variant。`Task<'a>` 的標題借自外部文字，`first_open_title` 回傳的是那段文字，因此沿用標題的 `'a`。`Task` 的 slice 只需要在搜尋期間保持有效。

## 2. 比較兩個 None

| API | `None` 的意思 | 下一層該做什麼 |
| --- | --- | --- |
| `first_open_title(&tasks)` | 沒有未完成待辦 | 正常顯示 `No open tasks` |
| `Status::from_token("later")` | 沒有對應的有效狀態 | Parser 加上行號，回傳格式錯誤 |

把 `tasks` 裡的 `Status::Open` 改成 `Status::Done`，重跑後應看到 `No open tasks`。`match` 要涵蓋 `Some` 和 `None`。只想處理其中一種時，也能用 `if let Some(title) = first_open_title(&tasks)`。 [The Rust Book｜Enums 與 Option](https://doc.rust-lang.org/book/ch06-01-defining-an-enum.html)

[上一篇 · Lifetime 怎麼決定函式能回傳哪個參考](../rust-fundamentals-07-lifetimes/) · [系列目錄](../../series/rust-fundamentals/) · [下一篇 · 用 Result 和 ? 把壞資料的行號留下來](../rust-fundamentals-09-errors/)
