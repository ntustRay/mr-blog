---
title: "[News] Qwen Code 0.29.5：Agent 讀過的測試報告，下個工具呼叫還能用嗎？"
description: "用三筆測試結果比較 Qwen Code 的 Code Mode 與 Persistent REPL，釐清何時能少讀檔、何時要重新載入，以及怎麼驗證 token 是否真的省下來。"
pubDate: 2026-12-08
category: "AI & Agents"
tags: [AI Agents, Coding Agents, Harness, JavaScript]
draft: false
references:
  - title: "Qwen Code v0.29.5 正式 release"
    url: "https://github.com/QwenLM/qwen-code/releases/tag/v0.29.5"
  - title: "Qwen Code #18997：Persistent REPL 實作與維護者測試"
    url: "https://github.com/QwenLM/qwen-code/pull/18997"
relatedPostIds:
  - qwen-code-worktree-workspace-memory
  - browser-use-1-python-repl-cdp
---

請 Coding Agent 整理測試失敗時，第一個問題通常是「幾筆失敗」，接著才問「哪些 spec 需要重跑」。兩個問題都用同一份 JSON。若每次工具呼叫都開新的 JavaScript runtime，第一次解析出的陣列會在呼叫結束後消失。第二次要修改統計條件，得再讀檔、重建資料，或事先把兩步寫進同一段程式。

Qwen Code 在 2026 年 12 月 6 日發布的 0.29.5 加入可手動開啟的實驗功能 **Persistent REPL**。切換後，主對話的多次 `exec` 可以共用同一個 QuickJS runtime。分析一份固定的報告時，Agent 可以把陣列留在 runtime 裡。等看完第一個結果，再用新的條件篩選同一份資料。[正式 release](https://github.com/QwenLM/qwen-code/releases/tag/v0.29.5) · [功能實作與測試](https://github.com/QwenLM/qwen-code/pull/18997)

## 三種 Tool Mode 差在哪裡

| 模式 | 工具怎麼呼叫 | 適合的工作 |
| --- | --- | --- |
| Direct | 模型直接呼叫個別工具。 | 只查一次路徑或讀一份短檔。 |
| Code Mode | 模型用 JavaScript 組合工具，每次 `exec` 都用新的執行環境。 | 知道完整處理步驟，可以一次跑完。 |
| Persistent REPL | 同一個 live session 的主對話共用 QuickJS runtime。 | 要反覆篩同一份資料，且下一步取決於前一步結果。 |

REPL 能留下 JavaScript 變數和 helper。它也會留下當時讀到的資料版本。如果中途重跑了測試並覆寫報告，陣列還是舊快照，得重新讀檔。工具仍依目前的註冊與核准規則執行。Subagent 的 `exec` 每次都用新的執行環境，主對話的變數無法直接傳給它。[模式與工具權限](https://github.com/QwenLM/qwen-code/pull/18997)

## 用三筆結果驗證跨呼叫的狀態

1. 準備已設定模型的 Qwen Code 0.29.5。在測試目錄啟動 `npx --yes --package @qwen-code/qwen-code@0.29.5 qwen`，用 `/settings` 選 **Tool Mode → Persistent REPL**，存檔後重啟 CLI。
2. 在同一段對話請 Agent 分兩次呼叫 `exec`，逐次檢查工具輸出。下面的 JavaScript 是給 `exec` 的內容，`text()` 會把結果回傳給模型。

第一次呼叫把三筆資料存到 `results`，輸出應為 `3`。

```javascript
const results = JSON.parse(
  '[{"status":"passed"},{"status":"failed"},{"status":"failed"}]',
);
text(results.length);
```

第二次呼叫只篩前一次留下的陣列，輸出應為 `2`。

```javascript
text(results.filter(result => result.status === "failed").length);
```

3. 請 Agent 用整個 `.reset` 當作下一次呼叫的內容，再用另一個 `exec` 執行 `text(typeof results)`，應回傳 `undefined`。切回 **Code Mode** 並重啟後，重跑前兩次呼叫。第二次應因為 `results` 未定義而失敗。若 Agent 把兩段合成一次，從工具紀錄確認後再重做，否則兩種模式都會得到 `2`。[官方測試步驟](https://github.com/QwenLM/qwen-code/pull/18997)

用 Linux、Node.js 24 和 npm 發布的 Qwen Code 0.29.5 跑過這組範例。本機的 OpenAI-compatible mock endpoint 依序送出固定的工具呼叫。Persistent REPL 回傳 `3`、`2`，重設後回傳 `undefined`。Code Mode 的第二次呼叫回報 `results` 未定義。這組測試驗證 CLI 的執行行為，使用真實模型時仍要檢查工具呼叫順序與 token 用量。

## 壓縮對話後可續算，退出後要能重建

依維護者的測試，同一個 live session 執行 `/compress` 後，runtime 仍可重用。Qwen Code 會提示模型有哪些變數名稱可用，提示有 200 個識別字與 4,096 UTF-8 bytes 的上限，只列名稱。退出 CLI 再恢復同一個對話 ID 時，會啟動新的 runtime。要做到明天接著查，可以保存原始測試報告、對應的 commit SHA 和重跑指令，讓 Agent 取得正確版本後重建陣列。[Compaction 與 resume 行為](https://github.com/QwenLM/qwen-code/pull/18997)

兩次呼叫能共用陣列，表示第二次統計可以沿用第一次解析的結果。要知道 token 是否真的減少，可以拿同一份測試報告與同一個模型跑兩種模式，固定任務為「先算失敗數，再列失敗 spec，最後按錯誤類型分組」。記錄報告讀了幾次、回傳了多少內容、整個任務的 input token 和耗時，並比對結果是否一致。兩種模式若本來就只讀一次，而且只把摘要送回模型，REPL 的 token 差距可能很小。它更值得用在追問時反覆讀入大量資料的流程。
