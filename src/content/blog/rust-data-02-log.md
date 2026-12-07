---
title: "[Guide] Rust 資料處理與效能｜一個逗號怎麼把 log 變成三欄？"
description: "把 tab 分隔的 log 轉成 CSV，觀察引號如何保住訊息裡的逗號，並找出缺少分隔符號的行。"
pubDate: 2026-12-07
category: "Data & Visualization"
series: rust-data
seriesOrder: 2
tags: ["Rust","CSV","Performance"]
draft: false
references:
  - title: "Rust CSV · Tutorial"
    url: "https://docs.rs/csv/latest/csv/tutorial/"
  - title: "Rust std · BufRead"
    url: "https://doc.rust-lang.org/std/io/trait.BufRead.html"
---

一行 log 寫的是 `ERROR`、一個 Tab、再加 `disk, full`。想把它交給 CSV 工具時，若直接把 Tab 改成逗號，就會得到 `ERROR,disk, full`。讀回來變成三欄，原本明明只有兩欄。

## 1. 看輸入，讓 writer 處理引號

開 `rust-data/fixtures/events.log`。每行左邊是等級，右邊是完整訊息，中間是一個真正的 Tab。在 `rust-data` 的 Linux、macOS、WSL 或 Git Bash 終端輸入：

```bash
cargo run --quiet --example import_log -- fixtures/events.log > imported.csv
cat imported.csv
cargo run --quiet -- reuse imported.csv
```

第二筆應該是 `ERROR,"disk, full"`。最後得到 `rows=4 errors=2`。`>` 把程式輸出寫入你指定的檔案，重跑會覆寫 `imported.csv`。這是新產出的練習檔，原始 log 還在。

## 2. 哪裡要拆欄位，哪裡要保留原文？

開 `examples/import_log.rs`。`BufReader` 包住檔案，每次提供一行。這裡的 log 格式明確規定一筆一行，所以可以用 `lines()`。反過來，已經寫好的 CSV 可以讓一個帶引號的訊息跨行，讀它時要交給 CSV parser。

```rust
let (level, message) = line.split_once('\t')
    .ok_or_else(|| format!("line {} needs a tab", i + 1))?;
output.write_record([level, message])?;
```

`'\t'` 表示單一 Tab 字元。`split_once` 只拆第一個，右半段即使再出現 Tab 也保留下來。`(level, message)` 是兩個值，`let (...)` 把它們各自命名。如果拆不到兩段，`ok_or_else` 會產生帶行號的錯誤，`?` 讓程式在這裡停下。`write_record` 知道輸入的是兩欄，會依內容補引號與跳脫字元。

## 3. 做一筆以空格分隔的壞資料

複製 `fixtures/events.log` 成 `broken.log`，只把第 2 行的 Tab 改成普通空格，再執行：

```bash
cargo run --quiet --example import_log -- broken.log
```

會得到含 `line 2 needs a tab` 的錯誤。若你同時用 `>` 把失敗那次輸出導向檔案，裡面可能只寫了前半段。要自動接下一步時，可用 `cargo run --quiet --example import_log -- fixtures/events.log > imported.csv && cargo run --quiet -- batch imported.csv`；前一個程序成功退出，後一個才開始讀。

[下載本系列練習檔（ZIP）](../../downloads/rust-data-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-data)

[上一篇 · 可手算的答案](../rust-data-01-first/) · [系列目錄](../../series/rust-data/) · [下一篇 · 整批讀入](../rust-data-03-batch/)
