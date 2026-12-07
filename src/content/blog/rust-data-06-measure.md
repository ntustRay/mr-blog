---
title: "[Guide] Rust 資料處理與效能｜快幾毫秒才算數？自己量四種讀法"
description: "產生固定測資，在 release 模式暖機、交錯執行，核對每次的輸出，讀懂中位數與最高記憶體。"
pubDate: 2026-12-07
category: "Data & Visualization"
series: rust-data
seriesOrder: 6
tags: ["Rust","CSV","Performance"]
draft: false
references:
  - title: "The Rust Performance Book · Benchmarking"
    url: "https://nnethercote.github.io/perf-book/benchmarking.html"
  - title: "The Rust Performance Book · Profiling"
    url: "https://nnethercote.github.io/perf-book/profiling.html"
---

如果在終端按碼表，第一次執行可能連編譯、下載套件都算進去。現在要量的是「已編譯好的程式讀完同一份 CSV 需要多久」。先固定檔案、最佳化模式、輸出與執行次數，每次只換處理方法。

## 1. 建一份別人也能重做的輸入

在 `rust-data` 執行以下指令。需要 Python 3；Windows 原生命令列可將 `python3` 換成 `py -3`。生成器會寫入指定檔名，請用自己的練習目錄。

```bash
python3 generate.py 100000 events-100k.csv
cargo build --release
./target/release/log-count reuse events-100k.csv
```

編號從 0 到 99,999，每逢 10 的倍數便標成 ERROR，所以答案是 `rows=100000 errors=10000`。每筆訊息含逗號，由 CSV writer 加上引號。Windows 的執行檔名為 `log-count.exe`。先用這個答案核對任何新版本，避免把少算的版本誤判為更快。

## 2. 讀一次真正的量測紀錄

在 Bash 或 WSL 執行下面一行。PowerShell 可先設 `$env:RAYON_NUM_THREADS="4"`，再跑 Python。

```bash
RAYON_NUM_THREADS=4 python3 measure.py events-100k.csv --runs 7
```

`measure.py` 先暖機，再用固定亂數種子交錯安排每個模式，每個模式量七次。每次啟動一個新的 CLI，從啟動前計時，到程式讀檔、解析、加總並結束為止，也會逐次比對輸出。這是反覆讀取同檔的條件，作業系統的檔案快取可能已經有資料。

這份教學的 GitHub Actions 跑在 Linux x86‑64、4 個邏輯 CPU、rustc 1.100.1。release 模式，Rayon 設 4 threads，輸入 2,798,905 bytes；以下是各七次的中位數。[查看原始量測紀錄](https://github.com/ntustRay/mr-blog/actions/runs/47739033154/job/146365713903)

| 模式 | 這次的中位數 | 保留哪些資料 |
| --- | ---: | --- |
| batch | 22.14 ms | 全部紀錄 |
| stream | 8.96 ms | 當前紀錄 |
| reuse | 5.64 ms | 可重用的紀錄容器 |
| parallel | 25.58 ms | 全部紀錄，再平行分類 |

<figure>
  <img src="../../images/rust-course/benchmark.webp" width="1200" height="624" alt="四種寫法的七次中位數橫條圖，reuse 5.64 ms、stream 8.96 ms、batch 22.14 ms、parallel 25.58 ms" loading="lazy" decoding="async" />
  <figcaption>每次執行都先核對筆數與錯誤數。橫軸從零開始，單位為毫秒。</figcaption>
</figure>

先看原始七個數字的分布，再看中位數。要是兩個版本的差距比同版本的波動還小，增加檔案大小與重複次數再比較。這次的數字可以重現測法，別把它當作另一台機器的預測。

## 3. 分開問「花多久」和「最多用多少記憶體」

在裝有 GNU time 的 Linux，執行以下兩行。請用有斜線的 `/usr/bin/time`，它和 shell 的 `time` 選項不同。

```bash
/usr/bin/time -v ./target/release/log-count batch events-100k.csv
/usr/bin/time -v ./target/release/log-count reuse events-100k.csv
```

抄下 `Maximum resident set size (kbytes)`。另一輪 Linux CI 把輸入擴到一百萬筆，batch 的最高 RSS 為 183,196 KiB，reuse 為 2,368 KiB；兩次都讀到十萬筆 ERROR。這是單次記憶體觀察，與上面十萬筆的時間表是不同實驗。[查看一百萬筆的 time 輸出](https://github.com/ntustRay/mr-blog/actions/runs/47740898264/job/146371590419)

Maximum resident set size 指這個程序在該次執行觀察到的 RSS 最高值，包含執行環境及配置器，無法直接換算成配置次數。再自己把輸入改成一百萬筆：預期答案是十萬筆 ERROR。表格新增「筆數、檔案 bytes、中位數、最高 RSS」各一欄，用自己的兩組記錄判斷資料變大造成的影響。

[下載本系列練習檔（ZIP）](../../downloads/rust-data-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-data)

[上一篇 · 重用緩衝區](../rust-data-05-reuse/) · [系列目錄](../../series/rust-data/) · [下一篇 · 找出熱點](../rust-data-07-profile/)
