---
title: '[Guide] 關掉相機預覽後，才收到 getUserMedia 的串流怎麼辦？'
description: '用 TypeScript 重現相機權限回覆太晚的情境，驗證關閉後會釋放晚到的 MediaStream，舊請求也不會蓋掉新預覽。'
pubDate: 2026-12-04
category: 'Frontend'
tags: [TypeScript, Web API, Testing]
draft: false
relatedPostIds: [shade-room-02-image-camera]
references:
  - title: 'W3C Media Capture and Streams：getUserMedia()'
    url: 'https://w3c.github.io/mediacapture-main/#dom-mediadevices-getusermedia'
  - title: 'MDN：MediaDevices.getUserMedia()'
    url: 'https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia'
  - title: 'MDN：MediaStreamTrack.stop()'
    url: 'https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/stop'
  - title: 'camera-microphone-kit：Camera preview'
    url: 'https://github.com/ntustRay/camera-microphone-kit/blob/33493f1795d28b7b28b07a7fb8602a1fe3014aa2/README.md#camera-preview'
---

使用者打開試妝的相機預覽。瀏覽器還在等權限，使用者就關掉預覽，後來才在權限提示按下允許。這時 `getUserMedia()` 仍可能成功交回一條串流。如果預覽在關閉當下只清掉 `video.srcObject`，那時其實還沒有串流可釋放。真正需要處理的是 Promise 完成的那一刻。

[Shade Lab](https://shade-room.vercel.app/) 的[影像輸入教學](../shade-room-02-image-camera/)有提到切換來源後要丟棄舊結果。把相機和麥克風的存取抽成[共用套件](https://github.com/ntustRay/camera-microphone-kit)時，這個交界值得單獨測。套件交回原生 `MediaStream`，只有預覽知道使用者是否還想用這條串流。下方用獨立範例測兩件事：晚到的 track 有沒有停止，以及舊請求會不會動到新預覽。

## 關閉預覽有兩件事要做

先讓這次開啟失效，再釋放已經接到預覽的串流。可以用一個遞增的請求序號。每次開啟或關閉都推進序號，請求完成時才核對自己是否仍是最新一次。晚到的請求若拿到了 stream，就停止它的每條 track。若晚到的是錯誤，舊錯誤也不該顯示在現在的預覽。

| 操作順序 | 預期結果 |
| --- | --- |
| 開啟 A → 關閉 → A 成功 | 停止 A 的所有 tracks，預覽維持關閉 |
| 開啟 A → 關閉 → 開啟 B → B 成功 → A 成功 | 停止 A 的所有 tracks，預覽繼續使用 B |
| 開啟 A → 關閉 → 開啟 B → B 成功 → A 失敗 | 預覽保留 B，畫面不顯示 A 的錯誤 |

使用者可以一直不回答權限提示。標準的 `getUserMedia(constraints)` 沒有接收 `AbortSignal` 的參數，所以關閉操作可以直接讓應用程式回到關閉狀態。底層的 Promise 如果之後成功，仍要接住串流並清理。單用 `Promise.race()` 做 UI timeout，也需要保留這段清理。 [W3C API 定義](https://w3c.github.io/mediacapture-main/#dom-mediadevices-getusermedia) · [MDN 權限等待說明](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)

## 讓測試決定哪個請求先完成

把下面程式存成 `preview.ts`，用 Node.js 24 執行 `node preview.ts`。不需要安裝套件或開啟硬體。傳給 `createPreview()` 的 `open` 可以換成真實的相機請求。測試則用 `Promise.withResolvers()` 控制請求何時成功或失敗。

```ts title="preview.ts"
import assert from "node:assert/strict";

type StreamWithTracks = { getTracks(): { stop(): void }[] };

function createPreview<Stream extends StreamWithTracks>(
  open: () => Promise<Stream>,
  attach: (stream: Stream | null) => void,
) {
  let generation = 0;
  let active: Stream | null = null;

  function release(stream: Stream) {
    for (const track of stream.getTracks()) track.stop();
  }

  function close() {
    generation++;
    const previous = active;
    active = null;
    attach(null);
    if (previous) release(previous);
  }

  async function start() {
    close();
    const request = generation;

    let stream: Stream;
    try {
      stream = await open();
    } catch (error) {
      if (request === generation) throw error;
      return;
    }

    if (request !== generation) {
      release(stream);
      return;
    }

    active = stream;
    attach(stream);
  }

  return { start, close };
}

function fakeStream() {
  const tracks = [0, 1].map(() => ({
    calls: 0,
    stop() { this.calls++; },
  }));
  return {
    getTracks: () => tracks,
    stopCounts: () => tracks.map((track) => track.calls),
  };
}

type TestStream = ReturnType<typeof fakeStream>;

async function verify() {
  const target: { srcObject: TestStream | null } = { srcObject: null };
  let pending = Promise.withResolvers<TestStream>();
  const preview = createPreview(() => pending.promise, (stream) => {
    target.srcObject = stream;
  });

  const closedRequest = preview.start();
  preview.close();
  const closedStream = fakeStream();
  pending.resolve(closedStream);
  await closedRequest;
  assert.equal(target.srcObject, null);
  assert.deepEqual(closedStream.stopCounts(), [1, 1]);

  pending = Promise.withResolvers<TestStream>();
  const a = pending;
  const requestA = preview.start();
  pending = Promise.withResolvers<TestStream>();
  const b = pending;
  const requestB = preview.start();

  const streamB = fakeStream();
  b.resolve(streamB);
  await requestB;
  const streamA = fakeStream();
  a.resolve(streamA);
  await requestA;
  assert.equal(target.srcObject, streamB);
  assert.deepEqual(streamA.stopCounts(), [1, 1]);
  assert.deepEqual(streamB.stopCounts(), [0, 0]);

  pending = Promise.withResolvers<TestStream>();
  const staleFailure = pending;
  const rejectedA = preview.start();
  pending = Promise.withResolvers<TestStream>();
  const activeRequest = preview.start();
  const currentStream = fakeStream();
  pending.resolve(currentStream);
  await activeRequest;
  staleFailure.reject(new Error("old permission error"));
  await rejectedA;
  assert.equal(target.srcObject, currentStream);
  assert.deepEqual(streamB.stopCounts(), [1, 1]);

  preview.close();
  assert.equal(target.srcObject, null);
  assert.deepEqual(currentStream.stopCounts(), [1, 1]);

  pending = Promise.withResolvers<TestStream>();
  const failedRequest = preview.start();
  pending.reject(new Error("current permission error"));
  await assert.rejects(failedRequest, /current permission error/);
  assert.equal(target.srcObject, null);

  console.log("PASS: late success, out-of-order success, stale error, close, current error");
}

await verify();
```

上述範例已用 Node.js 24.22.3 跑過。最容易漏的是第二組測試。只保證 A 的結果沒蓋掉 B 還不夠。要檢查 A 的兩條 track 都停了，B 的 tracks 仍可用。cleanup 要針對該次請求拿到的 stream，避免從 `target.srcObject` 讀到 B 再把 B 關掉。

## 接到瀏覽器後怎麼驗收

1. 在 HTTPS 或 localhost 準備一個設了 `autoplay`、`muted`、`playsinline` 的 `<video>`。把 `attach` 接成 `(stream) => { video.srcObject = stream; }`，再把 `open` 接成 `() => navigator.mediaDevices.getUserMedia({ video: true, audio: false })`。只要前鏡頭時可改用 `video: { facingMode: "user" }` 表達偏好。
2. 使用者按開啟時呼叫 `start()`，處理當次拒絕。關閉和元件卸載都呼叫 `close()`。如果畫面還會等 `video.play()` 或其他非同步工作，等完要再確認該工作仍屬於目前的預覽，才更新狀態。
3. 在實機允許權限並看到畫面後，先保留串流參照，再關閉預覽。確認 `video.srcObject === null`，且剛才取得的每條 track 都是 `readyState === "ended"`。直接呼叫 `track.stop()` 時不會收到 `ended` 事件。相機燈號也可能受同時使用硬體的其他 track 影響。 [MDN：MediaStreamTrack.stop()](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/stop)

範例在重新開啟時會先釋放舊串流，切換期間可能先看到空畫面。如果產品希望保留舊預覽直到新串流真的能播放，就把「停止舊串流」往後移到切換成功，再用同樣的順序測一次播放失敗和中途關閉。這裡的 Node.js 測試已覆蓋請求順序與資源歸屬。權限提示、影片播放與目標裝置的切換行為，仍以瀏覽器驗收為準。
