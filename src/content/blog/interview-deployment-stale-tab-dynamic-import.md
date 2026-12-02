---
title: "[Insight] 全端面試題：前端部署後，舊分頁為什麼載不到 JavaScript？"
description: "用 Vite 的延遲載入拆解部署後的 chunk 404，說明靜態檔保留、HTML 快取、回退順序與舊分頁驗證。"
pubDate: 2026-12-02
category: "Dev Tools & Quality"
tags: [interview, Deployment, Vite]
draft: false
references:
  - title: "Cloudflare Workers：Version skew and static assets"
    url: "https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/"
  - title: "Vite：Load Error Handling"
    url: "https://vite.dev/guide/build.html#load-error-handling"
  - title: "RFC 9111：HTTP Caching"
    url: "https://www.rfc-editor.org/rfc/rfc9111.html"
  - title: "RFC 8246：HTTP Immutable Responses"
    url: "https://www.rfc-editor.org/rfc/rfc8246.html"
---

## 題目

使用者早上開了圖表 Dashboard，下午第一次點「匯出」時，瀏覽器才去載入匯出用的 JavaScript。這時網站已由 A 版部署到 B 版，舊分頁請求 A 版的 chunk 卻拿到 404。同一個網址開新分頁可以匯出。要怎麼改部署流程，讓舊分頁和回退後的分頁都還能用？

### 必要假設

- 這是用 Vite 打包的 SPA。匯出模組由動態 `import()` 在點擊後載入，檔名帶內容 hash，靜態檔可設定快取規則。
- 題目假設舊分頁要支援到發版切換後 24 小時，且團隊可以調整資產的上傳、切換與清除順序。24 小時是練習條件。
- 範例沒有 Service Worker，匯出也不呼叫 API。若真實匯出依賴 API，保留 JavaScript 只能解決資產缺檔，還要驗證舊前端能否呼叫回退前後的 API。
- 這題取材自 Cloudflare 在 2026 年 11 月 12 日更新的部署文件。Dashboard 情境和評分為自編練習。[Cloudflare：Version skew and static assets](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

### 評分項目（100 分，練習參考）

| 項目 | 分數 | 要交代的事 |
| --- | ---: | --- |
| 說明錯誤的請求 | 25 | 找出哪個版本的程式發出了哪個 URL，以及檔案為何消失 |
| 設計發版與回退 | 35 | 資產先上、HTML 後切，回退時保留新舊版本都會用到的檔案 |
| 分開設定快取 | 20 | 說明 HTML 重新驗證與 hash 資產長快取各自負責什麼 |
| 驗證與補救 | 20 | 測已開的舊分頁、回退和第一次載入，並處理超過支援窗口的分頁 |

## 四級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「先把 B 版用到的檔案上傳到 A、B 都能讀的資產儲存空間，確認可取用後再切 HTML。A 的檔案至少留到支援窗口結束。回退只切回 A 的入口，B 的檔案也繼續留，因為已開的 B 分頁還會載入自己的 chunk。HTML 用 `no-cache`，帶 hash 的檔案可以長快取。驗收時先打開 A，部署後才第一次點匯出，再把 B 開著回退到 A 測一次。」 | 說清楚雙向切換、快取及能重做的驗證。 |
| 好 | 「先上傳 B 版 assets，再切 HTML。舊 assets 多留一天，避免舊分頁的 lazy import 失敗。讓 HTML 重新驗證，hash 檔用長快取。」 | 能處理 A 到 B，還需要說明回退時 B 的檔案怎麼保留，以及如何驗收。 |
| 普通 | 「把 HTML 改成 `no-cache`，載入失敗時提示使用者重新整理。」 | 新導航可以取得重新驗證過的 HTML，但舊分頁仍會請求 A 的檔案，使用者可能得重新操作。 |
| 差 | 「deploy 時清空 CDN，然後把錯誤的 JavaScript URL 全部導向 `index.html`。」 | 清快取無法讓 origin 補回 A 的檔案，回傳 HTML 也不能提供動態匯入所需的 JavaScript。 |

## 為什麼剛開的分頁沒事？

A 的入口程式已經跑在瀏覽器裡，裡面記著 `/assets/export-a1.js`。等使用者點匯出才會送出這個請求。切換 `index.html` 只會影響之後取得入口的瀏覽器，已經在跑的 A 不會因此改去抓 `export-b2.js`。HTML、入口 JavaScript 和延後載入的 chunk 由不同版本的部署處理時，就可能出現 **version skew**。

**來源事實** Vite 的 production build 文件把刪除舊 chunk 列為動態匯入失敗的原因之一。Cloudflare Workers 的文件還描述另一個方向。部署正在傳播時，瀏覽器可能先拿到 B 的 HTML，接著向仍在使用 A 的位置要求 B 的 JavaScript。流量即使設為 100% B，切換也需要傳播時間。[Vite：Load Error Handling](https://vite.dev/guide/build.html#load-error-handling) · [Cloudflare：Version skew and static assets](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

## 發版先上傳檔案，回退只切入口

| 操作 | HTML 入口 | 資產儲存空間 |
| --- | --- | --- |
| 正在跑 A | A | A 的檔案 |
| 準備發布 B | A | A 和 B 的檔案，新檔可先驗證 |
| 切到 B | B | A 和 B 的檔案，舊 A 分頁沿用 A 的 URL |
| 從 B 回退 | A | A 和 B 的檔案，已開的 B 分頁沿用 B 的 URL |

**設計判斷** 如果部署平台能讓 A、B 共用一套靜態資產路由，就先上傳 B 的全部 build assets，再切 HTML。保留範圍要包含入口、動態匯入的 chunk、CSS 和字型。若平台把 assets 綁在各自的 deployment manifest，要先確認舊、新路由都能取得必要檔案。以 Cloudflare Workers 為例，可先部署 A 的 HTML 加上 A、B 的 assets，再另一次切換 HTML。驗到單一位置已更新，仍不足以證明其他位置都已切換。平台若支援按版本路由，也要確認 HTML 和後續資產請求確實會到有對應檔案的版本。[Cloudflare：Version skew and static assets](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/)

刪檔依 release 的最後對外供應時間和回退需求決定。假設 A 週三 13:00 停止提供給新分頁，這題的 24 小時窗口最早到週四 13:00 才結束。週三 15:00 又把入口切回 A，A 重新成為現行版本，等下一次停用後再起算。清理時用各 release 的 build manifest 或檔案清單比對，內容相同而共用 URL 的檔案，只要還有任一保留中的版本引用就留下。代價是靜態檔會多佔空間，頻繁部署時尤其需要追蹤保留中的版本和上傳量。

### HTML 和資產的 Cache-Control 分開設定

- `index.html` 用 `Cache-Control: no-cache`。HTTP cache 可以存 HTML，再次使用前會向上游重新驗證。這個 header 不會改變已開分頁記著的 chunk URL。
- 內容變更就會換 URL 的公開資產可用 `Cache-Control: public, max-age=31536000, immutable`。`31536000` 秒是 365 天。這段 freshness lifetime 適用於已被快取的回應；某個使用者第一次點匯出時，缺的檔案仍要能從伺服端取得。
- SPA 的 HTML fallback 留給頁面導航。檢查 `/assets/` 缺檔的回應是否真的是 404。如果拿到 200，還要看 `Content-Type`，避免把 fallback 的 HTML 誤判成可執行的模組。

前兩項是 HTTP 快取指令的行為，原站與 CDN 的實際回應仍要檢查。[RFC 9111：HTTP Caching](https://www.rfc-editor.org/rfc/rfc9111.html) · [RFC 8246：HTTP Immutable Responses](https://www.rfc-editor.org/rfc/rfc8246.html)

## 用兩次 build 驗證舊分頁

在 Vite 專案準備一個有 `<button type="button">匯出</button>` 和 `<output></output>` 的 `index.html`，用 `<script type="module" src="/main.ts"></script>` 載入以下程式。範例假設網站部署在 origin 根目錄。

```ts title="main.ts"
const button = document.querySelector("button");
const result = document.querySelector("output");

button?.addEventListener("click", async () => {
  if (!result) return;
  try {
    const { exportReport } = await import("./export-report");
    result.value = exportReport();
  } catch {
    result.value = "匯出模組載入失敗";
  }
});
```

```ts title="export-report.ts"
export const exportReport = () => "A";
```

1. 跑 `npx vite build --outDir dist-a`，把回傳值改成 `"B"`，再跑 `npx vite build --outDir dist-b`。確認兩份 `dist-*/assets/` 裡的 `export-report-*.js` 檔名不同。
2. 用同一個 origin 提供兩份 build。在測試用的靜態伺服器上分開設定 `/` 回哪份 `index.html`，以及 `/assets/` 可以從哪些 build 目錄找檔。先只提供 A，開啟頁面，確認 Network 還沒有匯出 chunk 的請求。
3. 維持分頁原樣，把入口和資產都切成只供應 B，再點匯出。用新的瀏覽器 context 重做一次，切到 B 時改成兩份資產都提供。最後用同樣手法讓 B 分頁開著，將入口切回 A。
4. 上線前也從實際 CDN 路徑測一次。在支援的窗口內，確認新舊分頁請求的 chunk 皆為 200、回傳 JavaScript，而且畫面確實跑完匯出。監控記錄頁面 build ID、失敗 asset URL 和 HTTP 狀態，才看得出是哪次發布或回退留下缺檔。

**實測** 在 Linux x64，用 Node.js 24.22.3、Vite 8.3.8 和 Chromium 158.0.8127.0對本機靜態伺服器執行。每輪使用新的瀏覽器 context，並確認點擊前沒有請求匯出 chunk。

| 測試 | 匯出 chunk 的 HTTP 回應 | 畫面 |
| --- | --- | --- |
| A 分頁開著，切 B 且只提供 B 的檔案 | 404 | 匯出模組載入失敗 |
| A 分頁開著，切 B 且保留 A、B 檔案 | 200 | A |
| B 分頁開著，入口回退到 A 且保留 A、B 檔案 | 200 | B |
| 直接開 B 的新分頁 | 200 | B |

超過支援窗口的分頁仍可能遇到缺檔。若頁面有尚未提交的篩選設定或表單，載入失敗時可以提示使用者保留輸入後再更新頁面。Vite 提供 `vite:preloadError` 事件，但動態匯入也可能因網路失敗。若產品允許自動重新整理，要先處理未儲存的狀態，並限制同一分頁的重整次數，避免更新入口或網路持續失敗時一直重整。[Vite：Load Error Handling](https://vite.dev/guide/build.html#load-error-handling)
