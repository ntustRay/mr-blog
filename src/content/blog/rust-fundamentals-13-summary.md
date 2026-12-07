---
title: "[Guide] Rust 深入淺出｜從做完 CLI 到能自己設計 Rust API"
description: "重跑成品後加入 blocked 狀態，檢查 ownership、錯誤契約、統計與回歸測試怎麼一起改。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 13
tags: ["Rust","Ownership","Testing"]
draft: false
---

`taskscan` 現在會讀 UTF-8 檔案、驗證每一筆、篩選狀態，再把錯誤連同行號印到 stderr。要確認自己能獨立做下一個功能，可以加一種 `blocked` 狀態。這會碰到模型、parser、統計和測試，輸入和輸出都能在本機驗收。

## 先重跑成品

[下載範例和測資](../../downloads/rust-taskscan.zip)，從解壓縮後的 `taskscan` 目錄執行。

```sh
cargo test --offline --locked
cargo run --offline --locked --quiet -- fixtures/tasks.txt open
```

看見兩筆未完成待辦和 `Total: 3, open: 2, done: 1`。再餵入 `fixtures/invalid.txt`，確認 stdout 是空的，stderr 有 `line 2`。

| 設計問題 | taskscan 的選擇 | 什麼情況會調整 |
| --- | --- | --- |
| 誰持有標題？ | `main` 持有 `String`，`Task<'a>` 借用 `&'a str` | 若待辦要比原始輸入活得更久，例如放進 App state，讓每筆 `Task` 擁有自己的 `String` |
| 找不到和解析失敗怎麼處理？ | 狀態字串先得到 `Option`，parser 在知道行號的地方轉成 `Result` | 若要回報多筆錯誤，就要收集診斷，並定義 CLI 是否允許顯示部分結果 |
| 何時印資料？ | 整檔解析成功後才印，失敗時不留下部分資料 | 檔案大到放不進記憶體時，評估串流、兩次掃描或暫存輸出 |

## 練習新增 `blocked`

1. **先定驗收。** 複製 `fixtures/tasks.txt` 為 `fixtures/blocked.txt`，最後加上 `blocked|等待審查`。使用 `blocked` 篩選時只印這一行，統計仍有四筆。
2. **把狀態放進 enum。** 在 `Status` 加上 `Blocked`，跑 `cargo check --offline`。補上 `Display` 的分支、`from_token`、未知狀態訊息與 CLI 的參數提示。
3. **更新計數。** 原本的 `done = total - open` 仰賴只有兩個狀態。新增 `Counts::blocked`，用迴圈和 `match` 明確計算三種數字，再更新輸出。
4. **補回歸。** 改好現有的摘要與空檔斷言，新增 `blocked` 篩選測試。跑 `cargo test --offline`，再確認 `later` 仍會回報錯誤。

```sh
cargo run --offline --quiet -- fixtures/blocked.txt blocked
```

```text
blocked | 等待審查
Total: 4, open: 2, done: 1, blocked: 1
```

到了 Web 服務，輸入會多出 HTTP 和資料庫錯誤。到了桌面 App，狀態要能跨事件保存。資料量變大時，則要重新決定讀取和輸出時機。現在這份 parser 和測試可以作為三種延伸的起點。

[上一篇 · 用模組和測試交付 CLI](../rust-fundamentals-12-modules-testing-cli/) · [系列目錄](../../series/rust-fundamentals/)
