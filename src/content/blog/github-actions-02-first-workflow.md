---
title: "[Guide] Day 02｜寫第一支 Workflow，在 Actions 看見 Push 跑起來"
description: "從空 repo 建第一份 Workflow，分別用 push 和 Run workflow 觸發，從 Step log 確認兩個事件。"
pubDate: 2026-12-07
category: "Dev Tools & Quality"
series: github-actions
seriesOrder: 2
tags: ["GitHub Actions", "Git"]
draft: false
references:
  - title: "Quickstart for GitHub Actions"
    url: "https://docs.github.com/en/actions/writing-workflows/quickstart"
  - title: "Workflow 事件與 workflow_dispatch"
    url: "https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows"
---

這章只做一件事。在空 repo 的 `main` 推一個 commit，讓 GitHub Runner 印出這次的事件和分支。接著按一次 **Run workflow**，對照兩筆 log。

## 1. 建空 repo，放進第一份 YAML

在 GitHub 建一個公用練習 repo，例如 `repo-watch`。建立時可以選 **Add a README file**，clone 到本機後確認預設分支叫 `main`。在自己的 repo 新增 `.github/workflows/first.yml`。

```yaml title=".github/workflows/first.yml"
name: First workflow
on:
  push:
    branches: [main]
  workflow_dispatch:

permissions: {}

jobs:
  hello:
    runs-on: ubuntu-latest
    steps:
      - name: Print run details
        run: |
          echo "event=$GITHUB_EVENT_NAME"
          echo "ref=$GITHUB_REF"
```

`on` 決定何時開始。 `hello` 是 Job，跑在一台 GitHub-hosted Ubuntu Runner。 `run` 裡的兩行是這個 Job 的 Step。它只用 Runner 提供的變數，所以這章用 `permissions: {}`，也先省下 checkout。

```sh
git add .github/workflows/first.yml
git commit -m 'Add the first workflow'
git push
```

## 2. 讓同一支 Workflow 跑兩次

到 repo 的 **Actions → First workflow → 最新 run → hello → Print run details**。第一次展開 log 會看到 `event=push` 和 `ref=refs/heads/main`。回到 **First workflow** 的列表按 **Run workflow**，分支選 `main`。第二筆 log 的事件變成 `workflow_dispatch`。

![GitHub 官方示例中的 Actions 左欄與 run 列表。這章從左欄選 First workflow。](../../assets/visual-regression-series/official/github-actions-runs.webp)

[GitHub Docs 原圖](https://github.com/github/docs/blob/02c25d16369fe27f9bdb28d1201f6b452f0d21dd/assets/images/help/repository/actions-quickstart-workflow-sidebar.png)

![在本機執行同一段 Shell 指令，逐行印出 push 和 main。輸入為教學指定的 Runner 變數。](../../assets/github-actions-series/first-log.webp)

找不到 **Run workflow** 時，先切到預設分支確認檔案已在該分支且含 `workflow_dispatch`。找得到 run 卻沒有 log，就先點 Job，再展開實際執行的 Step。[手動事件條件](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_dispatch)

對照 commit 由 [下載實作附件](../../downloads/github-actions-lab.zip) 內的 `day-02` 提供。

[上一章 · 專案介紹](../github-actions-01-repo-watch/) · [下一章 · PR 的 CI](../github-actions-03-pr-quality-gate/)
