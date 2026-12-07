---
title: "[Guide] Rust 資料處理與效能｜還是逐筆讀，為什麼要反覆用同一個容器？"
description: "用 read_record 填同一個 StringRecord，追一次長短資料交替，確認借出的欄位能用到什麼時候。"
pubDate: 2026-12-07
category: "Data & Visualization"
series: rust-data
seriesOrder: 5
tags: ["Rust","CSV","Performance"]
draft: false
references:
  - title: "csv · StringRecord"
    url: "https://docs.rs/csv/latest/csv/struct.StringRecord.html"
  - title: "csv · Reader"
    url: "https://docs.rs/csv/latest/csv/struct.Reader.html"
---

上一版已經把一百萬筆縮成一次處理一筆。現在再問一個小問題：每次讀下一筆時，裝欄位用的容器能不能留下來？CSV 的 `read_record` 允許呼叫端準備一個空的 `StringRecord`，讓 reader 不斷把下一筆填進去。

## 1. 先不碰 parser，看懂「留下容量」

```rust
fn main() {
    let mut text = String::from("error message");
    let before = text.capacity();
    text.clear();
    text.push_str("ok");
    println!("{} / {}", text, text.capacity() == before);
}
```

[開啟 Rust Playground，按 Run 看輸出](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=fn%20main%28%29%20%7B%0A%20%20%20%20let%20mut%20text%20%3D%20String%3A%3Afrom%28%22error%20message%22%29%3B%0A%20%20%20%20let%20before%20%3D%20text.capacity%28%29%3B%0A%20%20%20%20text.clear%28%29%3B%0A%20%20%20%20text.push_str%28%22ok%22%29%3B%0A%20%20%20%20println%21%28%22%7B%7D%20%2F%20%7B%7D%22%2C%20text%2C%20text.capacity%28%29%20%3D%3D%20before%29%3B%0A%7D%0A)

預期印出 `ok / true`。`clear()` 把文字長度清成 0，原本分配的容量仍在；`"ok"` 放得下，就可以重用那塊空間。若換上更長的字串，容量仍可能增長。這裡用 `String` 觀察概念，正式 CSV 程式用的容器還要記住每個欄位的位置。

## 2. 在既有緩衝區讀下一筆

打開 `rust-data/src/lib.rs` 的 `"reuse"` 分支。第一行一定要放在迴圈外面，才能讓下一輪繼續使用同一個容器。

```rust
let mut record = StringRecord::new();
while reader.read_record(&mut record)? {
    stats.add(classify(&record)?);
}
```

`&mut record` 可以念成「暫時讓 reader 改寫這個容器」。`read_record` 的成功結果是布林值，`true` 代表已填入一筆，`false` 代表檔案讀完。讀取失敗會走最右邊的 `?`。`classify(&record)` 只需讀內容，這時交給它的是一般借用。

若從 `record.get(1)` 取出一段 `&str`，它指向的仍是這一筆的資料。要帶一個範例訊息到迴圈外面，得在當下複製需要的那個欄位，例如 `first_message = Some(message.to_owned())`。如果只是累加計數，就讓借用在這一輪結束。

## 3. 換一筆比前一筆長的資料

把 `fixtures/events.csv` 複製成 `lengths.csv`，在末尾依序新增 `INFO,a`、`ERROR,一段明顯更長的訊息`、`INFO,b`。在 `rust-data` 執行：

```bash
cargo run --quiet -- stream lengths.csv
cargo run --quiet -- reuse lengths.csv
```

兩者都應是 `rows=7 errors=3`。長紀錄可能讓內部空間擴大，後面的短紀錄仍可重用它。要證明少花了多少時間，再用下一篇相同輸入與編譯條件去量；單看這七筆的輸出，只能驗證答案。

[下載本系列練習檔（ZIP）](../../downloads/rust-data-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-data)

[上一篇 · 逐筆讀取](../rust-data-04-stream/) · [系列目錄](../../series/rust-data/) · [下一篇 · 設計 benchmark](../rust-data-06-measure/)
