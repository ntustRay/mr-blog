---
title: "[Insight] 資安面試題：手機不見了，能只靠 Email 重新綁定 Passkey 嗎？"
description: "以可匯出客戶資料的後台為例，設計 Passkey 帳號復原，拆解備用憑證、一次性重綁授權和伺服器停用舊憑證。"
pubDate: 2026-12-15
category: Full-stack
tags: [interview, Security, Authentication]
draft: false
references:
  - title: "NIST SP 800-63B-4 §4.2 — Account Recovery（2025 年 7 月）"
    url: "https://pages.nist.gov/800-63-4/sp800-63b.html#recovery"
  - title: "W3C WebAuthn Level 3 §5.1.10 — Signal Methods（2026-08-25 Recommendation）"
    url: "https://www.w3.org/TR/2026/REC-webauthn-3-20260825/#sctn-signal-methods"
  - title: "MDN — PublicKeyCredential.signalAllAcceptedCredentials()"
    url: "https://developer.mozilla.org/en-US/docs/Web/API/PublicKeyCredential/signalAllAcceptedCredentials_static"
---

## 題目

報表後台的管理員弄丟手機，換機後找不到原本的 Passkey。客服提議寄一封連結到管理員的信箱，點開就能綁新 Passkey。這個後台可以匯出客戶資料。你會怎麼讓使用者恢復登入？重綁後，舊手機上的登入選項還在，後端又該怎麼處理？

這是自編的資安面試題。W3C 於 2026-08-25 發布的 WebAuthn Level 3 Recommendation 收錄 Signal API。它讓網站把有效憑證清單同步給瀏覽器端。停用舊憑證時，伺服器和使用者裝置各要做什麼？ [W3C WebAuthn Level 3](https://www.w3.org/TR/2026/REC-webauthn-3-20260825/)

### 必要假設

- 管理員平常用要求本機使用者驗證的 Passkey 登入，例如透過裝置 PIN 或指紋。服務端管理憑證及登入 session。
- 使用者可預先登記一把獨立的安全金鑰，也可離線保存復原碼。復原用 Email 必須事先驗證並綁定帳號。
- 服務沒有做過身分查核，客服手上沒有可拿來重新查核的資料。主要案例是管理員找不到任何可用的登入憑證。

### 評分項目（練習用，100 分）

| 評分項目 | 分數 | 要交代的事 |
| --- | ---: | --- |
| 判斷是否需要復原 | 20 | 分辨同步 Passkey、備用金鑰和所有憑證都不可用的情況 |
| 驗證復原身分 | 25 | 說清楚 Email 能證明什麼、還需要哪種證據 |
| 重綁與撤銷 | 35 | 限制重綁權限、避免重複使用，處理舊憑證與 session |
| 驗證結果 | 20 | 驗證拒絕後資料未變、並行請求及瀏覽器同步失敗 |

## 四級示範回答

### 很好

「先確認還能不能用同步回來的 Passkey 或備用安全金鑰登入。都用不了，就要求離線復原碼和預先綁定信箱收到的一次性驗證碼。兩個驗過後，後端只開放登記新 Passkey。登記完成時在同一筆交易消耗重綁授權、寫入新憑證並停用報失的舊憑證，接著要求用新 Passkey 登入。舊 session 一併失效，並向既有通知管道發送通知。兩個分頁同時送出時，只能有一個完成。就算瀏覽器仍列出舊 Passkey，後端也要拒絕它。」

這個回答把信箱驗證、重綁權限和真正的登入分開，也交代了伺服器與畫面不同步時誰決定能不能登入。

### 好

「有備用金鑰就用它登入。完全沒有可用憑證時，同時驗離線復原碼和 Email 驗證碼，才允許登記新 Passkey。完成後停用報失的憑證並通知使用者。」

復原門檻與主要流程都有答到。追問會落在重綁授權能否重複使用、舊 session 何時失效，以及如何驗證舊 Passkey 已經無法登入。

### 普通

「寄連結到已驗證信箱，連結短效且只能點一次，換綁成功就通知使用者。」

有效期和一次性可以限制連結的使用，但信箱仍是唯一門檻。只要能收信就能接管登記權限，這對可匯出客戶資料的管理帳號太寬。

### 差

「客服確認姓名和公司名稱後，先刪掉全部舊 Passkey，再讓管理員綁新的。」

姓名和公司名稱無法證明操作人是帳號持有人。先刪憑證也可能讓真正的管理員失去尚可使用的登入方式。

## 手機不見時，先確認能否正常登入

同一把同步 Passkey 可能已經能在另一台裝置使用。備用安全金鑰則應事先登記，以免所有登入方式都依賴同一個裝置或同步帳號。能用符合後台驗證要求的既有憑證登入，就讓使用者在重新驗證後登記新憑證。所有憑證都不可用時，才進入帳號復原。[NIST §4.1–4.2](https://pages.nist.gov/800-63-4/sp800-63b.html#binding)

本題選擇「事先發給使用者、離線保管的復原碼」加上「寄往既有信箱的一次性碼」。NIST SP 800-63B-4 的 AAL2 復原條件允許使用分別來自兩種方法的復原碼。AAL 是驗證強度分級，這裡只引用它的復原條件作為設計依據。兩封寄到同一信箱的信不會增加獨立證據。離線碼可能遺失，因此管理員啟用 Passkey 時就應安排備用金鑰與復原碼。若兩者都沒有，本題條件下就停在通知與求助頁，不能放行重綁。[NIST §4.2](https://pages.nist.gov/800-63-4/sp800-63b.html#recovery)

## 從驗證復原碼到註冊新 Passkey

1. 伺服器限制驗證嘗試次數，核對寄往預先綁定信箱的驗證碼，以及離線復原碼。兩項都通過後，在同一筆交易標記兩組碼已使用並建立短效、一次性的伺服器端授權。這份授權綁定帳號、這次復原流程及登記用途，無法拿來讀報表、改信箱或匯出資料。
2. 後端產生與該次授權綁定的 WebAuthn challenge。註冊時交給既有 WebAuthn library 核對 challenge、預期 origin、RP ID 和本題要求的使用者驗證。RP ID 是 WebAuthn 用來限定憑證使用範圍的網域識別。[W3C 註冊驗證步驟](https://www.w3.org/TR/2026/REC-webauthn-3-20260825/#sctn-registering-a-new-credential)
3. 資料庫在同一筆交易消耗仍有效的授權、寫入新憑證、停用報失憑證並使既有 session 與未完成的同帳號復原授權失效。若寫入失敗，整筆交易回滾。提交後透過事先綁定的管道通知使用者。使用者以新 Passkey 正常登入後，再提供新的離線復原碼。若流程在授權逾時前未完成，已用的復原碼也不會恢復，使用者需要其他事先安排的復原方式。這是限制重複使用的代價。[NIST 的帳號復原規則](https://pages.nist.gov/800-63-4/sp800-63b.html#recovery) · [NIST 的通知規則](https://pages.nist.gov/800-63-4/sp800-63b.html#notification)

停用的單位是伺服器認得的 credential ID。如果同一把 Passkey 同步到兩台裝置，停用該 ID 會讓兩台上的副本都無法登入。有獨立 credential ID 的備用金鑰則可以保留。[W3C 憑證與備份狀態](https://www.w3.org/TR/2026/REC-webauthn-3-20260825/#sctn-credential-backup)

## 舊 Passkey 還出現在選單時

後端查不到有效的 credential ID，就拒絕登入。使用者以新 Passkey 完成登入後，前端可以把伺服器當下接受的完整清單交給 `signalAllAcceptedCredentials()`。支援的 authenticator 可能移除或隱藏清單以外的憑證。清單只從已驗證且屬於該使用者的 session 取得。若只能拿到分頁、過期快取，或清單載入失敗，這次就不送 signal，避免誤清仍有效的金鑰。[W3C Signal Methods](https://www.w3.org/TR/2026/REC-webauthn-3-20260825/#sctn-signal-methods)

下列 TypeScript 接收成功取得的完整清單。兩種 ID 都使用 base64url，`userId` 是註冊時使用的 WebAuthn user handle。此函式只處理瀏覽器端同步，回傳 `true` 代表呼叫完成。舊裝置若當下無法連線或瀏覽器不支援，伺服器端的停用依然生效。[MDN 方法說明](https://developer.mozilla.org/en-US/docs/Web/API/PublicKeyCredential/signalAllAcceptedCredentials_static)

```ts title="signal-passkeys.ts"
type CredentialSnapshot = {
  rpId: string
  userId: string
  allAcceptedCredentialIds: string[]
}

export async function signalPasskeys(snapshot: CredentialSnapshot | null): Promise<boolean> {
  if (
    snapshot === null ||
    typeof PublicKeyCredential === "undefined" ||
    typeof PublicKeyCredential.signalAllAcceptedCredentials !== "function"
  ) {
    return false
  }

  try {
    await PublicKeyCredential.signalAllAcceptedCredentials(snapshot)
    return true
  } catch {
    return false
  }
}
```

## 驗收時看哪些結果？

| 測試案例 | 預期結果 |
| --- | --- |
| 只有 Email 驗證碼，或離線碼已使用 | 無法取得重綁授權，原憑證與 session 都不變 |
| 用重綁授權呼叫匯出 API | 拒絕請求，沒有產生匯出工作 |
| 同一份授權在兩個分頁同時完成登記 | 僅一筆交易成功，另一個分頁無法再寫入憑證 |
| 登記寫入失敗、交易回滾 | 舊憑證與 session 保持原狀，未逾時的登記授權仍可依流程重試 |
| 登記成功，用報失憑證登入，或用舊 session 呼叫 API | 後端拒絕。新 Passkey 能登入，未報失且仍有效的備用憑證也能登入 |
| 清單缺失、瀏覽器不支援 Signal API，或呼叫被拒絕 | 略過或中止瀏覽器同步，伺服器仍拒絕報失憑證 |

程式片段用 Node.js 的 stub 驗證了清單轉交、缺少 API 與呼叫失敗等分支。表中的帳號、資料庫交易和 authenticator 行為是整合測試的預期結果。
