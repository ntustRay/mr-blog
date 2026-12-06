---
title: "[Guide] Day 07｜推 Tag 就發 npm，從打包檔驗到 OIDC"
description: "先從 tarball 驗證 npm 套件的內容和 import，再設定 Trusted Publisher，讓 Git tag 發布指定版本。"
pubDate: 2026-12-07
category: "Dev Tools & Quality"
series: github-actions
seriesOrder: 7
tags: ["GitHub Actions", "npm", "Bun"]
draft: false
references:
  - title: "npm Trusted Publishing"
    url: "https://docs.npmjs.com/trusted-publishers/"
  - title: "npm 初次發布 scoped package"
    url: "https://docs.npmjs.com/creating-and-publishing-scoped-public-packages/"
  - title: "npm pack"
    url: "https://docs.npmjs.com/cli/commands/npm-pack/"
  - title: "Download Artifact Action"
    url: "https://github.com/actions/download-artifact"
---

這章要發布的是 `toSnapshot` 這個 TypeScript 轉換函式。先把它打成 tarball 並在空目錄安裝。確定打包內容後，才讓 GitHub Runner 透過 OIDC 把同一份檔案送到 npm。

## 1. 在自己電腦驗一次 tarball

用 [下載實作附件](../../downloads/github-actions-lab.zip) 的 `day-07` 取出發版檔案。 `private: true` 是範例預設值，本機的 `npm pack` 可先保留這個設定。

```sh
git -C ../repo-watch-reference archive day-07 package.json bun.lock tsconfig.package.json scripts/verify-release.ts .github/workflows/publish.yml | tar -x -C .
bun install --frozen-lockfile
bun run build:package
npm pack --dry-run
npm pack
```

應看見 `dist-package/snapshot.js` 和 `dist-package/snapshot.d.ts`。在空目錄執行 `npm install /你的絕對路徑/repo-watch-actions-lab-0.1.1.tgz`，再用 Node 讀同一個 export。

```sh
node --input-type=module -e 'import { toSnapshot } from "repo-watch-actions-lab"; console.log(typeof toSnapshot)'
```

![本機 npm pack 列出實際 tarball 檔案，並在空目錄安裝後印出 function。](../../assets/github-actions-series/npm-pack.webp)

## 2. 讓 npm 認得這個 GitHub Workflow

在你自己的公用 repo，把 `package.json` 的 `name` 改成自己有權發布的名稱，例如 `@你的-npm-帳號/repo-watch`，填正確的 `repository.url`，確認要公開後將 `private` 改為 `false` 並更新 lockfile。若套件名稱還沒建過，在本機以 `0.1.0` 完成首次公開發布，依 npm 提示完成登入與 2FA。 `publish.yml` 需要先存在於 GitHub repo，npm 才能綁定。 [首次發布方式](https://docs.npmjs.com/creating-and-publishing-scoped-public-packages/) · [Trusted Publisher 前提](https://docs.npmjs.com/trusted-publishers/)

```sh
npm pkg set version=0.1.0
bun install --lockfile-only
bun run build:package
npm login
npm publish --access public
```

前一段只在你確定要建立公開的 `0.1.0` 套件時執行。既有套件直接從下一個未發布版本繼續。

到套件頁 **Settings → Trusted Publisher → GitHub Actions**，照下表填。

| 欄位 | 值 |
| --- | --- |
| Organization or user | GitHub repo 的 owner |
| Repository | 你的練習 repo 名稱 |
| Workflow filename | `publish.yml`，填檔名和副檔名 |
| Environment name | 留空，這份 YAML 無 environment |
| Allowed actions | 勾選允許 `npm publish` 的選項 |

新建連線可預設允許 staged publish。這篇使用直接發布，請啟用對應的 `npm publish` 權限。用 GitHub-hosted Runner。 npm 文件列出的下限是 Node 22.14.0 和 npm CLI 11.5.1，範例使用 Node 24。 [官方表單與版本條件](https://docs.npmjs.com/trusted-publishers/)

![發版流程圖。Tag 觸發 Pack Job，通過測試後上傳 tgz。Publish Job 下載 tgz，再取得 OIDC 權限。](../../assets/github-actions-series/npm-release-flow.webp)

## 3. 推一個版本對得上的 tag

下面節錄的是發版工作中唯一取得 `id-token: write` 的 Job。完整 `publish.yml` 的前半段會檢查 tag commit 已進 `main`、版本一致，並完成 lint、typecheck、test、build 和 pack。

```yaml title=".github/workflows/publish.yml（publish job）"
publish:
  needs: pack
  runs-on: ubuntu-latest
  permissions:
    id-token: write
  steps:
    - uses: actions/setup-node@v6
      with:
        node-version: '24'
        registry-url: https://registry.npmjs.org
        package-manager-cache: false
    - uses: actions/download-artifact@v8
      with:
        name: npm-package
        path: release-tar
    - name: Publish with OIDC
      run: npm publish ./release-tar/*.tgz --access public
```

把版本改成下一個可發布版本，例如 `0.1.1`，更新 lockfile 後讓這些檔案合併到 `main`。用 git tag 選定剛合併的 commit。

```sh
git switch main
git pull --ff-only
git tag v0.1.1
git push origin v0.1.1
npm view @你的-npm-帳號/repo-watch@0.1.1 version
```

等 Actions 的 **Pack**、**Publish** 都通過才執行 `npm view`。在乾淨目錄再安裝 `@你的-npm-帳號/repo-watch@0.1.1`，重跑上面的 import 檢查並換成自己的 package name。若 npm 拒絕，先核對 owner、repo、檔名、允許的動作與 Node/npm 版本。若 registry 已經有該版本，先驗證已發布的檔案，再決定下次用哪個版本。

[上一章 · 排程抓 API](../github-actions-06-schedule-api/) · [下一章 · 總結與範本](../github-actions-08-move-to-your-repo/)
