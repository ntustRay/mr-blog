---
title: "[Guide] Rust Web 前後端｜重整、斷線、重開，驗收整本筆記本"
description: "用同一筆資料檢查畫面、HTTP 與磁碟，追一次後端中斷，再把空白標題攔在表單送出前。"
pubDate: 2026-12-07
category: "Full-stack"
series: rust-web
seriesOrder: 8
tags: ["Rust","Axum","Leptos"]
draft: false
references:
  - title: "SQLite · In-memory databases"
    url: "https://www.sqlite.org/inmemorydb.html"
  - title: "The Leptos Book · Forms and Inputs"
    url: "https://book.leptos.dev/view/05_forms.html"
---

把瀏覽器重整、把 server 關掉、把同一個 server 重開，這三個動作會留下不同的線索。用一個容易找到的標題走完一次，就知道這本筆記本到底把資料存在哪裡。

## 1. 從乾淨環境重走一筆資料

在新解壓的 `rust-web/server` 執行 `cargo test --test notes`，接著 `cargo run`。另一個終端在 `rust-web/client` 用完整版 `src/main.rs` 執行 `trunk serve`。少了編譯工具可回到[表單篇](../rust-web-06-form/)完成安裝。

| 做什麼 | 觀察哪裡 | 成功時看到什麼 |
| --- | --- | --- |
| 在 8080 的表單新增「重開驗收」 | Network 的 POST 和 GET | 依序出現 201、200，清單多一筆 |
| 重整頁面 | 清單 | 仍有「重開驗收」 |
| 停掉 3000 的後端，再按重新讀取 | 狀態文字 | 顯示錯誤，先前顯示的清單可能仍在 |
| 回原本的 server 目錄重跑，再按重新讀取 | GET 的回應 | 同一筆 id 和標題仍在 |
| 送出只含空格的標題 | 狀態文字與清單 | 收到 400，清單筆數相同 |

如果重開後清單有兩筆同名，從 id 看它們是否為兩筆獨立的新增。教學 API 每收到一次有效 POST 就新增一筆，不會自動判斷使用者是不是在重試。

## 2. 自己加一條前端規則

空白標題送到後端才被退回，現在把回饋提前。在 `client/src/main.rs` 的 `on:submit` 裡，緊接著 `let value = title.get_untracked();` 加上：

```rust
if value.trim().is_empty() {
    status.set(String::from("請先輸入標題"));
    return;
}
```

再送三個空格。這次畫面立即顯示提示，Network 也應該沒有新增 POST。接著直接用第三篇的 curl 對正式路徑 `/api/notes` 送空格，仍會得到 400。畫面的規則幫使用者少等一次，後端的規則則照顧所有能送 HTTP 請求的程式。

到這裡，借來的 `&title`、等待用的 `.await`、決定成功或錯誤的 `Result` 都有可以觀察的結果。這個成品適合本機單人練習。要讓多人在網路上使用，還得決定每筆筆記的擁有者、查詢權限、部署後 SQLite 檔案要放在哪個持久磁碟，以及如何備份。單純把 8080 的靜態檔放上 GitHub Pages，只會部署瀏覽器那一半。

[下載本系列練習檔（ZIP）](../../downloads/rust-web-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-web)

[上一篇 · 串起前後端](../rust-web-07-connect/) · [系列目錄](../../series/rust-web/)
