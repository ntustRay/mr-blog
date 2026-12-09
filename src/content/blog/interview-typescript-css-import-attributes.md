---
title: "[Insight] TypeScript 面試題：CSS 匯入漏寫 with，為什麼型別檢查照樣過？"
description: "用 TypeScript 7.1 RC 讓 CSS 匯入宣告要求 type: css，並驗證漏寫屬性、檔名打錯與瀏覽器載入各在哪一關被抓到。"
pubDate: 2026-12-09
category: Frontend
tags: [interview, TypeScript, CSS]
references:
  - title: "Microsoft — Announcing TypeScript 7.1 RC"
    url: "https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-rc/#support-for-import-attributes-in-ambient-modules"
  - title: "MDN — Import attributes"
    url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/import/with"
  - title: "Web Platform DX — CSS import attributes"
    url: "https://web-platform-dx.github.io/web-features-explorer/features/css-modules/"
draft: false
---

## 題目

一個圖表 demo 用瀏覽器原生 ES modules 載入主題。開發者寫了 `import sheet from "./chart-theme.css"`，接著呼叫 `document.adoptedStyleSheets.push(sheet)`。TypeScript 把 `sheet` 判成 `CSSStyleSheet`，瀏覽器卻在載入模組時就報錯。要怎麼讓漏寫 `with { type: "css" }` 在型別檢查時就被抓到？如果把檔名打錯，同一招還有效嗎？

### 必要假設

- 這個 demo 沒有 bundler 接手 CSS。瀏覽器直接執行編譯後的 ES module，目標瀏覽器支援 CSS import attributes，同源伺服器以 `text/css` 提供樣式檔。
- 專案有一份 `declare module "*.css"`，把所有符合副檔名的匯入都宣告成 `CSSStyleSheet`，沒有為個別 CSS 檔提供宣告。這個範例可以用 TypeScript 7.1 RC 驗證。

### 練習用評分（100 分）

| 項目 | 分數 | 要講清楚的事 |
| --- | ---: | --- |
| 定位故障 | 25 | 舊宣告為何放行，瀏覽器又在哪一步失敗 |
| 修正宣告 | 35 | 正確的 import 和 ambient module 寫法，以及舊宣告得如何處理 |
| 驗證邊界 | 25 | 確認漏寫會報錯，再用檔名打錯測出型別檢查的範圍 |
| 選擇與取捨 | 15 | 交代正式站的瀏覽器支援、資產路徑及適合用 `<link>` 的條件 |

## 四級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「把這個 demo 的 `*.css` 宣告改成只匹配 `with { type: "css" }`，匯入時也補上這個屬性。用同一份設定測漏寫、寫錯屬性和檔名打錯。前兩種會被擋，檔名打錯仍能匹配 wildcard，所以部署後還要開頁面確認樣式檔有載到，而且真的套上了。」 | 同時處理宣告、資產載入和畫面結果。 |
| 好 | 「補上 import attribute，再把舊的 `*.css` 宣告換成帶 attribute 的宣告。這樣原本漏寫的那一行就會報錯。」 | 修法正確，還缺資產路徑的檢查。 |
| 普通 | 「在出錯的 import 加 `with { type: "css" }`，讓瀏覽器把檔案載入成 `CSSStyleSheet`。」 | 能修眼前那行，原本的宣告仍會放行下一次漏寫。 |
| 差 | 「把匯入的值用 `as CSSStyleSheet` 轉型，就能交給 `adoptedStyleSheets`。」 | Type assertion 在編譯時就會被移除。瀏覽器仍會在程式取得 `sheet` 之前報錯。 |

## 讓宣告也檢查 import attribute

舊的 ambient module declaration 是專案在 `.d.ts` 裡告訴 TypeScript「符合 `*.css` 的模組會輸出什麼」。它只比對路徑，所以裸匯入也會拿到 `CSSStyleSheet` 型別。瀏覽器端則要靠 `type: "css"` 選擇 CSS 模組的載入方式。漏寫時，瀏覽器會按 JavaScript 模組載入，遇到伺服器回傳的 `text/css` 就會拒絕它。[MDN 的 import attributes 說明](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/import/with)

Microsoft 在 2026 年 12 月 4 日公布的 TypeScript 7.1 RC 支援在 ambient module declaration 加上 import attributes。把宣告限制在 `*.css` 加 `type: "css"` 的組合，編譯器就能擋下漏寫屬性的匯入。這裡要**替換**舊宣告。若同一個 TypeScript project 仍載入無條件的 `*.css` 宣告，漏寫時還是可能匹配到它。[TypeScript 7.1 RC 公告](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-rc/#support-for-import-attributes-in-ambient-modules)

## 用兩個檔案驗證型別檢查

在空目錄執行 `npm init -y` 和 `npm install -D --save-exact typescript@7.1.1-rc`。建立以下檔案。`assets.d.ts` 保持為全域宣告檔，檔案最外層不放 import 或 export。

```ts title="assets.d.ts"
declare module "*.css" with { type: "css" } {
  const sheet: CSSStyleSheet;
  export default sheet;
}
```

```ts title="theme.ts"
import sheet from "./chart-theme.css" with { type: "css" };

document.adoptedStyleSheets.push(sheet);
```

```bash
npx tsc --strict --target ES2022 --lib ES2022,DOM --module ESNext \
  --moduleResolution Bundler --noEmitOnError --outDir dist assets.d.ts theme.ts
```

這裡的 `moduleResolution` 控制 TypeScript 如何解析 import，執行指令仍只會產生 JavaScript。先跑原版，再每次只改一個條件。TypeScript 7.1.1-rc 的實測結果如下。

| 改動 | 型別檢查結果 |
| --- | --- |
| 保留兩個檔案原樣 | 通過，輸出的 `dist/theme.js` 保留 `with { type: "css" }` |
| 移除 import 上的 `with`，保留新宣告 | `TS2307`，找不到符合的模組宣告 |
| 把 import 的 `type` 改為 `"json"`，保留新宣告 | `TS2307` |
| 只把匯入路徑改成不存在的 `./missing.css` | 通過，路徑仍符合 `*.css` 宣告 |
| 移除 import 上的 `with`，宣告也退回無條件的 `*.css` | 通過，重現原本的問題 |

## 用正式頁面的方式測一次載入

把 `theme.ts` 恢復原樣再編譯。在 `dist/` 加入下面兩個檔案，然後執行 `python3 -m http.server 8000 --directory dist`，用支援這項功能的瀏覽器開啟 `http://localhost:8000/`。

```html title="dist/index.html"
<!doctype html>
<meta charset="utf-8">
<p id="chart">Chart preview</p>
<script type="module" src="./theme.js"></script>
```

```css title="dist/chart-theme.css"
#chart { color: rgb(0, 128, 0); }
```

用 Chromium 158.0.8127.0 和本機 HTTP 伺服器實測，正常匯入時文字變綠。路徑改為 `./missing.css` 時，伺服器回 404，文字維持黑色。移除 import attribute 的版本雖然拿到 HTTP 200，瀏覽器仍因 `text/css` 與 JavaScript 模組的 MIME type 不符而拒絕載入。正式站的檢查可以斷言這段文字的 computed color，失敗時先到 DevTools 的 Network 查資產路徑、HTTP 狀態與 `Content-Type`。這一步也能抓到部署時漏複製 CSS 的情況。[TypeScript 公告對檔案查找的說明](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-rc/#support-for-import-attributes-in-ambient-modules)

如果只有一份樣式要套在整頁，`<link rel="stylesheet">` 就能完成，不必經過 JavaScript 匯入。如果需要在多個圖表元件的 Shadow DOM 共用同一個 stylesheet 物件，就可以用這種匯入方式拿到 `CSSStyleSheet`，再交給各元件的 `shadowRoot.adoptedStyleSheets`。導入前要用產品支援的瀏覽器版本驗證 `type: "css"`，因為能執行其他 import attributes 的瀏覽器，未必也支援 CSS。[CSS import attributes 的瀏覽器支援表](https://web-platform-dx.github.io/web-features-explorer/features/css-modules/)
