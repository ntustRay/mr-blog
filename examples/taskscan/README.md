# taskscan

《Rust 深入淺出》的範例 CLI。需要 Rust 1.85 以上和對應的系統 linker，使用 Rust 2024 Edition 與標準函式庫。

```sh
cargo run --offline --locked --quiet -- fixtures/tasks.txt open
cargo test --offline --locked
```

`taskscan <file> [open|done]` 讀取 UTF-8 的 `狀態|標題` 檔案。每行以第一個 `|` 分隔，空白行會跳過。篩選只影響列出的資料，統計仍以全檔為準。

檔案或格式錯誤使用 exit code `1`。參數錯誤使用 `2`。

[閱讀系列](https://ntustray.github.io/mr-blog/series/rust-fundamentals/)
