---
title: "[Guide] Day 06｜每天抓一次 GitHub API，失敗就保留前一份 JSON"
description: "把公開的 GitHub Repository API 變成 data.json，在同一個 Pages Workflow 做手動更新和每日排程。"
pubDate: 2026-12-07
category: "Dev Tools & Quality"
series: github-actions
seriesOrder: 6
tags: ["GitHub Actions", "GitHub Pages", "API"]
draft: false
references:
  - title: "GitHub REST Get a repository"
    url: "https://docs.github.com/en/rest/repos/repos#get-a-repository"
  - title: "Schedule 和時區"
    url: "https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule"
  - title: "GITHUB_TOKEN 觸發 Workflow"
    url: "https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow"
---

這章把昨天固定的 123 和 45 換成 GitHub REST API 當下回傳的數字。抓取或驗證失敗時，Deploy Job 不會開始，Pages 繼續提供上一版的資料。

## 1. 先看 API 為什麼能供這個網站用

```sh
curl --fail-with-body -sS \
  -H 'Accept: application/vnd.github+json' \
  https://api.github.com/repos/oven-sh/bun
```

端點是 `GET /repos/{owner}/{repo}`。公開 repo 可以匿名查詢，取到的 JSON 有 `full_name`、`stargazers_count` 和 `forks_count`。 `capturedAt` 由腳本寫入，是快照抓取時間。 [API 欄位與存取條件](https://docs.github.com/en/rest/repos/repos#get-a-repository)

```ts title="scripts/refresh.ts（抓取與驗證）"
const response = await fetch("https://api.github.com/repos/oven-sh/bun", {
  headers: {
    Accept: "application/vnd.github+json",
    "User-Agent": "repo-watch-actions-lab",
  },
  signal: AbortSignal.timeout(15_000),
});
if (!response.ok) {
  throw new Error(`GitHub API returned HTTP ${response.status}`);
}
const snapshot = toSnapshot(
  await response.json(),
  new Date().toISOString(),
  "github-api",
);
```

## 2. 用一筆正常資料和一筆壞資料驗收

[下載實作附件](../../downloads/github-actions-lab.zip) 的 `day-06` 有完整腳本。複製本章新增的檔案，再從 repo 根目錄依序跑。

```sh
git -C ../repo-watch-reference archive day-06 scripts/refresh.ts fixtures/invalid.json package.json | tar -x -C .
bun run build:site
bun run data:refresh --fixture fixtures/repo.json
cp dist-site/data.json before.json
if bun run data:refresh --fixture fixtures/invalid.json; then
  echo 'Expected invalid data to fail' >&2
  exit 1
fi
cmp before.json dist-site/data.json
rm before.json
bun run data:refresh
```

`cmp` 沒印出差異，代表壞資料來時保留原檔。腳本先驗證欄位才寫暫存檔，最後 rename 成 `data.json`。最後一行走 live API，成功後檔案的 `source` 應是 `github-api`。

![本機測資先寫出 JSON，再用缺欄位的資料觸發失敗。失敗前後的資料檔比對相同。](../../assets/github-actions-series/refresh-failure.webp)

## 3. 把排程接到昨天的 Deploy Pages

把這段放進 `pages.yml` 的 `on`，保留 `push` 和 `workflow_dispatch`。

```yaml title=".github/workflows/pages.yml（on 節錄）"
schedule:
  - cron: '17 7 * * *'
    timezone: Asia/Taipei
```

在 Build Step 和 Upload Pages Artifact 中間加入下面這個 Step。前一步先把 HTML 和固定測資放進 `dist-site`，這一步成功才會用抓到的數字覆蓋測資並發布。

```yaml title=".github/workflows/pages.yml（steps 節錄）"
- name: Fetch and validate fresh data
  run: bun run data:refresh
```

合併到預設分支後，先到 **Actions → Deploy Pages → Run workflow** 跑一次。確認 Fetch Step 成功，打開網站的 `data.json`，看 `source: github-api` 和本次的 `capturedAt`。之後看 event 為 `schedule` 的 run。這份設定以台北時間每天 07:17 為排程點，開始時間可能受 GitHub 排程負載影響。 [排程限制](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

JSON 隨 artifact 部署，整段流程只用讀取 repo 的權限及 Pages 部署權限。若另一個專案想改成「把 JSON commit 回 main 再觸發另一支 push Workflow」，要先處理 `GITHUB_TOKEN` 推送一般不會建立下一次 Workflow run 的規則。 [Workflow 之間的觸發條件](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)

[上一章 · 部署 Pages](../github-actions-05-deploy-pages/) · [下一章 · npm 發版](../github-actions-07-npm-trusted-publishing/)
