---
title: "[Guide] Rust 深入淺出｜讀完一支真的 CLI，替 taskscan 加一條輸入規則"
description: "用三行中文資料驗收 taskscan，從 main 追到 parser，加入可測試的 todo 別名，再用編譯器與測試驗收。"
pubDate: 2026-12-07
category: "Programming & Algorithms"
series: rust-fundamentals
seriesOrder: 13
tags: ["Rust","Ownership","Testing"]
draft: false
references:
  - title: "The Rust Book｜An I/O Project"
    url: "https://doc.rust-lang.org/book/ch12-00-an-io-project.html"
---

最後打開成品，把一行 `todo|買牛奶` 變成 CLI 認得的待辦。做完後你會知道，該改解析狀態的那一行、顯示狀態的那一行，還是計數的那一行。

## 1. 用三行資料確認起點

[下載 taskscan 範例和測資](../../downloads/rust-taskscan.zip)，解壓縮。用終端進入包含 `Cargo.toml`、`src`、`tests` 和 `fixtures` 的 `taskscan` 資料夾。先執行：

```sh
cargo test --offline --locked
cargo run --offline --locked --quiet -- fixtures/tasks.txt open
```

`--locked` 使用專案隨附的依賴鎖定檔。第二個命令中，獨立的一個 `--` 表示「後面這些字交給 taskscan」：`fixtures/tasks.txt` 是路徑，`open` 是要顯示的狀態。最後應看到兩件事：

```text
open | 補上測試
open | 驗證 CLI
Total: 3, open: 2, done: 1
```

畫面有兩行待辦，總數仍為三，因為篩選只影響列出的資料。再把檔名換成 `fixtures/invalid.txt`，去掉末尾的 `open`。這次應看見 `line 2`。成品遇到錯誤便停止，能避免先印出看起來正確的部分清單。

![讀入文字、逐行解析、輸出清單或錯誤行號的流程。](../../assets/rust-fundamentals/cli-flow.webp)

## 2. 沿著一筆資料找該改的位置

| 打開檔案，搜尋這段 | 現在這筆資料長什麼樣？ |
| --- | --- |
| `src/main.rs` 的 `read_to_string` | 整份檔案剛讀成一個 `String` |
| `src/task.rs` 的 `split_once` | 一行分成狀態和標題，都借用原文字 |
| 同一檔案的 `Status::from_token` | `"open"` 或 `"done"` 在這裡轉成程式內的狀態 |
| `src/lib.rs` 的 `summarize` | 已經拿到有效狀態，可以計算筆數 |
| 回到 `src/main.rs` 的 `println!` | 將選到的行和完整統計印出 |

`from_token` 是替 `Status` 寫的方法，`Self` 在這段 `impl Status` 裡就是 `Status`。看到 `Some(Self::Open)`，可以讀成「成功辨認出 Open」。現在要讓另一種拼法也得到同個狀態，只需要選擇表格第三列。

## 3. 先寫會失敗的測試，再接受新拼法

在 `tests/cli.rs` **最下面新增**這個函式。檔案開頭已經引入 `parse_tasks` 和 `summarize`。

```rust title="tests/cli.rs"
#[test]
fn todo_counts_as_open() {
    let tasks = parse_tasks("todo|買牛奶").unwrap();
    assert_eq!(summarize(&tasks).open, 1);
}
```

`unwrap()` 在測試裡的意思是「這個輸入應該成功，失敗就讓測試停在這行」。`summarize(&tasks).open` 先借用任務集合做統計，再讀結果的 `open` 欄位。跑 `cargo test --offline todo_counts_as_open`，目前會因不認得 `todo` 而失敗。

打開 `src/task.rs`，在 `from_token` 的 `match` 裡找到 `"open" => Some(Self::Open),`，換成：

```rust
"open" | "todo" => Some(Self::Open),
```

這個 `|` 位於兩個 pattern 之間，表示兩種拼法都能走到右邊。同一個符號如果包在輸入字串 `"todo|買牛奶"` 裡，就是一個普通的分隔字元。

## 4. 從終端驗收，看見你改的那一行生效

新增 `fixtures/aliases.txt`，以 UTF-8 儲存兩行：

```text
todo|買牛奶
done|寫筆記
```

```sh
cargo test --offline --locked
cargo run --offline --quiet -- fixtures/aliases.txt open
```

```text
open | 買牛奶
Total: 2, open: 1, done: 1
```

使用者寫 `todo`，程式內保存 `Status::Open`，最後由 `Display` 印出 `open`。還有一個可以親手確認的影響：命令列的篩選值也呼叫 `Status::from_token`。把最後一個參數從 `open` 換成 `todo`，它也會得到相同輸出。如果要正式交付這個別名，記得將 `src/main.rs` 裡的用法提示、`src/task.rs` 裡的錯誤說明及 README 一起補上。

這次只替既有狀態增加一種輸入拼法。若需求改成多出第三種真正的狀態，如 `blocked`，就得同步更新 enum、顯示和統計，尤其要重看 `done = total - open` 這個原本只適用兩種狀態的算式。

[系列目錄](../../series/rust-fundamentals/)
