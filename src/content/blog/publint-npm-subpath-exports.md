---
title: "[Guide] publint 顯示 All good，為什麼 npm 套件的子路徑還是不能 import？"
description: "用三份只差 exports 的 npm tarball 重現兩種 Node.js 錯誤，示範怎麼在 CI 抓出新版誤刪的公開入口。"
pubDate: 2026-12-18
category: "Dev Tools & Quality"
tags: [npm, Node.js, Testing, CI/CD]
draft: false
references:
  - title: "publint CLI"
    url: "https://publint.dev/docs/cli"
  - title: "publint lint rules"
    url: "https://publint.dev/rules"
  - title: "Node.js Packages – Subpath exports"
    url: "https://nodejs.org/api/packages.html#subpath-exports"
---

假設圖表套件的 README 一直教大家用 `import { format } from "axis-demo/format"`。某次整理 `package.json` 後，CI 裡的 `import "axis-demo"` 還能跑，解開 npm 打包的檔案也看得到 `format.js`。升版後，照著 README 寫的程式卻在啟動時就掛了。

先看錯誤碼。如果是 `ERR_PACKAGE_PATH_NOT_EXPORTED`，先查 `exports` 還有沒有公開 `"./format"`。就算檔案有打包進去，Node 也不會自動替它開放這條路徑。

這也是發版前值得多留一個測試的地方。**用 publint 檢查這一版宣告的入口，再從使用者的專案跑一次上一版 README 承諾支援的 import。** 只檢查新版的宣告，很難發現少了哪一條。

## 1. 做一個有兩個入口的套件

準備 Bash、Node.js 24 和 npm 11。以下三步在同一個終端機執行。第一次安裝 publint 需要網路，範例只在本機打包，不會發布。

```bash
mkdir axis-lab && cd axis-lab
npm init -y >/dev/null
npm install -D --save-exact publint@0.3.25
mkdir pkg
cd pkg
echo 'export const version = "1.0.0"' > index.js
echo 'export const format = n => n + " px"' > format.js
cat > package.json <<'JSON'
{
  "name": "axis-demo",
  "version": "1.0.0",
  "type": "module",
  "files": ["index.js", "format.js"],
  "exports": {
    ".": "./index.js",
    "./format": "./missing.js"
  }
}
JSON
```

這裡故意留了一個錯字。`files` 把兩個 JS 檔都包進去，`exports` 卻把 `axis-demo/format` 指到不存在的 `missing.js`。根入口 `"."` 走的是另一個檔案，所以只測根入口會漏掉這個錯。

## 2. 把同一份打包檔交給 publint 和 Node

留在 `axis-lab/pkg`，貼上下面的 Bash 函式。每次呼叫都會建立一個新的使用端目錄，避免重複安裝同名、同版本的套件時讀到前一次的結果。

```bash
probe() (
  set -e
  tgz=$(npm pack --silent)
  tar -tzf "$tgz"
  ../node_modules/.bin/publint "$tgz" || echo "publint exit=$?"
  mkdir "../$1"
  cd "../$1"
  npm init -y >/dev/null
  npm install --offline --no-audit --no-fund "../pkg/$tgz"
  node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { version } from 'axis-demo'
console.log(version)
const { format } = await import('axis-demo/format')
assert.equal(format(8), '8 px')
console.log(format(8))
JS
)
probe typo
```

[publint CLI](https://publint.dev/docs/cli) 可以直接讀取 `.tgz`。第一次執行會指出 `pkg.exports["./format"]` 指向的檔案不存在，結束碼是 1。這裡用 `|| echo` 讓實驗繼續，才看得到 Node 印出 `1.0.0` 後拋出 `ERR_MODULE_NOT_FOUND`。正式 CI 要拿掉這段錯誤處理，讓 lint 失敗時擋下發布。

子路徑刻意用動態 `import()`，讓根入口先印出版本。如果兩個都寫成靜態 import，Node 在載入相依模組時就可能失敗，連第一行輸出都看不到。

## 3. 刪掉那一行，再把它修對

打開 `pkg/package.json`，只把整個 `exports` 欄位換成下面這行，其他欄位保持原樣。

```json
"exports": { ".": "./index.js" }
```

執行 `probe removed`。這次 publint 顯示 `All good!`，Node 卻報 `ERR_PACKAGE_PATH_NOT_EXPORTED`。再把同一欄改成下面這行，執行 `probe fixed`。

```json
"exports": { ".": "./index.js", "./format": "./format.js" }
```

以下是 Linux、Node.js 24.24.0、npm 11.21.3、publint 0.3.25 的實測結果。三次打包都有 `format.js`，根入口也都印出 `1.0.0`。

| 子路徑設定 | publint 結束碼 | 載入 axis-demo/format |
| --- | ---: | --- |
| 指到 missing.js | 1 | ERR_MODULE_NOT_FOUND |
| 只保留根入口 | 0 | ERR_PACKAGE_PATH_NOT_EXPORTED |
| 指到 format.js | 0 | 印出 8 px |

第二次的結果最容易誤判。依照 [Node 的子路徑規則](https://nodejs.org/api/packages.html#subpath-exports)，套件可以只公開根入口，把其他檔案留給內部使用。對 [publint 的檔案檢查](https://publint.dev/rules) 來說，第二份設定裡唯一宣告的 `index.js` 確實存在。光看這份套件，無法得知上一版曾經允許使用者直接載入 `format`。

## CI 要把預期的入口寫在哪裡？

如果已經有[安裝 tarball 的發版測試](../github-actions-07-npm-trusted-publishing/)，可以直接在那個使用端專案加上 README 裡的 import 和一個結果斷言。像這次的 `format(8)`，即使日後有人把它指到另一個存在的檔案，測試也會檢查函式還能不能回傳 `8 px`。

**別只從這次建置產生的 `exports` 自動列出測試清單。** 刪掉 `"./format"` 的那次 commit 也會讓對應的測試一起消失。把要維持相容的用法寫在獨立的測試檔裡，日後真的要移除入口，review 時就能一起看使用者該怎麼改。

如果套件只承諾支援根入口，就保留根入口的使用範例，不必把每個內部檔案都列入測試。這次驗到的是 Node ESM。若 README 還提供 CommonJS、TypeScript 型別或 CSS 匯入範例，分別用 `require()`、使用端的 `tsc --noEmit` 和實際的前端 build 驗收，才能知道這些用法有沒有跟著升版出問題。
