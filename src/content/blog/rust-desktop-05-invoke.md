---
title: "[Guide] Rust UI／App｜讓 React 按鈕呼叫 Rust，只傳一段文字"
description: "從 textarea 送出一段多行文字，用 Tauri command 接收它。對照成功的數字與失敗時顯示的原始行號。"
pubDate: 2026-12-07
category: "Frontend"
series: rust-desktop
seriesOrder: 5
tags: ["Rust","egui","Tauri"]
draft: false
references:
  - title: "Tauri · Calling Rust from the frontend"
    url: "https://v2.tauri.app/develop/calling-rust/"
  - title: "Tauri · Prerequisites"
    url: "https://v2.tauri.app/start/prerequisites/"
---

如果畫面想用熟悉的 React 做，計數規則可以留在剛剛的 Rust 函式裡。這次按鈕會把輸入框的內容送進 Tauri 的 Rust 程序，等它回傳數字，再交給 React 顯示。

## 1. 開的是桌面程式，還是一般網站？

先依 [Tauri 的平台設定](https://v2.tauri.app/start/prerequisites/) 準備好作業系統的 WebView 與建置工具。Windows 需要 C++ Build Tools 與 WebView2，macOS 需要 Xcode Command Line Tools，Linux 依發行版安裝 WebKitGTK 4.1 等套件。另裝 Node.js 22.12 以上或相容的新 LTS。確認 `node -v`、`npm -v`、`cargo -V` 都有版本號。

在 `rust-desktop/shell` 執行：

```bash
npm ci
npm run tauri dev
```

等桌面視窗出現。按「計算」，初始三行會得到 `Open: 2`。若只用瀏覽器直接打開 Vite 開發網址，雖然也能顯示表單，Tauri 注入的桌面通訊環境只在 App 的 WebView 裡。除錯時先分清楚你按的是哪個視窗。

<figure>
  <img src="../../images/rust-course/tauri.webp" width="620" height="420" alt="Tauri 的 React 按鈕成功呼叫 Rust，輸出為 Open: 2" loading="lazy" decoding="async" />
  <figcaption>桌面 WebView 的實際畫面。最下方是 Rust 回傳的結果。</figcaption>
</figure>

## 2. 把同一個名稱從按鈕追到函式

`shell/src.tsx` 收到點擊後執行下面兩行。`{ text }` 在 JavaScript 裡是 `{ text: text }` 的簡寫。`<number>` 告訴 TypeScript 預期的結果型別，它不會自動把文字轉成數字。

```tsx
const n = await invoke<number>("inspect", { text });
setMessage(`Open: ${n}`);
```

在 `shell/src-tauri/src/main.rs`，`#[tauri::command]` 讓 `inspect` 可以從前端呼叫，`generate_handler![inspect]` 把它登記進這個桌面程式。參數 `text: String` 對應剛才的 `text` 欄位。核心回 `Ok(2)` 時，前端的 Promise 成功取得 2；回 `Err(message)` 時會走進 `catch`。

```rust
tauri::async_runtime::spawn_blocking(move || queue_core::count_open(&text))
    .await.map_err(|error| error.to_string())?
```

這行在背景工作池執行同步計算。`await` 等工作結束，最外層的錯誤是工作本身沒完成，內層才是輸入資料不合規則。末尾的 `?` 解開外層，把內層 `Result` 交回 command。

## 3. 親手接上第二個 command

在 `src-tauri/src/main.rs` 的 `fn main()` 之前加入這個小函式，讓你看見同一個按鈕如何改叫另一個 Rust 入口。

```rust
#[tauri::command]
fn count_lines(text: String) -> usize {
    text.lines().count()
}
```

1. 把 `generate_handler![inspect]` 改為 `generate_handler![inspect, count_lines]`。新 command 沿用同一份字串，只算有幾行。
2. 在 `src.tsx` 把 `invoke<number>("inspect", { text })` 改成 `invoke<number>("count_lines", { text })`，將輸出標籤從 `Open:` 改成 `Lines:`。
3. 等桌面程式重新編譯，輸入原本三行，按下去會看到 `Lines: 3`。中間那個 done 也算一行。再把前端名稱與標籤改回 inspect 和 Open，回到狀態檢查器。

## 4. 讓錯誤告訴讀者該改哪一行

把第二行改成 `waiting`，按計算。預期看到 `Line 2: unknown status 'waiting'`。再把 `catch` 裡的 `setMessage(String(error))` 改成 `setMessage("請檢查輸入：" + String(error))`。存檔再試，提示會換成你的版本，核心的行號仍在。

若遇到 command 找不到，先把前端的字串 `"inspect"` 和 Rust 的登記名稱逐字對過。若正在改輸入欄位名稱，前端物件和 Rust 參數也要成對修改。

[下載本系列練習檔（ZIP）](../../downloads/rust-desktop-lab.zip) · [GitHub 完整原始碼](https://github.com/ntustRay/mr-blog/tree/main/examples/rust-desktop)

[上一篇 · 背景工作](../rust-desktop-04-worker/) · [系列目錄](../../series/rust-desktop/) · [下一篇 · 驗收與打包](../rust-desktop-06-ship/)
