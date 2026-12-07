---
title: "[Guide] Rust UI／App｜空行要算嗎？先寫兩個能回答問題的測試"
description: "以 open、done 和未知狀態練習 match 與 Result，測試空行、Windows 換行及原始行號。"
pubDate: 2026-12-07
category: "Frontend"
series: rust-desktop
seriesOrder: 2
tags: ["Rust","egui","Tauri"]
draft: false
references:
  - title: "Rust Book · Recoverable errors with Result"
    url: "https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html"
  - title: "Rust Book · Writing tests"
    url: "https://doc.rust-lang.org/book/ch11-01-writing-tests.html"
---

「open、空行、拼錯的 wait」這三行應該回報第 3 行錯。要是先把空行刪掉再算行號，畫面就會叫人去改第 2 行。先把這個例子寫進測試，等兩個介面接上來都沿用同樣的答案。

## 1. 看懂函式的約定

打開 `rust-desktop/core/src/lib.rs`。這一行可以念成「借我一段文字，我會交還一個筆數，或是一句錯在哪裡的說明」。

```rust
pub fn count_open(text: &str) -> Result<usize, String>
```

`pub` 讓其他套件也能呼叫，`&str` 表示只借來讀文字。`usize` 適合記筆數或索引，`String` 是程式持有的一段文字。回傳型別 `Result` 讓呼叫的人處理兩種結局。試著先把資料很少的一版打進 Playground：

```rust
fn main() {
    let mut count = 0;
    for line in "open\n\ndone".lines() {
        if line == "open" { count += 1; }
    }
    println!("{count}");
}
```

[開啟 Rust Playground，按 Run 看輸出](https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=pub%20fn%20count_open%28text%3A%20%26str%29%20-%3E%20Result%3Cusize%2C%20String%3E%0A%60%60%60%0A%0A%60pub%60%20%E8%AE%93%E5%85%B6%E4%BB%96%E5%A5%97%E4%BB%B6%E4%B9%9F%E8%83%BD%E5%91%BC%E5%8F%AB%EF%BC%8C%60%26str%60%20%E8%A1%A8%E7%A4%BA%E5%8F%AA%E5%80%9F%E4%BE%86%E8%AE%80%E6%96%87%E5%AD%97%E3%80%82%60usize%60%20%E9%81%A9%E5%90%88%E8%A8%98%E7%AD%86%E6%95%B8%E6%88%96%E7%B4%A2%E5%BC%95%EF%BC%8C%60String%60%20%E6%98%AF%E7%A8%8B%E5%BC%8F%E6%8C%81%E6%9C%89%E7%9A%84%E4%B8%80%E6%AE%B5%E6%96%87%E5%AD%97%E3%80%82%E5%9B%9E%E5%82%B3%E5%9E%8B%E5%88%A5%20%60Result%60%20%E8%AE%93%E5%91%BC%E5%8F%AB%E7%9A%84%E4%BA%BA%E8%99%95%E7%90%86%E5%85%A9%E7%A8%AE%E7%B5%90%E5%B1%80%E3%80%82%E8%A9%A6%E8%91%97%E5%85%88%E6%8A%8A%E8%B3%87%E6%96%99%E5%BE%88%E5%B0%91%E7%9A%84%E4%B8%80%E7%89%88%E6%89%93%E9%80%B2%20Playground%EF%BC%9A%0A%0A%60%60%60rust%0Afn%20main%28%29%20%7B%0A%20%20%20%20let%20mut%20count%20%3D%200%3B%0A%20%20%20%20for%20line%20in%20%22open%5Cn%5Cndone%22.lines%28%29%20%7B%0A%20%20%20%20%20%20%20%20if%20line%20%3D%3D%20%22open%22%20%7B%20count%20%2B%3D%201%3B%20%7D%0A%20%20%20%20%7D%0A%20%20%20%20println%21%28%22%7Bcount%7D%22%29%3B%0A%7D%0A)

`mut` 允許 `count` 改值。`==` 比較兩邊內容，`+= 1` 把原本的數字加一。執行後是 1。把最後的 `done` 改為 `open`，答案應該變成 2。這段小程式會略過任何不認識的文字，正式版要補上拒絕規則。

## 2. 在自己的專案指定錯誤要長什麼樣

在 `core` 執行 `cargo test`。打開通過的 `report_original_line` 測試。`assert_eq!` 拿實際結果和預期結果比較。`enumerate()` 給每行一個從 0 開始的編號，讓人讀的訊息才加 1。`match line.trim()` 會看這行去掉頭尾空白後屬於哪一種。

```rust
match line.trim() {
    "" | "done" => {}
    "open" => count += 1,
    other => return Err(format!("Line {}: unknown status '{}'", index + 1, other)),
}
```

`|` 在這個位置是「或」，`=>` 右邊是該做的事。最後的 `other` 接住剩下所有值。若遇到未知狀態，就把原本內容寫進錯誤訊息並結束這次計算。

## 3. 多驗一個邊界

在檔案底部的 `mod tests { ... }` 裡、最後一個大括號之前，加上這段：

```rust
#[test]
fn nothing_to_count() {
    assert_eq!(count_open("  \n\n"), Ok(0));
}
```

重跑 `cargo test`。新測試應該通過，表示「讀完但沒有未完成項目」是正常結果 0。若預期 `Err(...)`，會把空清單和輸入壞掉混在一起，介面也無法決定要顯示 0 還是請人修正。

[下載本系列練習檔（ZIP）](../../downloads/rust-desktop-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-desktop)

[上一篇 · 讀懂輸入](../rust-desktop-01-first/) · [系列目錄](../../series/rust-desktop/) · [下一篇 · 事件與狀態](../rust-desktop-03-button/)
