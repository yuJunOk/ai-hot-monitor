"use client";

import { useState } from "react";

export function TestNotifyButton() {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test-notify" }),
      });
      const data = await res.json();
      setMsg(JSON.stringify(data.result ?? data, null, 2));
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={run}
        className="btn"
      >
        {busy ? "发送中…" : "发一条测试通知"}
      </button>
      {msg ? (
        <pre className="wire mt-3 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-sm border border-line bg-sunken p-3 text-[0.6875rem] leading-relaxed text-ink-soft">
          {msg}
        </pre>
      ) : null}
    </div>
  );
}
