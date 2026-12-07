# Rust 資料處理與效能 · log-count

[從第一篇開始](https://ntustray.github.io/mr-blog/posts/rust-data-01-first/)

需要 Rust stable 與 Python 3。從本目錄執行以下指令。

```bash
cargo test --locked
cargo run --locked --quiet --example first
cargo run --locked --quiet --example import_log -- fixtures/events.log > imported.csv
cargo run --locked --quiet -- reuse imported.csv
cargo build --locked --release
python3 generate.py 100000 events-100k.csv
python3 measure.py events-100k.csv --runs 7
```

小檔答案為 `rows=4 errors=2`，十萬筆為 `rows=100000 errors=10000`。只需測兩種模式可加 `--modes batch reuse`。CLI 對無效標頭、未知等級或欄數不符的紀錄會回傳非零退出碼。完整效能實驗包含輸入、暖機、七次原始時間與機器資訊，數字請連同條件一起閱讀。
