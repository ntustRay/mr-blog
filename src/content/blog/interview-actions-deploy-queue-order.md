---
title: "[Insight] 部署面試題：GitHub Actions 一次只部署一版，為什麼新版還會被取消？"
description: "A 正在部署，C 比 B 早跑完 build。推演 GitHub Actions 預設會取消哪個 deploy job，再用 queue: max 和 main 的 SHA 擋下過期版本。"
pubDate: 2026-12-18
category: "Dev Tools & Quality"
tags: [interview, GitHub Actions, Deployment]
draft: false
references:
  - title: "GitHub Actions 的 concurrency 與 queue 規則"
    url: "https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency"
  - title: "GitHub Actions 的 push 事件與 GITHUB_SHA"
    url: "https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#push"
  - title: "Git 的 ls-remote 指令"
    url: "https://git-scm.com/docs/git-ls-remote"
---

## 題目

靜態站的 `main` 依序收到 A、B、C 三次 push。A 正在部署，C 先跑完 build，排著等 A。接著 B 也跑完了，A 還沒結束。三個 deploy job 都用了下面的設定。**等 A 結束，接下來會部署 B 還是 C？** 如果只想發布最新的程式碼，該怎麼改？

```yaml
# 放在 jobs.deploy 底下
concurrency:
  group: production
  cancel-in-progress: false
```

### 必要假設

- 這是依 GitHub.com 文件自編的練習。三次 build 可以並行，只有 deploy 要排隊。每個 deploy 都拿自己那次 build 產出的網站檔案（artifact）。
- 同一個 repo 只有這組 job 會更新正式站，等網站切換完成才結束。沒有強制推送、手動回退或其他取消操作。
- 已經開始的部署可以跑完。輪到下一個 job 時，只允許當下遠端 `main` 指向的 commit 上線。最新版 build 失敗就保留線上版本。

### 練習評分（100 分）

| 項目 | 分數 | 答到什麼才算完整 |
| --- | ---: | --- |
| 預測結果 | 25 | 說出誰被取消、誰繼續跑，以及取消發生在哪一刻 |
| 解釋順序 | 25 | 分清楚 push、排隊和實際部署的順序 |
| 修改流程 | 30 | 讓最新版本有機會執行，也讓過期版本無法發布 |
| 驗收 | 20 | 能重現順序顛倒，並確認正式站最後是哪一版 |

## 四級示範回答

### 很好

「接著會部署 B。B 進來時，唯一的等候位置已經有 C，GitHub 會取消 C，讓 B 接手。把 deploy 改成 `queue: max` 留住 C，等每個 job 輪到自己時，再查一次遠端 main。這樣 C 可以發布，B 就算排到也會跳過。驗收時刻意讓 B 晚一點跑完，最後從正式站讀回版本，確認仍然是 C。」

這個答案處理了兩種錯誤。C 可能根本沒機會執行，也可能已經成功上線，卻又被 B 蓋掉。

### 好

「B 會取代等候中的 C。讓 deploy 在發布前比對 main，發現 B 過期就跳過。」

可以擋下 B，但 C 已經被取消了。如果沒有下一次 push 或重跑，正式站會停在 A。

### 普通

「改成 `queue: max`，讓 C 和 B 都排得到，等 A 跑完再逐一部署。」

保住了 C，卻也讓 B 在 C 之後上線。兩次部署都成功，使用者最後看到的還是舊版。

### 差

「已經設了 `cancel-in-progress: false`，三個版本都會照 push 順序上線。」

這個設定讓正在部署的 A 繼續跑。C 還在等，適用的是另一條規則。

## 哪一刻決定了 C 的去留？

依 [GitHub Actions 的排隊規則](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)，同一組預設用 `queue: single`，最多保留一個等候中的 job。B 開始排隊時，GitHub 就取消了 C。這時 A 甚至還沒跑完。

改成 `queue: max` 後，先開始等的 job 先取得執行機會。這題把 concurrency 放在 deploy，所以 B 多花在 build 的時間，剛好讓 C 排到它前面。若把設定移到整個 workflow，連 build 都得排隊，也不能把 workflow 開始等候的順序當成 push 順序。

| 同一組事件，換三種設定 | A 執行時，依序等候的 job | A 完成後的動作 | 最後上線 |
| --- | --- | --- | --- |
| 預設 | C 被 B 取代，只剩 B | 發布 B | B |
| 只改成 max | C、B | 發布 C，再發布 B | B |
| max 加上版本檢查 | C、B | 發布 C，跳過 B | C |

表格是依題設推演。GitHub.com 的 `max` 最多容納 100 個等候中的 job，額滿後新進來的 job 會被取消，也不能搭配 `cancel-in-progress: true`。如果不能漏掉最新一次發布，就要另外比對正式站和 main，找出沒有成功上線的版本，確認 build 通過後再補跑。

## 等輪到 deploy，才查 main

在原本的 `jobs.deploy` 裡換掉 concurrency 設定，保留 `needs: build`。讓 build 繼續平行跑，只有更新正式站的工作需要互相等。

```yaml
concurrency:
  group: production
  queue: max
```

**把版本檢查放在 deploy 取得執行權之後，因為等候期間 main 還可能往前走。** 假設 deploy 已 checkout 原本的 commit，能讀取 origin，也已取得同一次 run 的 artifact，就在負責發布的 Bash step 裡，將以下片段放在原有發布指令前面。

```bash
set -euo pipefail
remote=$(git ls-remote --exit-code origin refs/heads/main)
latest=${remote%%$'\t'*}

if [[ "${GITHUB_SHA:?}" != "$latest" ]]; then
  echo "Skip $GITHUB_SHA, main is $latest"
  exit 0
fi

echo "Deploy $GITHUB_SHA"
# 原有發布指令接在這裡，使用這次 run 的 artifact
```

對這題的 [push 事件](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#push)，`GITHUB_SHA` 是當次推送的分支頂端 commit。[git ls-remote](https://git-scm.com/docs/git-ls-remote) 查到的是遠端現在的值，取第一個 Tab 前面的 SHA 就能比對。連線失敗或找不到 main 時，腳本會停下來，避免把查詢失敗當成可以發布。

如果發布用的是獨立的 `uses:` step，前一步 `exit 0` 只會讓那一步成功結束。要把比對結果寫成 step output，再用發布步驟的 `if` 明確要求結果為真，否則 B 還是會上線。

## 怎麼驗證跳過 B 真的有用？

1. 在測試站讓每次 build 把自己的完整 SHA 寫進 `version.txt`，和網站一起打包。讓 A 在 deploy 內通過檢查後暫停。
2. 依序推 B、C，先讓 B 卡在 build。看到 C 的 deploy 已在等候，再放行 B 的 build。等 B 也開始排隊才放行 A。
3. 在修改後的流程，確認 C 執行發布、B 印出 `Skip`。從測試站略過快取讀取 `version.txt`，內容應該等於 C 的 SHA。B 跳過發布時也會顯示綠色勾勾，所以還得核對站上的版本。

本機用 Git 2.56.1 和暫存 repo 跑上面的 Bash 片段，讓 main 指向 C。帶入 C 得到 `Deploy`，帶入 B 得到 `Skip`，移除遠端 main 後指令以狀態碼 2 結束。這次測的是版本判斷，沒有在 GitHub Actions 刻意製造三次部署競爭。

最後再追問一次，假如 D 在 C 通過檢查後才 push 呢？C 仍然會上線。這題允許進行中的部署完成。若要求切換瞬間也必須符合 main，就得讓 main 的更新與網站切換共用同一把鎖，從查詢到切換完成都不能放行新的 push。只鎖 deploy 做不到這點。
