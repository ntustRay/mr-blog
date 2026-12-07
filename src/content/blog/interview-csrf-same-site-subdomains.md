---
title: "[Insight] 資安面試題：設了 SameSite=Strict，為什麼還要驗 Origin？"
description: "用同站的客戶預覽頁與管理後台，練習區分 same-site 和 same-origin，設計可測試的 Cookie API 寫入規則。"
pubDate: 2026-12-07
category: "Full-stack"
tags: [interview, Security, HTTP, TypeScript]
draft: false
references:
  - title: "W3C Fetch Metadata Request Headers（2026-09-21 Working Draft）"
    url: "https://www.w3.org/TR/2026/WD-fetch-metadata-20260921/#sec-fetch-site-header"
  - title: "MDN：Cross-site request forgery (CSRF)"
    url: "https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/CSRF"
  - title: "MDN：Referrer-Policy 對 Origin 的影響"
    url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy#effect_on_the_origin_header"
  - title: "OWASP：Cross-Site Request Forgery Prevention Cheat Sheet"
    url: "https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html"
---

## 題目

截圖比對平台把客戶預覽頁放在 `https://preview.example.com`，管理員在 `https://admin.example.com` 用 `POST /api/settings/email` 更新通知信箱。兩個頁面都用 HTTPS，後台的 session cookie 也設了 `SameSite=Strict`。如果客戶可以控制預覽頁的內容，後端能把瀏覽器送來的 `Sec-Fetch-Site: same-site` 當成允許寫入的依據嗎？遇到沒有這個 header 的請求，又要怎麼判斷？

這是自編的經典 CSRF 題。CSRF 指後端收到帶有效登入憑證的請求，卻因此誤以為使用者有意執行該操作。這題把權限邊界放在同一個網域下的兩個 subdomain，header 的語意可對照 W3C 於 2026-09-21 發布的 Working Draft。[W3C Fetch Metadata](https://www.w3.org/TR/2026/WD-fetch-metadata-20260921/#sec-fetch-site-header)

### 必要假設

- 後台和寫入 API 都在 `https://admin.example.com`。後台用同源 `fetch()` 送 JSON，寫入路由只接受 `POST`。
- 使用者已登入。Session 存在伺服器，cookie 只發給後台 host。預覽頁與外部整合都沒有呼叫這支 cookie API 的需求。
- 部分受支援的 WebView 可能沒有 `Sec-Fetch-Site`，但後台送出的 `POST` 必須帶有效的 `Origin`。後台本身的 XSS 另行處理。

### 評分項目（100 分，練習用）

| 項目 | 分數 | 要交代的事 |
| --- | ---: | --- |
| 瀏覽器行為 | 25 | 說清楚 site、origin、cookie 目的地的差別 |
| 來源規則 | 30 | 定義精確比對與 header 缺失的處理方式 |
| 寫入流程 | 25 | 區分來源、session、CSRF token 與操作權限 |
| 驗證 | 20 | 涵蓋同站不同源、相容性與拒絕後資料不變 |

## 四級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「這支 API 只接受後台自己的 origin。先比對完整的 `Origin`，再檢查 `Sec-Fetch-Site`。有帶就只接受 `same-origin`，沒帶就沿用完整 Origin 檢查。進入寫入前，再驗 session、綁定該 session 的 CSRF token，以及修改該設定的權限。測試會確認同站預覽頁被拒、缺 Fetch Metadata 的合法後台仍可寫入，以及每個拒絕案例都沒有改到資料。」 | 定義了信任範圍、相容條件與資料庫驗收。 |
| 好 | 「`SameSite=Strict` 仍可能讓指向後台的同站請求帶 cookie。後端只放行完整 `Origin` 等於後台的請求，並驗 session 與操作權限。」 | 精確 Origin 已處理這題的來源邊界。還能補上 `null` 與缺 header 的處理、CSRF token 這層防護，以及驗收方式。 |
| 普通 | 「加上 `Sec-Fetch-Site` 檢查，只擋 `cross-site`。」 | 擋掉了不同 site，仍放行本題沒有寫入權的預覽子網域。 |
| 差 | 「有 `HttpOnly` 和 `SameSite=Strict`，只要 session 正確就寫入。」 | 將瀏覽器帶上的登入憑證當成操作意圖，少了後端的寫入檢查。 |

## 兩個 subdomain 為什麼會是同站？

Origin 由 scheme、host、port 決定，所以 `preview.example.com` 和 `admin.example.com` 是不同 origin。本題兩者都用 HTTPS，而且可註冊網域都是 `example.com`，所以是同一個 site。對這兩個 origin 之間沒有 redirect 的請求，瀏覽器會使用 `same-site` 來描述這段關係。[W3C Fetch Metadata](https://www.w3.org/TR/2026/WD-fetch-metadata-20260921/#sec-fetch-site-header)

Host-only cookie 把 cookie 的**接收端**限在後台 host。有請求指向後台時，瀏覽器仍會依 cookie 規則決定是否附上 cookie，即使發起請求的是同站預覽頁。`HttpOnly` 限制 JavaScript 讀取 cookie，瀏覽器仍可把它隨符合條件的請求送出。CORS 控制跨 origin 的讀取，也會先檢查某些請求能不能送出。對可直接送達的請求，後端仍須在變更資料前驗證來源與授權。[MDN 的 CSRF 說明](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/CSRF)

## 在更新資料前檢查什麼？

下列 TypeScript 只處理這支 `POST` 路由的來源判斷。部署時從受控設定取公開的後台 origin，格式為 `https://admin.example.com`，結尾沒有斜線。後端在反向代理後面時，也沿用這個設定。

```ts
const adminOrigin = "https://admin.example.com"

export function hasAllowedAdminSource(headers: Headers): boolean {
  if (headers.get("origin") !== adminOrigin) {
    return false
  }

  const fetchSite = headers.get("sec-fetch-site")
  return fetchSite === null || fetchSite === "same-origin"
}
```

來源檢查失敗就回 `403`。通過後讀取 session，使用框架的 CSRF 機制驗證與該 session 綁定的 token，再核對操作者能否修改這個設定。若採 server-side session 的 synchronizer token，伺服器產生 token 並存進 session，後台頁面取得 token 後在寫入時隨 request header 送回。伺服器驗證 token 後才讓路由繼續。這層 token 防護需要前後端一起帶值，也需要在登入狀態改變後讓頁面取得新 token。OWASP 的建議包含框架內建防護、session token，以及 Fetch Metadata 缺失時的替代檢查。[OWASP 的 CSRF 防護清單](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)

缺 `Sec-Fetch-Site` 時，仍須通過完整 Origin 與後續檢查。`Origin` 缺失或值是字串 `null` 時，這支路由回絕請求。這個規則依賴題目指定的後台 `fetch()`。將來若改成原生 HTML form，要先重測使用的瀏覽器和 `Referrer-Policy`，因為部分表單請求的 Origin 可能會變成 `null`。[MDN 對 Origin 的說明](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy#effect_on_the_origin_header)

## 怎麼驗證？

| 測試輸入 | 預期結果 |
| --- | --- |
| 後台 origin、`same-origin`、有效 session 與 token，有操作權限 | 寫入成功 |
| 預覽頁 origin、`same-site`，測試 fixture 提供有效 session 與 token | 回 `403`，通知信箱保持原值 |
| 後台 origin、缺 `Sec-Fetch-Site`，其餘檢查通過 | 寫入成功 |
| 缺 Origin 或 `Origin: null`，其餘檢查通過 | 回 `403`，通知信箱保持原值 |
| 後台 origin、`same-origin`，但 token 無效或帳號無權修改 | 回 `403`，通知信箱保持原值 |

上面的 TypeScript 可用 `Headers` fixture 測試來源判斷。路由還要用測試資料庫確認拒絕時確實沒有寫入，並在支援的瀏覽器與 WebView 確認合法請求送出的 headers。若之後要開放合作方更新設定，可設獨立的 API 路由，改用具備操作 scope 的服務憑證，讓既有管理後台維持同源的寫入規則。
