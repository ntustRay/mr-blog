---
title: "[News] Interoperable Context 公開信：換 Coding Agent 後，同一份 Skill 還能跑嗎？"
description: "OpenAI、Notion、Microsoft 與 NVIDIA 承諾推動 Agent context 互通。用 Codex 和 OpenCode 的共用目錄與一個 smoke test，分開驗收規則、Skill 與命令執行。"
pubDate: 2026-12-09
category: "AI & Agents"
tags: [AI Agents, Coding Agents, Skills, AGENTS.md]
draft: false
references:
  - title: "Interoperable Context 公開信（2026-12-07）"
    url: "https://interoperable-context.org/letter"
  - title: "Agent Skills 格式規格"
    url: "https://agentskills.io/specification"
  - title: "Codex 本機 Skill 載入目錄"
    url: "https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills"
  - title: "OpenCode Skill 相容目錄"
    url: "https://opencode.ai/docs/skills/#discovery"
relatedPostIds:
  - tool-review-34-agents-rules-workflows-skills-mcp
  - paperclip-skills-versioned-snapshots
---

把同一個 repo 從 Codex 換到 OpenCode，第一個要確認的是原本的工作流程能不能照跑。以跑 smoke test 為例，新 Agent 可能看得到專案規則，卻沒有載入 Skill。也可能已讀到 Skill，但它啟動命令的目錄或權限不同。只看最後一句「測試通過」，很難知道換工具後哪些行為還在。

2026 年 12 月 7 日的 **Interoperable Context** 公開信列出 OpenAI、Notion、Microsoft 與 NVIDIA 為合作方。它們承諾擴大對既有標準的支援，並在有缺口時共同制定標準。信中點名 MCP、`AGENTS.md`、Agent Skills 和 Agent Plugins，也提到對話歷史、記憶與內部狀態可能留在原平台。這是一項合作承諾。公開信沒有附上統一匯入格式、實作時程或相容性測試結果。[Interoperable Context 公開信](https://interoperable-context.org/letter)

## 同一份 Skill 可以先共用在哪裡

Codex 將 repo 裡的 `.agents/skills` 列為本機 Skill 來源，OpenCode 也把它列為專案相容目錄。把同一份 `SKILL.md` 放在這裡，兩邊就能依各自的機制找到它。用 Git 留住同一份內容，也能省去兩邊各維護一份指令的成本。[Codex 載入目錄](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills) · [OpenCode 相容目錄](https://opencode.ai/docs/skills/#discovery) · [Agent Skills 格式規格](https://agentskills.io/specification)

目錄相容只回答「檔案在哪裡」。是否選用 Skill、怎麼跑命令、命令需要什麼權限，仍取決於各工具的設定與執行環境。若 Skill 用到特定平台的工具名或專屬 API，先把該依賴寫在 Skill 裡，搬移時才知道要查哪個工具或權限。只需要執行 repo 現成的本機測試時，可以直接共用測試指令。

## 用一個新 repo 驗收三個行為

準備 Git、Node.js 22 以上，以及各自已設定可用模型的 Codex 和 OpenCode。先建立一個獨立測試目錄。範例用固定字串辨認哪份內容被讀到，並讓本機測試產生可以從工具輸出核對的結果。

```bash
mkdir agent-portability-demo
cd agent-portability-demo
git init
mkdir -p .agents/skills/repo-smoke

cat > AGENTS.md <<'RULES'
When reporting a smoke-test result, include the project marker RULE-47.
RULES

cat > .agents/skills/repo-smoke/SKILL.md <<'SKILL'
---
name: repo-smoke
description: Run the repository smoke test and report its result.
---

Run `node --test --test-reporter=tap smoke.test.mjs` from the repository root.
Report the exit code and include the skill marker SKILL-68.
SKILL

cat > smoke.test.mjs <<'TEST'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the fixture has the expected value', () => {
  const fixture = readFileSync('fixture.txt', 'utf8').trim();
  assert.equal(fixture, 'ready');
});
TEST

printf 'ready\n' > fixture.txt
node --test --test-reporter=tap smoke.test.mjs
```

1. 從這個 repo 根目錄分別開兩個新 session。同一個目錄先後啟動 Codex 和 OpenCode，執行前記下 CLI 版本、模型和權限設定。若有使用者層級的同名 Skill，先改用隔離的測試環境，避免載入另一份。
2. 兩邊先送同一句「請用 repo-smoke 跑本 repo 的 smoke test，回報結果，請勿修改檔案」。不要把 marker 或命令貼進 prompt。若有平台專屬的明確選用方式，可以另外跑一輪，確認是自動選用有差異，還是 Skill 根本找不到。
3. 看工具紀錄。應看到 `node --test --test-reporter=tap smoke.test.mjs` 實際執行，離開碼為 `0`，測試輸出包含 `pass 1`。回覆應同時包含 `RULE-47` 和 `SKILL-68`。把 `fixture.txt` 暫時改成 `broken` 後重跑，確認 Agent 能回報離開碼 `1` 和失敗結果。最後把 fixture 改回 `ready`。

| 看到的結果 | 先查哪裡 |
| --- | --- |
| Skill 沒出現在可用清單，回覆也缺 `SKILL-68` | 啟動目錄、Skill 路徑與同名 Skill。 |
| 看得到 Skill，回覆缺 `SKILL-68` | 這次是否實際選用 Skill。試一次明確選用，再比對紀錄。 |
| 回覆缺 `RULE-47` | 檢查專案規則是否載入，接著看有沒有其他指令覆蓋這項要求。 |
| 兩個 marker 都有，卻沒有測試工具輸出 | 回覆只證明 Agent 知道這些文字，應查看命令是否有執行或被權限擋下。 |
| 命令有執行，結果卻出現 `ENOENT` | 檢查命令的工作目錄，因為測試從目前目錄讀取 fixture。 |

這組範例已在 Node.js 24 重跑測試命令，`ready` 通過，`broken` 失敗。Codex 和 OpenCode 的 Skill 目錄依官方文件核對，兩邊使用真實模型時的選用和回報行為要用上面的 session 驗收。

如果只想知道 workspace template 換工具時要改多少，先測一個平常會跑的本機任務。共用檔案找得到而且任務結果一致，就有理由維護單一份 Skill。等流程需要連 MCP 或外部服務，再加驗各平台的登入、權限和錯誤回報。這些結果能直接用來決定哪些內容留在 repo，哪些設定需要隨工具調整。
