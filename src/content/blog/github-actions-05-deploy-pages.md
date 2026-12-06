---
title: "[Guide] Day 05｜把靜態站交給 GitHub Pages，核對上線版本"
description: "把 build 和 deploy 拆成兩個 Job，透過 Pages Artifact 交接，再用公開網址與 data.json 驗收。"
pubDate: 2026-12-07
category: "Dev Tools & Quality"
series: github-actions
seriesOrder: 5
tags: ["GitHub Actions", "GitHub Pages", "Bun"]
draft: false
references:
  - title: "GitHub Pages 發布來源"
    url: "https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site"
  - title: "GitHub Pages 自訂 Workflow"
    url: "https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages"
---

把 `dist-site` 丟給 Pages 之前，先讓本機可以開站。今天會跑出帶 `index.html` 和 `data.json` 的目錄，再用兩個 Job 把同一份輸出送到公開網址。

## 1. 先驗根目錄與專案子路徑

本章的完整檔案在 [下載實作附件](../../downloads/github-actions-lab.zip) 的 `day-05`。從你自己的 repo 根目錄取出網站與 build 腳本。

```sh
git -C ../repo-watch-reference archive day-05 fixtures site scripts/build-site.ts scripts/preview.mjs package.json bun.lock | tar -x -C .
bun run build:site
bun scripts/preview.mjs
```

開啟 `http://127.0.0.1:4173/repo-watch/`，按 **開啟 data.json**。HTML 用 `./data.json`，所以放在 `/<repo>/` 時會讀同一個子目錄。若放成 `/data.json`，瀏覽器會改往網域根目錄找。

![本機子路徑的 Repo Watch。開啟 data.json 的連結與頁面位在同一目錄。](../../assets/github-actions-series/repo-watch.webp)

## 2. 先切 Pages Source，再推 Workflow

在 GitHub 開 **Settings → Pages → Build and deployment → Source**，選 **GitHub Actions**。 [官方設定畫面](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-with-a-custom-github-actions-workflow)

```yaml title=".github/workflows/pages.yml"
name: Deploy Pages
on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  build:
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
        with:
          persist-credentials: false
      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: '1.4.4'
      - name: Build static site
        run: bun run build:site
      - uses: actions/upload-pages-artifact@v4
        with:
          path: dist-site
  deploy:
    needs: build
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - name: Deploy artifact
        id: deployment
        uses: actions/deploy-pages@v4
```

Build 上傳 `dist-site`，Deploy 用 `needs: build` 等待這份 artifact。只有 Deploy Job 需要 `pages: write` 和 `id-token: write`。兩個 Job 使用不同的 Runner，因此 Deploy 要從 Artifact 讀取 build 輸出。這個 Workflow 只部署 `main`，可在 `github-pages` environment 再把允許部署的 branch 限制成 `main`。

![部署流程圖。Build 將 dist-site 上傳成 Pages Artifact，Deploy 等待 Artifact 後在 github-pages environment 發布。](../../assets/github-actions-series/pages-handoff.webp)

## 3. 用部署網址打開兩個路徑

將檔案合併到 `main`，進 **Actions → Deploy Pages**，打開最新 run。確認 Build 和 Deploy 都通過，在 `github-pages` deployment 記錄核對這次 commit。從 environment 開站，再開同一路徑下的 `data.json`。預期頁面顯示 123、45，JSON 的 `source` 是 `fixture`。

若首頁成功、JSON 404，先檢查 artifact 上傳路徑是否為 `dist-site`，再從瀏覽器 Network 核對請求是否帶有 repo 子路徑。如果 Deploy Job 被 environment 擋住，查看該 environment 的 branch 規則。

[上一章 · 排錯與 Artifact](../github-actions-04-debug-artifact/) · [下一章 · 排程抓 API](../github-actions-06-schedule-api/)
