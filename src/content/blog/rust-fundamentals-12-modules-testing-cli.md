---
title: "[Guide] Rust 深入淺出｜用模組和測試交付 CLI"
description: "把待辦 parser 接上讀檔、篩選和 exit code，驗證 library 與實際 CLI 的行為。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 12
tags: ["Rust","Cargo","CLI","Testing"]
draft: false
references:
  - title: "The Rust Book｜Control Scope and Privacy with Modules"
    url: "https://doc.rust-lang.org/book/ch07-02-defining-modules-to-control-scope-and-privacy.html"
  - title: "The Cargo Book｜cargo test"
    url: "https://doc.rust-lang.org/cargo/commands/cargo-test.html"
  - title: "標準函式庫｜args_os"
    url: "https://doc.rust-lang.org/std/env/fn.args_os.html"
---

把 parser 放進 library crate，測試就可以直接丟字串給它。把檔案路徑、stderr 和 exit code 放在 binary crate，再啟動真正的命令來驗證流程。兩邊都維持同一份解析規則。

## 1. 從 Cargo package 的兩個入口接起來

[下載 taskscan](../../downloads/rust-taskscan.zip)，解壓後進入 `taskscan`。想從空資料夾重做，可以先執行 `cargo new taskscan --edition 2024 --vcs none`，再按下表新增或取代檔案，並放入附件的 `fixtures/`。

| 檔案 | 負責的工作 |
| --- | --- |
| [`src/task.rs`](https://github.com/ntustRay/mr-blog/blob/main/examples/taskscan/src/task.rs) | `Task`、`Status`、逐行解析、格式錯誤、parser unit tests |
| [`src/lib.rs`](https://github.com/ntustRay/mr-blog/blob/main/examples/taskscan/src/lib.rs) | Library crate root，載入 `task`，公開 parser 與 `summarize` |
| [`src/main.rs`](https://github.com/ntustRay/mr-blog/blob/main/examples/taskscan/src/main.rs) | Binary crate root，收參數、讀檔、印結果與回傳 exit code |
| [`tests/cli.rs`](https://github.com/ntustRay/mr-blog/blob/main/examples/taskscan/tests/cli.rs) | 使用公開 API，並啟動實際 binary 驗證 CLI |

`mod task;` 宣告 module，讓 compiler 去找 `src/task.rs`。`pub use task::{...};` 從 library crate root 匯出要對外使用的名稱。`main.rs` 的 `use taskscan::{...};` 則將 library 的公開名稱引入 binary crate 的 scope。

## 2. 跑成功和失敗的輸入

```sh
cargo run --offline --locked --quiet -- fixtures/tasks.txt open
```

```text
open | 補上測試
open | 驗證 CLI
Total: 3, open: 2, done: 1
```

`--` 後面的參數會交給 `taskscan`。用 `args_os()` 取得路徑參數，再把 `PathBuf` 傳給 `fs::read_to_string`。`read_to_string` 驗證檔案內容是 UTF-8。得到的 `String` 要留在 `main`，直到所有借用它的 `Task` 處理完。 [標準函式庫｜read_to_string](https://doc.rust-lang.org/std/fs/fn.read_to_string.html)

```sh
cargo run --offline --locked --quiet -- fixtures/invalid.txt
```

第二行含 `later`。這時 stdout 為空，stderr 會顯示 `fixtures/invalid.txt: line 2: expected status 'open' or 'done'`。PowerShell 用 `$LASTEXITCODE` 查看，Bash 或 Zsh 用 `echo $?`，都應看到 `1`。若改用 `fixtures/tasks.txt later`，則會在讀檔前回報參數錯誤，exit code 為 `2`。

## 3. 測 parser，再測啟動它的程式

```sh
cargo test --offline --locked
cargo fmt --all -- --check
cargo clippy --offline --all-targets -- -D warnings
```

若 toolchain 缺 rustfmt 或 Clippy，可先執行 `rustup component add rustfmt clippy`。`cargo test` 負責驗證行為，另兩支命令分別檢查格式和 lint。

| 測試位置 | 斷言 |
| --- | --- |
| `src/task.rs` | 支援 UTF-8 BOM、CRLF、標題裡的 `\|`。空白行保留原始行號，缺分隔符與空標題回報不同錯誤 |
| `tests/cli.rs` 的 library test | 空輸入回傳零筆統計 |
| `tests/cli.rs` 的程序測試 | 正常篩選保留全檔摘要，錯誤資料不留下部分輸出，I/O 與參數錯誤 exit code 不同 |

Cargo 提供 `CARGO_BIN_EXE_taskscan`，讓 `Command::new` 直接啟動編譯好的 binary。這可以把讀檔、傳參數、stderr 和 exit code 放進同一組測試。 [The Cargo Book｜cargo test](https://doc.rust-lang.org/cargo/commands/cargo-test.html)

[上一篇 · 用 Iterator 篩選、轉換和統計](../rust-fundamentals-11-iterators/) · [系列目錄](../../series/rust-fundamentals/) · [下一篇 · 從做完 CLI 到能自己設計 Rust API](../rust-fundamentals-13-summary/)
