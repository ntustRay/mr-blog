---
title: "[Insight] 效能面試題：Click handler 已經跑完，為什麼 loading 還沒出現？"
description: "用圖表篩選拆解點擊延遲，說明 requestAnimationFrame 為什麼可能延後下一幀，以及怎麼驗證 Web Worker 是否讓畫面更快回應。"
pubDate: 2026-12-05
category: Frontend
tags: [interview, Performance, JavaScript, Web Worker]
draft: false
references:
  - title: "W3C Long Animation Frames：可調整的回報門檻提案"
    url: "https://github.com/w3c/long-animation-frames/issues/48"
  - title: "W3C Web Performance Working Group：2026 年活動紀錄"
    url: "https://www.w3.org/groups/wg/webperf/activity/2026/"
  - title: "web.dev：用 DevTools 拆解 INP"
    url: "https://web.dev/codelabs/understanding-inp"
  - title: "Chrome for Developers：Long Animation Frames API"
    url: "https://developer.chrome.com/docs/web-platform/long-animation-frames"
  - title: "web.dev：Interaction to Next Paint (INP)"
    url: "https://web.dev/articles/inp"
  - title: "MDN：Using Web Workers"
    url: "https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers"
---

## 題目

報表頁點「套用篩選」後，click handler 馬上把文字改成「計算中」，再用 `requestAnimationFrame` 執行資料聚合。handler 在 DevTools 上看起來很短，畫面卻卡了一下，接著直接跳到「完成」。哪段工作拖住下一幀？如果要讓使用者先看到回饋，該改哪裡，又怎麼驗證？

### 必要假設

- 資料已經載入，聚合是可在 Worker 執行的純 CPU 工作。題目先排除網路，且假設結果畫上 Canvas 的成本比聚合小。
- 使用者在前景分頁點擊按鈕。可先顯示「計算中」，結果稍後再更新。題目情境與評分為自編練習。

### 評分項目（100 分，練習用）

| 項目 | 分數 | 要交代的事 |
| --- | ---: | --- |
| 找出等待位置 | 30 | 拆開點擊前的等待、事件執行和事件後到下一幀的等待，定位 `requestAnimationFrame` |
| 提出改法 | 30 | 讓主執行緒能先呈現回饋，交代聚合與 Canvas 繪製各放哪裡 |
| 說明代價 | 20 | 考慮資料傳輸、結果過期，以及繪圖本身變重時的處理 |
| 驗證結果 | 20 | 同時觀察第一個畫面回饋、結果完成時間及資料正確性 |

## 四級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「在 Performance trace 找到那次點擊。若 handler 很短，後面卻有很長的 `Animation Frame Fired`，就確認聚合有沒有佔住 paint 前的時間。先讓主執行緒更新『計算中』，把聚合交給 Worker，只傳篩選條件並收回小份結果，再更新 Canvas。若允許連續套用，就用請求編號捨棄舊結果。用同一批資料重錄，比較點擊到第一個畫面回饋、點擊到圖表完成，並核對聚合結果。」 | 從 trace 找原因，交代資料怎麼走，也能判斷改善的是哪段等待。 |
| 好 | 「`requestAnimationFrame` 會在下一次 repaint 前跑，聚合還是會擋畫面。把聚合搬去 Worker，主執行緒顯示『計算中』，收到結果再畫圖。改完重錄 Performance。」 | 改法對症。若只看一次 trace，還要補上前後用同一批資料比較，以及辨認回來的結果屬於哪次篩選。 |
| 普通 | 「用 `setTimeout(..., 0)` 把聚合排到另一個 task，讓 click handler 先結束。」 | 有機會讓瀏覽器先呈現一幀，但 timer 無法保證中間會 paint。長工作一旦開始，下一次操作仍可能被擋住。 |
| 差 | 「再包一層 `requestAnimationFrame`，讓聚合跟著更新率執行。」 | 多等一個 frame 可能讓提示有機會先出現，聚合開始後仍占用主執行緒，後續互動照樣可能卡住。 |

## Handler 退場後，誰還擋在 paint 前面？

先從主執行緒拿掉那段聚合。更新文字只是改了 DOM，瀏覽器還得有機會把新畫面呈現出來。`requestAnimationFrame` 的 callback 在 repaint 前執行。把整批聚合塞進去，handler 的時間會縮短，但同一段工作仍可能拖住它後面的 paint。這題的「計算中」甚至可能在來得及顯示之前，就被「完成」蓋過去。[web.dev 的對照範例](https://web.dev/codelabs/understanding-inp)

在 DevTools 的 Performance 面板找到那次點擊，依序看三段。**Input delay** 是輸入發生後等 handler 開始的時間。**Processing duration** 是處理這次互動的事件 callback 所占的時間。**Presentation delay** 是事件 callback 執行完到下一幀呈現的時間。題目假設最後一段最長，對照 Main track 就能檢查卡住的是 `requestAnimationFrame` 裡的 JS，還是同一幀的 layout、paint 或其他工作。[web.dev 的互動時間分解](https://web.dev/codelabs/understanding-inp)

線上若有裝置難以重現，可以用 Long Animation Frames（LoAF）找和慢互動時間重疊的長幀，再看該幀收錄的 script 資訊。兩者的時間範圍可能不同，一次互動也可能跨過好幾幀，所以不要拿 LoAF 的 `duration` 當作這次點擊的延遲。W3C Web Performance Working Group 在 2026-11-17 收到一則讓 LoAF 回報門檻可調的提案。這個提案點出了現有 50 ms 門檻的觀察缺口。短於門檻的掉幀仍可能被使用者感受到，這時可回到 Performance trace 看個別 frame。[W3C 活動紀錄](https://www.w3.org/groups/wg/webperf/activity/2026/) · [提案 #48](https://github.com/w3c/long-animation-frames/issues/48) · [Chrome LoAF 文件](https://developer.chrome.com/docs/web-platform/long-animation-frames)

## 聚合交給 Worker，畫面留在主執行緒

資料已在 Worker 時，每次點擊只需傳篩選條件，Worker 算完再回傳畫圖需要的聚合結果。這樣主執行緒在聚合期間還能呈現「計算中」。如果原始資料目前在主執行緒，要把複製或 transfer 的成本一起算進去，尤其別在每次點擊時重送整批資料。若 trace 顯示真正吃時間的是畫圖，光搬聚合收效有限。可以先量繪圖用到的點數及 paint 時間，再評估縮減繪製點數。[MDN：Worker 的訊息與資料傳遞](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers)

如果允許使用者在 A 的聚合跑完前送出 B，回覆帶上請求編號，畫面只收最新一筆。同一個 Worker 通常仍得先做完已開始的同步工作，丟掉舊回覆只能防止畫錯資料。若 A 經常拖住 B，再考慮把聚合切成可中途停止的小段，並避免排入已過期的待辦工作。

## 用同一段等待重錄一次

把以下兩個檔案放同一個目錄，執行 `python3 -m http.server 8000`，在 Chromium 開啟 `http://localhost:8000/`。兩版都刻意用約 250 ms 的 busy loop 模擬同步聚合，以便觀察工作佔用哪條執行緒。範例一次只跑一件工作。

```html title="index.html"
<!doctype html>
<html lang="zh-Hant">
<meta charset="utf-8">
<title>點擊到下一幀</title>
<button id="apply" type="button">套用篩選</button>
<p id="status" role="status">待命</p>
<script>
  const useWorker = new URLSearchParams(location.search).has('worker');
  const worker = useWorker ? new Worker('./aggregate.js') : null;
  const button = document.querySelector('#apply');
  const status = document.querySelector('#status');

  function finish(text) {
    status.textContent = text;
    button.disabled = false;
    performance.mark('filter-finished');
  }

  if (worker) {
    worker.onmessage = ({ data }) => finish(`完成，${data} 筆`);
    worker.onerror = () => finish('計算失敗');
  }

  button.addEventListener('click', () => {
    performance.mark('filter-click');
    button.disabled = true;
    status.textContent = '計算中';

    if (worker) {
      worker.postMessage(250);
      return;
    }

    requestAnimationFrame(() => {
      const end = performance.now() + 250;
      while (performance.now() < end) {}
      finish('完成，42 筆');
    });
  });
</script>
</html>
```

```js title="aggregate.js"
self.onmessage = ({ data: duration }) => {
  const end = performance.now() + duration;
  while (performance.now() < end) {}
  self.postMessage(42);
};
```

1. 打開 DevTools → Performance，開啟 Screenshots，錄一遍 `/` 的點擊。對照 Interactions 與 Main track，找 click handler 結束後的 animation callback，再看 filmstrip 裡是否跳過「計算中」。
2. 用相同設定錄 `/?worker`。預期主執行緒先有機會呈現「計算中」，忙碌的 callback 出現在 Worker track，最後仍顯示「完成，42 筆」。
3. 在 Timings track 對照 `filter-click` 與 `filter-finished`。這兩個 mark 量到的是從 handler 開始到完成文字寫入 DOM 的時間。要看下一幀何時出現，回到 Interactions 和畫面的截圖。


**範例實測** 在 Linux x64、Headless Chromium 158.0.8127.0 上各點擊三次。從 `filter-click` 到主執行緒的第一筆 `Paint`，`requestAnimationFrame` 版約 260–266 ms，Worker 版約 14 ms。兩版最後都顯示 42 筆，完成標記都在約 250–265 ms。這些數字來自 trace 與刻意加入的 busy loop。第一筆 `Paint` 是 trace 上的事件，實際呈現時間和真實使用者的 INP 要另外量。

實際產品也要保留這兩個觀察點。一次錄製能確認「套用篩選」更早收到畫面回饋。上線後若要知道整頁回應速度是否改善，再看真實使用者的 INP，並把篩選後圖表何時完成另外記錄。否則畫面更早顯示 loading，也可能掩蓋圖表結果比原本更晚出來。[web.dev：INP 的計算方式](https://web.dev/articles/inp)
