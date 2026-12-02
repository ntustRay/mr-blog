---
title: "[News] Grok Build 2.0 把多 Agent 工作流寫成 JavaScript，檢查漏跑時怎麼回報？"
description: "用兩項唯讀 PR 檢查拆解 Grok Build 2.0 的 JavaScript workflow，示範如何固定分工、保留失敗狀態，並讓 CI 繼續負責驗收。"
pubDate: 2026-12-02
category: "AI & Agents"
tags: [AI Agents, Coding Agents, JavaScript]
draft: false
references:
  - title: "Grok Build 2.0.5 正式發布紀錄"
    url: "https://grok.com/product/build/changelog"
  - title: "Grok Build Terminal UI 2.0 更新指南"
    url: "https://docs.grok.com/build/whats-new"
  - title: "Grok Build JavaScript Workflows 文件"
    url: "https://docs.grok.com/build/features/workflows"
relatedPostIds:
  - tool-review-33-cline-codex-claude-cursor
---

請 Agent 看一個 TypeScript PR，有時它會先找測試，有時看完 API 就直接交報告。假如每次都要確認「動到哪些公開 API」和「有哪些測試覆蓋」，可以把兩項檢查寫成固定的工作流，讓報告保留每項檢查的執行狀態。只要其中一個 Agent 取消或失敗，報告就應該顯示缺了哪一項。

2026 年 11 月 30 日，Grok Build 2.0.5 的正式發布紀錄確認，新 CLI 把 Cursor 的 agent harness 接進 Grok 的終端介面，並支援用 JavaScript 模組定義 workflow。舊版 Grok CLI 已有 Rhai workflow。新版的差異在於可以用熟悉的 JavaScript 寫分工、彙整與失敗處理，並把檔案跟 repo 一起 review。等到下個 PR 需要重跑時，任務清單由同一份程式決定。[Grok Build 發布紀錄](https://grok.com/product/build/changelog) · [Terminal UI 2.0 更新指南](https://docs.grok.com/build/whats-new)

## 把「哪一項漏跑」留在報告裡

這個例子讓兩個唯讀 Agent 讀同一個 checkout。第一個追公開 API 的入口和匯出，第二個找測試檔與測試指令。用 `Promise.all` 平行等待，最後按原本的清單順序回傳結果。彙整由 JavaScript 負責，`failed` 和 `cancelled` 會留在輸出裡。Grok 的 `readonly` 允許讀檔和搜尋，禁止寫檔與執行命令，連 `git` 也不能跑。因此要先把想檢查的版本 checkout 好，再把範圍寫進 `query`。[Workflows 文件](https://docs.grok.com/build/features/workflows)

在一個可供測試的 repo 根目錄新增 `.grok/workflows/pr-check.js`。檔名要和檔案開頭的 `name` 相同。

```js title=".grok/workflows/pr-check.js"
/**
 * ---
 * name: pr-check
 * description: Inspect API exports and related tests for a change
 * ---
 */
export default async function prCheck(args) {
  const scope = args?.query ?? "the public API entry point";
  const checks = [
    ["api", "List public exports and give their file paths."],
    ["tests", "List relevant test files and the package.json test script."],
  ];

  const results = await Promise.all(
    checks.map(async ([name, task]) => {
      const prompt = `Inspect this checkout for ${scope}. ${task}`;
      const outcome = await host.agent(prompt, { label: name, readonly: true }).wait();
      const detail = outcome.status === "completed"
        ? outcome.text
        : "這項檢查未完成";

      return `${name} [${outcome.status}]\n${detail}`;
    }),
  );

  return results.join("\n\n");
}
```

1. 在測試 repo 根目錄開啟已登入的 Grok Build CLI，用 `grok --version` 確認是 2.x。進入 Agent mode 並信任這個 workspace，輸入 `/workflows`，確認清單有 `pr-check`。
2. 輸入 `/pr-check --agent-budget 2 the API exports in src/index.ts`。把 `src/index.ts` 換成 repo 裡實際存在的入口。預算限制這次可啟動的 Agent 數量，費用與速度仍取決於模型和讀取範圍。
3. 用 `/workflow runs` 看這次執行，核對報告裡的 `api` 和 `tests` 是否都有狀態。打開 Agent 引用的檔案確認內容。若顯示 `completed`，代表 Agent 交了結果。測試是否通過仍看實際執行的結果。

這段 JavaScript 已在 Node.js 24 用模擬的 `host.agent()` 執行，覆蓋兩項都完成、測試檢查失敗，以及 API 檢查取消的情境。三種情境都會按相同順序回報兩項狀態。CLI 的載入方式、命令與權限依官方文件整理，尚未登入 Grok 執行完整流程。[Workflow 命令與預算](https://docs.grok.com/build/features/workflows#run-a-workflow)

如果 PR 只改一個函式，直接請一個 Agent 看程式和測試，維護成本比較低。當多個 PR 都要查同一組獨立問題，就值得把分工和輸出寫進 repo。工作流檔案會依賴 Grok 的 `host` API，換 CLI 時仍要重接執行層。測試指令和合併條件放在 `package.json` 與 CI，便能從 CI 的結果確認哪個版本真的跑過測試。
