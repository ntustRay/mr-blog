---
title: "[Guide] Rust 深入淺出｜從一份待辦清單認識 Rust"
description: "看懂 taskscan 的輸入、篩選、全檔統計與錯誤契約，再選擇試跑成品或從空資料夾開始。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 1
tags: ["Rust","CLI","Cargo"]
draft: false
references:
  - title: "Rust 1.85 與 Rust 2024"
    url: "https://blog.rust-lang.org/2025/02/20/Rust-1.85.0/"
  - title: "Rust 安裝指南"
    url: "https://rust-lang.org/tools/install/"
---

丟三行待辦清單給 CLI，它要列出兩筆未完成的事。第二行若打成 `later`，就指出第 2 行有錯，讓呼叫端收到失敗的 exit code。這個需求夠小，可以一路寫完，也會碰到 Rust 的核心問題。誰持有讀進來的文字？標題能借用其中一段嗎？哪一層決定錯誤訊息和 exit code？

## 先看成品的輸入和輸出

檔案每行用第一個 `|` 隔開狀態與標題。

```text title="fixtures/tasks.txt"
open|補上測試
done|整理筆記
open|驗證 CLI
```

[下載 taskscan 程式與測資](../../downloads/rust-taskscan.zip)，解壓後需要 Rust 1.85 以上及對應的系統 linker。這個專案用 Rust 2024 Edition 和標準函式庫，toolchain 準備好後可以離線跑。

```sh
cd taskscan
cargo run --offline --locked --quiet -- fixtures/tasks.txt open
```

```text
open | 補上測試
open | 驗證 CLI
Total: 3, open: 2, done: 1
```

| 操作 | CLI 行為 |
| --- | --- |
| 傳入 `open` 或 `done` | 只列出符合的資料，摘要仍統計全檔 |
| 行內有額外的 `\|` | 保留在標題裡 |
| 空白行 | 跳過，發現錯誤仍使用原始行號 |
| 不能讀檔、UTF-8 無效、狀態或標題填錯 | stderr 印出原因，exit code `1` |
| 沒傳路徑、篩選值錯誤或多傳參數 | 印出用法或無效參數，exit code `2` |
| 空檔案 | 正常印出零筆統計 |

## 從同一份文字走到兩種結果

![CLI 讀入檔案，由 parser 驗證文字。成功時篩選及統計，失敗時印路徑與行號。](../../assets/rust-fundamentals/cli-flow.webp)

先做一個接文字、回傳結果的 parser，再讓 CLI 負責讀檔和印訊息。Rust 多了一個值得看清楚的選擇。`Task` 可以把標題複製成自己的 `String`，也可以用 `&str` 指向原本的檔案內容。後者讓每筆標題省下一次複製，但整份檔案內容要保留到最後一筆借出的 `Task` 用完。

後續先用一個獨立的 Cargo project 重做小範例，再把 parser、資料模型、錯誤和測試組回成品。有 TypeScript 或其他程式語言經驗就能開始。

[系列目錄](../../series/rust-fundamentals/) · [下一篇 · 用 Cargo 建立並執行第一支程式](../rust-fundamentals-02-cargo/)
