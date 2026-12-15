---
title: "[Guide] 用 Math.sumPrecise 加總圖表資料，為什麼分批算還是漏掉 1？"
description: "用 ECMAScript 2026 的 Math.sumPrecise 比較逐筆相加、直接加總與合併分批小計，找出圖表加總在哪一步丟了精度。"
pubDate: 2026-12-15
category: "Data & Visualization"
tags: [JavaScript, Data Visualization, Testing]
references:
  - title: "ECMAScript 2026 — Math.sumPrecise"
    url: "https://tc39.es/ecma262/2026/multipage/numbers-and-dates.html#sec-math.sumprecise"
  - title: "MDN — Math.sumPrecise()"
    url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/sumPrecise"
  - title: "core-js — Math.sumPrecise"
    url: "https://core-js.io/docs/features/proposals/math-sumprecise"
relatedPostIds: [typescript-71-es2026-runtime-compatibility]
draft: false
---

圖表在 tooltip 顯示目前視窗內的淨變動量。資料分兩批送來，第一批是 `[1e16, 1]`，第二批只有 `[-1e16]`。逐筆加總會得到 `0`，但一正一負的大值抵銷後，應該還剩 `1`。ECMAScript 2026 的 `Math.sumPrecise()` 能從原始數值算出 `1`。若每批已各自算成一個 `Number`，再用同一個 API 合併，結果仍是 `0`。

這個差異會影響圖表資料層要保留什麼。如果縮放後會用區塊小計重算可見範圍，先確認只存單一小計是否符合誤差要求。只換最後一行的加總函式，救不回已經被捨掉的數字。

## 用兩批資料跑三種加總

在支援的瀏覽器開 DevTools Console，先執行 `typeof Math.sumPrecise`，看到 `"function"` 後，再貼上下面的程式。兩批資料用 `Float64Array` 模擬繪圖前的數值 buffer。這裡刻意挑 `1e16` 和 `1`，因為兩個輸入都能用 `Number` 表示，但它們的和不能。

```js
{
  const chunks = [Float64Array.of(1e16, 1), Float64Array.of(-1e16)];

  function* values() {
    for (const chunk of chunks) yield* chunk;
  }

  let runningTotal = 0;
  for (const value of values()) runningTotal += value;

  const partials = chunks.map((chunk) => Math.sumPrecise(chunk));
  const allValues = Math.sumPrecise(values());
  const mergedPartials = Math.sumPrecise(partials);
  const decimal = Math.sumPrecise([0.1, 0.2]);
  const emptyIsNegativeZero = Object.is(Math.sumPrecise([]), -0);

  if (runningTotal !== 0 || allValues !== 1 || mergedPartials !== 0 ||
      decimal !== 0.30000000000000004 || !emptyIsNegativeZero) {
    throw new Error("Unexpected summation results");
  }

  console.log({ runningTotal, allValues, mergedPartials, decimal, emptyIsNegativeZero });
}
```

在 Chromium 158.0.8127.0 實跑，檢查通過並印出下列數值。Node.js 24.24.0 沒有原生方法，改用 `core-js-pure@3.51.0` 的獨立函式重跑，這五項結果相同。

| 欄位 | 結果 | 發生在哪一步 |
| --- | ---: | --- |
| `runningTotal` | `0` | `1e16 + 1` 先捨入成 `1e16`，再減掉 `1e16`。 |
| `allValues` | `1` | 同一次呼叫拿到三個原始值，等總和算完才轉成 `Number`。 |
| `mergedPartials` | `0` | 第一批的回傳值已捨入成 `1e16`，最後一輪只收到 `[1e16, -1e16]`。 |
| `decimal` | `0.30000000000000004` | `0.1` 和 `0.2` 在進函式前就已是各自的二進位浮點近似值。 |
| `emptyIsNegativeZero` | `true` | 空 iterable 回傳 `-0`。如果空視窗應顯示「無資料」，先依筆數判斷。 |

規格對一般有限數值的定義，是將傳入的 `Number` 以它們實際代表的值精確相加，最後轉回一個 `Number`。因此每次呼叫都可能在回傳時捨入。這也解釋了為什麼分批計算會改變結果，以及為什麼小數輸入的近似誤差仍會留在結果裡。[ECMAScript 2026 規格](https://tc39.es/ecma262/2026/multipage/numbers-and-dates.html#sec-math.sumprecise) · [MDN 範例與相容性資料](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/sumPrecise)

## 圖表資料層要留哪些值？

原始資料還在同一個 Worker 時，可以用一次 `Math.sumPrecise(values())` 走完多段 buffer。Generator 逐筆交出資料，可以省掉合併成一個大陣列的配置，仍得掃過每一筆。若縮放時經常重算大視窗，測量時要把掃描時間算進去。這個例子只驗證數值結果。

若每次平移要靠區塊小計快速更新，就要把「合併區塊之後允許多少誤差」寫成測試。可以先把上面的資料當 regression case，再交換分批位置，確認哪些視窗排列會漏資料。若業務要求保留這種小差值，且系統只持有小計，就得回頭調整聚合。可從原值重算、在查詢層用符合資料型別的精度完成聚合，或在固定單位且值域可控時改用整數累加。若來源已經被轉成低精度的 buffer，也要在轉換前檢查誤差。

這個 API 的標準化與 runtime 支援是兩件事。若共用程式碼同時跑瀏覽器和 Node.js，應在每個支援的執行環境檢查 `typeof Math.sumPrecise`。沒有原生方法時，可評估使用 `core-js-pure/actual/math/sum-precise` 的獨立函式，讓測試環境和正式執行路徑用同一套回歸案例。逐筆相加適合已有可接受誤差的路徑。有精度要求的地方，缺少原生方法時仍要保留同樣的數值要求。[core-js 的 Math.sumPrecise 文件](https://core-js.io/docs/features/proposals/math-sumprecise)
