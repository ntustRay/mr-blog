---
title: "[Guide] Rust 資料處理與效能｜多開四條執行緒，什麼情況才划算？"
description: "先分組加總，再用 Rayon 合併各組結果。用同一份測資驗收四個版本，依時間與記憶體選實作。"
pubDate: 2026-12-07
category: "Data & Visualization"
series: rust-data
seriesOrder: 8
tags: ["Rust","CSV","Performance"]
draft: false
references:
  - title: "Rayon · ParallelIterator"
    url: "https://docs.rs/rayon/latest/rayon/iter/trait.ParallelIterator.html"
  - title: "The Rust Performance Book · Benchmarking"
    url: "https://nnethercote.github.io/perf-book/benchmarking.html"
---

已經有四筆資料時，把前兩筆交給一個人、後兩筆交給另一個人，各自數出一個 ERROR，最後相加仍是 2。平行加總有這個特性；但讀檔、辨認引號內的換行、準備工作清單都要時間。

## 1. 讀懂哪些工作真的有平行

`rust-data/src/lib.rs` 的 `parallel` 和 `batch` 一樣，先用 CSV reader 把合法紀錄收進 `Vec`。再看這一段：

```rust
stats.errors = records.par_iter().map(|r| classify(r).map(u64::from))
    .try_reduce(|| 0, |a, b| Ok(a + b))?;
stats.rows = records.len() as u64;
```

`par_iter()` 借用已經切好的紀錄，讓 Rayon 可把不同範圍交給不同 worker。第一個 `map` 對每筆執行分類；內層 `map(u64::from)` 只把成功的 `true/false` 轉成 1/0，錯誤保留。`try_reduce` 讓每組從 0 開始，把部分答案相加；有錯誤時回傳錯誤。這個版本沒有把原始檔隨意切成四等分，因為分界可能落在帶引號的跨行欄位中。若有多筆非法資料，平行 worker 先回報哪筆也不適合當成產品承諾。

## 2. 只改 worker 數量，再改策略

在 `rust-data` 用上一章的 `profile.csv`，或重新 `python3 generate.py 1000000 profile.csv`。先 `cargo build --release`，再從 Bash 執行：

```bash
RAYON_NUM_THREADS=1 python3 measure.py profile.csv --modes batch parallel
RAYON_NUM_THREADS=4 python3 measure.py profile.csv --modes batch parallel
RAYON_NUM_THREADS=4 python3 measure.py profile.csv --modes stream reuse
```

每次都應是 `rows=1000000 errors=100000`。第一組與第二組比較的是同一套平行實作改 worker 數；第三組換資料保留策略。先比同一個變因。十萬筆的 [CI 紀錄](https://github.com/ntustRay/mr-blog/actions/runs/47739033154/job/146365713903) 裡，做一次字串分類的工作很輕，4 workers 的 parallel 中位數仍高於 batch。若未來每筆還要做昂貴的計算，可保留相同測資與驗收邏輯，重新量那個新問題。

## 3. 把速度和正確性一起交付

執行 `cargo test`。再把 `fixtures/events.csv` 複製成 `bad-level.csv`，將最後一筆的 `ERROR` 改成 `DEBUG`。依序用 `batch`、`stream`、`reuse`、`parallel` 執行，都應失敗且不印成功總計。回到正常檔案，四種模式都要通過。

如果只要兩個計數、檔案可能放不進記憶體，從 reuse 或 stream 開始。若要排序、回頭看每筆內容，保留整批才有相應用途。需要平行處理又受記憶體限制時，可以另做固定大小的批次，每批獨立平行計算後再合併；記得把批次邊界放在 parser 已經辨認的紀錄之間。這是下一個要測的版本，本系列交付的 parallel 會保留整份紀錄。

[下載本系列練習檔（ZIP）](../../downloads/rust-data-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-data)

[上一篇 · 找出熱點](../rust-data-07-profile/) · [系列目錄](../../series/rust-data/)
