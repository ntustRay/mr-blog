---
title: "[Guide] Framecheck CLI 截圖比對：差 0.1% 的畫面，為什麼 CI 還是綠燈？"
description: "用兩組 100 × 100 PNG 實跑 Framecheck CLI，分辨像素色差容差和單張圖的差異比例，從 report.json 核對放行原因。"
pubDate: 2026-12-10
category: "Dev Tools & Quality"
tags: ["Visual Regression", "Image Diff", "Testing"]
references:
  - title: "Visual Regression Hub CLI 0.1.0 的 npm 文件"
    url: "https://www.npmjs.com/package/@ntustray/visual-regression-cli/v/0.1.0"
relatedPostIds: [visual-regression-project-summary, visual-regression-04-ci-cd, tool-review-24-pixelmatch-odiff-resemble]
draft: false
---

截圖裡一條黑線消失，CI 仍可能通過。以 Framecheck CLI 0.1.0 為例，一張 100 × 100 的圖有 10 個像素改變，差異比例剛好是 0.1%。如果允許每張圖最多差 0.1%，這張圖會被放行，報告還是會標成 `changed`。

把批次截圖接到 CI 前，可以先用兩張小圖驗證這個行為。一張只改成淺灰，另一張改成黑色。兩張圖改的面積相同，這樣就能看出改的是像素計數，還是 CI 的放行條件。

| 參數 | 何時使用 | 對報告的影響 |
| --- | --- | --- |
| `--threshold` | 比對同一座標的像素顏色時 | 被容差接納的色差不計入 `changedPixels` |
| `--max-diff-ratio` | 算出單張圖的差異比例後 | 可以放行仍有 `changedPixels` 的圖片，原有差異會留在報告 |

兩個參數的定義見 [CLI 套件文件](https://www.npmjs.com/package/@ntustray/visual-regression-cli/v/0.1.0)。下面的數字來自公開套件與合成圖的獨立驗證。

## 1. 做兩組只有 10 個像素不同的 PNG

在 Bash 開一個空資料夾。CLI 需要 Node.js 20.19 以上和對應平台的 native binary，安裝時保留 npm optional dependencies。這個練習用 Linux x64、Node.js 24.22.3 驗證。

```bash
mkdir framecheck-tolerance-lab
cd framecheck-tolerance-lab
npm init -y
npm install --save-exact @ntustray/visual-regression-cli@0.1.0 pngjs@7.0.0
```

存成 `fixture.cjs`。每張圖先填白，再把 current 圖同一列的 10 個像素改成淺灰或黑色。每個像素佔 4 bytes，修改前 3 個 color channels，保留 alpha 為 255。

```javascript title="fixture.cjs"
const { mkdirSync, writeFileSync } = require('node:fs');
const { PNG } = require('pngjs');

for (const dir of ['baseline', 'current']) {
  mkdirSync(dir, { recursive: true });
  for (const [name, tone] of [['subtle', 240], ['critical', 0]]) {
    const png = new PNG({ width: 100, height: 100 });
    png.data.fill(255);
    if (dir === 'current') {
      for (let x = 20; x < 30; x++) {
        const offset = (50 * png.width + x) * 4;
        png.data.fill(tone, offset, offset + 3);
      }
    }
    writeFileSync(`${dir}/${name}.png`, PNG.sync.write(png));
  }
}
```

```bash
node fixture.cjs
```

兩邊目錄都有 `subtle.png` 與 `critical.png`。CLI 用相對路徑配對，檔名一樣才會比到對應的圖。

## 2. 每次只放寬一個門檻

下方指令會印出每次的 exit code，再從 `report.json` 列出每張圖的計數與狀態。這裡用 `||` 接住預期的紅燈，讓三次實驗能在同一個 shell 裡跑完。

```bash
for config in 'strict 0 0' 'color 0.1 0' 'area 0 0.001'; do
  read -r name threshold ratio <<< "$config"
  code=0
  npx --no-install vrh baseline current --threshold "$threshold" \
    --max-diff-ratio "$ratio" --output "report-$name" --quiet || code=$?
  printf '%s exit=%s\n' "$name" "$code"
  node -e 'const report = require(process.argv[1]); console.table(report.results.map(({ path, status, changedPixels }) => ({ path, status, changedPixels })))' "./report-$name/report.json"
done
```

| 設定 | 淺灰線 `subtle.png` | 黑線 `critical.png` | Exit code |
| --- | --- | --- | --- |
| 兩個參數都設為 `0` | 10 pixels，`changed` | 10 pixels，`changed` | `1` |
| 色差容差設為 `0.1` | 0 pixels，`matched` | 10 pixels，`changed` | `1` |
| 差異比例設為 `0.001` | 10 pixels，`changed` | 10 pixels，`changed` | `0` |

第二次的淺灰線仍在 current 圖裡，只是計數降為 0。第三次則保留兩張圖各自的 `diffRatio: 0.001`，因為 10 ÷ 10,000 剛好等於允許值，兩張都通過。可以打開 `report-area/index.html` 找 `critical.png`，再對照 JSON。這組純色圖只用來驗證參數和 exit code，實際畫面還會受到字型、DPR、渲染環境和內容變動影響。

## 3. 用實際畫面決定 CI 要放行什麼

先固定瀏覽器版本、viewport、DPR 和測試資料，重跑同一畫面的擷取。若仍有可接受的微小色差，就挑一張正例和一張一定要擋的畫面，調 `--threshold` 後確認兩張各自的 `changedPixels`。若產品確實容許局部變動，再評估 `--max-diff-ratio`。整頁比例容易稀釋一小塊但重要的變動，例如圖表游標或按鈕上的 icon，可以把關鍵元件另外截圖，使用更嚴格的設定。

正式 CI 直接執行比對指令並保留它的 exit code。依套件文件，`1` 也可能代表缺圖或尺寸差異，`2` 則代表輸入或圖片處理錯誤。上傳報告時保留整個輸出目錄，從 JSON 的逐圖狀態判斷原因，HTML 才能載入對應的圖片資產。既有的 [GitHub Actions 報告保存範例](../github-actions-04-debug-artifact/) 有寫如何在檢查出現紅燈時仍上傳 Artifact。
