---
title: "[Guide] Node.js 面試題：截圖比對一跑，為什麼其他 API 也變慢？"
description: "用 CPU 密集的像素比對拆解 Node.js event loop、worker pool 與 ArrayBuffer transfer，並比較 Node.js 26 的實驗性 Web Worker。"
pubDate: 2026-11-30
category: "Full-stack"
tags: [interview, Node.js, Performance, Web Worker]
draft: false
references:
  - title: "Node.js：Don't Block the Event Loop"
    url: "https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop"
  - title: "Node.js v26.9.0 發布紀錄"
    url: "https://nodejs.org/en/blog/release/v26.9.0"
  - title: "Node.js v26.13.1：全域 Worker"
    url: "https://nodejs.org/download/release/v26.13.1/docs/api/globals.html#class-worker"
  - title: "Node.js v26.13.1：Worker threads"
    url: "https://nodejs.org/download/release/v26.13.1/docs/api/worker_threads.html"
  - title: "Node.js v26.13.1：Performance measurement APIs"
    url: "https://nodejs.org/download/release/v26.13.1/docs/api/perf_hooks.html#perf_hooksmonitoreventloopdelayoptions"
relatedPostIds: [interview-node-stream-backpressure]
---

## 題目

截圖比對 API 已經用 `await` 讀檔，但只要開始逐像素比對，同一個 Node.js process 裡的 `/health` 也跟著變慢。瓶頸在哪裡？怎麼改才能讓其他 request 繼續處理？如果程式也會在瀏覽器跑，Node.js 26 新增的全域 `Worker` 值得用嗎？

### 必要假設

- API 收到的是兩張尺寸相同的已解碼 RGBA 截圖。這題只算有幾個像素不同，影像解碼和讀檔時間另計。
- 比對是同步 JavaScript 迴圈。每個 request 要回傳比對結果，服務有多個 request 同時進來。
- Node.js process 仍有 CPU 可分給 Worker。若容器只有一個 CPU 配額，Worker 和主執行緒仍得分同一份 CPU 時間。

### 評分項目（100 分，練習參考）

| 項目 | 分數 | 要交代的事 |
| --- | ---: | --- |
| 找出瓶頸 | 25 | 說清楚同步迴圈為什麼占住 event loop，以及 `await` 能等什麼 |
| Worker 與併發 | 30 | 說清楚工作怎麼進 pool、滿載和 Worker 退出怎麼處理 |
| 資料傳遞 | 25 | 說清楚 copy、transfer 和 buffer 所有權 |
| 版本與驗證 | 20 | 交代兩種 Worker API 的狀態，以及怎麼量排隊、計算與其他 request 的延遲 |

## 四級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「把像素迴圈放到有大小上限的 `worker_threads` pool。兩份輸入若是這個工作獨佔的 `ArrayBuffer`，就用 transfer，主執行緒只收回差異數。佇列塞滿就回 `503`。Worker 中途退出要讓正在跑的 request 失敗並補回 worker。用相同流量分別跑主執行緒版和 pool 版，比 `/health` p95、佇列等待和主執行緒 event loop delay。Node.js 26 的全域 `Worker` 還在實驗階段，適合評估共用瀏覽器的訊息介面。」 | 交代了瓶頸、資料所有權、過載、失敗和量測邊界。 |
| 好 | 「`await` 讀檔結束後，比對迴圈還是會在主執行緒跑。把工作丟給可重用的 Worker pool，傳兩份像素資料，等 Worker 回傳差異數。」 | 已能移開 CPU 工作。還要說明資料如何搬、佇列滿了怎麼辦，以及改善怎麼驗證。 |
| 普通 | 「用 `setImmediate()` 把迴圈切塊，每跑一小段就讓出 event loop。」 | 切塊可以讓其他 callback 有機會執行。計算仍留在主執行緒，吞吐量與切塊成本需要另外量。 |
| 差 | 「把 `diff()` 改成 `async`，再用 `await diff()`，CPU 工作就會移到背景。」 | `async` 改變回傳與等待方式。函式裡的同步迴圈仍在呼叫它的執行緒跑。 |

## 把比對移出主執行緒，佇列也要設上限

`await readFile()` 等的是 I/O。等到兩張圖都讀完，如果接下來在 request handler 裡呼叫同步的 `countDifferentPixels()`，主執行緒就要等迴圈跑完才能繼續處理 `/health` 的 callback。即使先用 Promise 把迴圈包起來，它執行時還是會占用同一條執行緒。[Node.js event loop 指南](https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop)

這題可以在服務啟動時先建好一組 `node:worker_threads` Worker。API 驗證兩張圖的尺寸和 bytes 上限，有空位才把工作派出去。Worker 逐像素掃完後回傳一個數字，API 拿到結果再回應。每個 Worker 跑完一筆就接下一筆，省下每個 request 都啟動執行緒的成本。[Node.js Worker threads 文件](https://nodejs.org/download/release/v26.13.1/docs/api/worker_threads.html)

**設計判斷** 佇列要同時限制工作數和等待中的 bytes。十筆小圖跟十筆大圖占用的記憶體差很多。已達上限且暫時無法接工作時回 `503`，讓 caller 有機會稍後再試。還在排隊的逾時工作可以直接移除。若工作已開始，HTTP 端逾時只會停止等回應，Worker 的同步迴圈仍會跑。需要提早中止時，可以讓 Worker 分段計算、讓出自己的 event loop 以接收取消訊息，或直接終止該 Worker 並補建。要自動重派已 transfer 的工作，得從仍可讀取的輸入來源重建 buffer。

## 什麼時候適合 transfer？

一張 `3840 × 2160` 的 RGBA 截圖有 `3840 × 2160 × 4 = 33,177,600` bytes。兩張圖在範例格式下合計約 `63.3 MiB`，只算解碼後的像素。用 `postMessage()` 傳送兩個一般 `ArrayBuffer` 且沒填 transfer list，會用 structured clone 複製資料。若後續只有 Worker 需要這批像素，就把兩個 `ArrayBuffer` 放進 transfer list。傳送端原本指向這些 buffer 的 views 都會失效，Worker 接手後可直接用收到的 view。[Node.js 的 transfer 與 Buffer 注意事項](https://nodejs.org/download/release/v26.13.1/docs/api/worker_threads.html#considerations-when-transferring-typedarrays-and-buffers)

如果主執行緒還要用原圖做預覽或重試，就先保留可重新讀取的來源，或接受 copy 的成本。另外，Node.js 的 `Buffer` 可能指到內部 pool。處理 transfer 時，先確認 backing buffer 的所有權和範圍。下面範例用 `Uint8Array.of()` 建立各自獨佔的 buffer。

把下列程式存成 `diff.mjs`，執行 `node diff.mjs`。這支程式用一個 Worker 各跑一次 copy 和 transfer，檢查 buffer 長度及比對結果。正式 API 的 pool、佇列與取消仍由服務實作。

```js title="diff.mjs"
import assert from "node:assert/strict";
import { once } from "node:events";
import { Worker, isMainThread, parentPort } from "node:worker_threads";

function countDifferentPixels(before, after) {
  let different = 0;
  for (let i = 0; i < before.length; i += 4) {
    if (
      before[i] !== after[i] || before[i + 1] !== after[i + 1] ||
      before[i + 2] !== after[i + 2] || before[i + 3] !== after[i + 3]
    ) {
      different += 1;
    }
  }
  return different;
}

if (isMainThread) {
  const worker = new Worker(new URL(import.meta.url));
  try {
    for (const transfer of [false, true]) {
      const before = Uint8Array.of(0, 0, 0, 255, 255, 0, 0, 255);
      const after = Uint8Array.of(0, 0, 0, 255, 0, 255, 0, 255);
      const result = once(worker, "message");
      worker.postMessage({ before, after }, transfer ? [before.buffer, after.buffer] : []);
      const [differentPixels] = await result;

      assert.equal(differentPixels, 1);
      assert.equal(before.byteLength, transfer ? 0 : 8);
      assert.equal(after.byteLength, transfer ? 0 : 8);
      console.log(`${transfer ? "transfer" : "copy"}: ${before.byteLength} bytes left, ${differentPixels} pixel changed`);
    }
  } finally {
    await worker.terminate();
  }
} else {
  parentPort.on("message", ({ before, after }) => {
    parentPort.postMessage(countDifferentPixels(before, after));
  });
}
```

**實測** 在 Linux x64 用 Node.js v24.22.3 和 v26.13.1 執行上述程式。Copy 後傳送端每個 view 仍有 `8 bytes`，transfer 後各為 `0 bytes`。兩次都得到 `1` 個不同像素。這組兩像素資料只驗證結果和 buffer 所有權。

## Node.js 26 的全域 `Worker` 可以共用多少程式碼？

**來源事實** Node.js v26.9.0 於 2026-09-16 加入 Web Worker。在 v26.13.1，仍須用 `--experimental-web-worker` 開啟，底層同樣是 `node:worker_threads`。全域 `Worker` 使用較接近瀏覽器的 `postMessage()` 和 `addEventListener()`。它的 `terminate()` 回傳 `undefined`，而 `node:worker_threads` 的 `terminate()` 回傳 Promise。[v26.9.0 發布記錄](https://nodejs.org/en/blog/release/v26.9.0) · [v26.13.1 全域 Worker 文件](https://nodejs.org/download/release/v26.13.1/docs/api/globals.html#class-worker)

**設計判斷** 服務目前只需要在 Node.js 跑，或要掌握 Worker 退出事件，直接使用穩定的 `worker_threads`。如果同一份比對也要在瀏覽器跑，可以先共用 `countDifferentPixels()` 和訊息格式，兩邊各自接上 Worker API。要共用 Worker 入口檔，再用兩個環境跑過同一組測試，特別確認載入路徑與錯誤事件。

**實測** 在同一個 Linux 環境用 v26.13.1 加上 flag 跑最小的 module Worker，送出 `41` 並收回 `42`，也確認 `terminate()` 回傳 `undefined`。

## 怎麼驗證 API 有變順？

1. 用同一批截圖、相同的 request 速率和 CPU 配額，分別跑原本的主執行緒版和 Worker pool 版。每次都混入 `/health`，看它的 p95 延遲，同時記錄比對 API 的 p95 和吞吐量。
2. 在主執行緒用 `monitorEventLoopDelay()` 記錄 p95。用 histogram 的 `percentile(95)` 取得奈秒，除以 `1e6` 轉成毫秒。另記工作在佇列等多久，以及 Worker 實際跑多久。若 `/health` 好轉但比對 API 仍慢，這兩段時間能幫忙找出是在等空位，還是單筆計算很重。[Node.js perf_hooks 文件](https://nodejs.org/download/release/v26.13.1/docs/api/perf_hooks.html#perf_hooksmonitoreventloopdelayoptions)
3. 另外測佇列超過上限、request 逾時、Worker 在工作中退出。確認 `503` 或失敗回應符合 API 約定，排隊的 bytes 能釋放，補建後下一筆能跑。最後用相同輸入核對兩版的差異像素數。
