---
title: "[Guide] Rust 資料處理與效能｜時間花在哪一層？讀第一張 Rust 火焰圖"
description: "替 release 保留函式資訊，對同一支 CLI 取樣，從一條寬堆疊提出能用下一輪量測驗證的假設。"
pubDate: 2026-12-07
category: "Data & Visualization"
series: rust-data
seriesOrder: 7
tags: ["Rust","CSV","Performance"]
draft: false
references:
  - title: "flamegraph-rs · Install and usage"
    url: "https://github.com/flamegraph-rs/flamegraph"
  - title: "The Rust Performance Book · Profiling"
    url: "https://nnethercote.github.io/perf-book/profiling.html"
---

上篇可以說 reuse 在那份測資用時較短，還不能由碼表判斷 CPU 究竟在解析 CSV、配置新物件，還是在分類 ERROR。要看程式忙的當下正在呼叫哪些函式，做一次 CPU 取樣。

## 1. 讓一輪工作長到取得足夠樣本

在 `rust-data` 執行 `python3 generate.py 1000000 profile.csv`。答案應是 `rows=1000000 errors=100000`。開 `Cargo.toml`，確認 release 區段有：

```toml
[profile.release]
debug = 1
```

這樣仍然跑最佳化程式，同時保留部分除錯資訊，讓取樣工具有機會把位址指回函式。最佳化會將部分函式內聯，圖上不一定保留與原始碼完全相同的層級。

以下以有取樣權限的 Linux 和可用的 `perf` 為例。執行 `perf --version` 確認工具存在，再裝 `cargo install --locked flamegraph`。不同作業系統的取樣後端與權限請見 [cargo-flamegraph 說明](https://github.com/flamegraph-rs/flamegraph)。若環境禁止效能計數器，仍可做上一章的 benchmark，單純的時間無法指出熱點。

## 2. 對同一份輸入畫兩張圖

```bash
cargo flamegraph --output batch.svg --bin log-count -- batch profile.csv
cargo flamegraph --output reuse.svg --bin log-count -- reuse profile.csv
```

`--bin log-count` 指定入口，最後一道 `--` 後面是要交給 CLI 的參數。兩次都應印出相同的總計；用瀏覽器開產生的 SVG。圖裡一個方塊代表一個被取樣到的函式，上一層方塊是它呼叫的工作。寬度反映有多少樣本包含該堆疊。橫向位置依堆疊排列，不能用來推算哪一筆資料先執行。

## 3. 拿實際的圖練一次

如果今天的電腦不能取樣，也能用下載包裡的 `profiles/batch.svg` 和 `profiles/reuse.svg` 做這個練習。直接用瀏覽器開檔，點一個方塊會放大該堆疊，按 **Reset Zoom** 回到全圖。這兩張來自同一個 Linux runner，對同一份一百萬筆測資各跑一次。batch 收到 170 個取樣點，reuse 有 45 個，兩者都算出十萬筆 ERROR。[查看取樣紀錄](https://github.com/ntustRay/mr-blog/actions/runs/47740898264/job/146371590419)

<figure>
  <img src="../../images/rust-course/batch-profile.webp" width="1200" height="502" alt="整批處理一百萬筆事件的實際 CPU 火焰圖，底部到頂部逐層顯示呼叫堆疊" loading="lazy" decoding="async" />
  <figcaption>batch 的實際取樣。圖上的函式名較長時，開啟練習檔中的 SVG，把滑鼠停在方塊上看完整名稱。</figcaption>
</figure>

用圖中的 Search 搜尋 `read_record`。在 reuse 圖中可以找到 csv_core 解析紀錄的一段寬堆疊；再回到 batch 圖搜尋 `malloc`，會看到配置記憶體也占了一部分。這兩張圖各只有一次執行，窄小函式的排名容易受樣本數影響。先把它當成決定下一個實驗的線索。

## 4. 寫下一個可以被推翻的猜測

在 batch 圖中用搜尋功能找 `csv`、`alloc` 或 `log_count`。選一塊明顯較寬的堆疊，記它的函式名與上、下一層。打開 reuse 圖再找一次。如果 batch 圖顯示一群與配置有關的寬堆疊，reuse 圖相應比例變小，這個現象支持「重複建立紀錄有成本」。兩次取樣的總時長不同，各自圖中的百分比不能直接相減當作省下的毫秒。

如果主要寬度出現在解析，分類只剩一條很窄的堆疊，下一章把分類拆給四個執行緒時，就該先預測：能夠平行化的部分可能很小。若圖只剩寥寥幾個樣本，先增大資料量，重新產生圖再下判斷。

[下載本系列練習檔（ZIP）](../../downloads/rust-data-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-data)

[上一篇 · 設計 benchmark](../rust-data-06-measure/) · [系列目錄](../../series/rust-data/) · [下一篇 · 平行與驗收](../rust-data-08-parallel/)
