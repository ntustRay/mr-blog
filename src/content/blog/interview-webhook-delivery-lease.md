---
title: "[Insight] 系統設計面試題：Webhook worker 逾時接手，舊回應怎麼處理？"
description: "用截圖比對報告的 webhook 拆解 transactional outbox、PostgreSQL 租約與接收端去重，驗證舊 worker 回來後會發生什麼。"
pubDate: 2026-12-06
category: System Design
tags: [interview, System Design, PostgreSQL, API]
draft: false
references:
  - title: "e2a v1.17.0：Webhook delivery worker"
    url: "https://pkg.go.dev/github.com/tokencanopy/e2a@v1.17.0/internal/webhookdelivery"
  - title: "AWS Prescriptive Guidance：Transactional outbox pattern"
    url: "https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html"
  - title: "PostgreSQL 18：SELECT locking clause"
    url: "https://www.postgresql.org/docs/18/sql-select.html#SQL-FOR-UPDATE-SHARE"
  - title: "Stripe：Webhook 重試、順序與重複事件"
    url: "https://docs.stripe.com/webhooks#event-delivery-behaviors"
  - title: "RFC 6585 §4：429 Too Many Requests"
    url: "https://www.rfc-editor.org/rfc/rfc6585.html#section-4"
---

## 題目

截圖比對跑完後，平台要用 webhook 通知客戶的 CI。Worker A 把報告事件送出去後暫停了，租約到期，worker B 接手重送。B 已經收到 `2xx` 並把投遞標成成功，A 才恢復執行，準備把自己的逾時結果寫回去。怎麼確保成功狀態不會被蓋掉？如果 A 那次請求其實也被收到了，客戶端又要怎麼避免登記兩次？

這是自編面試題。2026-11-23 發布的 e2a v1.17.0 文件記錄了一個近期實例。它把 webhook 工作的領取、租約與重試交給 River，並指出 worker 可能在 HTTP 成功後、寫入投遞結果前當機，導致重送。本題把這段故障窗口拆成兩個可驗證的問題。[e2a 的投遞模組文件](https://pkg.go.dev/github.com/tokencanopy/e2a@v1.17.0/internal/webhookdelivery)

### 必要假設

- 每份報告只通知一個預先登記的 HTTPS endpoint。報告結果與待發送資料都存在 PostgreSQL，允許透過背景 worker 延後發送。
- 同一份報告可能收到多次通知。接收端能保存 `delivery_id`，並在自己的資料庫 transaction 裡登記 CI 結果。
- 各份報告可獨立處理。客戶端接受事件亂序。持續失敗的投遞會停止自動重試，保留紀錄供人工處理。

### 評分項目（100 分，練習用）

| 項目 | 分數 | 要交代的事 |
| --- | ---: | --- |
| 事件保存 | 20 | 報告完成與待發送紀錄如何一起 commit |
| Worker 接手 | 30 | 怎麼領取、怎麼回收逾時工作，以及誰有權更新狀態 |
| 接收端去重 | 25 | 說清楚收到兩次的原因，以及去重和副作用的 transaction 邊界 |
| 失敗與擴充 | 15 | 分辨暫時失敗與長期故障，並說出什麼情況值得換 queue |
| 驗證 | 10 | 提出能抓到遲到更新和重複登記的測試 |

## 四級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「報告完成時，在同一個 transaction 寫入待投遞紀錄。Worker 用短 transaction 領取，把租約版本加一，再到 transaction 外送 HTTP。成功、重排或終止都要比對租約版本，A 回來就蓋不掉 B 的結果。每次重送沿用同一個 `delivery_id`，接收端在同一個 transaction 寫去重紀錄和 CI 結果。測試會刻意讓 A 逾時、讓 B 先完成，再確認 A 更新零列且 CI 只登記一次。」 | 分別保住發送端狀態和接收端的業務結果，也能重現故障。 |
| 好 | 「用 outbox 保存待投遞紀錄，worker 領取時設定租約，到期可交給其他 worker。重送帶相同 ID，接收端用唯一鍵擋重複。」 | 能從當機恢復。還要補上遲到的 worker 有沒有寫入權，以及接收端在去重成功後、登記前當機會怎樣。 |
| 普通 | 「報告寫完後把 webhook 加到 queue，worker 遇到 timeout 就重試。」 | 有背景處理，還沒交代 DB commit 和入列之間當機怎麼補，也缺少逾時接手後的寫入規則。 |
| 差 | 「A 逾時就再送一次，最後收到哪個結果就存哪個。」 | 遲到的失敗會覆蓋已經成功的投遞，客戶也可能登記兩次。 |

## 報告和投遞一起存，HTTP 交給 worker

在同一個 transaction 更新報告狀態並新增 `webhook_deliveries`。投遞列存固定的 `delivery_id`、目的地、要發的 payload 和下一次可發送時間。兩筆一起 commit，所以報告狀態變成完成後，即使程式馬上當機，重新啟動的 worker 還是找得到待發紀錄。這個做法叫 **transactional outbox**。本題由 worker 直接掃 PostgreSQL。若日後加上 broker，再讓 relay 把已提交的工作轉送出去，仍要處理 broker 收到訊息後、relay 記錄結果前當機造成的重複發布。[AWS 的 transactional outbox 說明](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html)

一個 `delivery_id` 代表一份報告送往本題唯一的目的地。每次接手增加 `lease_version`，HTTP 重試仍帶原本的 `delivery_id`。前者讓資料庫知道誰還能寫入，後者讓客戶知道兩個 HTTP 請求是在通知同一件事。

## 租約到期可以接手，結果要對版本

租約是 worker 暫時持有工作的期限。領取時在同一條 SQL 裡鎖住候選列、增加版本並設定到期時間。PostgreSQL 的 `SKIP LOCKED` 會略過已被其他 transaction 鎖住的候選列，讓另一個 worker 能繼續挑工作。領取的 transaction 一 commit 就釋放 lock，接著才做 HTTP。這樣客戶端反應慢時，資料庫不用一路持鎖等回應。[PostgreSQL 18 的 locking clause](https://www.postgresql.org/docs/18/sql-select.html#SQL-FOR-UPDATE-SHARE)

以下 SQL 片段只展示領取與寫回成功。假設 `id` 是 UUID 主鍵，`lease_version` 是預設為 0 的 `bigint`，其餘欄位都是 `timestamptz`。新列的 `next_attempt_at` 設為當下時間，`lease_until`、`delivered_at` 和 `failed_at` 起始皆為 `NULL`。正式 worker 領到 ID 後，還要讀取該次投遞的目的地和 payload。30 秒是本題的租約範例。

```sql
WITH candidate AS (
  SELECT id
  FROM webhook_deliveries
  WHERE delivered_at IS NULL
    AND failed_at IS NULL
    AND next_attempt_at <= statement_timestamp()
    AND (lease_until IS NULL OR lease_until <= statement_timestamp())
  ORDER BY next_attempt_at, id
  LIMIT 1
  FOR UPDATE SKIP LOCKED
)
UPDATE webhook_deliveries AS d
SET lease_version = d.lease_version + 1,
    lease_until = clock_timestamp() + interval '30 seconds'
FROM candidate
WHERE d.id = candidate.id
RETURNING d.id, d.lease_version;
```

收到 `2xx` 後，用 `$1` 傳入該列 ID、`$2` 傳入領取時回傳的版本。更新零列表示這個結果已經不能寫入。排下一次重試或標成終止失敗時，也要用同樣的條件更新。

```sql
UPDATE webhook_deliveries
SET delivered_at = clock_timestamp(),
    lease_until = NULL
WHERE id = $1
  AND lease_version = $2
  AND lease_until > clock_timestamp()
  AND delivered_at IS NULL
  AND failed_at IS NULL
RETURNING id;
```

例如 A 領到版本 1，B 在租約到期後領到版本 2。A 此時即使拿回 `2xx`，也只能更新零列。假如沒有其他 worker 接手，但 A 回來時租約已過期，A 同樣要放棄寫入。實際的 HTTP timeout 宜短於租約，並保留寫回結果的時間。即便如此，程序暫停或網路中斷仍可能讓請求結果不明。

## 接收端怎麼做到只登記一次？

假設 A 的 HTTP 請求已讓客戶寫入 CI 結果，回應卻在路上丟了。B 重送時，客戶用 `delivery_id` 寫入有唯一約束的收件紀錄。只有新增成功的 transaction 才登記 CI 結果，兩筆一起 commit 後才回 `2xx`。這樣接收端如果在 commit 前當機，去重紀錄也會回滾，下一次還能接手。若早已 commit，重送只需回 `2xx`。如副作用是呼叫另一個 CI 服務，就要看該服務是否支援用同一個 key 去重，或能否查詢結果後補償。

發送端的租約只能約束自己的資料庫更新。已發出的 HTTP 請求可能已經被處理，也可能比後發的請求更晚抵達。Stripe 的文件也把重試、重複事件與到達順序分開說明。這題採有限重試，持續不可達的 endpoint 最後會進入失敗狀態。[Stripe 的 webhook 投遞文件](https://docs.stripe.com/webhooks#event-delivery-behaviors)

## 怎麼驗證？什麼時候需要加 broker？

| 故障情境 | 預期結果 |
| --- | --- |
| 更新報告後，transaction 在寫入投遞前回滾 | 報告仍未完成，也沒有待發送紀錄 |
| A 鎖住候選列，B 在另一條連線領取 | B 跳過 A 鎖住的列，有其他工作就先領其他工作 |
| 讓 A 的租約到期，B 接手後先完成，再讓 A 寫回逾時 | A 更新零列，投遞仍是成功 |
| 接收端已 commit，發送端卻沒收到回應 | 重送使用相同 ID，接收端最後只有一筆 CI 結果 |

以 PostgreSQL 18.7 的兩條獨立連線執行範例，驗證了 transaction 回滾、跳過鎖定列、租約到期接手和遲到更新。接收端以兩條連線送入相同 ID，CI 結果只新增一筆。HTTP 逾時與重送在這組測試中以資料庫操作模擬。

發送策略可以先用有上限的 exponential backoff，並加 jitter 錯開集中重試。遇到 timeout 或暫時性 `5xx` 可重試。遇到 `429` 且回應附上 `Retry-After` 時，等到指定時間再試。若已超出重試期限，就記為失敗。[RFC 6585 §4](https://www.rfc-editor.org/rfc/rfc6585.html#section-4)

若目的地回報需要修正設定，就保留最後一次錯誤，讓操作者修正後用同一個 ID 重送同一份 payload。接收端去重紀錄的保存期間需要涵蓋允許重送的窗口。

先看最老待送工作的等待時間、各目的地的重試量和 polling 帶來的資料庫負載。單個 endpoint 故障時，先限制該目的地的同時投遞數，避免占滿所有 worker。若瓶頸是資料庫還要承擔大量領取與狀態更新，再比較獨立 broker 的成本。換 broker 可以改變排隊和分流方式，接收端仍須依相同 ID 處理重送。
