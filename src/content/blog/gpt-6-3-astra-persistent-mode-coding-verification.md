---
title: "[News] GPT-6.3 Astra Persistent Mode 值得讓 Coding Agent 多跑幾輪嗎？"
description: "用游標縮放的回歸測試，設計 GPT-6.3 Astra 固定推理與 Persistent Mode 的對照，記錄過關率、耗時和人工補修。"
pubDate: 2026-12-14
category: "AI & Agents"
tags: [AI Agents, Coding Agents, OpenAI, Testing]
draft: false
references:
  - title: "OpenAI｜Introducing GPT-6.3 Astra"
    url: "https://openai.com/index/introducing-gpt-6-3-astra/"
  - title: "OpenAI｜2026 年 12 月 11 日 API 更新"
    url: "https://developers.openai.com/api/docs/changelog"
  - title: "OpenAI API｜Persistent reasoning"
    url: "https://developers.openai.com/api/docs/guides/persistent-reasoning"
relatedPostIds:
  - qwen-code-persistent-repl-tool-mode
  - vitest-beta-shrink-chart-viewport
---

圖表放大後，游標下面的時間點應該留在原位。Agent 可能很快修好置中的例子，卻忽略圖表離視窗左側有一段距離。多給它幾輪，值得期待的是它會用不同輸入重跑，找出第一版漏掉的情況，最後交一個可以獨立驗證的 diff。

OpenAI 在 2026 年 12 月 11 日的 API 更新紀錄宣布 GPT-6.3 Astra 上線，Persistent Reasoning 同時以 **Beta** 進入 Responses API。Codex 也開始推出 Persistent Mode，可從設定開啟。這次值得試的是同一個模型拿到更長的推理時間後，能不能修好原本要人接手的回歸。 [發布公告](https://openai.com/index/introducing-gpt-6-3-astra/) · [API 更新紀錄](https://developers.openai.com/api/docs/changelog)

## 多給 Agent 幾輪，測試得先看得出差異

以下是獨立的縮放範例，使用 CSS pixel 和線性時間軸。圖表左界在畫面座標 80 px，寬 200 px，游標在 130 px。游標位於圖表內的 25%，所以當可見時間從 `[0, 100]` 縮到一半時，時間點 25 應該仍在 25% 的位置。新範圍應該是 `[12.5, 62.5]`。

將下列程式存成 `zoom.ts`。`clientX` 從視窗左側開始量，範例刻意直接拿它除以圖表寬，所以圖表左界不在 0 時會算錯。

```typescript title="zoom.ts"
export function zoom(
  start: number, end: number, left: number, width: number,
  clientX: number, scale: number,
) {
  const ratio = clientX / width;
  const span = end - start;
  const anchor = start + ratio * span;
  const nextSpan = span / scale;
  const nextStart = anchor - ratio * nextSpan;
  return [nextStart, nextStart + nextSpan];
}
```

把驗收測試保留在 Agent 的工作目錄之外。審查時將測試存成 `zoom.test.ts`，與套用修正後的 `zoom.ts` 放在同一個目錄。三個案例分別檢查偏移後的內部點、左端點，以及圖表左界原本就在 0 的情況。

```typescript title="zoom.test.ts"
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { zoom } from './zoom.ts';

test('keeps the cursor anchor inside an offset chart', () => {
  assert.deepEqual(zoom(0, 100, 80, 200, 130, 2), [12.5, 62.5]);
});

test('keeps the start at the left edge when zooming out', () => {
  assert.deepEqual(zoom(0, 100, 80, 200, 80, 0.5), [0, 200]);
});

test('keeps existing behavior when the chart starts at zero', () => {
  assert.deepEqual(zoom(0, 100, 0, 200, 100, 2), [25, 75]);
});
```

用 Node.js 24 執行 `node --test zoom.test.ts`。在 Node.js 24.24.0 上，原版有 2 筆失敗。把比例改成 `(clientX - left) / width` 後，3 筆都通過。這裡實跑的是驗收測試，尚未讓模型跑兩種模式。範例假設寬度和縮放倍率皆大於 0，游標位於繪圖區內，也沒有 viewport 邊界裁切。實際圖表如果有座標軸留白，`left` 和 `width` 應取自繪圖區。

## 用同一個模型、同一份驗收，比較兩種模式

1. 準備兩份相同的乾淨工作目錄。在支援這兩種模式的 Codex 環境，固定 GPT-6.3 Astra、同一份任務描述、工具和檔案權限。一組選固定 reasoning effort，例如 `high`，另一組開 Persistent Mode。任務描述寫清楚游標錨點、CSS pixel 和放大縮小的行為，請 Agent 自行留下可重跑的測試與 diff。
2. 各組先訂相同的可接受等待時間。時間到了就記為未交件，另記中途有沒有產出可審查的 diff。對這個一行能修好的例子，預期差距不大。確認驗收流程能區分對錯後，再換成還會跨 ResizeObserver、DPR 或 viewport clamp 的公開測試專案。
3. 將 Agent 的 diff 套到乾淨目錄，跑獨立驗收和既有測試。記下過關次數、從開始到可審查 diff 的耗時，以及人工補修時間。有 API usage 就也記 input、cached input 和 output tokens。重複幾輪，再判斷多等的時間有沒有換到更多可合併的修正。

如果自行接 Responses API，文件要求把 `reasoning.experimental.persistent.deadline` 設為 `"24h"`，加入 hosted `clock` tool，並省略 `reasoning.effort`。目前 `"24h"` 是唯一支援的 deadline 值。Background mode 可讓程式稍後查詢結果，排隊時間也計入期限。直接呼叫 API 時還要由應用程式提供讀檔、修改與跑測試的工具，才能做上面的 coding 對照。 [Persistent Reasoning API 文件](https://developers.openai.com/api/docs/guides/persistent-reasoning)

OpenAI 在內部的 KernelGen 1P 評測報告，固定 `max` effort 得分 60.8%，Persistent Mode 每題最多給 24 小時後得分 76.5%。評測要求產出正確而且效能達標的客製硬體 kernel。這組結果適合用來決定是否值得試，圖表回歸的成功率仍要自己量。Persistent Reasoning 也可能增加 token 和費用。如果固定 effort 在截止前就穩定交出通過驗收的 diff，日常修正維持固定 effort 即可。把 Persistent Mode 留給已有重現步驟、可以獨立驗收，而且目前需要工程師反覆試修的問題。 [OpenAI 內部評測](https://openai.com/index/introducing-gpt-6-3-astra/#persistent-mode)
