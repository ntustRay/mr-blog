---
title: "[News] TypeScript 7.1 RC 加入 ES2026，為什麼編譯過了，Node.js 還是報錯？"
description: "用圖表快取測試 Map.getOrInsertComputed，比較 TypeScript 的 lib 設定，以及同一份 JavaScript 在 Node.js 24 和 26 的結果。"
pubDate: 2026-12-06
category: "Frontend"
tags: [TypeScript, JavaScript, Node.js]
draft: false
references:
  - title: "Microsoft — Announcing TypeScript 7.1 RC"
    url: "https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-rc/#target-es2026"
  - title: "TypeScript — TSConfig Reference: lib"
    url: "https://www.typescriptlang.org/tsconfig/lib.html"
  - title: "MDN — Map.prototype.getOrInsertComputed()"
    url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map/getOrInsertComputed"
relatedPostIds:
  - interview-typescript-tsconfig-node-globals
---

圖表依 series ID 快取繪圖用的 buffer。第一次畫 CPU 曲線時配置一塊陣列，下一次重繪沿用同一塊。用 `Map.getOrInsertComputed()` 可以把查找、配置和存回 Map 合成一次呼叫。這段程式在 TypeScript 7.1 RC 開啟 `lib: ["ES2026"]` 後能通過型別檢查。同一份 JavaScript 在實測的 Node.js 26 能執行，在 Node.js 24 則一呼叫就拋出 `TypeError`。共用 TypeScript 套件如果同時跑 browser demo 和 Node.js 測試，可以先用這個差異檢查升級會影響哪一邊。

Microsoft 在 2026 年 12 月 4 日發布 TypeScript 7.1 的 Release Candidate。這版新增 `ES2026` 作為 `target` 和 `lib` 的選項，並把 `Map.getOrInsertComputed()` 等 API 的宣告收進 ES2026。這項變更讓專案可以指定 ES2026 的宣告，省去為了這個方法開啟整組 `ESNext`。在範例中固定 `target` 為 `ES2022`，只調整 `lib`。這樣可以看出是型別宣告改變了檢查結果，而輸出的 JavaScript 仍把這個方法交給 runtime 執行。[TypeScript 7.1 RC 公告](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-rc/#target-es2026) · [TSConfig lib](https://www.typescriptlang.org/tsconfig/lib.html)

## 用同一份 JavaScript 測兩個 Node.js 版本

在空目錄用 Node.js 和 npm 建立範例。以下指令固定 RC 版本，也安裝一個 Node.js 26 執行檔。要重做相容性差異，先在 Node.js 24.22.3 的 shell 執行。

```bash
npm init -y
npm install -D --save-exact typescript@7.1.1-rc node@26.14.0
```

`getOrInsertComputed()` 找到 key 時直接回傳值。找不到時才執行 callback，把算出來的值放進 Map。這裡用陣列的物件 identity 和配置次數檢查快取行為。若改用 `getOrInsert(id, new Float32Array(1024))`，JavaScript 會先建立新陣列再呼叫方法，所以快取命中時也會配置。[MDN 的方法說明](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map/getOrInsertComputed)

```ts title="map-cache.ts"
const cache = new Map<string, Float32Array>();
let allocations = 0;

function getScratchBuffer(seriesId: string) {
  return cache.getOrInsertComputed(seriesId, () => {
    allocations += 1;
    return new Float32Array(1024);
  });
}

const first = getScratchBuffer("cpu");
const second = getScratchBuffer("cpu");
const third = getScratchBuffer("memory");

if (first !== second || first === third || allocations !== 2) {
  throw new Error("Unexpected cache behavior");
}

console.log("allocations:", allocations);
```

先用只包含 ES2022 和 DOM 宣告的設定做型別檢查。這裡加 `DOM` 是為了讓獨立範例取得 `console` 的宣告。

```bash
node node_modules/typescript/bin/tsc --strict --target ES2022 --lib ES2022,DOM --noEmit map-cache.ts
```

預期在 `getOrInsertComputed()` 看到 `TS2550`。接著保留相同的 `target`，換成 `ES2026` 宣告並輸出 JavaScript。

```bash
node node_modules/typescript/bin/tsc --strict --target ES2022 --lib ES2026,DOM --noEmitOnError --outDir dist map-cache.ts
node dist/map-cache.js
./node_modules/.bin/node dist/map-cache.js
```

在 Linux 實測得到以下結果。最後兩列執行的是同一個 `dist/map-cache.js`。打開該檔案可看到 `cache.getOrInsertComputed(...)` 原樣保留。

| 檢查 | 實測結果 |
| --- | --- |
| TypeScript 7.0.2 使用 `--lib ES2026,DOM` | `TS6046`，不接受 `ES2026` 選項 |
| TypeScript 7.1.1-rc 使用 `--lib ES2022,DOM` | `TS2550`，Map 型別缺少該方法 |
| TypeScript 7.1.1-rc 使用 `--lib ES2026,DOM` | 編譯通過並輸出 JavaScript |
| Node.js 24.22.3 執行輸出 | `TypeError: cache.getOrInsertComputed is not a function` |
| Node.js 26.14.0 執行輸出 | 印出 `allocations: 2`，同一個 key 重用原陣列 |

## 共用程式該用哪種寫法？

如果 CI 或套件使用者仍跑在缺少這個方法的 runtime，而且 Map 的值和這個例子一樣一定是陣列，現有的 `get()`、判斷 `undefined`、建立後再 `set()` 就足以保留相同的快取行為。若 Map 允許儲存 `undefined`，則要用 `has()` 區分 key 不存在和已儲存 `undefined`。這種寫法多幾行，能沿用現有的 runtime 支援範圍。

當套件支援的 Node.js 和瀏覽器都提供這個方法，就可以換成 `getOrInsertComputed()`，讓 callback 專心負責 cache miss 時的初始化。MDN 將它列為 2026 年新增的 Baseline 功能，舊版瀏覽器仍要按產品支援下限核對。範例只實測了表列的 Node.js 版本。若圖表在瀏覽器執行，發布前也要在最舊的支援版本執行一次實際 bundle，確認這條快取路徑跑得過。[MDN 相容性資料](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map/getOrInsertComputed#browser_compatibility)
