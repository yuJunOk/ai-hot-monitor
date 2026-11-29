"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function WatchForm() {
  const router = useRouter();
  const [keyword, setKeyword] = useState("");
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    const res = await fetch("/api/watches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keyword, intervalMinutes: 10 }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "添加失败");
      return;
    }
    setKeyword("");
    router.refresh();
  }

  return (
    <form
      onSubmit={submit}
      className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-end"
    >
      <label className="field flex-1">
        <span className="field-label">关键词</span>
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="加入词表，扫描时任一命中即可"
          className="input"
          required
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

export function WatchToggle({ id, enabled }: { id: number; enabled: boolean }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn btn-sm"
      onClick={async () => {
        await fetch(`/api/watches/${id}`, {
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

export function WatchDelete({ id }: { id: number }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn btn-sm btn-danger"
      onClick={async () => {
        await fetch(`/api/watches/${id}`, { method: "DELETE" });
        router.refresh();
      }}
    >
      删除
    </button>
  );
}
