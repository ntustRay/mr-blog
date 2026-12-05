# MR Coding 專案架構

新增系列文章時，從 [content collection](../../src/content.config.ts) 與[系列定義](../../src/config/series.ts) 開始。修改首頁清單可直接看 [getHomeFeed](../../src/utils/homeFeed.ts)。

1. Astro 從 [src/content/blog/](../../src/content/blog/) 載入 Markdown。collection schema 會驗證分類、系列編號及 WebP 封面，並正規化標籤。系列順序與篇數由 [taxonomy 檢查](../../scripts/check-taxonomy.mjs) 另外核對。
2. [文章路由](../../src/pages/posts/[id].astro) 的 `getStaticPaths` 為非草稿建立路徑，`render(post)` 取得內文及段落標題。變更文章網址時，要連同 [Astro 設定](../../astro.config.mjs) 的舊網址轉址與 sitemap 一起檢查。
3. [首頁](../../src/pages/index.astro) 用 `getHomeFeed()` 顯示第一頁；後續載入讀取同一函式產生的 [home-feed.json](../../src/pages/home-feed.json.ts)。若文章頁正常但首頁清單缺項，先核對 `getHomeFeed` 的過濾和排序。
4. `npm run build` 產生靜態頁、建立 Pagefind 搜尋索引並檢查連結。[Pages workflow](../../.github/workflows/deploy.yml) 負責建置與發布。修改文章分類後先跑 `npm run check:taxonomy`，再跑 build 及 `npm run check:seo`。
