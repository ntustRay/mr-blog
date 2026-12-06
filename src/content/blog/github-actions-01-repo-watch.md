---
title: "[Guide] Day 01｜從一個 Repo Watch 小站看懂 GitHub Actions"
description: "先跑出 Repo Watch，再看 PR 檢查、GitHub Pages、排程更新 JSON 和 npm 發版各從哪個事件開始。"
pubDate: 2026-12-07
category: "Dev Tools & Quality"
series: github-actions
seriesOrder: 1
tags: ["GitHub Actions", "Bun", "TypeScript"]
draft: false
references:
  - title: "GitHub Actions Quickstart"
    url: "https://docs.github.com/en/actions/writing-workflows/quickstart"
  - title: "Workflow 事件"
    url: "https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows"
---

Repo Watch 只有一頁。它顯示 Bun repo 的 Stars、Forks 和資料時間。網站從本身目錄讀取 `data.json`，這份 JSON 會在部署前由 GitHub Actions 產生。

![本機瀏覽器中的 Repo Watch。固定測資顯示 123 Stars、45 Forks，畫面上標記 Fixture。](../../assets/github-actions-series/repo-watch.webp)

## 同一份程式，分四種時機跑

| 你做的事 | Actions 做的事 | 到哪裡驗收 |
| --- | --- | --- |
| 開 PR 或推新 commit 到 PR | 跑 Biome、TypeScript 和 Vitest | PR 的 `Quality gate` |
| 合併到 `main` | 建靜態站，部署到 GitHub Pages | Pages 網址和 `data.json` |
| 到排程時間或手動執行 | 抓 API、驗證 JSON，再走同一個部署 Job | Actions 的 Fetch Step 和網站資料來源 |
| 推上符合版本的 Git tag | 打包測過的程式，透過 OIDC 發到 npm | npm 版本頁與乾淨環境的 import |

![系列流程圖，PR、main、schedule、tag 各連到對應的工作與驗收結果。](../../assets/github-actions-series/workflow-map.webp)

## 先把成品跑起來

準備 Git、Bun 和 GitHub 帳號。以下指令用 Git Bash、WSL 或 macOS Terminal。[下載實作附件](../../downloads/github-actions-lab.zip)，解壓縮後從包含 `repo-watch.bundle` 的目錄執行。

```sh
git clone ./repo-watch.bundle repo-watch-reference
cd repo-watch-reference
git tag --list 'day-*'
git switch --detach day-05
bun run build:site
bun scripts/preview.mjs
```

開啟 `http://127.0.0.1:4173/repo-watch/`。看到 123 和 45，再按 **開啟 data.json**，確認 `source` 是 `fixture`。練習用固定數字，這樣 Day 03 才能故意改錯一個斷言並重現同一個結果。這個站的實際部署、live API 與 npm 發版會在各章完成。

`repo-watch-reference` 是帶 Git 歷史的對照本。每一章有 `day-02` 到 `day-07` tag。Day 02 會用另一個你有管理權限的公用練習 repo，方便設定 Ruleset 與 Pages。npm 帳號到 Day 07 才需要。

[下一章 · 第一支 Workflow](../github-actions-02-first-workflow/)
