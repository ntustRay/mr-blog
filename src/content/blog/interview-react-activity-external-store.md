---
title: "[Insight] React 面試題：切回圖表分頁，為什麼還看到舊資料？"
description: "用 React 19.2.0 和 19.3.0 比較 Activity 隱藏分頁後的外部 store 訂閱，練習保留 zoom、恢復最新 snapshot 與驗證版本差異。"
pubDate: 2026-12-10
category: "Frontend"
tags: [interview, React, TypeScript, "State Management"]
draft: false
references:
  - title: "React 19.3 發布公告"
    url: "https://react.dev/blog/2026/09/09/react-19-3"
  - title: "React Activity API"
    url: "https://react.dev/reference/react/Activity"
  - title: "React useSyncExternalStore API"
    url: "https://react.dev/reference/react/useSyncExternalStore"
  - title: "React PR #36947：恢復訂閱時檢查隱藏期間的 store 變更"
    url: "https://github.com/facebook/react/pull/36947"
---

## 題目

使用者把圖表放大到 2 倍，切去「設定」分頁。圖表藏起來時，外部 store 的資料版本從 1 更新到 2。切回圖表後，倍率還是 2，畫面卻還顯示版本 1。直到下一筆更新進來，畫面才跳到版本 3。

如果分頁用 React 的 `<Activity>` 切換，圖表用 `useSyncExternalStore` 讀資料，怎麼讓圖表在切回來時保留 zoom，並顯示當下的資料版本？怎麼確認問題出在資料來源、訂閱方式，還是 React 版本？

### 必要假設

- 這是 client-side dashboard。zoom 是圖表元件的 local state。資料版本由分頁外的 store 保存，圖表隱藏時仍可更新。
- 圖表只需要切回來時的最新版本。若業務需要逐筆補收事件，資料來源要另外提供重播機制。
- 圖表經過 `memo`，切回時 props 維持原值。版本差異用 React 與 React DOM `19.2.0`、`19.3.0` 兩組比較。這是根據公開修正設計的練習題。 [React 19.3 發布公告](https://react.dev/blog/2026/09/09/react-19-3)

### 練習用評分項目

| 項目 | 分數 | 回答要交代的事 |
| --- | ---: | --- |
| state 與訂閱的生命週期 | 25 | 說清楚隱藏時保留 zoom，並清理圖表自己建立的訂閱 |
| Store 契約 | 25 | store 先寫入版本再通知，重新訂閱時能讀到當下的 snapshot |
| 版本與問題定位 | 25 | 說明何時會漏更新，對照 lockfile 與 React 19.3 修正 |
| 驗證與取捨 | 25 | 測隱藏期間更新、回來保留 zoom、後續更新，以及換方案會付出什麼代價 |

## 四個等級的示範回答

### 很好（85–100 分）

> 保留 `Activity` 和圖表元件的 identity，讓 zoom 留在 local state。把接收新資料的流程放在分頁外，先更新 store 的 snapshot，再通知目前的訂閱者。圖表隱藏時 React 會解除它的訂閱，切回來時應該從 store 補讀當下的版本。
>
> 先查 lockfile，再用固定 props 重跑「隱藏 → store 更新 → 顯示」。React 19.3 修正了重接訂閱時可能漏掉這類更新的問題。升級後要同時驗證版本 2、原本的 zoom，以及下一筆更新能否正常進來。業務若需要處理每一筆事件，就另外用事件序號和可重播的來源補上缺口。

這個回答能定位問題，也提出能分辨「切回時就更新」和「下一筆通知才更新」的測試。

### 好（70–84 分）

> 用 `Activity` 保留 zoom，圖表用 `useSyncExternalStore` 讀目前的 store 值。確認 `getSnapshot` 會讀到最新版本，並在 React 19.3 跑一次切換測試。

基本做法正確。切回時 props 沒變，`memo` 可能跳過 render。就算 store 裡已是版本 2，舊版的重接流程仍可能漏掉那次變更。

### 普通（40–69 分）

> 把 `Activity` 換成 `display: none`，讓圖表保持掛載。這樣 zoom 會留下來，圖表也能繼續收到 store 更新。

這在題目的簡化範例可行。若真實圖表還有 timer、observer 或重繪排程，隱藏它也會讓這些工作繼續跑。要用這個方案，得另外決定哪些工作在背景應該停下來。

### 差（0–39 分）

> 每次切回來都換一個 `key`，讓圖表重新掛載、重讀 store。

重新掛載確實會讀到目前版本，題目要保留的 2 倍 zoom 也會一起被清掉。

## 先確認版本 2 有沒有寫進 store

`Activity` 進入 `hidden` 時，React 會用 `display: none` 隱藏內容並清理 Effects。原本的元件 state 會保留，隱藏的子元件仍可能因新 props 以較低優先度 render。切回 `visible` 時，React 會恢復顯示並重建 Effects。 [React Activity API](https://react.dev/reference/react/Activity)

`useSyncExternalStore` 透過兩個函式接上資料來源。`subscribe` 註冊變更通知並回傳解除訂閱函式。`getSnapshot` 讀取目前的值，store 沒變時要回傳相同的值或參考。這題直接回傳數字。如果實務上回傳物件，就在資料更新時換一份不可變的 snapshot，兩次更新之間沿用同一份物件。 [React useSyncExternalStore API](https://react.dev/reference/react/useSyncExternalStore)

先在資料寫入的地方讀 `getSnapshot()`。若它還是 1，要往上查更新是否依賴藏起來的圖表 Effect。若它已經是 2，畫面還是 1，再檢查重新訂閱與 React 版本。React 19.3 在 2026-09-09 的公告列出這個修正。舊流程有可能接回訂閱卻沒檢查這段空檔的資料變更，例如回來時 `memo` 剛好跳過 render。修正後，即使這次沒靠 render 讀到值，React 在重接 Effects 時仍會檢查 snapshot。 [React 19.3 公告](https://react.dev/blog/2026/09/09/react-19-3) · [修正與回歸測試](https://github.com/facebook/react/pull/36947)

## 跑一次隱藏、更新、切回

把下面的 `ActivityDemo.tsx` 當成既有 React + TypeScript client app 的根元件。分別鎖定 `react` 和 `react-dom` 為 `19.2.0` 或 `19.3.0`，每輪重整頁面。`改用秒` 只改顯示標籤，用來在藏起來之前讓圖表因 props 變化 render 一次。切回時標籤會保持原值。

```tsx title="ActivityDemo.tsx"
import { Activity, memo, useState, useSyncExternalStore } from "react";

let revision = 1;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return revision;
}

function publishNextRevision() {
  revision += 1;
  for (const notify of listeners) notify();
}

const ChartPanel = memo(function ChartPanel({ unit }: { unit: string }) {
  const currentRevision = useSyncExternalStore(subscribe, getSnapshot);
  const [zoom, setZoom] = useState(1);

  return (
    <section>
      <p data-testid="revision">資料版本 {currentRevision}（{unit}）</p>
      <button onClick={() => setZoom((value) => value + 1)}>
        放大倍率 {zoom}
      </button>
    </section>
  );
});

export default function ActivityDemo() {
  const [visible, setVisible] = useState(true);
  const [unit, setUnit] = useState("ms");

  return (
    <>
      <button onClick={() => setVisible((value) => !value)}>切換圖表</button>
      <button onClick={() => setUnit("s")}>改用秒</button>
      <button onClick={publishNextRevision}>推送新版本</button>
      <Activity mode={visible ? "visible" : "hidden"}>
        <ChartPanel unit={unit} />
      </Activity>
    </>
  );
}
```

1. 按「放大倍率」到 2，再按「改用秒」。圖表此時顯示「資料版本 1（s）」。
2. 按「切換圖表」把它藏起來，再按「推送新版本」一次。這時 store 已經寫入版本 2。
3. 切回圖表。先檢查資料版本和 zoom，接著再推一次，確認畫面更新到版本 3。

用 Node.js 24.22.3、jsdom 29.1.1 執行上述元件，逐步送出點擊並等 React 的 `act()` 完成。TypeScript 7.0.2 的 strict 型別檢查也通過。結果只涵蓋這個 client-side DOM 範例。

| React / React DOM | 切回圖表 | 再推一次 |
| --- | --- | --- |
| 19.2.0 | 版本 1，倍率 2 | 版本 3 |
| 19.3.0 | 版本 2，倍率 2 | 版本 3 |

如果測試只驗證最後一次推送，兩組都會過。回歸測試要把 assertion 放在「剛切回圖表、下一筆資料還沒進來」的位置。若專案暫時不能升級，可以在可見的上層維持訂閱，將 snapshot 當 prop 傳進圖表。代價是分頁藏起來時，上層仍會接收 store 更新，得控制訂閱範圍。
