---
title: "[Guide] Rust UI／App｜按下計算後，怎麼讓視窗繼續回應？"
description: "用 channel 把結果送回 UI。刻意延長一次工作，看畫面能否在等待期間重畫，以及按鈕何時恢復。"
pubDate: 2026-12-07
category: "Frontend"
series: rust-desktop
seriesOrder: 4
tags: ["Rust","egui","Tauri"]
draft: false
references:
  - title: "Rust std · mpsc"
    url: "https://doc.rust-lang.org/std/sync/mpsc/"
  - title: "egui · Context::request_repaint"
    url: "https://docs.rs/egui/latest/egui/struct.Context.html"
---

計算三行資料一下就完了，很難看出哪裡會卡。這次刻意讓計算等兩秒，觀察等待時視窗還能不能重畫。兩秒只是讓效果容易看見的教學延遲。

## 1. 先在終端走一次資料交接

在 `rust-desktop/core` 執行 `cargo run --example channel`，應該印出 `Result: Ok(2)`。開 `core/examples/channel.rs`，`mpsc::channel()` 回傳一對東西：一端負責送出結果，一端負責接收。`thread::spawn(move || ...)` 開一條新的執行緒，那段小函式會帶走這次工作所需的輸入。

終端範例的 `recv()` 會等到收到訊息。若把它寫在畫面更新函式裡，使用者就得等程式收完才能看到下一次重畫。視窗用的是可以立刻回來的 `try_recv()`。

## 2. 在視窗觀察「還沒收到」

從 `rust-desktop/native` 執行 `cargo run`。在 Queue Inspector 貼上 `open`、`done`、`open` 三行，按 Count，應顯示 `Open: 2`。開 `native/src/main.rs`，在 `thread::spawn(move || {` 裡面、送結果之前插一行：

```rust
std::thread::sleep(std::time::Duration::from_secs(2));
```

關掉視窗、重新執行。按 Count 時先看到 `Counting…`，輸入框和按鈕暫停接受修改，仍能拖動或調整視窗。大約兩秒後出現 `Open: 2`，按鈕恢復。若連「Counting」都來不及顯示，確認 `sleep` 在背景的閉包內。

<figure>
  <img src="../../images/rust-course/egui.webp" width="800" height="600" alt="egui 視窗顯示輸入的三行及 Count 按鈕，目前狀態為 Ready" loading="lazy" decoding="async" />
  <figcaption>egui 的初始畫面。按下 Count 後，觀察按鈕下方原本顯示 Ready 的位置。</figcaption>
</figure>

## 3. 讀懂結果為什麼套兩層

`poll` 裡的 `receiver.try_recv()` 先說「通道現在有沒有東西」，收到的才是 `count_open` 自己的計算結果。

| 收到的樣子 | 畫面目前知道什麼 | 下一步 |
| --- | --- | --- |
| `Err(TryRecvError::Empty)` | 還沒送回來 | 保留 receiver，等下次更新 |
| `Ok(Ok(n))` | 工作成功，筆數為 n | 顯示數字，恢復輸入 |
| `Ok(Err(message))` | 訊息有送到，資料內容有錯 | 顯示原始行號 |
| `Err(TryRecvError::Disconnected)` | 送出端已離開 | 結束等待，顯示工作中斷 |

背景拿到的是按下按鈕當刻的 `self.text.clone()`。算完送出後呼叫 `request_repaint()`，讓正在等待事件的視窗再畫一次。試把第二行改成 `wait`，應該同樣等兩秒，最後看到第 2 行的錯誤。驗完拿掉 `sleep`，恢復原本速度。

[下載本系列練習檔（ZIP）](../../downloads/rust-desktop-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-desktop)

[上一篇 · 事件與狀態](../rust-desktop-03-button/) · [系列目錄](../../series/rust-desktop/) · [下一篇 · React 呼叫 Rust](../rust-desktop-05-invoke/)
