---
title: "[Guide] 截圖上的黑框看得見，下載的 PNG 也有遮住嗎？"
description: "用一張合成截圖測試 CSS 遮罩和 Canvas 像素覆寫，重新解碼下載用的 PNG，逐一驗證遮蔽範圍及框外像素。"
pubDate: 2026-12-13
category: Frontend
tags: [Canvas, Image Processing, Testing]
references:
  - title: Pixel Workbench 正式站
    url: https://pixel-workbench-eta.vercel.app/
  - title: Pixel Workbench 人臉馬賽克實作
    url: https://github.com/ntustRay/pixel-workbench/blob/825ed0878747e4ccad9800edbd3d0cee1f87b5a6/src/features/privacy.ts
  - title: HTML Standard 的 Canvas PNG 序列化規則
    url: https://html.spec.whatwg.org/multipage/canvas.html#dom-canvas-toblob-dev
  - title: MDN Canvas getImageData
    url: https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/getImageData
relatedPostIds: [pixel-03-batch-webp-export, pixel-04-browser-image-pipeline]
draft: false
---

要把一張 Bug 截圖貼到公開 Issue，通常會先把帳號或識別碼蓋掉。如果黑框是疊在 Canvas 上方的 DOM 元素，預覽會看起來正確，但按下載時，`canvas.toBlob()` 只會編碼 Canvas 的 bitmap，螢幕上那層黑框不會跟進 PNG。這個錯誤可以用一張合成圖抓出來。先保留一個會失敗的 CSS 黑框版本，再把黑框畫進要匯出的 Canvas，最後把兩份 PNG 解碼，逐一檢查指定區域。[HTML Standard 的 toBlob 規則](https://html.spec.whatwg.org/multipage/canvas.html#dom-canvas-toblob-dev)

[Pixel Workbench 正式站](https://pixel-workbench-eta.vercel.app/)目前有「人臉馬賽克」。公開程式根據偵測到的人臉框，將框內的圖縮小再放大。截圖上的識別碼有不同的輸入與驗收方式。使用者要能指定任何矩形，匯出時把框內像素全部換成不透明色。下面是獨立練習，用來驗證這個行為。[人臉馬賽克實作](https://github.com/ntustRay/pixel-workbench/blob/825ed0878747e4ccad9800edbd3d0cee1f87b5a6/src/features/privacy.ts)

## 1. 用同一張圖做出兩種黑框

把下面存成 `redact.html`，直接用瀏覽器開啟。合成圖以橘色欄位代表一段虛構識別碼，框為 `x=20, y=18, width=104, height=22`，單位都是 Canvas bitmap 的 pixels。頁面會先顯示有 CSS 黑框的預覽，接著產生兩份可下載的 PNG 和檢查結果。

```html title="redact.html"
<!doctype html>
<meta charset="utf-8">
<style>
  #preview { position: relative; display: inline-block; }
  #preview canvas { display: block; }
</style>
<div id="preview"></div>
<pre id="result"></pre>
<script type="module">
  function makeCanvas(width, height) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    return canvas
  }

  function encodePng(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) resolve(blob)
        else reject(new Error('PNG 編碼失敗'))
      }, 'image/png')
    })
  }

  const box = { x: 20, y: 18, width: 104, height: 22 }
  const source = makeCanvas(160, 60)
  const original = source.getContext('2d')
  original.fillStyle = '#ffffff'
  original.fillRect(0, 0, source.width, source.height)
  original.fillStyle = '#ff9900'
  original.fillRect(box.x, box.y, box.width, box.height)
  original.fillStyle = '#222222'
  original.font = '13px monospace'
  original.fillText('DEMO-0182', box.x + 6, box.y + 15)

  const overlay = document.createElement('div')
  Object.assign(overlay.style, {
    position: 'absolute',
    left: `${box.x}px`,
    top: `${box.y}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    background: '#000',
  })
  document.querySelector('#preview').append(source, overlay)

  const output = makeCanvas(source.width, source.height)
  const ctx = output.getContext('2d')
  ctx.drawImage(source, 0, 0)
  ctx.fillStyle = '#000'
  ctx.fillRect(box.x, box.y, box.width, box.height)

  const expected = original.getImageData(0, 0, source.width, source.height)
  const result = document.querySelector('#result')

  for (const [name, canvas] of [['css-only', source], ['filled', output]]) {
    const blob = await encodePng(canvas)
    const bitmap = await createImageBitmap(blob)
    const decoded = makeCanvas(bitmap.width, bitmap.height)
    const read = decoded.getContext('2d')
    read.drawImage(bitmap, 0, 0)
    bitmap.close()

    const sameSize = decoded.width === expected.width &&
      decoded.height === expected.height
    if (!sameSize) throw new Error('輸出尺寸不符')

    const { data } = read.getImageData(0, 0, decoded.width, decoded.height)
    let inside = true
    let outside = true

    for (let y = 0; y < decoded.height; y++) {
      for (let x = 0; x < decoded.width; x++) {
        const i = (y * decoded.width + x) * 4
        const covered = x >= box.x && x < box.x + box.width &&
          y >= box.y && y < box.y + box.height
        if (covered) {
          if (data[i] !== 0 || data[i + 1] !== 0 ||
              data[i + 2] !== 0 || data[i + 3] !== 255) inside = false
        } else {
          for (let channel = 0; channel < 4; channel++) {
            if (data[i + channel] !== expected.data[i + channel]) {
              outside = false
            }
          }
        }
      }
    }
    result.textContent += `${name}: inside=${inside}, outside=${outside}\n`

    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `${name}.png`
    link.textContent = link.download
    document.body.append(link, document.createElement('br'))
  }
</script>
```

## 2. 檢查的是重新解碼的 PNG

下表是這個練習在桌面 Chromium 的結果。也可以下載兩份 PNG 用圖片檢視器開啟，直接看哪一張還留著橘色欄位。

| 檔案 | 框內全部是不透明黑色 | 框外 RGBA 和來源圖相同 |
| --- | --- | --- |
| `css-only.png` | 否 | 是 |
| `filled.png` | 是 | 是 |

只抽框中心的一個像素，可能剛好漏掉邊緣殘留的字。範例把左、上界納入，把右、下界排除，檢查整個矩形及其外部。它以整數邊界、固定尺寸和無損 PNG 驗證。若改成有損 JPEG 或縮放輸出，框外像素的逐 byte 相等就不再適合作為同一個斷言。[MDN 的 getImageData 說明](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/getImageData)

## 3. 接回有縮放的截圖編輯器

如果原圖寬 1600 px、預覽寬 800 CSS px，從圖片左緣拖出的 25 CSS px 要換算成原圖的 50 px。在沒有旋轉、預覽完整顯示圖片的情況下，可以用圖片實際顯示區的寬高分別換算比例。映射後把左上角向下取整、右下角向上取整，再裁到 bitmap 邊界。這樣分數座標落在字邊緣時，黑框會往外多蓋一點。遇到 `object-fit: contain` 留白時，座標起點要用圖片內容的左上角。

React 可以保留可拖曳的 DOM 框，方便編輯。使用者按下載時，再用同一份矩形資料繪製到匯出 Canvas。若輸出還要縮圖，可以先在原圖座標覆寫，再縮小；縮圖的回歸測試要用實際尺寸驗證遮蔽邊緣。格式、尺寸、文字是否都落進選框，是不同的檢查。這張合成圖只驗證輸出 bitmap 內的一個矩形，原圖、編輯狀態和其他區域不在測試範圍內。
