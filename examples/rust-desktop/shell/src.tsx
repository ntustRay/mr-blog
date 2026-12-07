import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";

function Inspector() {
  const [text, setText] = useState("open\ndone\nopen");
  const [message, setMessage] = useState("Ready");
  const [busy, setBusy] = useState(false);

  async function count() {
    setBusy(true);
    try {
      const n = await invoke<number>("inspect", { text });
      setMessage(`Open: ${n}`);
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy(false);
    }
  }

  return <main><h1>Queue Inspector</h1>
    <label>每行一個狀態<br/><textarea rows={5} value={text} disabled={busy}
      onChange={e => setText(e.target.value)} /></label>
    <p><button onClick={count} disabled={busy}>計算</button></p>
    <output>{message}</output></main>;
}

const root = document.getElementById("root");
if (root) createRoot(root).render(<Inspector />);
