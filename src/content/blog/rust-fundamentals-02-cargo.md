---
title: "[Guide] Rust 深入淺出｜用 Cargo 建立並執行第一支程式"
description: "從空資料夾建立 Cargo package，確認型別檢查、linking 和執行都能成功。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 2
tags: ["Rust","Cargo","CLI"]
draft: false
references:
  - title: "The Rust Book｜Hello, Cargo!"
    url: "https://doc.rust-lang.org/book/ch01-03-hello-cargo.html"
  - title: "Rust 安裝指南"
    url: "https://rust-lang.org/tools/install/"
---

先讓 `cargo run` 印出 `Taskscan ready`。確認 toolchain 和 linker 都能用，後面碰到 compiler error 時才能分辨環境和程式碼的問題。

## 1. 確認 Rust 和 Cargo

```sh
rustc --version
cargo --version
```

本系列使用 Rust 2024 Edition，至少需要 Rust 1.85。使用 Windows MSVC toolchain 時，依 [Rust 安裝指引](https://rust-lang.org/tools/install/) 準備 Visual Studio C++ build tools。WSL 要在 Linux 端準備 toolchain 和 linker。若 `cargo check` 成功而 `cargo run` 找不到 `link.exe` 或 `cc`，先補齊對應環境的 linker。

## 2. 建立練習目錄

```sh
cargo new rust-taskscan-lab --edition 2024 --vcs none
cd rust-taskscan-lab
```

後續小範例都可以貼進這個 package 的 `src/main.rs`。想保留練習進度，可以先備份目前的檔案。

| 路徑 | 用途 |
| --- | --- |
| `Cargo.toml` | Package 名稱、版本、edition、相依設定 |
| `src/main.rs` | Binary crate 的入口，`main` 從這裡執行 |
| `Cargo.lock` | Cargo 產生的依賴解析結果 |
| `target/` | Cargo 預設放編譯產物的目錄 |

把 `src/main.rs` 換成以下內容。

```rust title="src/main.rs"
fn main() {
    println!("Taskscan ready");
}
```

## 3. 先檢查，再執行

```sh
cargo check --offline
cargo run --offline
cargo build --offline --release
```

`cargo check` 適合快速找型別錯誤。`cargo run` 會完成 binary 編譯與 linking，再執行產物，stdout 應出現 `Taskscan ready`。`cargo build --release` 產生的檔案預設放在 `target/release/`，Windows 版本帶 `.exe`。

試著把 `println!` 的 `!` 拿掉，再跑一次 `cargo check --offline`。診斷會指出你用函式呼叫的語法呼叫 macro。還原後重跑，確認能靠診斷找到該修的那一行。

[上一篇 · 從一份待辦清單認識 Rust](../rust-fundamentals-01-intro/) · [系列目錄](../../series/rust-fundamentals/) · [下一篇 · 先用型別和控制流程算出待辦數](../rust-fundamentals-03-types-control-flow/)
