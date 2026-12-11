---
title: "[News] OpenAI Agents SDK JS 0.23.2：核准寄報表前，怎麼確認收件人？"
description: "用 Node.js 離線比對 OpenAI Agents SDK JS 0.23.1 與 0.23.2 的 hosted MCP 核准參數，確認核准畫面能顯示收件人與報表 ID。"
pubDate: 2026-12-11
category: "AI & Agents"
tags: [AI Agents, MCP, OpenAI, TypeScript]
draft: false
references:
  - title: "OpenAI Agents SDK：@openai/agents-core 0.23.2 正式版"
    url: "https://github.com/openai/openai-agents-js/releases/tag/%40openai/agents-core%400.23.2"
  - title: "OpenAI Agents SDK JS PR #2889：公開 hosted MCP 核准參數"
    url: "https://github.com/openai/openai-agents-js/pull/2889"
  - title: "OpenAI Agents SDK JS：Hosted MCP 的人工核准流程"
    url: "https://openai.github.io/openai-agents-js/guides/mcp/#optional-approval-flow"
relatedPostIds:
  - openai-compaction-task-drift-authorization
  - openai-agents-sdk-026-sandbox-guardrail-upgrade
---

如果 Agent 幫你把 CSV 做成圖表，再請你核准寄出報表，畫面光顯示 `send_report` 還不夠。你至少要看到收件人和報表 ID，才能知道自己放行的是哪一次寄送。

OpenAI 於台灣時間 **2026 年 12 月 10 日**（UTC 12 月 9 日）正式發布 JavaScript Agents SDK 的 `@openai/agents-core@0.23.2`。這版修正 hosted MCP 的核准資料。當遠端工具的核准請求帶有參數時，應用程式現在可從 `RunToolApprovalItem.arguments` 讀到 JSON 字串。規劃 Agent 代跑報表流程時，可以先用一筆假資料測核准畫面，確認它能顯示那次呼叫的參數。 [官方 Release](https://github.com/openai/openai-agents-js/releases/tag/%40openai/agents-core%400.23.2)

## 核准請求裡原本就有參數，SDK 的 getter 沒讀到

Hosted MCP 由模型服務連接遠端 MCP server。SDK 收到核准請求後，應用程式可以透過 `interruptions` 取得待核准的呼叫，決定後再從同一份 `RunState` 繼續。在這次修正涵蓋的資料形狀裡，參數放在 `rawItem.providerData.arguments`。0.23.1 的 getter 只讀 `rawItem.arguments`，因此核准畫面就算拿到工具名稱，從 getter 讀參數仍會得到 `undefined`。0.23.2 會辨識 hosted MCP 核准請求，再取出其中的參數。 [修正與回歸測試](https://github.com/openai/openai-agents-js/pull/2889) · [官方核准流程](https://openai.github.io/openai-agents-js/guides/mcp/#optional-approval-flow)

## 用同一筆假請求比對兩個版本

需要 Node.js 24 和 npm。開一個空目錄，安裝舊版，將下方程式存為 `check.mjs`。範例直接建立 SDK 的核准物件，只測 getter。整段程式不呼叫模型、不連 MCP server，也不會寄信。

```bash
npm init -y
npm install --save-exact @openai/agents-core@0.23.1
```

```js title="check.mjs"
import { Agent, RunToolApprovalItem } from '@openai/agents-core';

const item = new RunToolApprovalItem(
  {
    type: 'hosted_tool_call',
    id: 'mcpr_demo',
    name: 'send_report',
    status: 'in_progress',
    providerData: {
      id: 'mcpr_demo',
      server_label: 'reporting',
      name: 'send_report',
      arguments: '{"recipient":"review@example.invalid","reportId":"weekly-42"}',
    },
    caller: { type: 'program', callerId: 'call_demo' },
  },
  new Agent({ name: 'Report reviewer' }),
);

console.log(item.arguments);
```

依序執行，兩次使用同一份 `check.mjs`。

```bash
node check.mjs
npm install --save-exact @openai/agents-core@0.23.2
node check.mjs
```

在 Node.js 24.24.0 跑這組測試，0.23.1 印出 `undefined`，0.23.2 印出 `{"recipient":"review@example.invalid","reportId":"weekly-42"}`。官方測試另核對了 callback 收到參數，以及暫停的 run 從 snapshot 恢復後仍能讀到參數。接真實服務時，仍要走一次「暫停 → 顯示參數 → 核准或拒絕 → 繼續」的流程，確認畫面與工具實際收到的內容一致。 [官方回歸測試](https://github.com/openai/openai-agents-js/pull/2889)

## 讓核准跟著那一次工具呼叫走

若採用 hosted MCP，先用 `requireApproval: 'always'` 或逐一指定需要核准的工具，讓寄信呼叫停在核准流程。畫面可解析 `item.arguments`，驗證 `recipient` 和 `reportId` 的資料格式，再顯示後端查到的報表名稱或版本。取不到參數、JSON 解析失敗，或目前使用者無權寄送該報表時，先擋住核准。核准應綁定那次待執行的呼叫。收件人或報表版本變更，就產生新的請求再確認。

如果 Workflow Maker 自己就有寄信節點和 API，可以直接在後端保存待寄送的資料，讓 UI 讀它來核准，少一層 SDK 依賴。已接 hosted MCP 的流程則可以用這次修正，省去從 provider payload 取參數的程式。兩條路都需要由執行寄送的後端驗證權限，避免畫面顯示了一筆，後端卻送了另一筆。
