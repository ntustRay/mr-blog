---
title: "[Guide] Rust UI／App｜用同一組輸入驗收兩個桌面程式"
description: "替共用函式新增一個合法狀態，用兩個視窗與測試核對結果，再產出目前桌面系統能執行的檔案。"
pubDate: 2026-12-07
category: "Frontend"
series: rust-desktop
seriesOrder: 6
tags: ["Rust","egui","Tauri"]
draft: false
references:
  - title: "Tauri · Distribute"
    url: "https://v2.tauri.app/distribute/"
  - title: "Tauri · Prerequisites"
    url: "https://v2.tauri.app/start/prerequisites/"
---

現在桌上有兩個能處理同一份輸入的程式。替產品加一條小需求：「closed 也算完成」。用這個改動檢驗，共用核心是不是兩邊真的在用，以及交給別人的程式要怎麼啟動。

## 1. 先規定新行為，再改一行

在 `rust-desktop/core/src/lib.rs` 的 `mod tests` 內新增：

```rust
#[test]
fn closed_is_finished() {
    assert_eq!(count_open("open\nclosed\nopen"), Ok(2));
}
```

在 `core` 跑 `cargo test`，第一次應該看到 `unknown status 'closed'`。再把 `match` 的 `"" | "done" => {}` 改成 `"" | "done" | "closed" => {}`。測試轉綠。`closed` 走到空的大括號，計數自然維持原值。

## 2. 用同一份文字走過兩個視窗

1. 在 `native` 執行 `cargo run`。在 `shell` 執行 `npm run tauri dev`。若已經開著舊程式，先關掉再重跑，確保連結的是剛改過的核心。
2. 兩邊各貼三行 `open`、`closed`、`open`，按計算。兩者都應顯示 `Open: 2`。
3. 把中間一行改成 `wait`，兩邊都應指出第 2 行。egui 的按鈕在計算後恢復，React 的錯誤訊息會透過 `catch` 顯示。
4. 同步更新 `native/src/main.rs` 的操作提示，讓使用者知道 `closed` 也可輸入。將新的合法值加進 `shell/src.tsx` 的欄位說明。規則集中在 core，介面的用字仍各自負責。

## 3. 產出自己這台電腦能跑的檔案

關掉兩個開發視窗。在 `native` 執行 `cargo build --release`，開 `target/release/queue-native`（Windows 是 `queue-native.exe`）。在 `shell` 執行：

```bash
npm run tauri build -- --no-bundle
```

Tauri 先跑前端建置，再將靜態資產與 Rust 程式組合。開 `src-tauri/target/release/queue-shell`（Windows 再加 `.exe`），關著 Vite 仍應能操作。若一片空白，先看 `npm run build` 是否產出 `shell/dist/index.html`，再比對 `tauri.conf.json` 的 `frontendDist`。想建安裝包可拿掉 `--no-bundle`；安裝格式、簽署與發行仍依目標平台處理。[Tauri 發行文件](https://v2.tauri.app/distribute/)

若下一個功能是讓統計多認一種狀態，先改 core 的測試。若需求是讓視窗在工作期間仍能更新，回到 egui 的 channel 與重畫時機。若只有 React 視窗顯示錯誤，從 command 名稱、參數和 Promise 開始查。兩種桌面方案的差異就在這三個可以各自檢查的位置。

[下載本系列練習檔（ZIP）](../../downloads/rust-desktop-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-desktop)

[上一篇 · React 呼叫 Rust](../rust-desktop-05-invoke/) · [系列目錄](../../series/rust-desktop/)
