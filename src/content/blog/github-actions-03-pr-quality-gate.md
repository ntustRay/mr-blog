---
title: "[Guide] Day 03｜故意改壞一個 Vitest 測試，讓 GitHub 擋住 Merge"
description: "把 Bun、Biome、TypeScript 和 Vitest 接到 PR，啟用必過檢查，再實際走一次紅燈和綠燈。"
pubDate: 2026-12-07
category: "Dev Tools & Quality"
series: github-actions
seriesOrder: 3
tags: ["GitHub Actions", "Bun", "Vitest", "Biome"]
draft: false
references:
  - title: "建立 Branch Ruleset"
    url: "https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository"
  - title: "Required check 啟用條件"
    url: "https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks"
  - title: "Bun Setup Action"
    url: "https://github.com/oven-sh/setup-bun"
---

上一章只印 log。這一章讓 GitHub 檢查真正的程式碼，再用 Ruleset 把測試失敗的 PR 擋下來。練習故意把 `stars` 的預期值從 123 改成 124。

![本機 Vitest 實際失敗。固定測資給 123，預期值改成 124，輸出標出差異與行號。](../../assets/github-actions-series/test-red.webp)

## 1. 放入最小的 TypeScript 範例

先照 Day 01 clone 對照本。回到你自己的 repo 根目錄，讓 `repo-watch-reference` 放在隔壁一層。以下從對應 commit 只取本章檔案。

```sh
git -C ../repo-watch-reference archive day-03 package.json bun.lock biome.json tsconfig.json src tests | tar -x -C .
bun install --frozen-lockfile
bun run lint
bun run typecheck
bun run test
```

`src/snapshot.ts` 把 API 的 `stargazers_count` 和 `forks_count` 整理成 `stars`、`forks`。 `tests/snapshot.test.ts` 固定輸入，先跑到兩個測試都通過。

## 2. 用同一組指令跑 CI

新增 `.github/workflows/ci.yml`。 `Quality gate` 是等一下在 Ruleset 要選的 Job 名稱，保留這個名字。

```yaml title=".github/workflows/ci.yml"
name: CI
on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  check:
    name: Quality gate
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
        with:
          persist-credentials: false
      - uses: oven-sh/setup-bun@v2
        with:
          bun-version: '1.4.4'
      - name: Install
        run: bun install --frozen-lockfile
      - name: Lint
        run: bun run lint
      - name: Type check
        run: bun run typecheck
      - name: Test
        run: bun run test
```

先讓這份檔案進到 `main`，等 `Quality gate` 成功一次。到 **Settings → Rules → Rulesets → New branch ruleset**，把 Enforcement 設為 **Active**，target 選預設分支。勾 **Require a pull request before merging** 和 **Require status checks to pass**，把 `Quality gate` 加進去。GitHub 需要近期有成功紀錄的 check 才能選。練習時讓 bypass list 保持空白，才看得到擋合併。 [規則設定](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository) · [找不到 check 時的條件](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)

## 3. 真的把 PR 弄紅一次

```sh
git switch -c exercise/red-check
```

打開 `tests/snapshot.test.ts`。保留輸入的 `stargazers_count: 123`，只把預期結果的 `stars: 123` 改成 `stars: 124`。提交、推送，對 `main` 開 PR。看 `Quality gate` 的 **Test** 失敗，merge box 應顯示必要檢查未通過。將 124 改回 123，再提交、推送一次。驗收的是同一張 PR 的最新 commit 轉為綠燈，merge box 的檢查條件解除。

[上一章 · 第一支 Workflow](../github-actions-02-first-workflow/) · [下一章 · 排錯與 Artifact](../github-actions-04-debug-artifact/)
