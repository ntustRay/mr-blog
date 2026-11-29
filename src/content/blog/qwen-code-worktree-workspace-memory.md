---
title: "[News] Qwen Code 0.29.0：開 Git worktree 時，Agent 會讀哪份記憶？"
description: "用兩種啟動方式釐清 Qwen Code 0.29.0 的工作區記憶範圍，並判斷哪些規則要放進 AGENTS.md、哪些線索適合留在 auto-memory。"
pubDate: 2026-11-29
category: "AI & Agents"
tags: [AI Agents, Coding Agents, Memory, Git]
draft: false
references:
  - title: "Qwen Code v0.29.0 正式 release"
    url: "https://github.com/QwenLM/qwen-code/releases/tag/v0.29.0"
  - title: "Qwen Code #18230：Workspace memory 歸屬與維護者驗證"
    url: "https://github.com/QwenLM/qwen-code/pull/18230"
  - title: "Qwen Code v0.29.0：Worktree 文件"
    url: "https://github.com/QwenLM/qwen-code/blob/v0.29.0/docs/users/features/worktree.md"
  - title: "Qwen Code v0.29.0：Memory 文件"
    url: "https://github.com/QwenLM/qwen-code/blob/v0.29.0/docs/users/features/memory.md"
relatedPostIds:
  - memuse-agent-memory-point-of-use
---

把「改圖表互動」和「補資料驗證」拆成兩個 Git worktree，可以讓 Agent 各改各的檔案。麻煩出在重新開任務時，剛記下的除錯線索可能跟著上一次的 checkout 留在原地。Qwen Code 在 2026 年 11 月 28 日發布的 0.29.0 改了這一點。從同一個目錄用 `--worktree` 開任務，CLI 會先記下啟動目錄，再切到新 checkout。任務裡讀寫的專案 auto-memory 會歸到啟動時的工作區。[正式 release](https://github.com/QwenLM/qwen-code/releases/tag/v0.29.0) · [實作與驗證](https://github.com/QwenLM/qwen-code/pull/18230)

## 同一個 repo，兩種啟動方式

| 怎麼開 session | 程式在哪裡改 | 專案 auto-memory 用哪份 |
| --- | --- | --- |
| 從原目錄執行 `qwen --worktree=chart-task` | Qwen Code 建出的任務 checkout | 啟動時的原目錄 |
| 直接進到另一個 linked checkout，再執行 `qwen` | 當前 checkout | 當前 checkout 對應的記憶庫 |

第一種適合多個任務共用同一份專案背景。例如在任務 checkout 裡記下「先用固定的小型 fixture 排除資料問題，再看 Canvas 繪圖」，回到原目錄開新 session 時，就有機會重用這條線索。第二種適合維護分支有自己的除錯脈絡時使用。兩種方式的檔案編輯都留在各自的 checkout。這次變更只涉及專案 auto-memory，Git 管理的團隊指令仍隨 checkout 的版本載入，使用者層級記憶也有自己的載入規則。[Worktree 文件](https://github.com/QwenLM/qwen-code/blob/v0.29.0/docs/users/features/worktree.md) · [Memory 文件](https://github.com/QwenLM/qwen-code/blob/v0.29.0/docs/users/features/memory.md)

原本散在舊 worktree 的記憶可以用 `/memory migrate-worktree <old path>` 處理。一次選一份舊記憶庫，Qwen Code 會先用模型整理候選變更並列出衝突，確認後才寫入目標，來源記憶庫仍會保留。若舊筆記只對某個短命分支有效，留在原處就好。[遷移實作](https://github.com/QwenLM/qwen-code/pull/18230)

## 用一條虛構線索驗收

1. 準備一個有初始 commit 的測試 repo，使用已設定模型且已啟用 auto-memory 的 Qwen Code 0.29.0。先用 `qwen --version` 確認版本。
2. 從原目錄執行 `qwen --worktree=memory-demo`。請 Agent 把「圖表 smoke test 的識別字是 BLUE-SLATE-73」存進專案 auto-memory，用 `/memory` 開啟 auto-memory 資料夾，確認專案記憶確實有這一筆。測試 repo 的檔案不要寫入識別字。
3. 回原目錄另開一個 session。先用 `/memory` 查專案記憶，再問「圖表 smoke test 的識別字是什麼？」接著從另一個沒有這筆資料的 linked checkout 直接啟動，檢查它載入的專案記憶。記憶庫是否讀對、模型是否答對，分開記。若模型答錯，先查那一筆有沒有真的寫入或載入。

另用 Qwen Code 0.29.0 做了一組載入驗證。先把識別字寫進測試 repo 的記憶索引，再用本機 mock endpoint 檢查 CLI 實際送出的模型請求。從原目錄直接開 session，或從原目錄用 `--worktree` 開任務，請求裡都看得到識別字。直接從另一個 linked checkout 啟動時，請求裡沒有這一筆。這組測試驗證的是載入範圍。自動寫入與遷移行為依據維護者的測試。[維護者測試計畫與結果](https://github.com/QwenLM/qwen-code/pull/18230)

如果「改互動前要跑哪個測試」是每個人都得遵守的規則，就寫進受版本控制的 `AGENTS.md` 或 `QWEN.md`，讓人能隨 PR 一起檢查。Auto-memory 適合留給還在排查的線索，比如哪個 fixture 容易重現問題。這樣即使 Agent 換 session、漏讀記憶，或那條線索過時，專案規則還是有一個可追蹤的來源。
