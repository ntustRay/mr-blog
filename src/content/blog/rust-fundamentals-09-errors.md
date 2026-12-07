---
title: "[Guide] Rust 深入淺出｜用 Result 和 ? 把壞資料的行號留下來"
description: "一步步把 Option 轉成有行號的 Result，讓 CLI 一次指出檔案哪裡寫錯。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 9
tags: ["Rust","Error Handling","CLI"]
draft: false
references:
  - title: "The Rust Book｜Recoverable Errors with Result"
    url: "https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html"
  - title: "標準函式庫｜Result"
    url: "https://doc.rust-lang.org/std/result/"
---

`later|整理筆記` 的問題要能回到檔案裡的位置。`Option::None` 只記錄「沒有對應狀態」，所以 parser 要在還知道行號的地方建立 `Err`。

## 1. 先保留原始行號

以下是成品 parser 的縮小版。先用 `&str` 回傳已驗證的欄位，專心看錯誤怎麼傳出去。把程式貼到 `src/main.rs`，執行 `cargo run --offline`。

```rust title="src/main.rs"
#[derive(Debug)]
struct ParseError {
    line: usize,
    reason: &'static str,
}

fn parse_line(line: &str, number: usize) -> Result<(&str, &str), ParseError> {
    let error = |reason| ParseError { line: number, reason };
    let (status, title) = line
        .split_once('|')
        .ok_or_else(|| error("missing separator"))?;
    let status = status.trim();
    if !matches!(status, "open" | "done") {
        return Err(error("unknown status"));
    }
    let title = title.trim();
    if title.is_empty() {
        return Err(error("empty title"));
    }
    Ok((status, title))
}

fn validate(input: &str) -> Result<usize, ParseError> {
    let mut count = 0;
    for (index, line) in input.lines().enumerate() {
        if line.trim().is_empty() {
            continue;
        }
        parse_line(line, index + 1)?;
        count += 1;
    }
    Ok(count)
}

fn main() {
    match validate("open|補上測試\n\nlater|整理筆記") {
        Ok(count) => println!("valid tasks: {count}"),
        Err(error) => println!("line {}: {}", error.line, error.reason),
    }
    assert_eq!(validate("open|補上測試\ndone|整理筆記").unwrap(), 2);
    assert_eq!(validate("open 補上測試").unwrap_err().reason, "missing separator");
    assert_eq!(validate("open|  ").unwrap_err().reason, "empty title");
}
```

```text
line 3: unknown status
```

`ok_or_else` 將 `Some` 轉成 `Ok`，在 `None` 時執行 closure 建立 `ParseError`。`?` 接著拆開 `Ok`，或讓**目前的函式**提早回傳錯誤。這裡兩層用同一個錯誤型別，行號一路保留下來。不同層用不同錯誤型別時，可以用 `From` 做轉換，或用 `map_err` 加上路徑等資訊。 [The Rust Book｜Recoverable Errors with Result](https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html)

## 2. 改一行，驗證錯誤和成功都走得通

1. 把 `main` 的 `later` 改成 `done`。重跑得到 `valid tasks: 2`。
2. 改成 `later`，再把 `enumerate()` 移到過濾空白行之後，例如先串上 `.filter(|line| !line.trim().is_empty())`。重跑會誤報第 2 行，因為序號改成從過濾後的資料算。改回原順序，才能保留檔案行號。

這裡 `main` 直接印結果，方便驗證 parser。成品讓 binary 處理輸入，用 stderr 印路徑和錯誤，並用非零 exit code 回報給外部程式。

[上一篇 · 用 struct、enum 和 Option 表達待辦](../rust-fundamentals-08-modeling/) · [系列目錄](../../series/rust-fundamentals/) · [下一篇 · 從 Display 到 Trait Bound](../rust-fundamentals-10-traits/)
