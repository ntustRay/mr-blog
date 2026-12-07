---
title: "[Guide] Rust 資料處理與效能｜四筆事件裡有幾個 ERROR？先用手算"
description: "先預測四筆資料的答案，在瀏覽器改一個條件看輸出，再把同一個問題交給本機 CLI。"
pubDate: 2026-12-07
category: "Data & Visualization"
series: rust-data
seriesOrder: 1
tags: ["Rust","CSV","Performance"]
draft: false
references:
  - title: "Rust Book · Installation"
    url: "https://doc.rust-lang.org/book/ch01-01-installation.html"
  - title: "Rust CSV · Tutorial"
    url: "https://docs.rs/csv/latest/csv/tutorial/"
---

小檔案只有四筆：INFO、ERROR、WARN、ERROR。先手算，四筆裡有兩筆錯誤。這個答案會一路用到比效能的那一篇，因為少讀一筆的程式就算比較快，也不能替換原本的做法。

```rust
fn main() {
    let mut errors = 0;
    for level in ["INFO", "ERROR", "WARN", "ERROR"] {
        if level == "ERROR" { errors += 1; }
    }
    println!("errors={errors}");
}
```

[開啟 Rust Playground，按 Run 看輸出](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20mut%20errors%20%3D%200%3B%0A%20%20%20%20for%20level%20in%20%5B%22INFO%22%2C%20%22ERROR%22%2C%20%22WARN%22%2C%20%22ERROR%22%5D%20%7B%0A%20%20%20%20%20%20%20%20if%20level%20%3D%3D%20%22ERROR%22%20%7B%20errors%20%2B%3D%201%3B%20%7D%0A%20%20%20%20%7D%0A%20%20%20%20println%21%28%22errors%3D%7Berrors%7D%22%29%3B%0A%7D%0A)

按 Run，預期是 `errors=2`。`fn main()` 是起點，大括號包住一段程式。`let mut errors = 0` 取一個名字存 0，`mut` 允許後面改值。`for level in [...]` 每次拿一個值，暫時叫它 `level`。`if` 只在比較成立時執行大括號裡的那一行，`+= 1` 就是加一。`println!` 印出最後的計數。

**改一行。** 把判斷裡的 `"ERROR"` 換成 `"WARN"`，先猜會剩多少。若看到 `errors=1`，你已經改對條件，也發現標籤 `errors` 得一起改才不會誤導人。

## 從終端讀同一份資料

1. [下載本系列練習檔（ZIP）](../../downloads/rust-data-lab.zip)。解壓後切到 `rust-data`，裡面有 `Cargo.toml`、`fixtures` 和 `src`。依 [Rust 官方步驟](https://doc.rust-lang.org/book/ch01-01-installation.html) 裝 stable，重新開終端確認 `rustc -V` 與 `cargo -V` 都有版本號。完全沒讀過 Rust 可以先看 [先讀懂三行 Rust](../rust-fundamentals-01-intro/)。
2. 在這個目錄執行 `cargo run --example first`，得到 `errors=2`。`--example` 會選到 `examples/first.rs`。第一次 Cargo 需要連網下載套件。
3. 再執行 `cargo run -- batch fixtures/events.csv`。`--` 前面是 Cargo 的參數，後面的兩個參數才交給本系列的 `log-count`。結果應該是 `rows=4 errors=2`。

打開 `fixtures/events.csv`，注意 `WARN` 那筆的訊息跨了兩個實體文字行。CSV 的引號把它們包成同一個欄位，所以正確答案仍是四筆。後面的章節都會同時檢查總筆數與錯誤筆數。

系列最後用四種寫法回答同一個問題。`batch` 先收齊所有紀錄，`stream` 拿到一筆就加總，`reuse` 連裝資料的容器也重複使用，`parallel` 則將已讀入的紀錄交給多個執行緒。先把小檔的答案固定下來，再看哪個版本值得花時間量。

[系列目錄](../../series/rust-data/) · [下一篇 · 轉換 log](../rust-data-02-log/)
