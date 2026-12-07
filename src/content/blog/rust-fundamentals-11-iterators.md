---
title: "[Guide] Rust 深入淺出｜用 Iterator 篩選、轉換和統計"
description: "借用同一個 Vec 來顯示篩選結果與計算全檔統計，理解 filter、map 和 collect 在何時運算。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 11
tags: ["Rust","Iterators"]
draft: false
references:
  - title: "The Rust Book｜Processing Items with Iterators"
    url: "https://doc.rust-lang.org/book/ch13-02-iterators.html"
  - title: "標準函式庫｜read_to_string"
    url: "https://doc.rust-lang.org/std/fs/fn.read_to_string.html"
---

`taskscan tasks.txt open` 要只列出 `open` 的資料列，摘要仍統計全檔。原始集合要用兩次，先用 `.iter()` 借用它，就可以分開處理畫面和統計。

## 1. 從同一批資料做兩次走訪

把以下程式貼到 `src/main.rs`，再執行 `cargo run --offline`。這裡先用 tuple 縮短範例，成品會以 `Task` 表達同一筆資料。

```rust title="src/main.rs"
fn main() {
    let tasks = vec![
        ("open", "補上測試"),
        ("done", "整理筆記"),
        ("open", "驗證 CLI"),
    ];

    let titles = tasks
        .iter()
        .filter(|task| task.0 == "open")
        .map(|task| task.1);

    for title in titles {
        println!("open | {title}");
    }

    let total = tasks.len();
    let open = tasks.iter().filter(|task| task.0 == "open").count();
    println!("Total: {total}, open: {open}, done: {}", total - open);

    let done_titles: Vec<&str> = tasks
        .iter()
        .filter(|task| task.0 == "done")
        .map(|task| task.1)
        .collect();
    assert_eq!(done_titles, ["整理筆記"]);
}
```

```text
open | 補上測試
open | 驗證 CLI
Total: 3, open: 2, done: 1
```

`filter` 決定一筆是否通過，`map` 決定下一層收到什麼值。兩個 adapter 都是 lazy。第一條 chain 等 `for` 來拉資料，第二條由 `count()` 走到結尾，第三條則用 `collect()` 把結果放進 `Vec`。逐筆印出時，可以在 `for` 內即時處理。 [The Rust Book｜Iterators](https://doc.rust-lang.org/book/ch13-02-iterators.html)

## 2. 交出 ownership 前先看資料還要不要用

| 寫法 | 產生的 item | 對 `Vec<T>` 的影響 |
| --- | --- | --- |
| `tasks.iter()` | `&T` | 共享借用，之後可以再用 `tasks` |
| `tasks.iter_mut()` | `&mut T` | 獨佔借用，可以逐筆修改 |
| `tasks.into_iter()` | `T` | 消耗 `Vec`，把元素交給下游 |

把第一條 chain 的 `.iter()` 換成 `.into_iter()`。跑 `cargo check --offline`，在 `tasks.len()` 的位置會看見 `E0382`。改回 `.iter()`，兩次走訪就都能讀取原資料。

Iterator 的 lazy 說明 chain 何時做運算。成品先用 `read_to_string` 讀完整個檔案，再建立 `Vec<Task>`，因此要讓完整輸入留在記憶體。這樣能在印出資料列之前先驗證完每一行。

[上一篇 · 從 Display 到 Trait Bound](../rust-fundamentals-10-traits/) · [系列目錄](../../series/rust-fundamentals/) · [下一篇 · 用模組和測試交付 CLI](../rust-fundamentals-12-modules-testing-cli/)
