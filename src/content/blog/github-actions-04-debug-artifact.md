---
title: "[Guide] Day 04｜從失敗的 Step 定位錯誤，再把 JUnit 報告下載回來"
description: "讓失敗的 Vitest 仍留下 JUnit Artifact，辨識第一個失敗 Step，練習何時重跑與何時推修正。"
pubDate: 2026-12-07
category: "Dev Tools & Quality"
series: github-actions
seriesOrder: 4
tags: ["GitHub Actions", "Vitest"]
draft: false
references:
  - title: "檢視 Workflow logs"
    url: "https://docs.github.com/en/actions/monitoring-and-troubleshooting-workflows/monitoring-workflows/using-workflow-run-logs"
  - title: "儲存 Artifacts"
    url: "https://docs.github.com/en/actions/using-workflows/storing-workflow-data-as-artifacts"
  - title: "重跑 Workflow"
    url: "https://docs.github.com/en/actions/managing-workflow-runs/re-running-workflows-and-jobs"
  - title: "Upload Artifact Action"
    url: "https://github.com/actions/upload-artifact"
---

昨天測試失敗時，要進 Actions 挖 log。這章讓測試無論紅燈或綠燈，都能把 `reports/junit.xml` 留在 run 上。紅燈仍會擋住合併。

## 1. 先在本機產出 XML

在 `package.json` 的 `scripts` 新增這一項，保留其他 scripts。

```json title="package.json（scripts 節錄）"
{"test:report": "vitest run --reporter=default --reporter=junit --outputFile.junit=reports/junit.xml"}
```

```sh
bun run test:report
cat reports/junit.xml
```

![本機執行 Vitest 後，JUnit XML 留下 failures 與測試案例。圖示為故意改壞斷言的實際輸出。](../../assets/github-actions-series/report.webp)

## 2. 換掉最後一個 Test Step

在原本 `ci.yml` 找到最後的 **Test**，用下面兩個 Step 取代它。前面的 checkout、Install、Lint 和 Type check 保留。

```yaml title=".github/workflows/ci.yml（steps 節錄）"
- name: Test
  id: tests
  run: bun run test:report
- name: Upload JUnit report
  if: ${{ !cancelled() && (steps.tests.outcome == 'success' || steps.tests.outcome == 'failure') }}
  uses: actions/upload-artifact@v7
  with:
    name: vitest-report
    path: reports/junit.xml
    if-no-files-found: warn
    retention-days: 7
```

第二個 Step 用 `steps.tests.outcome` 判斷測試是不是真的跑過。只有測試曾成功或失敗才嘗試上傳，取消 run 時也會略過。保留測試原本的 exit code，PR 的 required check 才能繼續擋住錯誤。

## 3. 用失敗的 commit 驗收

把這兩個檔案推上分支，再用 Day 03 的做法讓斷言失敗。進 **Actions → CI → 這次的 run → Quality gate**。依「第一個失敗的 Step → 第一個有用的錯誤 → 檔名與行號」定位。回到 run 的 **Summary → Artifacts**，下載 `vitest-report`，打開 XML 查失敗案例。

![GitHub Docs 的失敗測試範例。到同一個位置找 Vitest 的 Expected 與 Received。](../../assets/visual-regression-series/official/github-actions-failed-assertion.webp)

[GitHub Docs 原圖](https://github.com/github/docs/blob/02c25d16369fe27f9bdb28d1201f6b452f0d21dd/assets/images/help/repository/actions-failed-pester-test-updated.png)

如果紅燈來自 assertion，修好後推新 commit。若原始碼正確、失敗來自暫時性的下載錯誤，在同一次 run 選 **Re-run jobs → Re-run failed jobs** 就能重試原 commit。缺 Artifact 時先看 **Test** 有沒有跑，再檢查 `reports/junit.xml` 路徑。 [重跑的 commit 與事件規則](https://docs.github.com/en/actions/managing-workflow-runs/re-running-workflows-and-jobs)

完整檔案是 [下載實作附件](../../downloads/github-actions-lab.zip) 裡的 `day-04`。

[上一章 · PR 的 CI](../github-actions-03-pr-quality-gate/) · [下一章 · 部署 Pages](../github-actions-05-deploy-pages/)
