---
title: "[Guide] Rust 資料處理與效能｜邊讀邊算，上一筆什麼時候可以丟？"
description: "把整批資料改成逐筆累加，追出第一個錯誤的停止點，對照串流與整批版本的記憶體需求。"
pubDate: 2026-12-07
category: "Data & Visualization"
series: rust-data
seriesOrder: 4
tags: ["Rust","CSV","Performance"]
draft: false
references:
  - title: "Rust CSV · Tutorial"
    url: "https://docs.rs/csv/latest/csv/tutorial/"
  - title: "csv · Reader"
    url: "https://docs.rs/csv/latest/csv/struct.Reader.html"
---

檔案裡有一百萬筆事件，畫面最後只需要兩個數字。問自己：算完第 1 筆後，第 100 萬筆的答案還需要保存第 1 筆的訊息嗎？這個計數問題只用得到累積值，可以在讀到下一筆以前放掉上一筆。

## 1. 從整批版改出真的逐筆版

在 `rust-data/src/lib.rs` 的 `match mode` 找 `"stream"` 分支。要練習自己改，可以先將這支分支的內容暫時換成上一篇的 `collect` 與 `for` 兩步，再把它換成下面這段：

```rust
for record in reader.records() {
    let row = record?;
    let is_error = classify(&row)?;
    stats.add(is_error);
}
```

第一個 `?` 處理的是讀 CSV 的錯誤，例如欄位數量不對。第二個處理的是讀得出這一列、但 `level` 內容不符合規則。`&row` 把當前紀錄借給函式，`stats.add` 更新兩個數字後，這一輪就用完 `row`。迴圈進入下一輪前，這筆已經可以釋放。

## 2. 用同一個輸入對答案

```bash
cargo run --quiet -- batch fixtures/events.csv
cargo run --quiet -- stream fixtures/events.csv
cargo test
```

兩個指令都要得到 `rows=4 errors=2`。原始檔中有引號內的逗號，也有跨行訊息。逐筆是由 CSV reader 定義「一筆」；若你自己改用 `str::lines()` 切文字，跨行的 WARN 就會讓筆數出錯。

## 3. 讓兩種錯誤出現在同一個檔案

把以下內容存成 `two-errors.csv`，分別用 batch 與 stream 跑一次。

```csv
level,message
DEBUG,first
ERROR,extra,column
```

stream 讀到第一筆就會進入 `classify`，先報 `unknown level`。batch 在開始分類以前要先收齊所有紀錄，會先發現後面那筆欄位數錯了。**兩者都拒絕壞檔，但第一個回報的錯誤可能不同。** 如果產品承諾「一定要指出最前面有問題的紀錄」，就要把這個順序也加入測試。

逐筆版保留當前紀錄、reader 內部緩衝和加總結果。若單一訊息就大得驚人，該筆紀錄一樣要能放進記憶體。檔案變大時先分清楚，是筆數變多，還是單筆變長。

[下載本系列練習檔（ZIP）](../../downloads/rust-data-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-data)

[上一篇 · 整批讀入](../rust-data-03-batch/) · [系列目錄](../../series/rust-data/) · [下一篇 · 重用緩衝區](../rust-data-05-reuse/)
