# Rust UI／App · Queue Inspector

[從第一篇開始](https://ntustray.github.io/mr-blog/posts/rust-desktop-01-first/)

在自己的桌面工作階段操作。安裝 Rust stable，Tauri 再準備 Node.js 22.12 以上與[平台相依套件](https://v2.tauri.app/start/prerequisites/)。

| 目錄 | 指令 | 可查核的結果 |
| --- | --- | --- |
| `core` | `cargo test --locked` | 空行、CRLF 與錯誤行號的測試通過 |
| `core` | `cargo run --locked --example channel` | Result: Ok(2) |
| `native` | `cargo run --locked --example button` | Counter 視窗可累計點擊 |
| `native` | `cargo run --locked` | Count 顯示 Open: 2，未知狀態顯示行號 |
| `shell` | `npm ci`，再 `npm run tauri dev` | 桌面視窗的 React 按鈕呼叫 Rust |
| `shell` | `npm run tauri build -- --no-bundle` | 在 src-tauri/target/release 取得目前平台的執行檔 |

`core`、`native` 與 `shell` 保持原本的相對位置。兩個介面使用相同 Rust 函式，完整應用程式內建的合法狀態為 open、done。第六篇的 closed 是讀者自行加入的練習。
