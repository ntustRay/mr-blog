---
title: "[Guide] Rust 深入淺出｜把一件待辦寫成型別，讀懂 enum、struct 和 match"
description: "先用 enum 表達兩種狀態，再把狀態和標題放進 struct，最後用 Option 處理沒看過的輸入。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 8
tags: ["Rust","Type System"]
draft: false
references:
  - title: "Defining and Instantiating Structs"
    url: "https://doc.rust-lang.org/book/ch05-01-defining-structs.html"
  - title: "The match Control Flow Construct"
    url: "https://doc.rust-lang.org/book/ch06-02-match.html"
---

一件待辦有「狀態」和「標題」。狀態只允許兩個值，標題卻可以是任何文字。先把這兩個規則分別寫進 Rust。

## 1. 用 enum 列出狀態，用 struct 把欄位組成一筆

```rust
enum Status {
    Open,
    Done,
}

struct Task {
    status: Status,
    title: String,
}

fn main() {
    let task = Task {
        status: Status::Open,
        title: String::from("補上測試"),
    };

    match task.status {
        Status::Open => println!("待辦：{}", task.title),
        Status::Done => println!("完成：{}", task.title),
    }
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=enum%20Status%20%7B%0A%20%20%20%20Open%2C%0A%20%20%20%20Done%2C%0A%7D%0A%0Astruct%20Task%20%7B%0A%20%20%20%20status%3A%20Status%2C%0A%20%20%20%20title%3A%20String%2C%0A%7D%0A%0Afn%20main%28%29%20%7B%0A%20%20%20%20let%20task%20%3D%20Task%20%7B%0A%20%20%20%20%20%20%20%20status%3A%20Status%3A%3AOpen%2C%0A%20%20%20%20%20%20%20%20title%3A%20String%3A%3Afrom%28%22%E8%A3%9C%E4%B8%8A%E6%B8%AC%E8%A9%A6%22%29%2C%0A%20%20%20%20%7D%3B%0A%0A%20%20%20%20match%20task.status%20%7B%0A%20%20%20%20%20%20%20%20Status%3A%3AOpen%20%3D%3E%20println%21%28%22%E5%BE%85%E8%BE%A6%EF%BC%9A%7B%7D%22%2C%20task.title%29%2C%0A%20%20%20%20%20%20%20%20Status%3A%3ADone%20%3D%3E%20println%21%28%22%E5%AE%8C%E6%88%90%EF%BC%9A%7B%7D%22%2C%20task.title%29%2C%0A%20%20%20%20%7D%0A%7D%0A)

```text
待辦：補上測試
```

`enum Status` 宣告型別的名字，大括號內的 `Open`、`Done` 是可選的成員。`Status::Open` 就是從 `Status` 裡選 `Open`。`struct Task` 宣告一筆資料有哪些欄位。注意冒號出現了兩次：

| 位置 | 讀法 |
| --- | --- |
| 宣告裡的 `title: String` | title 這個欄位要放什麼型別 |
| 建立資料時的 `title: String::from("補上測試")` | 這一筆的 title 實際放什麼值 |
| `task.title` | 從這一筆資料讀出 title 欄位 |

`match task.status` 逐一比對狀態。每一個 `=>` 左邊是要比對的樣子，右邊是符合時執行的程式。`println!("待辦：{}", task.title)` 的 `{}` 留一個位置，逗號後面的值填進去。把建立待辦時的 `Status::Open` 改成 `Status::Done`，驗收畫面應變成 `完成：補上測試`。如果看到某個成員暫時沒用到的 warning，程式仍可執行。

## 2. 使用者輸入了第三種拼法怎麼辦？

```rust
enum Status { Open, Done }

fn read_status(word: &str) -> Option<Status> {
    match word {
        "open" => Some(Status::Open),
        "done" => Some(Status::Done),
        _ => None,
    }
}

fn main() {
    match read_status("later") {
        Some(_) => println!("認得這個狀態"),
        None => println!("請輸入 open 或 done"),
    }
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=enum%20Status%20%7B%20Open%2C%20Done%20%7D%0A%0Afn%20read_status%28word%3A%20%26str%29%20-%3E%20Option%3CStatus%3E%20%7B%0A%20%20%20%20match%20word%20%7B%0A%20%20%20%20%20%20%20%20%22open%22%20%3D%3E%20Some%28Status%3A%3AOpen%29%2C%0A%20%20%20%20%20%20%20%20%22done%22%20%3D%3E%20Some%28Status%3A%3ADone%29%2C%0A%20%20%20%20%20%20%20%20_%20%3D%3E%20None%2C%0A%20%20%20%20%7D%0A%7D%0A%0Afn%20main%28%29%20%7B%0A%20%20%20%20match%20read_status%28%22later%22%29%20%7B%0A%20%20%20%20%20%20%20%20Some%28_%29%20%3D%3E%20println%21%28%22%E8%AA%8D%E5%BE%97%E9%80%99%E5%80%8B%E7%8B%80%E6%85%8B%22%29%2C%0A%20%20%20%20%20%20%20%20None%20%3D%3E%20println%21%28%22%E8%AB%8B%E8%BC%B8%E5%85%A5%20open%20%E6%88%96%20done%22%29%2C%0A%20%20%20%20%7D%0A%7D%0A)

```text
請輸入 open 或 done
```

`Option<Status>` 念成「可能有一個 Status」。尖括號裡的型別說明有值時裝什麼；`Some(...)` 裝著值，`None` 表示沒有。單獨的 `_` 在比對時代表任何值；寫在最後就接住前面都沒配到的情況。`Some(_)` 則表示「只需要知道有值，這次用不到裡面裝的狀態」。

試著傳入 `"done"` 和 `"DONE"`。前者進入 `Some`，後者進入 `None`，因為這裡寫的是完全比對。

[系列目錄](../../series/rust-fundamentals/) · [下一篇 · 從 open|補測試 取出標題，失敗時用 Result 說原因](../rust-fundamentals-09-errors/)
