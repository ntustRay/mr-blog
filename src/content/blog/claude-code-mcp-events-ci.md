---
title: "[News] Claude Code 開放 MCP events Beta，收到 CI 成功通知，怎麼知道是哪次 push？"
description: "Claude Code 可以訂閱 MCP server 的建置事件。用兩次連續 push 示範為什麼要回查 commit SHA 和 run ID，以及關掉終端機後誰負責追蹤。"
pubDate: 2026-12-17
category: "AI & Agents"
tags: [AI Agents, MCP, CI/CD]
draft: false
references:
  - title: "Anthropic｜MCP events are now in beta in Claude Code"
    url: "https://claude.com/changelog/mcp-event-subscriptions-in-claude-code"
  - title: "Claude Code Docs｜Subscribe to events from an MCP server"
    url: "https://code.claude.com/docs/en/mcp#subscribe-to-events-from-an-mcp-server"
---

你剛把第一版推到 `main`，發現漏改一個測試，又推了第二版。這時 Claude Code 收到「main 建置成功」。如果第一版剛跑完，第二版還在排隊，直接回報「最新版本通過」就錯了。

Anthropic 在 [2026 年 12 月 15 日開放 MCP events 公開 Beta](https://claude.com/changelog/mcp-event-subscriptions-in-claude-code)。只要連上的 MCP server 有提供建置完成事件，Claude Code 就能訂閱，等通知到了再去查結果。**可以省下等待期間反覆問 CI 的動作，收到通知後還是要核對這次要看的 commit。**

## 能查進度的工具，也能訂閱嗎？

假設 server 只提供查詢某次 build 狀態的工具，Claude 每呼叫一次，就拿到當下的狀態。開啟 Beta 不會讓這個工具自動多出事件。要先確認 server 提供哪些事件、能用哪些條件篩選，再決定要不要改掉原本的查詢方式。

依 [Claude Code 的訂閱文件](https://code.claude.com/docs/en/mcp#subscribe-to-events-from-an-mcp-server)，可以先檢查三件事。

1. 用 Pro、Max 或 Ultra 帳號登入 claude.ai，使用 Claude Code v2.1.345 以上版本，在本機互動式終端機關閉 Code Mode，選支援 auto mode 的模型。
2. 連線要能取得 feature flags，且不能經過 LLM gateway。若團隊統一走 gateway，這次 Beta 就不適用。
3. 在 Claude Code 直接加入支援協定版本 `2026-07-28` 且提供事件的 HTTP 或 stdio server。從 claude.ai 接進來的 connector 目前不支援。

在 WSL、Linux 或 macOS 的 shell 開一個新 session。

```bash
CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=0 CLAUDE_CODE_EXPERIMENTAL_MCP_EVENTS=1 claude
```

先請 Claude「列出目前能訂閱的 MCP 事件和篩選條件，先不要訂閱」。文件裡的 `build.finished` 是範例，實際名稱要看 server。若連訂閱工具都沒出現，除了檢查上述條件，也要確認權限模式。官方列出的限制包括 `bypassPermissions` 和 `dontAsk`。

確認來源可信再批准訂閱。事件裡可能夾帶其他人寫的文字，Claude 又能沿用目前的權限執行操作。第一次試用，建議只給讀取 CI 的權限，讓它回報失敗的 job，先把重跑、改檔和部署留給人決定。

## 用兩次 push 測試通知順序

假設要追蹤第二版的測試。送出後記下完整 commit SHA，等 CI 建立這次執行紀錄，再記下 run ID。SHA 用來分辨版本，run ID 用來區分同一版的不同執行紀錄。若重跑會沿用 ID，還要核對第幾次執行。

收到通知時，用 CI 的唯讀查詢介面回查目標紀錄。只有分支名稱、查不到對應紀錄時，就回報「待確認」。下面用假資料示範回查後的判斷，限定同一個 repo 和測試 workflow。欄位是範例自行整理的格式，和 MCP server 的原始訊息無關。

```ts title="check-run.ts"
import assert from "node:assert/strict";

type Run = { sha: string; id: number; attempt: number };
const target = { sha: "b".repeat(40), id: 102, attempt: 2 };

function report(run: Run, result: string | null) {
  if (run.sha !== target.sha || run.id !== target.id ||
      run.attempt !== target.attempt) return "略過";
  return result ?? "待確認";
}

assert.equal(report({ ...target, sha: "a".repeat(40), id: 101 }, "success"), "略過");
assert.equal(report({ ...target, id: 103 }, "success"), "略過");
assert.equal(report({ ...target, attempt: 1 }, "success"), "略過");
assert.equal(report(target, null), "待確認");
assert.equal(report(target, "failure"), "failure");
```

存成 `check-run.ts`，用 Node.js 24 執行 `node check-run.ts`。五個斷言都通過時，程式會安靜結束。把第三個斷言裡的 `attempt: 1` 改成 `attempt: 2` 再跑一次，這筆成功紀錄就會被採用，原本預期「略過」的斷言會失敗。這個測試只驗證比對邏輯，沒有實際連上 Claude Code 或 CI。

如果問題換成「現在的 main 通過了嗎」，回報前還得再查一次分支最新 SHA。就算第二版真的通過，期間也可能有人推了第三版。

## 關掉終端機，誰繼續等？

依[官方文件](https://code.claude.com/docs/en/mcp#subscribe-to-events-from-an-mcp-server)，離開 Claude Code 或執行 `/clear` 就會結束訂閱。訂閱時若已開啟 Remote Control，最多只維持 30 分鐘。想提早停止，可以在 `/tasks` 選取訂閱後按 `x`。

因此，開著終端機等測試、失敗就想接著看 log，很適合試這個功能。下班關機後仍要執行的部署與失敗通知，繼續交給 CI。隔天重新開啟 Claude Code，直接拿 run ID 查最後結果，就不用猜昨晚有沒有漏掉通知。
