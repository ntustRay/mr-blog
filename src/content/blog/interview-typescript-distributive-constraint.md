---
title: "[Insight] TypeScript 面試題：明明寫了 Current extends All，為什麼升到 7.1 還是報錯？"
description: "圖表選單要排除目前的圖表。用 TypeScript 7.0 和 7.1 重現 TS2344，拆開 union 看泛型限制在哪裡失效，再測出加上方括號會放過哪個錯誤。"
pubDate: 2026-12-20
category: Frontend
tags: [interview, TypeScript]
references:
  - title: "Microsoft — Announcing TypeScript 7.1"
    url: "https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/"
  - title: "TypeScript Handbook — Distributive Conditional Types"
    url: "https://www.typescriptlang.org/docs/handbook/2/conditional-types.html#distributive-conditional-types"
  - title: "TypeScript Handbook — Exclude"
    url: "https://www.typescriptlang.org/docs/handbook/utility-types.html#excludeuniontype-excludedmembers"
draft: false
---

## 題目

圖表目前是折線圖（`line`），切換選單只能選長條圖（`bar`）或圓餅圖（`pie`）。下面這段程式在 TypeScript 7.0 可以編譯，升到 7.1 後，`Option<All, Current>` 裡的 `Current` 卻報了 `TS2344`。外層已經寫了 `Current extends All`，為什麼還不夠？

```ts title="menu.ts"
type Option<Allowed extends string, Current extends Allowed> = {
  target: Allowed
  current: Current
}

type Menu<All extends string, Current extends All> =
  All extends Current ? never : Option<All, Current>

type Choices = Menu<"line" | "bar" | "pie", "line">
const valid: Choices = { current: "line", target: "bar" }
```

同事把判斷改成 `[All] extends [Current]`，錯誤就消失了。這個改動可以合併嗎？請用一筆選單資料證明你的判斷，再給出修法。

### 必要假設

`All` 是有限個字串 literal 組成的 union，`Current` 是編譯時已知的單一圖表種類。每筆選單資料都要記錄目前的圖表和切換目標。這題只檢查型別，畫面如何產生選項另行處理。

### 練習用評分（100 分）

| 項目 | 分數 | 得分條件 |
| --- | ---: | --- |
| 解釋錯誤 | 30 | 代入 `bar`，說出哪兩個型別不符合限制 |
| 審查改動 | 25 | 舉出加上方括號後會通過的錯誤資料 |
| 修正型別 | 30 | 限制目前的圖表，也排除不能切換的目標 |
| 驗證 | 15 | 測兩個合法目標、原圖表和清單外的值 |

## 四級示範回答

### 很好

「先保留 `Current extends All`，把 `target` 寫成 `Exclude<All, Current>`。原本拆到 `bar` 那一支時，`Option` 要求 `line` 是 `bar` 的子型別，當然不成立。加方括號會讓整組一起比較，連 `line` 切到 `line` 都過得了。測試要確認 `bar` 和 `pie` 都能選，`line` 和清單外的 `scatter` 都被擋下來。」

這個回答能指出出錯的分支，也能用同一組測試判斷兩種修法有沒有保留需求。

### 好

「用 `Exclude<All, Current>` 算出可以切換的目標，`current` 繼續用 `Current`。如果改用方括號，`target` 還是整份清單，選單就能選到目前的圖表。」

修法和反例都對。再往下追問一步，原本的 `All` 到了 `Option` 裡，還剩下哪些值？

### 普通

「把 `Option` 的第二個限制放寬成 `Current extends string`。外面已經檢查過目前的圖表，裡面只要存字串就好。」

這樣能讓題目的 `Menu` 運作，但單獨使用 `Option<"bar", "scatter">` 也會通過。若要放寬限制，得先確認其他地方有沒有靠 `Option` 檢查清單成員。

### 差

「加上方括號後編譯通過，原本也有檢查 `Current extends All`，可以合併。」

這只確認目前的圖表在清單內。就算 `current` 和 `target` 都是 `line`，也符合這項限制。

## 把三種圖表分開看

`All extends Current` 左邊直接使用型別參數 `All`。傳入 union 時，TypeScript 會逐一判斷每個成員，再把結果合起來。這個行為叫做 [distributive conditional types](https://www.typescriptlang.org/docs/handbook/2/conditional-types.html#distributive-conditional-types)。

| 這一輪的 All | 判斷 | 走到哪裡 |
| --- | --- | --- |
| `"line"` | `"line" extends "line"` 成立 | `never`，排除這一項 |
| `"bar"` | 不成立 | `Option<"bar", "line">`，不符合限制 |
| `"pie"` | 不成立 | `Option<"pie", "line">`，不符合限制 |

外層只保證 `"line"` 屬於整份清單。拆到 `"bar"` 時，`Option` 的第一個參數只剩 `"bar"`，第二個參數卻仍是 `"line"`。兩個不同的字串 literal 無法滿足 `Current extends Allowed`。

[Microsoft 在 2026 年 12 月 17 日發布的 TypeScript 7.1 公告](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/)說明了這項變更。舊版已經會逐項判斷，但檢查泛型限制時沒有區分原本的參數和拆開後的成員。7.1 會在檢查 `Menu` 定義時就指出這個問題，表格是用具體值解釋原因。

## 用一筆資料審查方括號的改動

把 `menu.ts` 的條件換成 `[All] extends [Current]`，再加上這一行。

```ts
const bad: Choices = { current: "line", target: "line" }
```

加上方括號後，編譯器會一次拿整份清單跟 `"line"` 比。清單還有 `"bar"` 和 `"pie"`，所以條件不成立，走到 `Option<All, Current>`。這時 `target` 拿到完整的 `All`，連剛才要排除的 `"line"` 也在裡面。

## 只從切換目標排除目前的圖表

把「目前是哪一種圖表」留在 `current`，只對 `target` 做篩選。[`Exclude`](https://www.typescriptlang.org/docs/handbook/utility-types.html#excludeuniontype-excludedmembers) 會移除可以指派給 `Current` 的成員，這裡剛好留下 `"bar" | "pie"`。這樣就不需要把篩選後的單一目標再當成整份清單傳給 `Option`。

```ts title="fixed.ts"
type Menu<All extends string, Current extends All> = {
  current: Current
  target: Exclude<All, Current>
}

type Choices = Menu<"line" | "bar" | "pie", "line">
const bar: Choices = { current: "line", target: "bar" }
const pie: Choices = { current: "line", target: "pie" }

// @ts-expect-error 不能切回目前的圖表
const same: Choices = { current: "line", target: "line" }
// @ts-expect-error 選單沒有 scatter
const other: Choices = { current: "line", target: "scatter" }
// @ts-expect-error 目前的圖表也要在清單內
type UnknownChart = Menu<"line" | "bar", "pie">
```

在空目錄存好原版 `menu.ts` 和修正版 `fixed.ts`，用 Node.js 和 npm 分別執行兩版編譯器。每次只檢查一個檔案，避免兩份同名型別互相干擾。

```bash
npm init -y
npm install -D --save-exact typescript@7.1.2
npm install --prefix old typescript@7.0.2
node old/node_modules/typescript/bin/tsc --strict --noEmit menu.ts
node node_modules/typescript/bin/tsc --strict --noEmit menu.ts
```

以下是 Linux 上的實測結果。測修正版時，把最後兩行的檔名換成 `fixed.ts`。

| 測試 | TypeScript 7.0.2 | TypeScript 7.1.2 |
| --- | --- | --- |
| 原版 `menu.ts` | 通過 | `TS2344` |
| 加方括號並加入 `bad` | 通過 | 通過，放行了錯誤目標 |
| `fixed.ts` 保留三行 `@ts-expect-error` | 通過 | 通過 |
| `fixed.ts` 刪掉三行註解，保留錯誤資料 | 兩個 `TS2322`、一個 `TS2344` | 兩個 `TS2322`、一個 `TS2344` |

保留 `@ts-expect-error` 時，下一行必須出現型別錯誤，否則編譯器會回報這行註解多餘。拿掉註解再跑一次，就能確認兩個 `TS2322` 都指向 `target`，`TS2344` 則指向不在清單內的 `"pie"`。

如果 `Current` 來自尚未縮小型別的狀態，例如 `"line" | "bar"`，`Exclude` 會把兩種都移除，只剩 `"pie"`。這時要先依實際的 `current` 分支處理，或在產生選單時用 `filter` 排除當下的值。型別本身不會把畫面上的選項移掉。
