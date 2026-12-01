---
title: '[Guide] 滑桿拖了十次，為什麼 Undo 應該只退一步？'
description: '用試妝濃度滑桿拆解即時預覽與 Undo 的狀態邊界，並用 TypeScript 驗證取消、空操作與重做分支。'
pubDate: 2026-12-01
category: 'Frontend'
tags: [TypeScript, Zustand, Web API]
draft: false
relatedPostIds: [shade-room-05-interaction-export]
references:
  - title: 'HTML Living Standard：Range state'
    url: 'https://html.spec.whatwg.org/multipage/input.html#range-state-(type=range)'
  - title: 'W3C Pointer Events：pointercancel'
    url: 'https://www.w3.org/TR/pointerevents/#pointercancel'
  - title: 'React：input'
    url: 'https://react.dev/reference/react-dom/components/input'
  - title: 'Zustand：Immutable state and merging'
    url: 'https://zustand.docs.pmnd.rs/learn/guides/immutable-state-and-merging'
---

把試妝的唇彩濃度從 20 拖到 80，畫面可能依序顯示 35、55、80。按一次「復原」，期望回到拖曳前的 20。如果把每次 `input` 都寫進歷史，使用者會先退到 55，得再按幾次才回到原位。

[Shade Lab](https://shade-room.vercel.app/) 提供濃度滑桿和妝容比較。這篇用一個獨立範例回答滑桿歷史的問題。從 [比較、縮放、收藏與下載](../shade-room-05-interaction-export/) 那篇延伸，這裡要處理的是編輯中的值何時進入復原歷史。A／B 比較可隨時切回特定版本，Undo 則沿著已提交的編輯往回走。兩者可以共用妝容資料的格式，保留各自的狀態。

## 手還在拖，畫面就要更新

把已提交的濃度和拖曳中的預覽分開。使用者從 20 開始拖，畫面可以連續顯示 35、55、80，歷史在這段期間仍停在 20。放開時才把 20 存進 Undo，把 80 設為目前值。此時只需按一次 Undo。

| 操作 | 畫面濃度 | 已提交 | Undo 記錄 |
| --- | ---: | ---: | --- |
| 起始 | 20 | 20 | 空 |
| 拖到 55 | 55 | 20 | 空 |
| 放開在 80 | 80 | 80 | 20 |
| 按 Undo | 20 | 20 | 空 |

取消操作時，清掉預覽即可回到已提交值。拖出去又拖回原值再放手，也沒有新版本需要寫入。這兩種情況都應保留原有的 Redo。只有成功提交一個不同的值，才會從目前版本開出新路徑並清掉舊的 Redo。

## 用 TypeScript 重現四個邊界

把下面程式存成 `slider-history.ts`，用 Node.js 24 執行 `node slider-history.ts`。不用安裝套件。範例用數字代表單一滑桿，`setPreview()` 和 `commit()` 分別對應預覽與確認。

```ts title="slider-history.ts"
import assert from "node:assert/strict";

function createSliderHistory(initial: number) {
  let current = initial;
  let preview: number | null = null;
  const past: number[] = [];
  const future: number[] = [];

  return {
    visible: () => preview ?? current,
    setPreview(value: number) {
      preview = value;
    },
    cancel() {
      preview = null;
    },
    commit() {
      const next = preview;
      preview = null;
      if (next === null || next === current) return;

      past.push(current);
      current = next;
      future.length = 0;
    },
    undo() {
      if (preview !== null) return;
      const previous = past.pop();
      if (previous === undefined) return;

      future.push(current);
      current = previous;
    },
    redo() {
      if (preview !== null) return;
      const next = future.pop();
      if (next === undefined) return;

      past.push(current);
      current = next;
    },
  };
}

const slider = createSliderHistory(20);
for (const value of [35, 55, 80]) {
  slider.setPreview(value);
  assert.equal(slider.visible(), value);
}
slider.commit();
slider.undo();
assert.equal(slider.visible(), 20);

slider.setPreview(0);
assert.equal(slider.visible(), 0);
slider.cancel();
assert.equal(slider.visible(), 20);
slider.redo();
assert.equal(slider.visible(), 80);

slider.undo();
slider.setPreview(35);
slider.setPreview(20);
slider.commit();
slider.redo();
assert.equal(slider.visible(), 80);

slider.undo();
slider.setPreview(60);
slider.commit();
slider.redo();
assert.equal(slider.visible(), 60);

console.log("PASS: one undo, cancel, no-op, new edit after undo");
```

最後一行應顯示 `PASS: one undo, cancel, no-op, new edit after undo`。用 Node.js 24.22.3 執行上述程式，四組 assertions 都通過。這個範例驗證的是歷史邏輯。瀏覽器事件順序和渲染效能要用接上 UI 的版本另外驗收。

## 接到滑桿時，先定義什麼時候算完成

原生 `<input type="range">` 可以先用 `input` 更新預覽、用 `change` 確認值。使用鍵盤時，接受方向鍵一次有效的值變更為一步，是容易實作的起點。若產品要把長按的多次變更合成一步，再另外定義按鍵持續、放開和失焦的行為。把原生事件接好後，用滑鼠拖曳、鍵盤調整和觸控各驗一次。[HTML Range state](https://html.spec.whatwg.org/multipage/input.html#range-state-(type=range))

React 的 `onChange` 會隨值更新立即觸發，適合接預覽。需要原生的確認時機時，可以透過 ref 在實際的 DOM 元素註冊 `change` listener，並在 cleanup 移除它。這樣接線後，先在目標瀏覽器記錄拖曳期間的 `input` 和放手時的 `change`，再驗證 Undo 步數。[React input 文件](https://react.dev/reference/react-dom/components/input)

自訂 Canvas 或 Pointer Events 滑桿時，可以在 `pointerdown` 開始操作，用該指標的 `pointermove` 更新預覽，`pointerup` 提交。若收到同一指標的 `pointercancel`，就結束這次操作並回復已提交的值。瀏覽器接手觸控捲動是可能觸發取消的情境之一。鍵盤仍需有自己的操作入口。[W3C Pointer Events](https://www.w3.org/TR/pointerevents/#pointercancel)

若只能拿到連續的值更新，才考慮以閒置時間合併。假設門檻是 500 ms，同一次拖曳若中間停了 600 ms，可能拆成兩筆。前後兩次調整只隔 200 ms，也可能被併在一起。能取得確認事件時，直接用它來決定何時寫入，比調整時間門檻容易預測。

## 放進 Zustand 時，先決定歷史要存什麼

真實妝容包含多個欄位。可以讓渲染端讀取目前的預覽值加上已提交設定，歷史則保留提交前的可編輯設定。如果用 Zustand 保存完整妝容快照，更新唇彩時也要建立新的唇彩物件，避免原地修改讓舊快照跟著變。相機影格、Canvas、收藏列表與 A／B 插槽可以各自管理。編輯復原時就只還原當時的妝容參數。[Zustand immutable state](https://zustand.docs.pmnd.rs/learn/guides/immutable-state-and-merging)

回到畫面後可以先驗三條路徑。快速拖曳再 Undo，應一次回到起始值。Undo 後拖回同值，Redo 應仍可用。Undo 後提交另一個值，Redo 應關閉。若要讓多個控制項同時預覽，還需要明確定義它們各自如何提交。這份範例每次只處理一個正在編輯的滑桿。
