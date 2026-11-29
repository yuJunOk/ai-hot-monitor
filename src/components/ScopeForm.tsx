"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ScopeForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [intervalMinutes, setIntervalMinutes] = useState(120);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    const res = await fetch("/api/scopes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, intervalMinutes }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "添加失败");
      return;
    }
    setName("");
    router.refresh();
  }

  return (
    <form
      onSubmit={submit}
      className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-end"
    >
      <label className="field flex-1">
        <span className="field-label">主题名</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="例如 AI编程、大模型更新"
          className="input"
          required
        />
      </label>
      <label className="field sm:w-28">
        <span className="field-label">整理间隔（分钟）</span>
        <input
          type="number"
          min={30}
          value={intervalMinutes}
          onChange={(e) => setIntervalMinutes(Number(e.target.value))}
          className="input num"
        />
      </label>
      <button type="submit" className="btn btn-primary h-[2.375rem]">
        添加
      </button>
      {err ? (
        <p className="text-[0.75rem] text-alert sm:w-full">{err}</p>
      ) : null}
    </form>
  );
}

export function ScopeToggle({ id, enabled }: { id: number; enabled: boolean }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn btn-sm"
      onClick={async () => {
        await fetch(`/api/scopes/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: !enabled }),
        });
        router.refresh();
      }}
    >
      {enabled ? "暂停" : "启用"}
    </button>
  );
}

export function ScopeDelete({ id }: { id: number }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn btn-sm btn-danger"
      onClick={async () => {
        await fetch(`/api/scopes/${id}`, { method: "DELETE" });
        router.refresh();
      }}
    >
      删除
    </button>
  );
}
