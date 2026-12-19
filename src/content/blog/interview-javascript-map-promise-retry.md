---
title: "[Insight] JavaScript 面試題：兩個元件共用一筆請求，為什麼按重試卻沒發出新請求？"
description: "用 Map.getOrInsertComputed() 共用報表查詢的 Promise，追出重試拿到舊錯誤的原因，再控制完成順序，驗證舊請求會不會誤刪新請求。"
pubDate: 2026-12-19
category: Programming & Algorithms
tags: [interview, JavaScript, Promise]
references:
  - title: "ECMAScript｜Map.prototype.getOrInsertComputed"
    url: "https://tc39.es/ecma262/multipage/keyed-collections.html#sec-map.prototype.getorinsertcomputed"
  - title: "MDN｜Map.prototype.getOrInsertComputed()"
    url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map/getOrInsertComputed"
  - title: "MDN｜Promise.prototype.finally()"
    url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/finally"
draft: false
---

## 題目

報表頁的折線圖跟表格同時查詢上週的銷售額。第一次只送出一筆請求，符合預期。請求失敗後，使用者按「重試」，畫面立刻顯示同一個錯誤，Network 面板卻沒多出任何請求。

兩個元件都呼叫下面這個函式。問題出在哪裡？如果使用者還能在查詢途中按「強制更新」，怎麼避免舊請求結束時把新請求從 Map 裡刪掉？

```js
const requests = new Map();

function load(key) {
  return requests.getOrInsertComputed(key, fetchReport);
}
```

### 必要假設

- 同一個分頁共用這個 Map。key 是字串，已區分帳號、日期區間和篩選條件。執行環境支援 `getOrInsertComputed()`。
- `fetchReport(key)` 回傳 Promise，成功時取得解析好的報表資料，失敗時 reject。它不會同步回頭呼叫 `load`。
- 只共用進行中的查詢。強制更新要立刻另開一筆，允許舊請求繼續跑。後續呼叫要跟著最新一筆。

### 練習用評分

| 項目 | 分數 | 得分條件 |
| --- | ---: | --- |
| 找到重試失效的原因 | 25 | 說出 Map 裡存的是什麼，為什麼第二次沒呼叫 fetchReport |
| 決定何時清除 | 25 | 成功和失敗都清除，呼叫端仍能收到原本的結果或錯誤 |
| 處理強制更新 | 30 | 舊請求完成時，能判斷目前的項目是否還屬於它 |
| 驗證 | 20 | 控制兩筆請求完成的順序，檢查實際啟動次數 |

## 四級示範回答

### 很好

「Map 裡還留著上次失敗的 Promise。重試用同一個 key，只會拿到同一個錯誤。把 `finally()` 回傳的 Promise 存進 Map，也把它交給兩個元件。清除前先比對，Map 裡還是這個 Promise 才刪。強制更新時先移除舊項目再載入。測試時讓舊請求先失敗，趁新請求還沒回來再查一次，這次應該共用新請求。」

這個回答把重試和強制更新分開處理，也說出在哪個時間點最容易測出誤刪。

### 好

「用 `finally()` 在查詢結束時刪掉 key，成功或失敗都能重新查。強制更新時先刪掉 key，再呼叫 `load`。」

一般重試可以正常運作。但兩筆請求共用同一個 key，舊的那筆也有機會刪掉新的那筆。

### 普通

「在 `catch` 裡刪掉 key，再把錯誤拋出去，這樣就能重試。」

修好了失敗的情況。成功的報表卻會一直留在 Map，下次開啟同一份報表可能直接看到舊資料。

### 差

「把 `load` 改成 `async`，每次都 `await` 查詢結果，按重試就會重新執行。」

重新執行的是查表那一行。只要 Map 還有這個 key，程式就不會再呼叫 `fetchReport`。

## 為什麼失敗後還查得到這筆資料？

其實在錯誤發生前，Map 就已經存好 Promise 了。依照 [ECMAScript 的查找步驟](https://tc39.es/ecma262/multipage/keyed-collections.html#sec-map.prototype.getorinsertcomputed)，找不到 key 時才會呼叫 callback，接著把它的回傳值存起來。這裡 callback 一回傳 Promise，Map 就有值了。之後 Promise 變成 rejected，Map 裡那一筆仍然存在。

把 `finally()` 接在查詢後面時，要留意它會回傳**另一個 Promise**。只要清除動作正常結束，這個新 Promise 就會保留原本的成功值或失敗原因。下面把它命名為 `current`，讓 Map 存的、呼叫端拿的、清除時比對的都是同一個物件。若拿原始請求的 Promise 去跟 `current` 比，即使從沒按過強制更新，也刪不掉。[MDN 的 finally() 回傳值說明](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/finally)

## 趁新請求還在跑，再查一次

第一次查詢 A 還沒回來，使用者強制更新，啟動 B。這時已經送出兩筆請求，光看次數還分不出程式寫得對不對。**讓 A 先失敗，等 A 的清除動作跑完，再讓表格查一次。** 如果 A 無條件刪掉 key，表格就會啟動第三筆請求。保留 B 的話，總數會停在兩筆。

將下列程式存成 `report.mjs`，用 Node.js 26.14.0 執行 `node report.mjs`。範例用 `Promise.withResolvers()` 讓測試決定每筆查詢何時完成，不需要真的連到報表 API。

```js title="report.mjs"
import assert from 'node:assert/strict';

const pending = new Map();
const calls = [];

function fetchReport(key) {
  const task = Promise.withResolvers();
  calls.push({ key, ...task });
  return task.promise;
}

function load(key) {
  return pending.getOrInsertComputed(key, () => {
    const current = fetchReport(key).finally(() => {
      if (pending.get(key) === current) pending.delete(key);
    });
    return current;
  });
}

function refresh(key) {
  pending.delete(key);
  return load(key);
}

const key = 'sales:last-week';
const a = load(key);
assert.equal(load(key), a);
assert.equal(calls.length, 1);

const b = refresh(key);
assert.notEqual(b, a);
calls[0].reject(new Error('timeout'));
await assert.rejects(a, /timeout/);
assert.equal(load(key), b);
assert.equal(calls.length, 2);

calls[1].resolve(42);
assert.equal(await b, 42);
assert.equal(pending.has(key), false);

const failed = load(key);
calls[2].reject(new Error('offline'));
await assert.rejects(failed, /offline/);
const retry = load(key);
assert.equal(calls.length, 4);
calls[3].resolve(43);
assert.equal(await retry, 43);
console.log('report checks passed');
```

在 Node.js 26.14.0 執行這段程式會印出 `report checks passed`。把條件判斷整行換成 `pending.delete(key);` 再跑一次，測試就會停在 `assert.equal(load(key), b)`。這個測試檢查的是查詢函式的呼叫次數與 Promise 身分，沒有量測 HTTP 流量。

如果目標環境缺少 [getOrInsertComputed()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map/getOrInsertComputed)，可以先用 `pending.get(key)` 找現有的 Promise，找不到才建立 `current` 並執行 `pending.set(key, current)`。清除前仍要做同樣的比對。

最後還有一個畫面上的問題。假設 B 先回來，圖表已經畫好新資料，A 才成功。A 原本的呼叫端仍然會收到舊資料。若兩筆結果都能更新同一張圖，元件也要在寫入畫面前核對目前的請求，否則 Map 清得再正確，圖表還是可能跳回舊數字。
