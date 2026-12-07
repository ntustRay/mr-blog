---
title: "[Guide] Rust Web 前後端｜送出一個標題，讓 API 接住 JSON"
description: "用 curl 傳一筆筆記，逐字讀 Json(draft) 與 Result，分辨空白、錯誤欄位及錯誤內容類型。"
pubDate: 2026-12-07
category: "Full-stack"
series: rust-web
seriesOrder: 3
tags: ["Rust","Axum","Leptos"]
draft: false
references:
  - title: "Axum · Routing, extractors and responses"
    url: "https://docs.rs/axum/0.8/axum/"
  - title: "Serde · Derive"
    url: "https://serde.rs/derive.html"
---

在瀏覽器網址列打字會送出 GET。要送一筆新筆記，這次用 POST，內容是 `{"title":"看 Rust"}`。先做一個收到什麼就回什麼的 `/echo`，這樣你可以把「有收到資料」和「已經存好資料」分開檢查。

## 1. 從終端送一個 JSON 物件

停掉上一篇的 server。在 `rust-web/server` 執行 `cargo run --example echo`。以下 curl 指令使用 macOS Terminal、Linux、WSL 或 Git Bash 的引號規則。在另一個終端輸入：

```bash
curl -i http://127.0.0.1:3000/echo -H 'Content-Type: application/json' -d '{"title":"看 Rust"}'
```

`-d` 帶上內容並讓 curl 使用 POST。`Content-Type` 告訴接收端該如何解讀這串位元組。狀態是 `200 OK`，回應內容裡有同一個 `title`。

## 2. 看一個欄位如何進入函式

開 `server/examples/echo.rs`。`struct` 幫幾個欄位取一個共同名字，這裡只有 `title`。`String` 是一段由這個值持有、長度可改變的文字。

```rust
#[derive(Deserialize, Serialize)]
struct Draft {
    title: String,
}
```

`Deserialize` 讓程式能從 JSON 還原一個 `Draft`，`Serialize` 負責回程。`Json(draft): Json<Draft>` 的冒號右邊寫「要一份能解成 Draft 的 JSON」，左邊把包裝拆開，替裡面的值取名 `draft`。因此可以直接寫 `draft.title`。

```rust
if draft.title.trim().is_empty() {
    return Err(StatusCode::BAD_REQUEST);
}
Ok(Json(draft))
```

`trim()` 先略過頭尾空白。`Err` 表示拒絕這個請求，`Ok` 表示交回成功的結果。函式簽名裡的 `Result<成功型別, 錯誤型別>` 把兩條路寫在同一處。

## 3. 一次改一處，確認由誰拒絕

保留指令的其他部分，依次改以下內容。你能從狀態碼找出請求走到哪裡。

| 改動 | 預期回應 | 原因 |
| --- | --- | --- |
| `-d '{"title":"   "}'` | 400 | 已解成 Draft，函式拒絕空標題 |
| `-d '{"name":"A"}'` | 422 | 有 JSON，但找不到必要的 title |
| 移除整個 `-H 'Content-Type: application/json'` | 415 | curl 的預設類型無法交給 JSON 解析 |

最後自己改規則。在 `Ok(Json(draft))` 前面加 `if draft.title.chars().count() > 3 { return Err(StatusCode::BAD_REQUEST); }`。重啟後，送「寫測試」會通過，「今天寫測試」會被拒絕。`chars()` 計算的是 Unicode scalar value；這個練習的幾個中文字各占一個。這一篇的長度限制只改在 echo 練習，正式 API 下一篇從空白檢查開始。

[下載本系列練習檔（ZIP）](../../downloads/rust-web-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-web)

[上一篇 · HTTP 與路由](../rust-web-02-route/) · [系列目錄](../../series/rust-web/) · [下一篇 · 寫進 SQLite](../rust-web-04-sqlite/)
