---
title: "[Insight] API 面試題：大檔上傳斷線後，該從哪個 byte 接著傳？"
description: "用截圖測試檔練習設計可續傳 API，拆解 Upload-Offset、併發寫入、完成確認和斷線驗證。"
pubDate: 2026-12-04
category: "Full-stack"
tags: [interview, API, HTTP]
draft: false
references:
  - title: "IETF HTTPbis：Resumable Uploads for HTTP，draft-16"
    url: "https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-resumable-upload-16"
  - title: "Amazon S3：Multipart upload"
    url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html"
---

## 題目

瀏覽器把一份 800 MiB 的截圖測試壓縮檔上傳到團隊工具。網路斷掉前，畫面顯示已送出 320 MiB。重新連線後，API 回報這次上傳只保存了前 288 MiB。下一個 request 要從哪裡開始？如果第一次請求碰巧還在寫，或檔案其實已經收完、只是最後的回應沒到，又該怎麼辦？

### 必要假設

- 瀏覽器已拿到這次上傳專用的 URL，並能讀到原本的檔案。檔案內容和大小在這次上傳期間固定。
- 採用循序追加的 API，同一個 upload resource 一次只接一段資料。伺服器可保留暫存資料，並要求每次操作都驗證使用者是否有權存取該次上傳。
- 800、320 和 288 MiB 都是題目設定。練習參考 IETF HTTPbis 文件正文標示於 2026 年 11 月 23 日發布的 draft-16。它當時是 Internet-Draft。 [Resumable Uploads for HTTP](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-resumable-upload-16)

### 評分項目（100 分，練習用）

| 項目 | 分數 | 要交代的事 |
| --- | ---: | --- |
| 找到續傳位置 | 30 | 用伺服器確認的 byte offset 切出下一段，說清楚本機進度和伺服器狀態的差異 |
| 保護檔案內容 | 30 | 偵測 offset 衝突，處理兩個請求同時寫入和伺服器重啟 |
| 確認最後結果 | 20 | 分開檔案收完和工具成功建立測試資料兩個狀態 |
| 驗證與取捨 | 20 | 設計斷線、重複送出及最後回應遺失的測試，知道何時改用 multipart upload |

## 四級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「從 288 MiB 開始。重連後先對原本的上傳 URL 做 `HEAD`，依 `Upload-Offset` 切原檔。追加時，伺服器把比對 offset、寫入資料和發布新進度放在同一個上傳資源的寫入控制內。遇到 offset 衝突先對齊進度。檔案送完後，依 upload ID 查匯入結果，避免遺失回應就再建一份。測試時在寫入前後各切一次連線，最後比對原檔和輸出的 SHA-256。」 | 能把續傳位置、寫入競爭、檔案完整性和最終結果串起來。 |
| 好 | 「先查伺服器收到多少，從 288 MiB 接著傳。每次追加帶 offset，伺服器發現位置不同就拒絕。」 | 找對起點與衝突處理，還要交代如何防止兩個寫入同時通過，以及怎麼確認匯入結果。 |
| 普通 | 「把檔案切成固定大小的 chunks，失敗就重送最後一段。每段確認後記下 chunk 編號。」 | 固定分段可降低重傳量。這題允許伺服器只保存一段的前半部，還需要確認實際保存到哪個 byte。 |
| 差 | 「進度條已經到 320 MiB，就從那裡接著送，其餘交給 retry。」 | 會跳過伺服器尚未保存的 32 MiB，重試也會一直帶同一個錯誤位置。 |

## 先查 288 MiB，再切原檔

`Upload-Offset` 是伺服器已處理的連續資料長度，單位是 byte。已保存 288 MiB，代表檔案前 `301989888` 個 bytes 已經到位，下一段從 index `301989888` 開始。瀏覽器的進度條可以顯示這一輪已經送出多少，續傳則用伺服器確認的數字。網路層收到資料和應用層保存完資料是兩個時點。 [IETF draft-16 §4.1](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-resumable-upload-16#section-4.1)

1. 上一個傳輸在瀏覽器端已結束或失敗後，用 `HEAD` 查原本的上傳 URL，從成功回應取得 `Upload-Offset`。瀏覽器重開後若需要重新選檔，先確認選回同一份。檔名和大小相同的兩份檔案仍可能有不同內容。
2. 從該位置切一段，以 `PATCH` 追加。依 draft-16，追加請求帶起始 `Upload-Offset`、`Content-Type: application/partial-upload`，以及表示這次是否要傳完的 `Upload-Complete`（中途用 `?0`，最後一段用 `?1`）。
3. 伺服器發現起始 offset 和目前位置不符時，回 `409 Conflict` 並帶正確 offset。確認仍是同一次上傳後，才按新位置重新切檔。如果查到的 offset 小於介面曾顯示的傳送進度，可能是先前有一段沒保存。如果它比伺服器先前已確認的 offset 還小，便違反草案的契約，應停止續傳。 [IETF draft-16 §7–8](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-resumable-upload-16#section-7)

這個 TypeScript 函式只示範切出要追加的 bytes。呼叫端先把伺服器回報的 offset 解析成整數，並確認檔案仍屬於原本的上傳。範例每段最多 16 MiB，實際大小要符合服務端的限制。回傳 `null` 表示原檔沒有剩餘 bytes，應接著查完成狀態。

```ts title="next-upload-part.mts"
export function nextUploadPart(file: Blob, confirmedOffset: number) {
  if (!Number.isSafeInteger(confirmedOffset) ||
      confirmedOffset < 0 || confirmedOffset > file.size) {
    throw new RangeError("Invalid upload offset");
  }
  if (confirmedOffset === file.size) return null;

  const maxPartSize = 16 * 1024 * 1024;
  const end = confirmedOffset + Math.min(maxPartSize, file.size - confirmedOffset);

  return {
    offset: confirmedOffset,
    body: file.slice(confirmedOffset, end),
    reachesFileEnd: end === file.size,
  };
}
```

## 寫入和確認進度要一起設計

假設兩個 `PATCH` 都帶 288 MiB。若兩個 request 都先查 offset，再各自往同一個檔案寫，兩者可能同時看到 288 MiB 並通過檢查。可以讓同一個 upload ID 的追加、取消與進度查詢共用寫入協調機制。後到的寫入在取得控制權後重新比對 offset。若服務有多個 instance，每個 instance 裡各放一把 memory lock 無法保護同一筆資料。 [IETF draft-16 §10](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-resumable-upload-16#section-10)

例如，採用獨立暫存片段的服務可以先把片段寫入暫存儲存，再用一筆 database transaction 檢查目前 offset，提交片段位置和新的 offset。查詢只看已提交的片段。程序若在兩步之間崩潰，沒被引用的暫存片段留待清理，重連後最多重傳那段。這個做法要求已提交的片段仍可讀。若服務遺失了曾經確認的資料，應停用該上傳資源，讓使用者另開一次上傳。 [IETF draft-16 §4.1](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-resumable-upload-16#section-4.1)

最後一段的回應遺失時，檔案可能早已收完。題目的工具可以另提供同一 upload ID 的匯入狀態與結果 ID，讓瀏覽器分辨「還在收檔」「收完等待匯入」「匯入成功」或「匯入失敗」。匯入工作以 upload ID 為唯一鍵，查狀態和重試就能指向同一筆工作。這個狀態查詢是應用層的設計。Draft-16 也允許伺服器在收到對已完成上傳的有效追加請求時重播最後回應。 [IETF draft-16 §8.2](https://datatracker.ietf.org/doc/html/draft-ietf-httpbis-resumable-upload-16#section-8.2)

循序追加只需要追蹤一個連續位置。如果目的地是 S3，且需要多段同時傳，S3 multipart upload 可以各自重傳失敗的 part，最後再組合。這時要保存 upload ID、part number 和對應的 ETag，並清理未完成的上傳。 [Amazon S3 Multipart upload](https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html)

## 怎麼驗證

| 測試 | 預期結果 |
| --- | --- |
| 寫入提交前中斷，接著重連 | 伺服器回舊 offset，客戶端重傳該段，最終檔案的 SHA-256 和原檔相同 |
| 寫入已提交，但回應送出前中斷 | 伺服器回新 offset，客戶端從新位置接續，前一段只出現一次 |
| 同時送兩個相同 offset 的追加請求 | 只有一份資料進入檔案。另一個若進入 offset 比對，應收到新位置和 `409` |
| 最後回應遺失，再查匯入結果 | 回到同一筆匯入工作。完成後拿到原本的結果 ID |
| 暫存片段寫好後重啟，metadata 尚未提交 | 新進度沒有被確認，重試可繼續，暫存片段後續可清理 |

TypeScript 片段用 Node.js 24.22.3 執行，檢查了 288 MiB 的起點、16 MiB 分段、最後一段、已到 EOF 和無效 offset。表格是完整服務的驗收情境。
