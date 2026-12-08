---
title: "[Insight] JavaScript 面試題：圖表的時間與數值少了一筆，Iterator.zip() 會怎麼處理？"
description: "用圖表兩欄資料比較 Iterator.zip() 的三種模式，拆解 strict 何時報錯，以及為什麼等長仍可能配錯。"
pubDate: 2026-12-08
category: Programming & Algorithms
tags: [interview, JavaScript]
references:
  - title: "Chrome for Developers｜New in Chrome 153"
    url: "https://developer.chrome.com/blog/new-in-chrome-153"
  - title: "MDN｜Iterator.zip()"
    url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Iterator/zip"
  - title: "TC39｜IteratorZip 演算法"
    url: "https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-iteratorzip"
  - title: "core-js 3.50.0｜Iterator.zip 進入 stable 入口"
    url: "https://github.com/zloirock/core-js/releases/tag/v3.50.0"
draft: false
---

## 題目

圖表收到時間欄 `[10, 20, 30]` 和數值欄 `[4, 7]`。兩欄原本來自同一批查詢結果，前端要逐筆產生 `[時間, 數值]`。怎麼讓少一筆的批次報錯，又能在正常情況下一筆一筆處理？如果畫面只預覽第一筆，還能保證兩欄等長嗎？

### 必要假設

- 兩欄來自同一批有固定順序的資料。上游在拆欄時按同一列順序輸出，合法的缺值也會保留位置。題目中的短欄位是傳遞過程中掉了資料。
- 輸入是有限的同步 iterable，例如 TypedArray 或同步 generator。預覽可以只讀前幾筆，整批匯出則必須完整驗證。

### 練習用評分

| 項目 | 分數 | 檢查什麼 |
| --- | ---: | --- |
| 選對模式 | 30 | 少一筆時要報錯，能說出預設模式會輸出什麼 |
| 解釋報錯時機 | 30 | 知道什麼時候讀到長度差，以及預覽會漏掉什麼 |
| 說明配對前提 | 25 | 分清楚等長、順序一致和依 timestamp 配對 |
| 驗證與取捨 | 15 | 能用短欄位重現，並交代如何避免發布不完整結果 |

## 四級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「兩欄已按列對齊時，用 `Iterator.zip([times, values], { mode: 'strict' })` 逐筆讀。前兩組會正常產出，讀第三組才會發現數值欄提早結束，所以只讀第一組的預覽無法驗證整批。匯出時先寫暫存，等迭代到結尾且沒有錯誤再公開結果。若兩欄有自己的 timestamp，先按 timestamp 配對。」 | 同時處理報錯時機、部分輸出和配對條件。 |
| 好 | 「選 `strict`，讀到一欄先結束就會拋 `TypeError`。如果用預設模式，第三個時間會被忽略。兩邊都是同批 TypedArray 時，可以先比 `length`。」 | 能抓欄長錯誤，還需要交代預覽提早結束和匯出失敗的處理。 |
| 普通 | 「用預設的 `Iterator.zip()`，會得到 `[10, 4]` 和 `[20, 7]`。」 | 輸出對了，但第三個時間消失，呼叫端收不到壞批次的訊號。 |
| 差 | 「用 `longest`，短的欄位補 0，這樣每個時間都有值。」 | 題目要求拒絕壞批次，補 0 會把遺失的讀值畫成真的 0。 |

## 少一筆時，錯誤在哪一步出現？

`Iterator.zip()` 每次被要求產出下一組時，才向各欄取值。對這組輸入，前兩次取值都能湊齊。第三次取值時，才看出兩欄的結尾不同。這道練習題取材自 Chrome 在 2026 年 9 月 8 日公布的 Chrome 153 支援項目。 [Chrome 153 發布文](https://developer.chrome.com/blog/new-in-chrome-153) · [MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Iterator/zip) · [TC39 演算法](https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-iteratorzip)

| 模式 | 第三次取值 |
| --- | --- |
| `shortest`（預設） | 結束迭代，結果只有前兩組 |
| `longest` | 產出 `[30, undefined]`，也可用 `padding` 指定缺值 |
| `strict` | 拋出 `TypeError`，前兩組若已寫出，呼叫端需要自行處理 |

如果兩欄已經是同一批固定長度的 TypedArray，先比 `length` 就能在輸出前擋下欄長錯誤。若兩欄由 generator 逐筆供應，而且事前拿不到總長度，就讓 `strict` 在消費過程中檢查。匯出要求整批成功才可下載時，可以把輸出寫到暫存檔，等迭代與寫入都成功再交付，失敗就丟掉暫存檔。把配對結果全部展開成陣列也能先驗完，但要同時保留整批輸出。

### 可跑的例子

存成 `zip-check.cjs`，在有原生 `Iterator.zip` 的 Node.js 執行 `node zip-check.cjs`。也可以在空目錄安裝 `npm install core-js@3.50.0`，再用 `node -r core-js/stable/iterator/zip zip-check.cjs` 跑同一段。瀏覽器上線前，依目標環境確認 `typeof globalThis.Iterator?.zip === 'function'`，再決定是否需要 polyfill。

```js title="zip-check.cjs"
const assert = require('node:assert/strict');
const times = Float64Array.of(10, 20, 30);
const values = Float64Array.of(4, 7);

assert.deepEqual([...Iterator.zip([times, values])], [[10, 4], [20, 7]]);
assert.deepEqual(
  [...Iterator.zip([times, values], { mode: 'longest' })],
  [[10, 4], [20, 7], [30, undefined]],
);

const pairs = Iterator.zip([times, values], { mode: 'strict' });
assert.deepEqual(pairs.next().value, [10, 4]);
assert.deepEqual(pairs.next().value, [20, 7]);
assert.throws(() => pairs.next(), TypeError);

const preview = Iterator.zip([times, values], { mode: 'strict' }).take(1);
assert.deepEqual([...preview], [[10, 4]]);

assert.deepEqual(
  [...Iterator.zip([times, Float64Array.of(4, 7, 9)], { mode: 'strict' })],
  [[10, 4], [20, 7], [30, 9]],
);
console.log('zip checks passed');
```

## 等長還是可能配錯

假設 A 序列有時間 `10、20`，B 序列有時間 `10、30`。兩邊都只有兩筆，`strict` 會正常跑完，第二組卻把 A 的時間 `20` 配到 B 的時間 `30`。如果需求是比對同一個時間點，而且兩個序列已排序、各自沒有重複 timestamp，可以用兩個游標。時間相同就配對，時間不同就前進較早的一方。這樣只會配到時間 `10`，也能明確決定該如何呈現未配對的時間點。
