---
title: "[Insight] Next.js 面試題：報表頁怎麼先顯示標題，點進去才查明細？"
description: "用 Next.js 16.4 的報表頁拆解 Partial Prefetching、navigation() 和 Suspense，並驗證哪一段工作發生在點擊前後。"
pubDate: 2026-12-03
category: "Full-stack"
tags: [interview, Next.js, Performance]
draft: false
references:
  - title: "Next.js 16.4 發布說明"
    url: "https://nextjs.org/blog/next-16-4"
  - title: "Next.js：Improving navigation experience in v0 with Next.js 16.4"
    url: "https://nextjs.org/blog/improving-navigation-experience-in-v0-with-nextjs-16-4"
  - title: "Next.js：navigation()"
    url: "https://nextjs.org/docs/app/api-reference/functions/navigation"
  - title: "Next.js：Optimizing prefetching"
    url: "https://nextjs.org/docs/app/guides/optimizing-prefetching"
  - title: "Next.js App Router：Link"
    url: "https://nextjs.org/docs/app/api-reference/components/link"
---

## 題目

後台首頁有一排每週報表的連結。使用者通常只開其中一週，但想在點擊後先看到報表標題和載入提示，再等出貨明細。團隊希望相同週次的明細可以快取，同時避免首頁一載入就替沒人點的週次查資料。你會怎麼拆頁面？要看哪裡才能確認查詢是在點擊之後才開始？

### 必要假設

- 使用 Next.js 16.4 App Router，開啟 Cache Components 與 Partial Prefetching。討論從首頁點連結的 production 行為。
- 報表標題不依賴網址，明細依網址的 `week` 參數查詢。題目假設資料可共用，報表允許短暫使用舊結果。
- 以使用者第一次開啟某週報表為主。已經快取的內容、使用者點擊時預抓還在跑，以及直接輸入報表網址，都要另外看。
- 這是依 Next.js 16.4 功能與 2026-10-16 v0 導覽案例自編的練習。 [Next.js 16.4 發布說明](https://nextjs.org/blog/next-16-4) · [v0 導覽案例](https://nextjs.org/blog/improving-navigation-experience-in-v0-with-nextjs-16-4)

### 評分項目（100 分，練習參考）

| 項目 | 分數 | 要交代的事 |
| --- | ---: | --- |
| 拆分畫面與查詢 | 30 | 哪些內容能先準備，哪一段放在 `Suspense` 裡 |
| 控制查詢時機 | 30 | 怎麼用 `navigation()`，查詢放在哪裡，快取怎麼保留 |
| 辨認適用條件 | 20 | 連結的 prefetch 設定、靜態預先產出及直接載入各有什麼差異 |
| 驗證 | 20 | 同時查瀏覽器收到的內容、畫面順序和伺服器查詢時間 |

## 四級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「首頁照常用 `Link`，報表標題留在外層，讓 App Shell 可以先準備標題和明細的 loading UI。明細元件放在 `Suspense` 裡，先等 `navigation()`，再讀週次並叫按週次快取的查詢。用 production build 確認預抓完還沒有查詢 log，點下去先看到標題，再看到明細。驗收也要測靜態產出的路由，因為已經在 build 算好的內容可能跟著靜態 prefetch 回來。」 | 交代了畫面、查詢、快取和能驗證的邊界。 |
| 好 | 「把標題和明細拆開，明細放在 `Suspense` 裡。查詢前等 `navigation()`，結果按週次快取。」 | 實作方向正確，還缺 prefetch 的範圍、靜態輸出及驗收方式。 |
| 普通 | 「加 `loading.tsx`，讓使用者先看到載入畫面。需要的話把 prefetch 關掉。」 | 能避免部分預抓，卻會讓第一個畫面也等導航請求。單靠 loading UI 看不出查詢何時執行。 |
| 差 | 「把查詢丟進 `Suspense`，所有連結都加 `prefetch={true}`。只要 UI 還在顯示 loading，查詢就一定還沒執行。」 | `Suspense` 控制的是等待時顯示什麼。已經開始的查詢同樣可能讓元件顯示 fallback。 |

## 把標題、loading 和查詢拆開

報表標題留在 App Shell，明細放進自己的 `Suspense`，並在讀取週次、查資料前先等 `navigation()`。把快取留在另一個以週次為參數的查詢函式，後續需要同一週資料時，仍有機會重用結果。

**來源事實** App Shell 是 Next.js 在導航前能準備的畫面，例如這題的標題和 fallback。開啟 Partial Prefetching 時，預設的 `Link` 可以先載入 shell。指定 `prefetch={true}` 還會嘗試解析該連結的 URL，準備可快取的內容。對執行期產生的內容，`await navigation()` 下方的工作會避開這兩種預抓，等導航時再跑。若內容能在 build 時就產出，靜態 prefetch 仍可能包含它。 [Next.js：Optimizing prefetching](https://nextjs.org/docs/app/guides/optimizing-prefetching) · [Next.js：navigation()](https://nextjs.org/docs/app/api-reference/functions/navigation)

1. 首頁的連結進入 viewport，瀏覽器可以先拿報表標題和明細的 fallback。
2. 使用者點開報表。若 shell 已經到齊，瀏覽器可以先顯示它，伺服器再從網址取出 `week` 並讀明細。
3. 明細有快取就可重用。需要計算時，使用者先看到「明細載入中」，結果準備好後再換成筆數。

**設計取捨** 這題的大部分連結不會被點，明細又可以晚一點顯示，首頁保留預設 prefetch 就夠了。如果首頁有一個常用入口，而且點下去要先看到該週的摘要，可以把摘要拆成獨立區塊，對這個連結開 `prefetch={true}`，讓它能提前準備依週次快取的摘要。明細繼續等導航。摘要如果也很貴，就要把使用者省下的等待時間和沒點擊時多做的查詢一起量。 [Next.js App Router：Link](https://nextjs.org/docs/app/api-reference/components/link) · [v0 導覽案例](https://nextjs.org/blog/improving-navigation-experience-in-v0-with-next-16-4)

## 用一週的假資料驗證

在 Next.js 16.4 的 TypeScript App Router 專案裡，將以下設定合併進 `next.config.ts`，並保留原本的根 layout。

```ts title="next.config.ts"
import type { NextConfig } from "next";

const config: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
};

export default config;
```

首頁先刻意用 `prefetch={true}`。就算連結會嘗試準備指定週次的內容，明細仍應等導航後才開始。改回預設行為，只要拿掉這個 prop。

```tsx title="app/page.tsx"
import Link from "next/link";

export default function Home() {
  return <Link href="/report?week=2026-W49" prefetch={true}>開啟報表</Link>;
}
```

```tsx title="app/report/page.tsx"
import { cacheLife, navigation } from "next/cache";
import { Suspense } from "react";

type ReportProps = {
  searchParams: Promise<{ week?: string | string[] }>;
};

export default function ReportPage({ searchParams }: ReportProps) {
  return (
    <>
      <h1>每週出貨報表</h1>
      <Suspense fallback={<p>明細載入中</p>}>
        <ReportDetail searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ReportDetail({ searchParams }: ReportProps) {
  await navigation();
  const { week } = await searchParams;
  if (week !== "2026-W49") return <p>這個週次沒有範例資料</p>;

  const total = await loadDetail(week);
  return <p>{week} 出貨 {total} 筆</p>;
}

async function loadDetail(week: string) {
  "use cache";
  cacheLife("hours");
  console.info("report-detail:start", week);
  await new Promise<void>((resolve) => setTimeout(resolve, 1200));
  return 42;
}
```

`1200` 毫秒是刻意加入的延遲，讓 fallback 留得夠久，方便觀察。把查詢提到 `await navigation()` 前面，即使 UI 還在顯示 fallback，伺服器也可能已經在做事。也別把 `navigation()` 放進 `"use cache"` 函式，Next.js 會拒絕這種呼叫。 [Next.js：navigation()](https://nextjs.org/docs/app/api-reference/functions/navigation)

1. 用 `npx next build && npx next start` 跑 production 版本。首次驗證採用新的瀏覽器工作階段和乾淨的伺服器快取。自動 prefetch 只在 production 啟用。
2. 開首頁，先別點。等 Network 裡對應報表的 prefetch 回應完成，確認伺服器還沒有印出 `report-detail:start 2026-W49`。若沒有觀察到 prefetch 完成，光看 log 沒出現還無法判斷。
3. 點「開啟報表」。預期畫面先顯示標題及「明細載入中」，再換成 `2026-W49 出貨 42 筆`。另外確認終端機的查詢 log 是點擊後才出現。
4. 拿掉 `await navigation()`，保留 `prefetch={true}`，重新 build 並用乾淨環境跑一次。觀察查詢是否提早到 prefetch 階段。再測直接開報表網址，確認整個頁面仍能正常完成。

**實測** 在 Linux x64、Node.js 24.22.3、Next.js 16.4.6 與 Chromium 158.0.8127.0 上，用相同的 production build 流程測兩版。保留 `navigation()` 時，預抓回應完成後還沒有查詢 log，點擊後可看到標題、fallback 和最後的 42 筆。移除該行後，查詢 log 在點擊前就出現。兩版直接開報表網址都能顯示明細。資料與延遲是測試用的，這組結果只驗證執行時機。

實際上線時，可以分開量「點擊到標題出現」和「點擊到明細完成」，再對照每批首頁造訪送了幾次明細查詢。標題先出現只代表使用者更早收到畫面回饋，明細本身仍要等查詢或快取。若報表改成依租戶、角色或使用者顯示不同內容，須先在伺服器做權限檢查，並依可見範圍設計快取 key，才適合沿用這個查詢拆法。
