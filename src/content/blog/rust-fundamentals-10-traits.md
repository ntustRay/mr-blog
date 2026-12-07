---
title: "[Guide] Rust 深入淺出｜讓自己的型別能用 {} 印出來"
description: "從函式呼叫和方法呼叫的差別開始，逐行讀 impl、trait、&self，以及標準函式庫 Display 的實作。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 10
tags: ["Rust","Type System"]
draft: false
references:
  - title: "Defining Shared Behavior with Traits"
    url: "https://doc.rust-lang.org/book/ch10-02-traits.html"
---

想把 `Status::Open` 印成 `open`。最直接的做法是先替這個型別寫一個方法：拿到某個狀態，問它自己的顯示名稱。

## 1. 先讓 status.label() 回傳文字

```rust
enum Status { Open, Done }

impl Status {
    fn label(&self) -> &str {
        match self {
            Status::Open => "open",
            Status::Done => "done",
        }
    }
}

fn main() {
    let status = Status::Open;
    println!("{}", status.label());
    println!("{}", Status::Done.label());
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=enum%20Status%20%7B%20Open%2C%20Done%20%7D%0A%0Aimpl%20Status%20%7B%0A%20%20%20%20fn%20label%28%26self%29%20-%3E%20%26str%20%7B%0A%20%20%20%20%20%20%20%20match%20self%20%7B%0A%20%20%20%20%20%20%20%20%20%20%20%20Status%3A%3AOpen%20%3D%3E%20%22open%22%2C%0A%20%20%20%20%20%20%20%20%20%20%20%20Status%3A%3ADone%20%3D%3E%20%22done%22%2C%0A%20%20%20%20%20%20%20%20%7D%0A%20%20%20%20%7D%0A%7D%0A%0Afn%20main%28%29%20%7B%0A%20%20%20%20let%20status%20%3D%20Status%3A%3AOpen%3B%0A%20%20%20%20println%21%28%22%7B%7D%22%2C%20status.label%28%29%29%3B%0A%20%20%20%20println%21%28%22%7B%7D%22%2C%20Status%3A%3ADone.label%28%29%29%3B%0A%7D%0A)

```text
open
done
```

`impl Status { ... }` 表示「在這裡替 Status 實作功能」。`&self` 是第一個參數，指向收到這次呼叫的那個值；加 `&` 代表只借來用。`status.label()` 呼叫時，Rust 會把點號左邊的 `status` 借給 `self`。`match self` 就是在看這次拿到哪一個狀態。

## 2. 讓 println! 可以直接接收 Status

標準函式庫已經定義 `Display` 這個 trait，描述型別要如何用 `{}` 顯示。你可以把 trait 想成一份方法規格；實作它的型別要提供規格要求的方法。這次需要寫的方法叫 `fmt`。

```rust
use std::fmt;

enum Status { Open, Done }

impl fmt::Display for Status {
    fn fmt(&self, out: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Status::Open => out.write_str("open"),
            Status::Done => out.write_str("done"),
        }
    }
}

fn main() {
    println!("{}", Status::Open);
    println!("{}", Status::Done);
}
```

[在 Rust Playground 執行](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=use%20std%3A%3Afmt%3B%0A%0Aenum%20Status%20%7B%20Open%2C%20Done%20%7D%0A%0Aimpl%20fmt%3A%3ADisplay%20for%20Status%20%7B%0A%20%20%20%20fn%20fmt%28%26self%2C%20out%3A%20%26mut%20fmt%3A%3AFormatter%3C%27_%3E%29%20-%3E%20fmt%3A%3AResult%20%7B%0A%20%20%20%20%20%20%20%20match%20self%20%7B%0A%20%20%20%20%20%20%20%20%20%20%20%20Status%3A%3AOpen%20%3D%3E%20out.write_str%28%22open%22%29%2C%0A%20%20%20%20%20%20%20%20%20%20%20%20Status%3A%3ADone%20%3D%3E%20out.write_str%28%22done%22%29%2C%0A%20%20%20%20%20%20%20%20%7D%0A%20%20%20%20%7D%0A%7D%0A%0Afn%20main%28%29%20%7B%0A%20%20%20%20println%21%28%22%7B%7D%22%2C%20Status%3A%3AOpen%29%3B%0A%20%20%20%20println%21%28%22%7B%7D%22%2C%20Status%3A%3ADone%29%3B%0A%7D%0A)

```text
open
done
```

簽名是 `Display` 指定的，可以照寫。拆成四段看：

| 那一段 | 這支程式如何用它 |
| --- | --- |
| `use std::fmt;` | 將標準函式庫的格式化模組引進來，後面用短名字 `fmt` |
| `impl fmt::Display for Status` | 替 `Status` 實作 `Display` 所要求的功能 |
| `out: &mut fmt::Formatter<'_>` | 借來一個可以寫入文字的位置，取名 `out`。`'_` 表示這個 lifetime 交給 compiler 推定 |
| `-> fmt::Result` | 寫入可能成功或失敗。每個分支把 `write_str` 的結果直接交回 |

**自己驗證是誰決定畫面的文字。** 把第二個分支的 `"done"` 改成 `"已完成"`。呼叫端仍然是同一個 `println!`，第二行輸出就會改變。

## 3. 在成品之外讀懂一個常見縮寫

如果有函式宣告成 `fn print_value<T: fmt::Display>(value: T)`，先看 `value: T`：型別由呼叫時傳入的值決定。再看尖括號的 `T: fmt::Display`：這個型別必須會用 `{}` 顯示。這一項限制稱作 **trait bound**。在剛才的程式裡加入這個函式，然後把 `main` 裡任一行換成 `print_value(Status::Done);` 試試。

```rust
fn print_value<T: fmt::Display>(value: T) {
    println!("{value}");
}
```

[系列目錄](../../series/rust-fundamentals/) · [下一篇 · 從 for 迴圈走到 filter，一筆一筆追篩選結果](../rust-fundamentals-11-iterators/)
