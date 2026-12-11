---
title: "[Insight] Next.js 面試題：同一個截圖網址，為什麼點開是預覽，重新整理卻是完整頁？"
description: "用 Next.js App Router 的 Intercepting Routes 和 Parallel Routes 保留截圖列表，拆解直開網址、返回上一頁與關閉預覽的路由行為。"
pubDate: 2026-12-11
category: "Full-stack"
tags: [interview, Next.js, TypeScript]
references:
  - title: "Next.js：Intercepting Routes"
    url: "https://nextjs.org/docs/app/api-reference/file-conventions/intercepting-routes"
  - title: "Next.js：Parallel Routes"
    url: "https://nextjs.org/docs/app/api-reference/file-conventions/parallel-routes"
  - title: "Next.js：Upgrading to Version 16"
    url: "https://nextjs.org/docs/app/guides/upgrading/version-16"
  - title: "Next.js 13：Intercepting Routes"
    url: "https://nextjs.org/docs/13/app/building-your-application/routing/intercepting-routes"
draft: false
---

## 題目

在截圖比對報告首頁，點第 42 張截圖要保留底下的列表和已輸入的篩選文字，並開啟預覽。此時網址要變成 `/shots/42`，方便貼給同事。從新分頁直接開啟該網址，或在預覽畫面重新整理，則要顯示完整明細頁。若從預覽點「關於」，預覽也應關閉。

用 Next.js App Router 怎麼安排檔案？如果測試發現網址已變成 `/about`，預覽卻還在，會先看哪一個檔案？

### 必要假設

- 使用 Next.js 16 App Router。列表在 `/`，頁面共用 root layout。站內連結使用 `<Link>`，直接輸入網址、新分頁和重新整理會重新載入文件。
- 篩選文字在瀏覽器中，題目只要求從列表點開預覽時保留它。分享連結只帶截圖 ID。
- 這是經典路由題。Next.js 13 文件已有相同的照片預覽模式，本題換成截圖比對情境，追問 Next.js 16 的 slot fallback 與站內關閉行為。 [Next.js 13：Intercepting Routes](https://nextjs.org/docs/13/app/building-your-application/routing/intercepting-routes)

### 練習評分

| 項目 | 分數 | 要講清楚的事 |
| --- | ---: | --- |
| 明細網址與進入方式 | 30 | 同一個 URL 如何依導覽方式顯示完整頁或預覽 |
| Slot 與檔案配置 | 25 | `@preview` 的責任，及 `(.)` 計算哪一層 |
| 關閉與 fallback | 30 | 分清 `default.tsx` 和站內導覽要命中的空頁 |
| 驗證 | 15 | 覆蓋列表狀態、直開、重新整理、瀏覽器歷史及離開預覽 |

## 分級示範回答

### 很好（85–100 分）

> 把 `/shots/[id]` 做成完整明細頁，再用 root layout 的 `@preview` slot 攔截從列表發起的站內導覽。點列表連結時，原本的列表留在 `children`，截圖內容進入預覽；新分頁或重新整理直接走完整明細頁。
>
> 給 slot 一個回傳 `null` 的 `default.tsx`，再安排站內離開時能命中的空頁。檢查 `/about` 時，先看 `@preview/[...rest]/page.tsx` 是否有接到該路徑。站內導覽時，沒有新頁匹配的 slot 可能繼續顯示上一個畫面。測試時要從列表點一次、直接開同一個 URL，再走上一頁、下一頁和「關於」。

拿到高分的地方在於把「畫面第一次載入」和「已打開預覽後切路由」拆開，並且能說出各自靠哪個檔案處理。

### 好（70–84 分）

> 完整頁放在 `app/shots/[id]/page.tsx`，預覽放在 `app/@preview/(.)shots/[id]/page.tsx`。兩種畫面都用同一個明細元件，列表點進去用預覽，重新整理顯示完整頁。預覽 slot 加一個回傳 `null` 的 `default.tsx`。

已經能畫出兩條路徑。還需要交代從預覽點去其他連結時，哪個 slot 頁面負責清掉原本的內容。

### 普通（50–69 分）

> 可以把選中的截圖 ID 放在 URL，例如 `/?shot=42`。列表讀取這個 ID，再決定要不要打開預覽。

這能讓預覽狀態有網址，也容易跟列表篩選一起管理。這題還要求同一個 `/shots/42` 在直開時能獨立顯示，這個回答尚未交代兩種入口怎麼接。

### 差（0–49 分）

> 用 React state 記住目前選中的截圖，點開時把原本的列表元件拆掉，關閉再把列表掛回來。

這個做法會丟失只存在列表元件裡的狀態，也沒有提供能直接打開的明細網址。

## `default.tsx` 跟站內關閉各做什麼？

`@preview` 是 layout 中另一個可以填內容的區域。它會成為 layout 的 prop，和 `children` 一起 render。由於 `@preview` 不佔 URL segment，從這個位置攔截同層的 `shots` 要寫 `(.)shots`。點列表連結時，`children` 保留列表，`preview` 換成第 42 張截圖。 [Intercepting Routes](https://nextjs.org/docs/app/api-reference/file-conventions/intercepting-routes)

全頁載入時，若 URL 無法匹配某個 slot，`default.tsx` 可以提供初始畫面。Next.js 16 對可能未匹配的 named slot 要求提供 fallback。這題的 fallback 回傳 `null`，表示沒有預覽。站內導覽時若 slot 沒有匹配的新頁，Next.js 可能保留該 slot 原本的內容；這時要讓目的地匹配一個回傳 `null` 的頁面。範例用 `@preview/page.tsx` 接 `/`，用 `@preview/[...rest]/page.tsx` 接 `/about` 之類的非空路徑。 [Parallel Routes](https://nextjs.org/docs/app/api-reference/file-conventions/parallel-routes)、[Next.js 16 升級指南](https://nextjs.org/docs/app/guides/upgrading/version-16)

## 最小路由範例

在 Next.js 16 的 App Router 專案配置這些檔案。預覽用 `aside` 示範路由輸出。

```text
app/
  layout.tsx
  page.tsx
  about/page.tsx
  shots/
    details.tsx
    [id]/page.tsx
  @preview/
    default.tsx
    page.tsx
    [...rest]/page.tsx
    (.)shots/[id]/page.tsx
```

```tsx title="app/layout.tsx"
import Link from "next/link";
import type { ReactNode } from "react";

export default function Layout({ children, preview }: {
  children: ReactNode;
  preview: ReactNode;
}) {
  return (
    <html lang="zh-Hant">
      <body>
        <nav><Link href="/">列表</Link> <Link href="/about">關於</Link></nav>
        {children}
        {preview}
      </body>
    </html>
  );
}
```

```tsx title="app/page.tsx"
import Link from "next/link";

export default function Page() {
  return (
    <main>
      <h1>截圖列表</h1>
      <label>篩選文字 <input /></label>
      <Link href="/shots/42">預覽截圖 42</Link>
    </main>
  );
}
```

這個 input 用來辨認原本的列表是否還在。輸入任何文字後再點預覽，欄位的值應保留。`app/about/page.tsx` 可以是一個只回傳 `<h1>關於</h1>` 的頁面。

```tsx title="app/shots/details.tsx"
export function ShotDetails({ id }: { id: string }) {
  return <p>截圖編號 {id}</p>;
}
```

```tsx title="app/shots/[id]/page.tsx"
import { ShotDetails } from "../details";

export default async function Page({ params }: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <main><h1>截圖明細</h1><ShotDetails id={id} /></main>;
}
```

```tsx title="app/@preview/(.)shots/[id]/page.tsx"
import Link from "next/link";
import { ShotDetails } from "../../../shots/details";

export default async function Page({ params }: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <aside aria-label="截圖預覽">
      <ShotDetails id={id} />
      <Link href="/" replace>關閉預覽</Link>
    </aside>
  );
}
```

將下列內容分別存成 `app/@preview/default.tsx`、`app/@preview/page.tsx` 及 `app/@preview/[...rest]/page.tsx`。

```tsx
export default function EmptyPreview() {
  return null;
}
```

範例的關閉連結指定回列表，並用 `replace` 取代目前的歷史紀錄。瀏覽器的「上一頁」則回到實際的前一筆紀錄。若產品做成 modal，還要另外處理焦點、Escape 和關閉後把焦點還給原本的觸發元素。若所有入口都顯示完整頁也符合需求，保留單一明細 route 就能省下這組 slot 與歷史行為的測試。

## 驗證

用 production build 啟動後，走過下面幾條路徑。只檢查網址會漏掉「網址已變，預覽還開著」的問題。

| 操作 | 預期畫面 |
| --- | --- |
| 在 `/` 輸入篩選文字，再點預覽 | URL 為 `/shots/42`，列表、原有輸入值和預覽都在 |
| 退回上一頁，再按下一頁 | 先回到列表，再開啟預覽 |
| 在預覽按「關閉預覽」 | 回到 `/`，預覽消失 |
| 在預覽點「關於」 | URL 為 `/about`，預覽消失 |
| 用新分頁直開 `/shots/42`，或在預覽時重新整理 | 顯示完整明細頁 |

上述路徑已在本機用 Next.js 16.2.9 的 production build 和 Playwright Chromium 跑過。範例只驗證路由、畫面和輸入值的保留。
