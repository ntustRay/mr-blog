---
title: "[Guide] React 面試題：多張圖表共用 ResizeObserver，怎麼保留 CSS Grid 排版？"
description: "用 React 19.3 的 Fragment ref 觀察動態圖表卡片，驗證 CSS Grid 的直接子元素、觀察範圍與卸載清理。"
pubDate: 2026-12-01
category: "Frontend"
tags: [interview, React, TypeScript, CSS]
draft: false
references:
  - title: "React 19.3 發布公告"
    url: "https://react.dev/blog/2026/09/09/react-19-3"
  - title: "React Fragment 與 FragmentInstance API"
    url: "https://react.dev/reference/react/Fragment"
  - title: "MDN：Grid container"
    url: "https://developer.mozilla.org/en-US/docs/Glossary/Grid_Container"
  - title: "MDN：ResizeObserver.observe()"
    url: "https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver/observe"
  - title: "MDN：ResizeObserverEntry.contentRect"
    url: "https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserverEntry/contentRect"
---

## 題目

Dashboard 用 CSS Grid 排圖表。左側篩選欄展開時，瀏覽器視窗寬度沒變，但卡片變窄了，Canvas 得重新算尺寸。每張卡片都要維持為 Grid 的直接子元素，而且使用者可以動態增減卡片。怎麼用一個 `ResizeObserver` 接到個別卡片的尺寸，並在卡片移除或整組卸載時清掉觀察？

### 必要假設

- 使用 React 19.3，且尺寸觀察在瀏覽器端執行。每張卡片由有穩定 ID 的 React 元件渲染，最外層是一個 `article`。
- 題目量的是卡片的 content box，尺寸以 CSS pixel 表示。若實際產品要量卡片內的 Canvas 容器，要把觀察目標改成那個元素。
- 題目取材自 React 團隊 2026-09-09 公告中穩定推出的 Fragment ref。Dashboard 情境和評分是自編練習。[React 19.3 公告](https://react.dev/blog/2026/09/09/react-19-3)

### 評分項目（100 分，練習參考）

| 項目 | 分數 | 要交代的事 |
| --- | ---: | --- |
| 選對觀察目標 | 25 | 說明視窗不變時卡片為什麼仍會變窄，並逐張取得尺寸 |
| 保留 Grid 結構 | 25 | 說明為什麼多包一層會改變 Grid item，並選對 ref |
| 處理生命週期 | 30 | 動態增減卡片、穩定 key、卸載清理 |
| 驗證與取捨 | 20 | 驗證卡片寬度與觀察範圍，說明何時該用個別 DOM ref |

## 四級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「讓每張卡片繼續當 Grid 的直接子元素。用 `<Fragment ref={...}>` 取得 `FragmentInstance`，透過 `observeUsing` 把同一個 observer 接到各卡片。卡片用穩定 ID 當 key，收到通知就依 `entry.target` 找到該卡。卸載時用同一個 observer 做 `unobserveUsing`，再釋放這個元件專用的 observer。測試時固定 viewport，只改篩選欄寬度，再驗證新增、移除與卸載。若量的是卡片內的 Canvas 容器，就改用容器的 DOM ref。」 | 交代了觀察目標、Grid 結構、生命週期與可重做的驗證。 |
| 好 | 「用 React 19.3 的 Fragment ref 搭配 `ResizeObserver`，同一個 observer 會收到個別卡片元素的尺寸，外面也不用加 `div`。Effect cleanup 時解除觀察。」 | 核心做法正確，還少了卡片增減時的驗證，以及內層容器需要另接 ref 的條件。 |
| 普通 | 「保留 Grid 結構。掛載時掃一次 Grid 的直接子元素，逐一呼叫 `observer.observe()`，整組卸載時 `disconnect()`。」 | 初始卡片可量到，但只掃一次會漏接後來插入的卡片，也缺少卡片個別移除時的清理。 |
| 差 | 「監聽 `window.resize`，每次把 Grid 總寬度除以欄數。」 | 篩選欄展開時 viewport 可以完全沒變。欄距、不同欄寬和跨欄卡片也會讓平均值跟實際尺寸不同。 |

## 卡片維持原位，observer 直接接卡片

CSS Grid 會把正常流中的直接子元素當成 grid item。若新增一個一般的 `div` 把卡片包起來，外層 Grid 會排這個 `div`，卡片落在它裡面。Fragment 不會增加 DOM 元素，卡片仍可各自跨欄或套用原有的排列規則。[MDN Grid container](https://developer.mozilla.org/en-US/docs/Glossary/Grid_Container)

**來源事實** React 19.3 的 Fragment ref 指向 `FragmentInstance`。`observeUsing` 會把 observer 接到 Fragment 的第一層 DOM 元素，穿過中間的 React 元件，遇到第一層 DOM 就停。這題會接到每張卡片的 `article`，裡面的 `canvas` 需要自己的觀察目標。`ResizeObserver` 預設觀察 content box，`entry.target` 是這次尺寸通知對應的 DOM 元素，`contentRect` 提供它的 content box 寬高。[React Fragment API](https://react.dev/reference/react/Fragment) · [MDN ResizeObserver.observe](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver/observe) · [MDN contentRect](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserverEntry/contentRect)

這個元件要放在既有 Grid 容器裡。TypeScript 專案需要對應的 React 19.3 型別，範例用 type-only import 載入 React DOM 對 `FragmentInstance` 的型別擴充。範例把卡片 ID、寬度和高度交給 `onResize`，呼叫端可在這裡通知對應的圖表。呼叫端若用固定函式或 `useCallback` 保持 callback identity，卡片清單更新時會繼續使用同一個 observer。

```tsx title="ChartCards.tsx"
import { Fragment, useEffect, useRef, type FragmentInstance } from "react";
import type {} from "react-dom";

type Card = { id: string; title: string };

function ChartCard({ card }: { card: Card }) {
  return (
    <article data-chart-id={card.id}>
      <h3>{card.title}</h3>
      <canvas />
    </article>
  );
}

export function ChartCards({
  cards,
  onResize,
}: {
  cards: Card[];
  onResize: (id: string, width: number, height: number) => void;
}) {
  const groupRef = useRef<FragmentInstance>(null);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const id = entry.target.getAttribute("data-chart-id");
        if (id === null) continue;
        const { width, height } = entry.contentRect;
        onResize(id, width, height);
      }
    });

    group.observeUsing(observer);
    return () => {
      group.unobserveUsing(observer);
      observer.disconnect();
    };
  }, [onResize]);

  return (
    <Fragment ref={groupRef}>
      {cards.map((card) => <ChartCard key={card.id} card={card} />)}
    </Fragment>
  );
}
```

## 怎麼確認增減卡片之後還有在量？

1. 固定瀏覽器視窗寬度，改變 sidebar 寬度。檢查各卡片仍在 Grid 的第一層，且 observer 收到卡片新的寬度。
2. 新增一張卡片，確認同一個 observer 開始回報它。接著移除一張，檢查它從觀察目標中移除。可以用包裝過的 observer 記錄 `observe` 和 `unobserve`，避免只靠畫面判斷。
3. 卸載整組卡片，確認呼叫 `disconnect()`。另改變卡片內的 Canvas 寬度，維持卡片 content box 不變，確認回報目標仍只有卡片。

**實測** 在 Linux x64 用 React 與 React DOM 19.3.0、Chromium 158.0.8127.0 跑上面的元件。測試將 viewport 固定為 1,000 CSS px，將 sidebar 從 0 展開到 200 CSS px，兩欄卡片各從 390 縮到 290 CSS px。新增卡片收到寬度通知，移除卡片觸發 `unobserve()`，整組卸載時呼叫 `disconnect()`。只改卡片內 Canvas 的寬度，固定高度且卡片尺寸維持原值時，沒有收到額外的尺寸通知。TypeScript 7.0.2 的 strict 型別檢查也通過，使用 `@types/react` 19.3.3、`@types/react-dom` 19.3.0。

**設計判斷** 卡片尺寸足以驅動圖表時，Fragment ref 可以省掉逐張註冊 DOM ref 的程式。若實際繪圖區還扣掉側邊圖例，或需要明確用 `{ box: "border-box" }`，就用繪圖容器的 DOM ref，對它呼叫 `observer.observe(element, options)`。這樣可以逐一控制觀察目標與 box，但卡片加入和移除時也得自己接上與解除觀察。仍在 React 19.2 穩定版的專案，也可以用這個做法保留 Grid 結構。若用卡片量到的寬度來調整 Canvas，讓 CSS 控制顯示尺寸，再更新 Canvas 的繪圖緩衝區，避免每次重繪又反過來改到觀察中的卡片尺寸。
