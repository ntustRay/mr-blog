---
title: "[Insight] 系統設計面試題：S3 分段上傳後，SHA-256 跟原檔不同就要重傳嗎？"
description: "用同一份資料切兩次，看懂 S3 的 composite checksum，再設計一個能確保驗證和匯入都讀到同一版 ZIP 的流程。"
pubDate: 2026-12-17
category: System Design
tags: [interview, System Design, Node.js]
draft: false
references:
  - title: "AWS 於 2026-04-23 新增五種 S3 checksum 演算法"
    url: "https://aws.amazon.com/about-aws/whats-new/2026/04/s3-five-additional-checksum-algorithms/"
  - title: "Amazon S3 上傳時支援的 checksum 類型"
    url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/checking-object-integrity-upload.html"
  - title: "Amazon S3 分段上傳與 SHA-256 驗證範例"
    url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/tutorial-s3-mpu-additional-checksums.html"
  - title: "CompleteMultipartUpload API"
    url: "https://docs.aws.amazon.com/AmazonS3/latest/API/API_CompleteMultipartUpload.html"
  - title: "GetObject API"
    url: "https://docs.aws.amazon.com/AmazonS3/latest/API/API_GetObject.html"
  - title: "S3 Batch Operations Compute checksum"
    url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/batch-ops-compute-checksums.html"
---

## 題目

CI 把一批截圖打包成 ZIP，算好整份檔案的 SHA-256，再分成三段傳到 Amazon S3。上傳成功，後端拿到的 `ChecksumSHA256` 以 `-3` 結尾，去掉尾碼也跟 CI 的值對不上。要請 CI 重傳嗎？同一個檔名隨時可能被下一次 build 覆寫，怎麼確保比圖服務拿到的是驗過的那一份？

### 必要假設

- 這是自編練習題。CI 透過可信任的 API 先登記 build ID、ZIP 的 byte 數和整檔 SHA-256（Base64）。上傳端無權改這筆紀錄。
- 使用已開啟 Versioning 的 S3 general purpose bucket。建立 multipart upload 時指定 SHA-256，後端負責完成上傳，能讀取指定版本。驗證與匯入期間保留該版本。
- 每次 build 都要獨立驗證。允許背景處理，驗過才能把 ZIP 交給比圖服務。

### 練習用評分項目（100 分）

| 項目 | 分數 | 回答要能說明 |
| --- | ---: | --- |
| 判讀差異 | 30 | 兩個 SHA-256 各自拿什麼當輸入，去掉尾碼為什麼沒用 |
| 資料流 | 30 | 預期值從哪裡來，誰讀取 ZIP，何時允許匯入 |
| 版本與失敗處理 | 25 | 同名覆寫、讀取中斷、內容不符各怎麼處理 |
| 驗證 | 15 | 如何分別測出分段方式改變、內容改變與讀錯版本 |

## 四級示範回答

### 很好

「先別重傳。S3 這個值是拿三段的摘要再算一次，CI 算的是 ZIP 本身。後端要把完成上傳時拿到的 version ID 綁到這次 build。Worker 按版本讀完 ZIP，邊讀邊算整檔 SHA-256，長度和摘要都符合 CI 的紀錄才放行。匯入也指定同一版。測試時在驗完到匯入之間蓋一份同名檔案，確認比圖服務還是讀到舊版。」

這個回答能解釋眼前的差異，還指出該在哪兩次讀取之間製造競爭，才測得到讀錯版本的 bug。

### 好

「S3 回的是 composite checksum。把 ZIP 串流讀回來算整檔 SHA-256，跟 CI 登記的值相同才排入匯入工作。」

算對了資料，但如果工作只記了檔名，排隊期間有人上傳新版，剛才的驗證就沒辦法保證下一次讀取的內容。

### 普通

「三段上傳時都有驗 checksum。把每一段的 checksum 拿回來重算，跟 S3 的結果比對。」

可以檢查這組分段摘要能否重現 S3 的結果。假如 CI 登記完檔案後，上傳程式選錯了 ZIP，各段仍可能全部通過。

### 差

「把 `-3` 去掉，剩下的 Base64 跟 CI 不一樣就重傳。」

就算每個 byte 都正確，沿用同一種切法再傳一次，還是會遇到同一個差異。

## 兩邊都用 SHA-256，究竟算了什麼？

把 ZIP 依序切成 A、B、C 三段。用 `H` 表示 SHA-256，`+` 表示把前後兩串 bytes 接起來。先把 Base64 編碼和尾碼放一旁，兩邊算的是這兩個值。

| 來源 | 計算方式 |
| --- | --- |
| CI 的整檔摘要 | `H(A + B + C)` |
| S3 的分段組合摘要 | `H(H(A) + H(B) + H(C))` |

第二列要接的是各段摘要的原始 bytes。如果手上拿到的是 Base64 字串，要逐段解碼，再依 part number 排序接起來。最後把算出的摘要轉成 Base64，後面接上分段數，這題就是 `-3`。[AWS 的三段驗算範例](https://docs.aws.amazon.com/AmazonS3/latest/userguide/tutorial-s3-mpu-additional-checksums.html)

[AWS 在 2026 年 4 月新增了 SHA-512 等五種演算法](https://aws.amazon.com/about-aws/whats-new/2026/04/s3-five-additional-checksum-algorithms/)。換成 SHA-512 能省下讀回 ZIP 這一步嗎？看 [S3 上傳支援表](https://docs.aws.amazon.com/AmazonS3/latest/userguide/checking-object-integrity-upload.html)，multipart upload 的 SHA-256 和 SHA-512 都只支援 composite。就算 CI 也改算整檔 SHA-512，兩邊餵進去的資料還是不同。

## 驗過 A 版，為什麼最後匯入 B 版？

假設兩次 build 都寫入 `screenshots/latest.zip`。第一個 worker 驗完 A 版，把檔名放進 queue。第二次 build 上傳 B 版後，匯入程式才拿著檔名去讀。[GetObject](https://docs.aws.amazon.com/AmazonS3/latest/API/API_GetObject.html) 預設回傳目前版本，這時讀到的就是 B。光是打開 Versioning，程式還是可能拿錯檔案。

**把 build ID 對應到固定的 bucket、key 和 version ID，驗證與匯入都用這組資料讀檔。** 可以讓背景 worker 直接從資料庫領工作，流程如下。

1. 後端收到 [CompleteMultipartUpload](https://docs.aws.amazon.com/AmazonS3/latest/API/API_CompleteMultipartUpload.html) 的成功結果後，保存回傳的 version ID，將該筆 build 標為 `pending`。直接串 REST API 時要解析完整回應，因為 HTTP 200 的本文仍可能包含錯誤。缺少版本就先停下來，事後查最新版本可能已經是另一份檔案。
2. 驗證 worker 指定 `versionId` 讀取 ZIP。每讀一塊就累加長度，並把 bytes 傳給同一個 hash instance 的 `update()`。讀到結尾才呼叫一次 `digest("base64")`，和 CI 登記的值比對。中途斷線就重新讀同一版，讀完整份卻長度或摘要不符才標為 `rejected`，保留兩邊的值供排查。
3. 比對通過時，只把 build ID、版本和 `pending` 狀態都相符的那筆資料改成 `verified`。匯入程式只領取已驗證的工作，依紀錄指定版本讀取。若該版本已被刪除，回報缺檔，不能退回去讀最新版。

這個做法會讀兩次 ZIP。若匯入和驗證能在同一台機器執行，可以邊驗邊寫到工作專用的暫存檔，通過後直接解壓那份檔案，省下一次 S3 讀取。代價是要預留磁碟空間，並清掉中斷或驗證失敗留下的檔案。

如果要補驗一整批歷史檔案，可以改用 [S3 Batch Operations 的 Compute checksum](https://docs.aws.amazon.com/AmazonS3/latest/userguide/batch-ops-compute-checksums.html)，指定整檔 SHA-256，再把完成報告與 CI 紀錄比對。這是對已存好的物件另做計算。清單裡每一筆都要填版本，漏掉版本欄位會改算最新的物件。

## 用同一份資料換個切點

把下面存成 `checksum.mts`，用 Node.js 24 執行 `node checksum.mts`。範例用六個字元模擬分段計算，不會把這些小片段送到 S3。

```ts title="checksum.mts"
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";

function checksums(parts: string[]) {
  const file = createHash("sha256");
  const composite = createHash("sha256");

  for (const part of parts) {
    file.update(part);
    const bytes = createHash("sha256").update(part).digest();
    composite.update(bytes);
  }

  return {
    full: file.digest("base64"),
    combined: composite.digest("base64") + "-" + parts.length,
  };
}

const a = checksums(["ab", "cd", "ef"]);
const b = checksums(["a", "bcd", "ef"]);
const c = checksums(["ab", "cd", "eF"]);

assert.equal(a.full, b.full);
assert.notEqual(a.combined, b.combined);
assert.notEqual(a.full, c.full);
console.log("三項檢查通過");
```

在 Node.js 24.24.0 執行，三項檢查都通過。前兩組串起來都是 `abcdef`，連尾碼也同樣是 `-3`，只有切點不同。第三組把最後的 `f` 改成 `F`，長度沒變，整檔摘要變了。

這段程式只驗了本機的摘要計算。測完整服務時，可以先暫停匯入程序，等 A 版通過驗證後，再用同一個 key 上傳一份只含 B 圖的 ZIP。恢復匯入後，除了查工作紀錄上的 version ID，還要打開比圖報告，確認裡面出現的是 A 圖。這樣才抓得到資料庫記對版本、下載時卻漏傳 `versionId` 的情況。
