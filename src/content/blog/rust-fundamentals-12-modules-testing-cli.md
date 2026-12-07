---
title: "[Guide] Rust 深入淺出｜把 main.rs 拆成兩個入口，寫下第一個測試"
description: "親手建立一個小型 library 與 binary，將計數搬進 module，再故意讓 assert_eq! 失敗一次。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 12
tags: ["Rust","Cargo","CLI","Testing"]
draft: false
references:
  - title: "Defining Modules"
    url: "https://doc.rust-lang.org/book/ch07-02-defining-modules-to-control-scope-and-privacy.html"
  - title: "How to Write Tests"
    url: "https://doc.rust-lang.org/book/ch11-01-writing-tests.html"
---

前面每個練習都塞在 `src/main.rs`。這次把「計算待辦數量」搬到另一個檔案，讓 CLI 和測試共用它。每搬一步就跑一次，你會看到哪一行負責找到哪個檔案。

## 1. 在同一個 package 建立 library 和 binary

在終端進入放練習專案的上一層。如果還在 `rust-taskscan-lab`，先執行 `cd ..`。接著建立這一章專用的小專案：

```sh
cargo new count-lab --edition 2024 --vcs none
cd count-lab
```

**新增 `src/lib.rs`。** Cargo 看到這個檔名就會建立 library，讓其他程式可以使用裡面的功能。`pub` 表示這個函式對外公開。

```rust title="src/lib.rs"
pub fn count_open(input: &str) -> usize {
    input.lines().filter(|line| line.starts_with("open|")).count()
}
```

**取代 `src/main.rs`。** 這是 binary 的入口。`use count_lab::count_open;` 從同一份 package 的 library 引入剛剛寫的函式。Package 名稱 `count-lab` 裡的連字號在 Rust 的 crate 名稱中寫成底線 `count_lab`。

```rust title="src/main.rs"
use count_lab::count_open;

fn main() {
    let input = "open|補測試\ndone|寫筆記";
    println!("未完成 {} 件", count_open(input));
}
```

執行 `cargo run --offline --quiet`，應該印出 `未完成 1 件`。若看到 `unresolved import`，先核對 package 名稱及 `src/lib.rs` 的位置，再確認函式前面有 `pub`。

## 2. 再拆一個 module，讓入口專心決定公開什麼

1. 把剛剛 `src/lib.rs` 裡整個 `pub fn count_open ...` 剪下，原封不動放進新檔案 `src/count.rs`。
2. 將 `src/lib.rs` 改成下面兩行。再跑一次 `cargo run --offline --quiet`，應該仍印出 `未完成 1 件`。

```rust title="src/lib.rs"
mod count;
pub use count::count_open;
```

`mod count;` 宣告一個叫 `count` 的 module，compiler 會在這裡找到 `src/count.rs`。`pub use` 把裡面的 `count_open` 從 library 入口再公開一次。因此原來的 `main.rs` 可以照樣使用 `count_lab::count_open`。

## 3. 寫一個測試，親眼看它失敗再修好

和 `src` 同一層建立 `tests` 資料夾，新增 `tests/count.rs`：

```rust title="tests/count.rs"
use count_lab::count_open;

#[test]
fn counts_only_open_rows() {
    let actual = count_open("open|補測試\ndone|寫筆記");
    assert_eq!(actual, 2);
}
```

`#[test]` 是放在函式上方的標記，讓 `cargo test` 自動找到它。`assert_eq!(actual, 2)` 要求左右兩個值相等。這個 `2` 是刻意寫錯的預期值。

執行 `cargo test --offline`。在 `counts_only_open_rows` 下應看到左邊實際值 `1`，右邊預期值 `2`。將 `2` 改為 `1` 後再跑，這個測試應顯示 `ok`。這樣你已經從外部測到 library 的公開行為，而 `main` 可以繼續專心處理畫面輸出。

[系列目錄](../../series/rust-fundamentals/) · [下一篇 · 讀完一支真的 CLI，替 taskscan 加一條輸入規則](../rust-fundamentals-13-summary/)
