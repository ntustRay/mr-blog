---
title: "[Guide] Rust 資料處理與效能｜先收下每一筆，建立能核對的基準"
description: "讀懂 Vec、問號和 collect，檢查跨行欄位、空檔頭及未知等級，為後續版本留下共同答案。"
pubDate: 2026-12-07
category: "Data & Visualization"
series: rust-data
seriesOrder: 3
tags: ["Rust","CSV","Performance"]
draft: false
references:
  - title: "Rust CSV · Tutorial"
    url: "https://docs.rs/csv/latest/csv/tutorial/"
  - title: "Rust Book · Recoverable errors with Result"
    url: "https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html"
---

要比較「整批讀入」和「讀一筆算一筆」，先寫出一份好懂的答案。整批版會先把每筆 CSV 都放進 `Vec`，等所有紀錄讀完，再遍歷一次。好處是可以回頭看任一筆，代價是它們同時留在記憶體。

## 1. 讀懂先收齊、再計數的兩步

在 `rust-data` 執行 `cargo run --quiet -- batch fixtures/events.csv`。開 `src/lib.rs` 搜尋 `"batch" | "parallel"`。這是 batch 分支主要做的事：

```rust
let records = reader.records().collect::<Result<Vec<_>, _>>()?;
for record in &records {
    stats.add(classify(record)?);
}
```

`reader.records()` 會陸續產出「讀到一筆」或「讀取錯誤」。`collect` 把它們收起來。`Vec<_>` 是可增長的順序容器，底線讓編譯器按上下文決定元素型別；`Result<Vec<_>, _>` 表示任一筆讀取出錯，就回傳錯誤。最右端的 `?` 把那個錯誤往外送。`&records` 借整份清單來讀，原來的容器仍持有資料。

`classify` 判斷這筆是否為 ERROR。`stats.add` 對每筆的 `rows` 加一，對 ERROR 的 `errors` 再加一。要是遇到標題列 `level,message`，CSV reader 預設把第一筆當欄名；程式也會先比對這兩個欄名和順序。

## 2. 自己造三份測資

用編輯器把下列三種內容分別另存為 UTF-8，再把執行指令最後的路徑改成新檔名。

| 檔案 | 內容 | 預期 |
| --- | --- | --- |
| `empty.csv` | 只有一行 `level,message` | `rows=0 errors=0` |
| `one.csv` | 標頭再加一行 `ERROR,"disk, full"` | `rows=1 errors=1` |
| `bad.csv` | 標頭再加一行 `DEBUG,start` | 錯誤訊息包含 `unknown level`，不印總計 |

完全沒有內容的零位元組檔缺少標頭，也會被拒絕。這和第一種「欄位合法，但尚無資料」是兩種不同輸入。

## 3. 把能手算的答案留在測試裡

在 `src/lib.rs` 的 `mod tests` 加一段：

```rust
#[test]
fn two_successful_events() {
    let csv = "level,message\nINFO,a\nWARN,b\n";
    let actual = summarize(csv.as_bytes(), "batch").unwrap();
    assert_eq!(actual, Stats { rows: 2, errors: 0 });
}
```

執行 `cargo test two_successful_events`，再故意把預期的 `errors` 改成 1，閱讀左右兩個值，最後改回 0。`as_bytes()` 借用字串裡的位元組；`summarize` 接受任何能讀出位元組的來源，所以測試不必先建檔案。

[下載本系列練習檔（ZIP）](../../downloads/rust-data-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-data)

[上一篇 · 轉換 log](../rust-data-02-log/) · [系列目錄](../../series/rust-data/) · [下一篇 · 逐筆讀取](../rust-data-04-stream/)
