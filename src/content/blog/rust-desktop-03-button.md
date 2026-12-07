---
title: "[Guide] Rust UI／App｜按了兩下，egui 為什麼還記得是 2？"
description: "自己建立一個按鈕與計數欄位，在畫面更新時保留狀態，再做出會歸零的第二顆按鈕。"
pubDate: 2026-12-07
category: "Frontend"
series: rust-desktop
seriesOrder: 3
tags: ["Rust","egui","Tauri"]
draft: false
references:
  - title: "eframe 0.31.1 · Native integration"
    url: "https://github.com/emilk/egui/tree/0.31.1/crates/eframe"
  - title: "egui · Immediate mode"
    url: "https://github.com/emilk/egui"
---

先做一顆只會計數的按鈕。連按三下，標籤應該依序顯示 1、2、3。從這個小例子可以看出，egui 一次又一次執行畫面函式時，資料要放在哪裡才留得住。

## 1. 啟動最小視窗

在 `rust-desktop/native` 輸入 `cargo run --example button`。第一次會下載並編譯 eframe，這是負責開原生視窗、把滑鼠鍵盤事件交給 egui 的套件。Linux 若在 link 階段缺少圖形開發套件，依 [eframe 的平台說明](https://github.com/emilk/egui/tree/0.31.1/crates/eframe) 安裝系統相依套件。有顯示環境才能看到標題為 `Counter` 的視窗。

<figure>
  <img src="../../images/rust-course/button.webp" width="800" height="600" alt="egui 按鈕下方顯示 Clicks: 3" loading="lazy" decoding="async" />
  <figcaption>Linux 實際視窗。連按 Count 三下，左上角的 Clicks 變成 3。</figcaption>
</figure>

## 2. 用一個欄位讓狀態活過下一次重畫

打開 `native/examples/button.rs`。`struct Counter { clicks: usize }` 讓這個視窗持有一個 `clicks` 數字。`#[derive(Default)]` 使 `Counter::default()` 建出初始值為 0 的計數器。

```rust
if ui.button("Count").clicked() {
    self.clicks += 1;
}
ui.label(format!("Clicks: {}", self.clicks));
```

`ui.button("Count")` 描述這一輪要顯示的按鈕，回傳的東西包含它這一輪收到的事件。只有 `clicked()` 為真才會加一。`self` 指向同一個視窗物件，所以下一輪讀到的是剛改過的數字。`format!` 把 `{}` 換成數字，得到標籤要顯示的文字。

`impl eframe::App for Counter` 是替自己的型別實作 eframe 要求的介面。`update(&mut self, ...)` 的 `&mut` 表示在這次呼叫中可以修改已有的視窗物件。如果改把 `let mut clicks = 0;` 寫進 `update`，每輪重畫都會重設成 0。

## 3. 加一顆歸零按鈕

緊接在 `Count` 按鈕的 `if` 後、`ui.label` 前面插入：

```rust
if ui.button("Reset").clicked() {
    self.clicks = 0;
}
```

關閉視窗，重跑相同指令。先按 Count 三次，再按 Reset，應從 3 回到 0。單純移動滑鼠應該不會改變數字。若每次重開視窗都是 0，表示狀態只活在這次程式執行期間；要跨次啟動保存資料，還需要明確寫到磁碟。

[下載本系列練習檔（ZIP）](../../downloads/rust-desktop-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-desktop)

[上一篇 · 共用規則](../rust-desktop-02-core/) · [系列目錄](../../series/rust-desktop/) · [下一篇 · 背景工作](../rust-desktop-04-worker/)
