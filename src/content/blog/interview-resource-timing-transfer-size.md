---
title: "[Insight] 效能面試題：transferSize 是 300，就能判定伺服器回了 304 嗎？"
description: "報表第二次載入時，伺服器記下 304，fetch 卻拿到 200。用空回應當反例，對照 Resource Timing 和伺服器紀錄，分清楚省下的是報表內容還是整趟請求。"
pubDate: 2026-12-16
category: Frontend
tags: [interview, Performance, HTTP, JavaScript]
draft: false
references:
  - title: "W3C Resource Timing（2026-12-11 候選推薦草案）"
    url: "https://www.w3.org/TR/2026/CRD-resource-timing-20261211/"
  - title: "WHATWG Fetch Standard｜HTTP-network-or-cache fetch"
    url: "https://fetch.spec.whatwg.org/#http-network-or-cache-fetch"
  - title: "RFC 9111｜HTTP 快取驗證"
    url: "https://www.rfc-editor.org/rfc/rfc9111.html#section-4.3.3"
---

## 題目

同一份報表連開兩次。第二次，伺服器記下 `304`，前端的 `fetch` 卻拿到 `200`，而且整份報表都讀得出來。兩邊的紀錄對得起來嗎？

同事想在效能儀表板上把 `transferSize === 300` 的紀錄都算成 `304`，用來回答「有多少次開報表，完全不用等伺服器？」這個算法有哪兩個問題？

### 必要假設

- 同源 GET，瀏覽器開著 HTTP 快取，直接連到伺服器。沒有 CDN、Service Worker、轉址或壓縮。
- 第一次拿到的報表有內容，回應帶有 `ETag: "v1"` 和 `Cache-Control: no-cache`。第二次開啟時內容沒變，由瀏覽器自行驗證快取。
- 儀表板也收錄其他報表，有些查無資料時會回 `200` 和空的 body。這是依 [W3C 2026 年 12 月 11 日的 Resource Timing 草案](https://www.w3.org/TR/2026/CRD-resource-timing-20261211/)設計的練習題。

### 練習用評分項目

| 項目 | 分數 | 答題時要講清楚的事 |
| --- | ---: | --- |
| 解釋兩個狀態碼 | 30 | 誰收到 304？交給 JavaScript 的內容來自哪裡？ |
| 找出反例 | 25 | 哪種 200 也會讓 transferSize 等於 300？ |
| 選對指標 | 25 | 哪些情況省下傳輸內容，哪些連請求都省了？ |
| 驗證 | 20 | 用同一組請求對照前端與伺服器紀錄 |

## 四級示範回答

### 很好

> 不能這樣算。空的 200 也會得到 300，而且真的收到 304，瀏覽器也已經等了伺服器一趟。第二次開報表時，瀏覽器帶著舊的 ETag 去問版本，收到 304 後就把快取裡的 200 和報表內容交給前端。要量完全沒送出請求的比例，先在這批同源請求裡找 transferSize 為 0 的紀錄，再抽樣對照伺服器有沒有收到請求。304 另外統計。

這個回答分開處理兩個錯誤。光靠 300 會把空回應算進去，就算能準確數出 304，仍然答錯了儀表板要問的問題。

### 好

> 伺服器回 304，瀏覽器沿用上次的報表，所以 fetch 讀到 200 很合理。要確認有沒有省掉請求，可以連開兩次，看看伺服器第二次有沒有收到 GET。

知道該去哪裡查，也分得出本機讀取和重新驗證。少了空回應的例子，還沒說明為什麼連統計 304 都不能只看 300。

### 普通

> 304 表示報表沒變，可以沿用快取。把 transferSize 等於 300 的次數除以開啟次數，就知道快取命中率。

說對了報表來源，卻把「用到快取」和「不用等伺服器」算在一起。連線往返時間長時，使用者仍然會等。

### 差

> fetch 回 200 就是重新下載了整份報表。先把 ETag 拿掉，避免兩邊記到不同的狀態碼。

只看 JavaScript 收到的結果，無法判斷網路上傳了多少內容。這題拿掉唯一的版本識別資訊，反而讓伺服器少了判斷能否沿用舊報表的依據。

## 第二次開報表，哪一步還在等？

`no-cache` 允許瀏覽器存下報表，但下次要用之前得先驗證。瀏覽器送出 `If-None-Match: "v1"`，伺服器比對後回 `304 Not Modified`，這次不用再送報表內容。[RFC 9111 的驗證流程](https://www.rfc-editor.org/rfc/rfc9111.html#section-4.3.3)說明了快取何時能沿用先前的回應。

接下來才輪到 JavaScript。[Fetch Standard](https://fetch.spec.whatwg.org/#http-network-or-cache-fetch) 規定，瀏覽器自行重新驗證並收到 304 時，會更新快取裡的 headers，取出原本存的回應，並把快取狀態標成 `validated`。原本存的是 200，所以程式讀到 200。這也解釋了為什麼第二次還能讀到完整內容。

那 300 是哪裡來的？依 [Resource Timing 的 transferSize 計算規則](https://www.w3.org/TR/2026/CRD-resource-timing-20261211/#dom-performanceresourcetiming-transfersize)，直接用本機快取時回傳 0，驗證後沿用快取時回傳 300，其他情況則是編碼後的 body 大小加 300。規格用固定值代替實際的 HTTP headers 大小，避免從大小推測某些 Cookie 是否存在。

所以一份空報表就能測出算法的問題。第一次抓它，伺服器回 200，body 是 0 bytes，加上 300 後，數字和驗證成功的報表一模一樣。

## 跑五次 fetch，伺服器會收到幾次？

把下面的檔案存成 `demo.mjs`，用 Node.js 執行 `node demo.mjs`。終端機會印出路徑、收到的 `If-None-Match` 和送出的狀態碼。範例只比對這次測試會送出的單一 ETag。

```js title="demo.mjs"
import { createServer } from 'node:http';

createServer((req, res) => {
  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    return res.end('<title>Cache test</title>Open DevTools');
  }
  if (!['/report', '/empty', '/fresh'].includes(req.url)) {
    res.writeHead(404);
    return res.end();
  }

  const tag = '"v1"';
  const validator = req.headers['if-none-match'];
  const status = validator === tag ? 304 : 200;
  console.log(req.url, validator ?? '-', status);
  res.writeHead(status, {
    ETag: tag,
    'Cache-Control': req.url === '/fresh' ? 'max-age=600' : 'no-cache',
  });
  res.end(status === 304 || req.url === '/empty' ? '' : 'id\n42\n');
}).listen(8123, '127.0.0.1');
```

用新的無痕視窗開啟 `http://127.0.0.1:8123/`，確認 DevTools 的 Network 面板沒有勾選 **Disable cache**。在 Console 執行一次以下程式。每次都等內容讀完再送下一筆，這樣同一個網址的最後一筆紀錄就對應到剛完成的請求。

```js
(async () => {
  const rows = [];
  for (const path of ['/report', '/report', '/empty', '/fresh', '/fresh']) {
    const url = new URL(path, location.href).href;
    const response = await fetch(url);
    const bytes = (await response.arrayBuffer()).byteLength;
    const entry = performance.getEntriesByName(url, 'resource').at(-1);
    rows.push({ path, status: response.status, bytes,
      transferSize: entry.transferSize, encodedBodySize: entry.encodedBodySize });
  }
  console.table(rows);
  return rows;
})()
```

在 Linux x64、Node.js 24.24.0、Headless Chromium 158.0.8127.0 下，用 Playwright 開三個獨立的瀏覽器環境各跑一輪，三輪結果相同。下表的大小單位都是 bytes。

| 路徑與次序 | 伺服器回應 | fetch 狀態 | 程式讀到的大小 | transferSize | encodedBodySize |
| --- | --- | ---: | ---: | ---: | ---: |
| /report 第一次 | 200 | 200 | 6 | 306 | 6 |
| /report 第二次 | 304 | 200 | 6 | 300 | 6 |
| /empty 第一次 | 200 | 200 | 0 | 300 | 0 |
| /fresh 第一次 | 200 | 200 | 6 | 306 | 6 |
| /fresh 第二次 | 沒收到請求 | 200 | 6 | 0 | 6 |

第二、三列連 `fetch` 的狀態碼都相同。這次能靠 `encodedBodySize` 分辨，是因為第一份報表有 6 bytes。若把 `/empty` 再抓一次，原本存的內容也是空的，驗證成功時依規格仍會得到 300 和 0。要確認實際回了幾次 304，直接查伺服器紀錄。

**五次讀取，伺服器收到四次 GET，只有一次完全省掉請求。** 原算法會算出 2/5，真正不用等伺服器的是 1/5。這個分母來自前端，光看伺服器紀錄會漏掉最後一次開啟。

差別在 `/fresh` 允許瀏覽器在 600 秒內直接使用仍然新鮮的回應。如果報表每次開啟都得確認版本，就保留重新驗證，另外量從按下按鈕到報表顯示花了多久。只有在業務允許這段時間內看不到更新時，才適合用這樣的 `max-age` 省下往返。
