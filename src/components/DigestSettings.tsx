"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function DigestSettings({
  windowHours,
  intervalMinutes,
}: {
  windowHours: number;
  intervalMinutes: number;
}) {
  const router = useRouter();
  const [hours, setHours] = useState(windowHours);
  const [interval, setInterval] = useState(intervalMinutes);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          digestWindowHours: hours,
          digestIntervalMinutes: interval,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "保存失败");
      setMsg("已保存");
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="panel mt-4 grid gap-3 p-4 sm:grid-cols-2">
      <label className="field">
        <span className="field-label">总结时间窗（小时）</span>
        <input
          type="number"
          min={1}
          max={168}
          value={hours}
          onChange={(e) => setHours(Number(e.target.value))}
          className="input num"
        />
      </label>
      <label className="field">
        <span className="field-label">自动重写间隔（分钟）</span>
        <input
          type="number"
          min={15}
          max={1440}
          value={interval}
          onChange={(e) => setInterval(Number(e.target.value))}
          className="input num"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <button type="submit" disabled={busy} className="btn btn-primary">
          {busy ? "保存中…" : "保存简报设置"}
        </button>
        {msg ? (
          <span className="text-[0.75rem] text-ink-soft">{msg}</span>
        ) : null}
      </div>
    </form>
  );
}
