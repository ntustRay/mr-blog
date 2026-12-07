# Rust Web 前後端 · 筆記本

[從第一篇開始](https://ntustray.github.io/mr-blog/posts/rust-web-01-first/)

先安裝目前 stable Rust。以下是 macOS、Linux 與 Windows WSL 的終端指令。第一次編譯需要網路。後端只在本機 3000 接受連線。

1. 在 `server` 執行 `cargo run --locked --example hello`，開 `http://127.0.0.1:3000/health` 看 ready。Ctrl+C 停止後再執行下一支程式。
2. 在 `server` 執行 `cargo run --locked --example echo`，以 POST 送 JSON 到 `/echo`。
3. 在 `server` 執行 `cargo test --locked` 和 `cargo run --locked`。後端把筆記寫入啟動目錄的 `notes.db`。
4. 安裝 `rustup target add wasm32-unknown-unknown`、`cargo install --locked trunk`。另開一個終端，在 `client` 執行 `trunk serve`，開 `http://127.0.0.1:8080`。
5. 輸入一筆標題並按新增，重新整理後應仍在清單。空白標題由後端回覆 400。只有練習本機功能，無帳號和跨使用者隔離。

第六篇先用 `client/stages/form.rs` 取代 `client/src/main.rs` 做單純的草稿輸入框。先備份原檔，第七篇換回。下載包中的 `client/src/main.rs` 是完整連線版。
