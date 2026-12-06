---
title: "[Guide] Day 08｜把 CI、Pages、排程與發版搬進自己的 Repo"
description: "依專案需要挑選 Workflow，逐一核對觸發事件、權限和失敗結果，附完整可搬用程式與 Git 歷史。"
pubDate: 2026-12-07
category: "Dev Tools & Quality"
series: github-actions
seriesOrder: 8
tags: ["GitHub Actions", "GitHub Pages", "npm"]
draft: false
references:
  - title: "Workflow 事件和權限"
    url: "https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax"
  - title: "Pages 自訂 Workflow"
    url: "https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages"
  - title: "npm Trusted Publishing"
    url: "https://docs.npmjs.com/trusted-publishers/"
---

從 Day 02 的第一筆 log 到 Day 07 的 tarball，變的都是「誰在什麼時候把什麼東西交給下一步」。回到自己的 repo，先決定哪一種動作值得自動化，再搬那一份 Workflow。

![PR、main、排程及 tag 對應四個驗收點的流程圖。](../../assets/github-actions-series/workflow-map.webp)

## 從這四份設定挑

| 你要解決的問題 | 搬哪個檔 | 必填的設定 | 驗收動作 |
| --- | --- | --- | --- |
| 合併前要擋掉錯誤 | `ci.yml` | 安裝、lint、型別和測試指令。Ruleset 選對 Job 名稱 | 故意改錯一行測試，等紅燈擋下合併，再修回 |
| main 要上線靜態站 | `pages.yml` | Pages Source、build 輸出路徑、部署 environment | 核對部署 commit，從公開網址開首頁和一個靜態資源 |
| 每天更新外部資料 | `pages.yml` 的 `schedule` 和抓資料 Step | 時區、API、驗證欄位 | 手動成功一次，再餵壞資料確認停在 Build |
| tag 要發布 npm | `publish.yml` | 套件名、版本、Trusted Publisher、允許 `npm publish` | 從空目錄安裝實際版本，驗一個公開 export |

## 拿完整範本重跑

[下載實作附件](../../downloads/github-actions-lab.zip) 裡有 `repo-watch.bundle`。已經 clone 過的話，用 `git show` 查看指定章節的同一份檔案。要直接取完整工作樹可以 checkout `day-07`。

```sh
git -C repo-watch-reference show day-03:.github/workflows/ci.yml
git -C repo-watch-reference show day-05:.github/workflows/pages.yml
git -C repo-watch-reference show day-06:.github/workflows/pages.yml
git -C repo-watch-reference show day-07:.github/workflows/publish.yml
git -C repo-watch-reference log -1 --oneline day-07
```

搬到另一個 repo 後先檢查 `branches: [main]` 與 `origin/main` 是否吻合預設分支。再看安裝方式和 lockfile、GitHub Ruleset 的 Job 名稱、Pages Environment、npm Publisher 的 workflow 檔名。任何一項換名，都要改到它實際依賴的設定。

![本機 Vitest 通過，原始測資與預期值一致。](../../assets/github-actions-series/test-green.webp)

同一個 `pages.yml` 用於 push、手動與排程是因為三者最後都發布同一個小站。如果每日資料更新和網站版本需要各自回滾，讓 JSON 有自己的發布位置，再把兩者分成不同流程。這組範例把它們放在一起，壞資料在 Build 就停住，網站和 JSON 以同一個版本一起切換。

[上一章 · npm 發版](../github-actions-07-npm-trusted-publishing/)
