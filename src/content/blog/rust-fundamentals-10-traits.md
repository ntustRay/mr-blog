---
title: "[Guide] Rust 深入淺出｜從 Display 到 Trait Bound"
description: "為狀態定義顯示格式，讓同一個泛型函式能接受符合 Display 的型別。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 10
tags: ["Rust","Type System"]
draft: false
references:
  - title: "The Rust Book｜Defining Shared Behavior with Traits"
    url: "https://doc.rust-lang.org/book/ch10-02-traits.html"
  - title: "標準函式庫｜Display"
    url: "https://doc.rust-lang.org/std/fmt/trait.Display.html"
---

內部用 `Status::Open` 表示尚未完成。要讓 CLI 印成 `open`，可以替 `Status` 實作 `Display`。其他型別只要也能用 `{}` 格式化，同一個泛型函式就能處理。

## 1. 讓 Status 支援 `{}`

把下面的程式貼進 `src/main.rs`，執行 `cargo run --offline`。

```rust title="src/main.rs"
use std::fmt;

#[derive(Debug)]
enum Status {
    Open,
    Done,
}

impl fmt::Display for Status {
    fn fmt(&self, output: &mut fmt::Formatter<'_>) -> fmt::Result {
        let text = match self {
            Self::Open => "open",
            Self::Done => "done",
        };
        output.write_str(text)
    }
}

fn labeled<T: fmt::Display>(label: &str, value: T) -> String {
    format!("{label}: {value}")
}

fn main() {
    println!("{}", labeled("status", Status::Open));
    println!("{}", labeled("total", 3_usize));
    println!("debug={:?}, display={}", Status::Done, Status::Done);
}
```

```text
status: open
total: 3
debug=Done, display=done
```

`Display` 定義了一種型別可實作的行為。`T: fmt::Display` 把這個要求寫進 `labeled` 的 signature，compiler 才知道 `{value}` 能格式化。這裡 `Status` 和 `usize` 都符合。

單一參數也可以寫成 `fn labeled(label: &str, value: impl fmt::Display) -> String`。若需要讓兩個參數共用同個型別，則能用命名的 `T` 表達這個關係。直接在 `println!` 裡傳 `Status` 就能印到終端，`labeled` 則會建立一份 `String` 交給後續程式。

## 2. 讓 compiler 分辨 Debug 和 Display

先將第一行 `use std::fmt;`、`labeled` 和 `impl fmt::Display...` 移除，再用下方的 `main` 取代原本的版本。保留 `Status` 上的 `#[derive(Debug)]`。

```rust title="替換 main"
fn main() {
    println!("{:?}", Status::Open);
    println!("{}", Status::Done);
}
```

跑 `cargo check --offline`，第二個 `println!` 會得到 `E0277`，指出 `Status` 缺 `Display`。還原實作後可以重新印出 `Done` 和 `done`。成品也替 `ParseError` 實作 `Display`，讓錯誤內部保留行號與類別，印出時再組成訊息。 [標準函式庫｜Display](https://doc.rust-lang.org/std/fmt/trait.Display.html)

[上一篇 · 用 Result 和 ? 把壞資料的行號留下來](../rust-fundamentals-09-errors/) · [系列目錄](../../series/rust-fundamentals/) · [下一篇 · 用 Iterator 篩選、轉換和統計](../rust-fundamentals-11-iterators/)
