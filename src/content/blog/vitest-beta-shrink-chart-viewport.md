---
title: "[News] Vitest 5.2 Beta：把圖表邊界的隨機測試縮成兩個數字"
description: "用 Vitest 5.2.0-beta.2 把漏掉 viewport 右端點的測資從 684、708 縮成 0、1，重播失敗，再用同一組輸入驗證修正。"
pubDate: 2026-12-12
category: "Dev Tools & Quality"
tags: ["Vitest", "Testing", "TypeScript"]
references:
  - title: "Vitest v5.2.0-beta.2 release notes"
    url: "https://github.com/vitest-dev/vitest/releases/tag/v5.2.0-beta.2"
  - title: "Vitest PR #12020｜Shrink random values of failed tests"
    url: "https://github.com/vitest-dev/vitest/pull/12020"
  - title: "Vitest Seeded Tests"
    url: "https://main.vitest.dev/guide/seeded-tests"
relatedPostIds: [tool-review-21-vitest-jest-bun-node-test, github-actions-04-debug-artifact]
draft: false
---

圖表縮放到時間範圍 `[684, 708]`，右端的資料點卻消失了。如果 CI 只留下隨機測試的 assertion，下一次執行可能會抽到另一組資料。Vitest 於 2026 年 12 月 10 日發布的 [5.2.0-beta.2](https://github.com/vitest-dev/vitest/releases/tag/v5.2.0-beta.2) 加入實驗性的 shrinking，可以把同一個失敗縮成更好讀的輸入。下方的圖表範例從 `[684, 708]` 縮到 `[0, 1]`，並用同一組縮小後的輸入驗證修正。

這對圖表的資料層有一個直接用途。先用 unit test 驗證給定 viewport 時哪些 timestamp 應該留下，再到 Canvas 檢查像素位置。前一層的輸入和輸出都是陣列，CI 發現邊界錯誤時，可以直接定位到篩選規則。

## 1. 故意漏掉 viewport 的右端點

在空目錄安裝指定的預覽版。以下範例用 Linux x86-64、Node.js 24.24.0 和 Vitest 5.2.0-beta.2 驗證。

```sh
mkdir vitest-viewport-lab
cd vitest-viewport-lab
npm init -y
npm install -D --save-exact vitest@5.2.0-beta.2
```

這個範例定義 viewport 左右兩端都包含，因此 `start` 和 `end` 都應保留。每次從 Vitest 的 `random` 取兩個整數，分別決定起點和視窗寬度。四筆 timestamp 固定擺在左界外、左界、右界和右界外。篩選條件裡的 `< end` 是刻意留下的錯。

```typescript title="viewport.test.ts"
import { expect, test } from 'vitest'

function visibleTimestamps(timestamps: number[], start: number, end: number) {
  return timestamps.filter((time) => time >= start && time < end)
}

test('includes the point at the right edge', { repeats: 9, shrink: true }, ({ random }) => {
  const start = random.int(0, 1_000)
  const end = start + random.int(1, 100)
  const timestamps = [start - 1, start, end, end + 1]

  expect(visibleTimestamps(timestamps, start, end)).toEqual([start, end])
})
```

```sh
npx --no-install vitest run viewport.test.ts --seed 20261212
```

`repeats: 9` 會在第一次執行之外再跑九次。這個刻意寫錯的例子十次都失敗。實跑輸出的 `Original` 顯示原本只留下 `[684]`，預期為 `[684, 708]`。`Values` 顯示兩次取值縮到起點 `0`、寬度 `1`，因此輸入變成 `[-1, 0, 1, 2]`。篩選仍然只留下 `[0]`。

Vitest 把測試從 seed 取出的亂數記錄成一段資料，官方稱為 *tape*。開啟 `shrink` 後，它會先確認失敗可重現，再試較少或較小的亂數值，只保留在同一行產生同類錯誤的變更。每次嘗試都會重跑測試，包含相關的 hooks 和 fixtures。搜尋有時間上限，輸出是一組找到的較小案例。[Shrinking 實作與行為](https://github.com/vitest-dev/vitest/pull/12020)

## 2. 用同一個失敗案例驗證修正

複製失敗輸出的 `Replay` 指令。用上面的檔名、測試名稱和版本執行時，本次實跑得到下面這組指令。若你的輸出不同，使用自己終端印出的那一行。

```sh
npx --no-install vitest run viewport.test.ts \
  -t '^includes the point at the right edge$' \
  --seed 20261212 --replay-seed 6738226fab2a0f0d:AQEAAgA
```

第一次重播仍會看到 `[0]` 和 `[0, 1]` 的差異。把篩選條件改成 `time >= start && time <= end`，直接重跑同一個指令。實跑顯示 `1 passed with the same random values`，表示修正通過原本的失敗輸入。再跑一次第一步的完整測試指令，確認重複測試也通過。

## 什麼情況值得開 shrinking？

已知左右端點和空區間等需求時，先用固定測資把行為鎖下來。這次找到的 `[-1, 0, 1, 2]` 就能改成一筆容易讀懂的 regression test。當縮放、平移或資料缺口讓輸入組合變多，再加 seeded tests 嘗試更多資料，並把 shrinking 開在失敗後有機會縮小的測試上。這個練習固定把資料點放在視窗邊界，隨機值只改變起點和寬度。要測重複 timestamp 或空窗，生成器和 assertion 都要另外涵蓋那些情況。

這一版的 API 還在實驗階段，適合先在獨立測試中鎖版本試用。Seed 能控制由它產生的輸入。若結果還取決於真實計時器、Worker 訊息順序或外部 I/O，重播可能得到不同結果。圖表的 viewport 篩選可以先用這種方式驗證。涉及 Worker 和 Canvas 的整合行為，再用可控制時序的整合測試或瀏覽器測試確認。[Vitest Seeded Tests 的限制](https://main.vitest.dev/guide/seeded-tests#limits)
