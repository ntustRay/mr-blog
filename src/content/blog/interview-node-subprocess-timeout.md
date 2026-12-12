---
title: "[Insight] Node.js 面試題：報表 CLI 逾時後，什麼時候能釋放工作名額？"
description: "用 Node.js 26.14 新增的 subprocess.timedOut 分辨 CLI 逾時與手動停止，再用 exit 和 close 判斷何時可以交接。"
pubDate: 2026-12-12
category: Full-stack
tags: [interview, Node.js, CLI]
draft: false
references:
  - title: "Node.js v26.14.0 發布紀錄"
    url: "https://nodejs.org/en/blog/release/v26.14.0"
  - title: "Node.js v26.15.0：subprocess.timedOut"
    url: "https://nodejs.org/download/release/v26.15.0/docs/api/child_process.html#subprocesstimedout"
  - title: "Node.js v26.15.0：ChildProcess 的 close 事件"
    url: "https://nodejs.org/download/release/v26.15.0/docs/api/child_process.html#event-close"
  - title: "Node.js v26.15.0：kill() 與訊號語意"
    url: "https://nodejs.org/download/release/v26.15.0/docs/api/child_process.html#subprocesskillsignal"
relatedPostIds: [interview-node-worker-threads-screenshot-diff]
---

## 題目

報表服務用 `spawn()` 啟動一支 CLI，最多同時跑四份報表。每份最多等 30 秒，操作者也能手動按停止。兩條路都送 `SIGTERM`。某次報表逾時，CLI 收到訊號後先關檔、寫完最後一行 log，最後回傳 exit code `0`。服務該把這筆算成成功嗎？什麼時候才能讓下一份報表進來？

### 必要假設

- 服務跑在 Linux，直接啟動受控的 CLI，沒有 shell wrapper 或額外的子程序。
- 工作名額涵蓋 CLI 執行及 stdout、stderr 收尾。到期送出停止訊號後，即使 CLI 回傳 `0`，這次工作仍算逾時，輸出留作診斷。
- 這是自編練習題。Node.js 在 2026-11-30 發布的 v26.14.0 加入 `subprocess.timedOut`，讓程式能辨認 Node.js 的 `timeout` 選項何時觸發了停止訊號。[v26.14.0 發布紀錄](https://nodejs.org/en/blog/release/v26.14.0)

### 練習評分

| 項目 | 分數 | 要講清楚的事 |
| --- | ---: | --- |
| 辨認停止原因 | 30 | 哪個欄位能辨認內建 timeout，手動停止怎麼記 |
| 釋放工作名額 | 30 | 分清訊號送出、`exit` 與 `close` |
| 失敗與版本 | 25 | 處理啟動失敗、訊號送不出去、CLI 遲遲未退出與 Node.js 24 相容性 |
| 驗證 | 15 | 用相同訊號重現逾時和手動停止，再驗證退出前後的狀態 |

## 分級示範回答

| 等級 | 示範回答 | 差異 |
| --- | --- | --- |
| 很好 | 「這筆算逾時。用 `timedOut` 辨認內建 timeout，手動停止由服務記錄。收到 `close` 才結算結果並釋放名額，因為這題連輸出收尾也算工作的一部分。啟動失敗要留錯誤原因。若 CLI 收到 `SIGTERM` 後一直不退出，仍占著名額，再由 supervisor 依寬限期處理。測試讓 CLI 先回報收到訊號，繼續存活，最後刻意用 `0` 退出。」 | 同時處理工作判定、資源回收與 CLI 逾時後仍存活的情況。 |
| 好 | 「`timedOut` 為 `true` 就算逾時，即使 exit code 是 `0`。等 `close` 再釋放名額。」 | 核心結果正確。還需要交代手動停止怎麼辨認，及一直等不到 `close` 怎麼處理。 |
| 普通 | 「收到 `exit` 再讓下一份報表進來，看到 `SIGTERM` 就記逾時。」 | 已等到 CLI 結束。手動停止也可能送 `SIGTERM`，而 `exit` 時輸出還可能沒讀完。 |
| 差 | 「`child.killed` 變成 `true` 就釋放名額。有 exit code `0` 就記成功。」 | `killed` 代表訊號已送出。先釋放可能超跑，依 exit code 單獨判定也會把逾時當成成功。 |

## 停止原因和程序狀態要各自記

`spawn(command, args, { timeout: 30_000 })` 的計時器到期時，Node.js 會嘗試送出 `killSignal`，預設是 `SIGTERM`。自 v26.14.0 起，因這個內建 timeout 成功送出訊號時，`child.timedOut` 會是 `true`。手動呼叫 `child.kill("SIGTERM")` 成功時，`child.killed` 也會是 `true`。兩個欄位都可能在 CLI 還活著時就變成 `true`。CLI 若自行處理訊號、收尾後正常退出，`close` 會收到 exit code `0` 和 signal `null`。這時要用停止原因判定工作結果。[Node.js 的 timedOut 文件](https://nodejs.org/download/release/v26.15.0/docs/api/child_process.html#subprocesstimedout) · [kill() 文件](https://nodejs.org/download/release/v26.15.0/docs/api/child_process.html#subprocesskillsignal)

| 服務收到的事件 | 可以確認的事 | 這題怎麼做 |
| --- | --- | --- |
| `error` | 可能是啟動失敗，也可能是訊號送不出去等錯誤 | 記下錯誤。若 CLI 仍在跑，繼續保留名額 |
| `exit` | 子程序已結束，stdio 可能還開著 | 記下 exit code、signal，繼續收輸出 |
| `close` | 程序已結束且 stdio 已關閉。若啟動失敗是透過 `error` 事件回報，之後也會收到 `close` | 結算結果並釋放名額一次 |

`spawn()` 若在回傳 child 之前就丟出同步例外，直接在呼叫處記錄失敗並歸還名額，因為沒有 child 可以等。stdout、stderr 若設成 pipe，啟動後就要開始讀，再等 `close`。如果把輸出交給另一個非同步目的地，且完成條件包含「log 已寫進檔案」，還要等目的地完成。這題的名額涵蓋讀完 CLI 輸出，因此選 `close`。只限制存活的 CLI 程序數時，則可以用 `exit` 追蹤程序名額，另行處理啟動失敗與輸出收尾。[Node.js 的 close、error 與 exit 事件](https://nodejs.org/download/release/v26.15.0/docs/api/child_process.html#event-close)

在 Node.js v24.24.0，內建 timeout 仍會送出 `SIGTERM`，但讀取 `child.timedOut` 會得到 `undefined`。服務可以自己管理 deadline，手動取消與逾時走同一個停止入口，記住第一次成功送出停止訊號的原因，並在程序結束時清理計時器。這也適合需要決定「手動停止和逾時幾乎同時發生時算哪一種」的服務。內建 `timedOut` 告訴你某次 timeout 訊號已送出，沒有記錄其他停止請求的先後。若 CLI 不理會 `SIGTERM`，可由 supervisor 在寬限期後終止它，待收尾後再釋放名額。若 CLI 另啟子程序，還需由執行環境管理整組程序的結束。

## 用同一個 `SIGTERM` 驗證兩條路

將下面存成 `check-timeout.mjs`，在 Linux 用 Node.js v26.14.0 以上執行 `node check-timeout.mjs`。子程序用 IPC 回報「收到訊號」，等父程序確認狀態後，再寫出一行收尾 log 並以 `0` 退出。縮短後的 1.5 秒是範例計時設定。

```js title="check-timeout.mjs"
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import process from "node:process";

const script = `
  process.on("SIGTERM", () => process.send("received SIGTERM"));
  process.once("message", () => {
    process.stdout.write("report cleanup done\\n", () => process.exit(0));
  });
  setTimeout(() => process.exit(2), 5_000);
  process.send("ready");
`;

for (const stopReason of ["timeout", "manual"]) {
  const child = spawn(process.execPath, ["-e", script], {
    timeout: stopReason === "timeout" ? 1_500 : 0,
    stdio: ["ignore", "pipe", "ignore", "ipc"],
  });

  let output = "";
  child.stdout.setEncoding("utf8").on("data", (chunk) => {
    output += chunk;
  });

  const [ready] = await once(child, "message");
  assert.equal(ready, "ready");
  const receivedSignal = once(child, "message");
  if (stopReason === "manual") {
    assert.equal(child.kill("SIGTERM"), true);
  }

  const [message] = await receivedSignal;
  assert.equal(message, "received SIGTERM");
  assert.equal(child.killed, true);
  assert.equal(child.timedOut, stopReason === "timeout");
  assert.equal(child.exitCode, null);
  assert.equal(child.signalCode, null);

  const closed = once(child, "close");
  child.send("finish");
  assert.deepEqual(await closed, [0, null]);
  assert.equal(output, "report cleanup done\n");
  console.log(`${stopReason}: timedOut=${child.timedOut}, close=0`);
}
```

在 Linux 用 Node.js v26.15.0 執行，兩次都收到 `SIGTERM`，檢查當下子程序仍活著，最後的 `close` 都回報 `[0, null]`，stdout 也收到了完整的一行。只有內建 timeout 那次的 `timedOut` 為 `true`。這段程式驗證的是單一子程序的事件。服務整合測試可同時塞進四份報表，再送第五份，檢查它是否等到其中一份收尾才開始。路徑錯誤和寬限期屆滿也適合各自跑一次。
