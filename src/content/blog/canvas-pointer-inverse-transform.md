---
title: "[Guide] Canvas 圖表縮放後，怎麼從滑鼠點擊找回原本的座標？"
description: "用同一個散點測試兩種預覽寬度，拆開 CSS、bitmap 和圖表座標，並用 getTransform 與反矩陣解決 restore 後的選點偏移。"
pubDate: 2026-12-16
category: Frontend
tags: [Canvas, JavaScript, Data Visualization]
references:
  - title: CSSOM View Module Level 1
    url: https://drafts.csswg.org/cssom-view/
  - title: HTML Standard — Canvas transformations
    url: https://html.spec.whatwg.org/multipage/canvas.html#transformations
  - title: Geometry Interfaces Module Level 1
    url: https://drafts.csswg.org/geometry/
relatedPostIds: [mrcoding-2020-05-29-2800, pixel-workbench-screenshot-redaction-png]
draft: false
---

散點圖裡有一筆資料是 `(60, 30)`。放大圖表、往右下方平移後，滑鼠點在藍點正中央，tooltip 卻顯示 `(320, 160)`。這組數字其實很有用，它告訴你藍點畫在 Canvas 的哪個像素位置。接下來還得把繪圖時做過的平移和縮放倒推回去，才能拿到原本的 `(60, 30)`。

最容易漏掉的是**什麼時候讀取矩陣**。如果畫完資料就呼叫 `ctx.restore()`，等到使用者點擊才讀 `ctx.getTransform()`，剛才畫藍點用的變換可能早就被還原了。

## 1. 畫一個知道答案的點

把下面存成 `pick.html`，用瀏覽器開啟。這張圖的原點在左上角，往右、往下都是正值。先讓一個繪圖單位對應兩個 bitmap 像素，再把圖表原點向右移 40、向下移 20 個繪圖單位，最後將資料放大兩倍。

```html title="pick.html"
<!doctype html>
<meta charset="utf-8">
<canvas width="800" height="400"
  style="display:block;width:400px;height:auto;background:#eef2ff"></canvas>
<pre>點一下藍點</pre>
<script type="module">
  const canvas = document.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  const output = document.querySelector('pre')

  ctx.save()
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  ctx.translate(40, 20)
  ctx.scale(2, 2)
  const toPlot = ctx.getTransform().inverse()
  ctx.fillStyle = '#2455db'
  ctx.beginPath()
  ctx.arc(60, 30, 4, 0, 2 * Math.PI)
  ctx.fill()
  ctx.restore()

  canvas.addEventListener('pointerdown', event => {
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const x = (event.clientX - rect.left) * canvas.width / rect.width
    const y = (event.clientY - rect.top) * canvas.height / rect.height
    const point = toPlot.transformPoint({ x, y })
    output.textContent = [x, y].join(',') + ' → ' +
      [point.x, point.y].join(',')
  })
</script>
```

點在圓心會看到 `320,160 → 60,30`。手動點偏一點，右邊可能是 `60.5,30`。這裡顯示的是游標所在位置，還沒做最近點搜尋。

## 2. 為什麼要換算兩次？

先沿著繪圖方向算一次。藍點的 x 座標經過圖表縮放和平移，得到 `60 × 2 + 40 = 160`。再乘上最外層的 2，寫進 bitmap 的位置就是 320。y 座標同理，得到 `(30 × 2 + 20) × 2 = 160`。瀏覽器把 800 × 400 的 bitmap 顯示成 400 × 200，圓心又回到距離左上角 160、80 CSS px 的地方。

點擊時按相反方向走。

1. **從畫面回到 bitmap。** 根據 [CSSOM View](https://drafts.csswg.org/cssom-view/)，`clientX` 和 `rect.left` 都以 viewport 為基準。兩者相減後，乘上 `800 / 400`，就從 160 回到 320。這一步已經用了實際寬度比，再乘 `devicePixelRatio` 會多算一次。
2. **從 bitmap 回到圖表。** x 要算 `(320 / 2 - 40) / 2 = 60`。程式用 [反矩陣](https://drafts.csswg.org/geometry/) 一次還原兩個軸。平移和縮放的順序改了，重新取得繪圖矩陣就能跟著更新，不必另外維護一套手算公式。

[電子簽名板](/mr-blog/posts/mrcoding-2020-05-29-2800/)的觸控範例換算到 bitmap 就可以落筆，因為當時沒有另外變換畫筆座標。這張圖多了一層需求，還要用點擊位置回查資料。

## 3. 改一次寬度，再故意讀錯矩陣

下表是 Chromium 158 用 Playwright 觸發點擊的結果。第二次只把 CSS 的 `width` 改成 `300px`，保留原本的 bitmap 和繪圖程式。你可以在 DevTools 修改寬度，再點一次圓心。

| 顯示寬度 | 從 Canvas 左上角算起的點擊位置（CSS px） | bitmap | 圖表座標 |
| --- | --- | --- | --- |
| 400 px | (160, 80) | (320, 160) | (60, 30) |
| 300 px | (120, 60) | (320, 160) | (60, 30) |

第二次的寬度比是 `800 / 300`。如果把比例寫死成 2，點在圓心也只會算到 bitmap 的 `(240, 120)`，最後回傳 `(40, 20)`。

接著把 `const toPlot = ctx.getTransform().inverse()` 整行移到 `ctx.restore()` 下方。再點圓心，結果會變成 `320,160 → 320,160`。因為這個範例在 `save()` 前沒有設定任何變換，還原後拿到的是單位矩陣。依 [HTML Standard](https://html.spec.whatwg.org/multipage/canvas.html#transformations)，`getTransform()` 回傳當下矩陣的副本，所以原本存在 `toPlot` 的結果才能跨過 `restore()` 繼續使用。

## 4. 接回會持續縮放的圖表

範例只畫一次。實際做 pan 或 zoom 時，每次重畫資料層都要更新它對應的反矩陣。若同一張 Canvas 還要畫固定位置的座標軸，矩陣要在畫資料時取，別等到畫完軸才取。任一軸的縮放倍率如果是零，該軸上的座標就會全部疊在一起，無法反推。

這個換算假設 bitmap 填滿整個元素，Canvas 沒有 border、padding 或 CSS 旋轉。需要外框時可以把框畫在外層容器。若你先用對數刻度把價格轉成 x，再交給 Canvas 畫，反矩陣只會還原到那個 x。要讓 tooltip 顯示價格，還得用刻度的反函數，或從命中的資料列讀回原值。
