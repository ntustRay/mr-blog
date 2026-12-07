---
title: "[Guide] Rust Web 前後端｜表單真的有存嗎？把 Leptos 接上 Axum"
description: "讓表單送出 POST，再用 GET 更新清單。從瀏覽器的 Network 看兩次請求、代理路徑與失敗狀態。"
pubDate: 2026-12-07
category: "Full-stack"
series: rust-web
seriesOrder: 7
tags: ["Rust","Axum","Leptos"]
draft: false
references:
  - title: "The Leptos Book · Forms and Inputs"
    url: "https://book.leptos.dev/view/05_forms.html"
  - title: "gloo-net · HTTP Request"
    url: "https://docs.rs/gloo-net/0.6.0/gloo_net/http/struct.Request.html"
  - title: "Trunk · Development server and proxy"
    url: "https://github.com/trunk-rs/trunk"
---

草稿已經會動，接下來按「新增」，要讓後端收到同一個標題。這裡只把請求送到 `/api/notes`。瀏覽器繼續開 8080，Trunk 會把這條路徑轉給 3000 的 Axum。

## 1. 開兩個程式，確認各自的入口

1. 在 `rust-web/server` 執行 `cargo run`。先用瀏覽器打開 `http://127.0.0.1:3000/api/notes`，確認看到 JSON。
2. 在 `rust-web/client` 停掉上一章的 Trunk，用 `cp connected.rs src/main.rs` 取回連線版。直接從本章開始的讀者可使用 ZIP 裡原本的 `client/src/main.rs`。執行 `trunk serve`。
3. 開 `http://127.0.0.1:8080/api/notes`，應看到同一份清單。再回 `http://127.0.0.1:8080` 看表單。若 3000 能讀、8080 卻失敗，先比對 `client/Trunk.toml` 的 `[[proxy]]` 與 `backend = "http://127.0.0.1:3000/api/"`，改設定後重開 Trunk。

## 2. 按一次新增，找出兩次請求

在瀏覽器開發者工具的 **Network** 清單，輸入「讀完第七篇」並送出。點第一筆 POST 看送出的 JSON 與回應 201，再點後面的 GET 看新清單。畫面從第二次回應取資料，因此重新整理後仍顯示同一筆。

`client/src/main.rs` 中，`save` 做兩件分開的事：

```rust
let response = Request::post("/api/notes").json(&Draft { title })
    .map_err(|e| e.to_string())?.send().await.map_err(|e| e.to_string())?;
if !response.ok() { return Err(format!("新增失敗 ({})", response.status())); }
```

`Draft { title }` 建立一份帶標題的資料，`.json(...)` 將它編成 JSON 並設好請求類型。`.send().await` 等瀏覽器取得回應。若伺服器回 400，瀏覽器仍然有收到 HTTP 回應，所以要再看 `response.ok()`。開發者工具如果顯示 400，畫面也應顯示「新增失敗 (400)」。

<figure>
  <img src="../../images/rust-course/web-error.webp" width="1000" height="480" alt="把只含空白的標題送出後，畫面顯示新增失敗 (400)，原有筆記仍在" loading="lazy" decoding="async" />
  <figcaption>實際送出空白標題後的畫面。對照狀態訊息和原有清單。</figcaption>
</figure>

## 3. 自己接一次「把資料寫進後端」

先在 `client/src/main.rs` 把 `save` 的內容暫時換成 `Err(String::from("尚未接上 API"))`，保留函式簽名。存檔後用一個新標題按新增。畫面會顯示這句話，Network 裡也找不到 POST。這時輸入框與按鈕都能用，缺的是從按鈕到後端的那一步。

把函式改成下面這一版。刻意分成 request 和 response，方便逐行對照。

```rust
async fn save(title: String) -> Result<(), String> {
    let request = Request::post("/api/notes")
        .json(&Draft { title })
        .map_err(|error| error.to_string())?;
    let response = request.send().await.map_err(|error| error.to_string())?;
    if response.ok() {
        Ok(())
    } else {
        Err(format!("新增失敗 ({})", response.status()))
    }
}
```

`Ok(())` 表示「這一步做完了，不用額外交一份資料回去」。再按新增，清單應該多出剛才那筆。若新增失敗時輸入框仍保留原文，代表你可以直接修正，不必重打。

## 4. 加上送出中的提示

在完整程式的 `on:submit` 裡，找到 `let value = title.get_untracked();` 與後面的 `busy.set(true);`。在它們後面插入 `status.set(String::from("儲存中"));`。重新整理前端，從 Network 選比較慢的網路速度，再按新增。等待時會看見「儲存中」，按鈕會暫時停用，成功後顯示「已更新」。把網路速度切回原來設定。

`get_untracked()` 在事件發生時取回當下的文字。`spawn_local(async move { ... })` 讓這件等待網路的工作稍後繼續，畫面仍能更新。若 POST 成功但隨後的 GET 失敗，先按「重新讀取」核對伺服器上的內容，避免把同一筆再送一次。

[下載本系列練習檔（ZIP）](../../downloads/rust-web-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-web)

[上一篇 · 輸入框與狀態](../rust-web-06-form/) · [系列目錄](../../series/rust-web/) · [下一篇 · 重啟與復原](../rust-web-08-accept/)
