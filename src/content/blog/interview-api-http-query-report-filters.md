---
title: "[Insight] API 面試題：報表篩選條件塞不進網址，該用 HTTP QUERY 嗎？"
description: "用報表的 JSON 篩選條件比較 GET、POST 和 HTTP QUERY，練習設計重試、快取鍵與上線驗證。"
pubDate: 2026-12-13
category: "Full-stack"
tags: [interview, API, HTTP]
draft: false
references:
  - title: "RFC 10008：The HTTP QUERY Method"
    url: "https://www.rfc-editor.org/rfc/rfc10008.html"
  - title: "RFC 9110：HTTP Semantics"
    url: "https://www.rfc-editor.org/rfc/rfc9110.html"
  - title: "RFC 9111：HTTP Caching，no-store"
    url: "https://www.rfc-editor.org/rfc/rfc9111.html#section-5.2.2.5"
---

## 題目

報表頁讓使用者先選廠區、月份和指標，再依各組條件查預覽。簡單條件可以放進 `GET` 的網址，進階條件有好幾層 AND／OR，編碼後曾被 gateway 以 `414 URI Too Long` 拒絕。兩次查詢會打到同一個 `/reports/preview`，例如一次查 A 廠、另一次查 B 廠。你會改用 `QUERY`、`POST`，還是保留 `GET`？如果要重試與快取，API 契約要怎麼訂？

### 必要假設

- 預覽只讀取目前有權查看的資料。儲存報表和建立匯出工作有各自的寫入端點。
- 瀏覽器和 API 在不同 origin。gateway、CDN 和 API framework 是否支援 `QUERY`，要在上線前逐段驗證。
- 不要求把篩選條件做成可分享網址。資料會更新，相同篩選條件在不同時間可以得到不同結果。
- 題型為原創練習，依據 2026 年 6 月發布的 Proposed Standard。 [RFC 10008](https://www.rfc-editor.org/info/rfc10008/)

### 評分項目（100 分，練習用）

| 項目 | 分數 | 要交代的事 |
| --- | ---: | --- |
| HTTP 方法的選擇 | 30 | 說明 GET body 的限制，以及 QUERY 與唯讀 POST 各自適用的條件 |
| 重試語意 | 20 | 分清 safe、idempotent 和結果是否相同，知道哪些錯誤值得重試 |
| 快取與授權 | 30 | 分辨同一路徑的不同 body，並說明權限範圍和新鮮度 |
| 部署驗證 | 20 | 透過實際瀏覽器與 gateway 驗證 CORS、method、body 和回應 |

## 四級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「短條件沿用 GET。進階查詢在整條路徑確認支援後用 QUERY 傳 JSON。它有唯讀與可重試的標準語意。先用 `no-store`，因為結果跟使用者權限有關。之後若開快取，先證明不同 body 或不同資料權限都不會共用結果。用實際瀏覽器測 preflight、A/B 廠交錯查詢和逾時重送。若 gateway 擋 QUERY，就保留有明確唯讀契約的 POST。」 | 把方法的語意、快取正確性和部署條件接起來。 |
| 好 | 「用 QUERY 帶 JSON，因為這個端點只讀。確認 gateway 支援，先把報表回應設成 `no-store`。」 | 選對方法和上線初期的快取策略，還缺瀏覽器驗證及日後開快取的條件。 |
| 普通 | 「用 POST 把條件放進 JSON，出錯就用同一份 body 再送。」 | 能解決網址過長。還要定義這個 POST 的唯讀契約，以及哪些錯誤可以重試。 |
| 差 | 「維持 GET，把 JSON 直接放進 body，CDN 按原網址快取。」 | 瀏覽器的 Fetch 無法用 GET 帶 body。以網址為唯一快取鍵也會把兩組篩選結果混在一起。 |

## 先看方法能承諾什麼

短條件用 `GET`，URL 能直接表達查詢，現有 HTTP 工具也能處理。把 JSON 改放進 GET body 會遇到兩層問題。HTTP 沒有替 GET body 定義通用語意，瀏覽器的 Fetch 也會拒絕建立帶 body 的 GET request。對複合條件，整條路徑支援 `QUERY` 時，就可以直接用 body 傳條件，讓 HTTP 方法本身表達這是唯讀查詢。若 gateway 或框架還不支援，先用 `POST /reports/preview`，在 API 契約說清楚只讀與重試條件。 [RFC 9110 §9.3.1](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.3.1) · [Fetch Standard：Request](https://fetch.spec.whatwg.org/#dom-request) · [RFC 10008 §2](https://www.rfc-editor.org/rfc/rfc10008.html#section-2)

在這題，**safe** 表示呼叫端要求的是讀報表，服務仍可記錄查詢日誌。**Idempotent** 表示同一請求送一次或多次，呼叫端要求的操作對伺服器應有相同的效果。例如，預覽逾時後重送，不會多建立一個匯出工作。兩次查詢之間若有新資料入庫，預覽筆數就可能不同。對可重試的網路失敗，可以限次重試並加退避。條件格式錯誤或存取遭拒時，要先處理錯誤原因。用 POST 相容端點時，重試規則只適用於這個明定唯讀的端點。 [RFC 9110 §9.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-9.2)

## 同一路徑，兩個 body

以下用 curl 示範 request，需要先在本機啟動支援 `QUERY` 的測試端點。先查 A 廠，再把 `site` 改成 B 送一次。JSON 欄位由這個報表 API 定義。

```bash
curl --silent --show-error --fail-with-body --include \
  --request QUERY http://127.0.0.1:8080/reports/preview \
  --json '{"site":"A","month":"2026-11","metrics":["yield"]}'
```

這個例子中，代理看到的 method 和 URL 完全相同。假設它把 A 廠的預覽存起來，只按 method 和 URL 找結果，B 廠就會吃到 A 廠的那份。RFC 10008 允許快取重用 QUERY 回應，但快取鍵必須納入 request body 與相關的內容 metadata，例如 `Content-Type`。即使 body 一樣，若使用者能看到的資料範圍不同，也共用不了同一份報表。 [RFC 10008 §2.7](https://www.rfc-editor.org/rfc/rfc10008.html#section-2.7)

有權限差異的預覽先回 `Cache-Control: no-store`，並確認 CDN 沒有覆寫這項設定。若之後確定有必要省下重複查詢，可在應用程式完成授權後做快取。查詢鍵帶上能決定結果的篩選條件、輸出格式和實際可讀的資料範圍，並設 TTL 或失效規則。權限更新後，舊結果也要失效或改用新版本的鍵。若想把語意等價的 JSON 合併成同一筆快取，先確認正規化保留查詢語意。例如 `metrics` 陣列若決定欄位順序，就不能為了提高命中率把它排序。 [RFC 9111 §5.2.2.5](https://www.rfc-editor.org/rfc/rfc9111.html#section-5.2.2.5) · [RFC 10008 §4](https://www.rfc-editor.org/rfc/rfc10008.html#section-4)

## 上線前驗證

| 從哪裡測 | 預期結果 |
| --- | --- |
| 在測試站用實際瀏覽器發跨 origin QUERY | OPTIONS preflight 允許該 origin、`QUERY` 和 request 使用的 headers。後續請求穿過代理與 gateway，API 收到完整 JSON。 |
| 經測試站的 CDN 連續查 A、B、A | 每次回傳相符的廠區資料，回應帶 `no-store`。若日後開啟快取，再測不同權限送相同 body。 |
| 接到請求後故意讓第一次回應逾時，依契約重送 | 可能執行兩次讀取，報表與匯出工作都沒有新增。 |
| 在測試環境停用 QUERY，走相容端點 | 前端依部署設定切到唯讀 POST。授權或格式錯誤照原契約回報。 |

跨 origin 的 `QUERY` 會觸發 CORS preflight。curl 可用來檢查方法和 body，瀏覽器的 preflight 與實際路由仍要從測試站驗證。 [RFC 10008 §4](https://www.rfc-editor.org/rfc/rfc10008.html#section-4)

範例用 curl 8.14.1 對本機測試端點依序送出 A、B、A，確認了 HTTP method、JSON body 與回應中的廠區。上表的 CDN、權限和瀏覽器案例要用實際部署的報表服務驗收。
