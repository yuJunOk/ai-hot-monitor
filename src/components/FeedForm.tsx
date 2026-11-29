"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CustomFeedRow } from "@/lib/types";

async function postJson(body: Record<string, unknown>) {
  const res = await fetch("/api/sources", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "操作失败");
  return data;
}

export function RssFeedForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      await postJson({ kind: "rss", url, label });
      setUrl("");
      setLabel("");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "添加失败");
    }
  }

  return (
    <form
      onSubmit={submit}
      className="panel grid gap-3 p-4 sm:grid-cols-[1fr_12rem_auto] sm:items-end"
    >
      <label className="field">
        <span className="field-label">RSS 地址</span>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://openai.com/blog/rss.xml"
          className="input wire"
          required
        />
      </label>
      <label className="field">
        <span className="field-label">名称</span>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="OpenAI Blog"
          className="input"
        />
      </label>
      <button type="submit" className="btn btn-primary h-[2.375rem]">
        新增
      </button>
      {err ? (
        <p className="text-[0.75rem] text-alert sm:col-span-3">{err}</p>
      ) : null}
    </form>
  );
}

export function CrawlFeedForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      await postJson({ kind: "crawl", url, label });
      setUrl("");
      setLabel("");
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "添加失败");
    }
  }

  return (
    <form
      onSubmit={submit}
      className="panel grid gap-3 p-4 sm:grid-cols-[1fr_12rem_auto] sm:items-end"
    >
      <label className="field">
        <span className="field-label">网页地址</span>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.anthropic.com/news"
          className="input wire"
          required
        />
      </label>
      <label className="field">
        <span className="field-label">名称</span>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Anthropic 新闻页"
          className="input"
        />
      </label>
      <button type="submit" className="btn btn-primary h-[2.375rem]">
        新增
      </button>
      {err ? (
        <p className="text-[0.75rem] text-alert sm:col-span-3">{err}</p>
      ) : null}
    </form>
  );
}

export function FeedRow({ feed }: { feed: CustomFeedRow }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [url, setUrl] = useState(feed.url);
  const [label, setLabel] = useState(feed.label);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    const res = await fetch("/api/sources", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ feedId: feed.id, url, label }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "保存失败");
      return;
    }
    setEditing(false);
    router.refresh();
  }

  async function toggle() {
    setBusy(true);
    try {
      await fetch("/api/sources", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedId: feed.id, enabled: feed.enabled !== 1 }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await fetch(`/api/sources?id=${feed.id}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="border-b border-line py-3">
      {editing ? (
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
          <label className="field">
            <span className="field-label">地址</span>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="input wire"
              required
            />
          </label>
          <label className="field">
            <span className="field-label">名称</span>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="input"
            />
          </label>
          <div className="flex gap-1.5">
            <button type="submit" className="btn btn-primary btn-sm">
              保存
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setUrl(feed.url);
                setLabel(feed.label);
                setEditing(false);
                setErr("");
              }}
            >
              取消
            </button>
          </div>
          {err ? (
            <p className="text-[0.75rem] text-alert sm:col-span-3">{err}</p>
          ) : null}
        </form>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {feed.builtin_key ? <span className="tag tag-plain">默认</span> : null}
              {feed.enabled ? (
                <span className="tag tag-live">启用中</span>
              ) : (
                <span className="tag">已停用</span>
              )}
              <p className="truncate text-[0.875rem] font-medium">
                {feed.label || feed.url}
              </p>
            </div>
            <p className="wire mt-1 truncate text-[0.6875rem] text-ink-faint">
              {feed.url}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" className="btn btn-sm" onClick={() => setEditing(true)}>
              调整
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={toggle}
            >
              {feed.enabled ? "停用" : "启用"}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              disabled={busy}
              onClick={remove}
            >
              {busy ? "删除中…" : "删除"}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export function BuiltinRssAddBar({
  items,
}: {
  items: { key: string; label: string }[];
}) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  if (items.length === 0) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[0.75rem] text-ink-faint">从内置新增</span>
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          className="btn btn-sm"
          disabled={busyKey === item.key}
          onClick={async () => {
            setBusyKey(item.key);
            try {
              await postJson({ builtinKey: item.key });
              router.refresh();
            } finally {
              setBusyKey(null);
            }
          }}
        >
          {busyKey === item.key ? "…" : `+ ${item.label}`}
        </button>
      ))}
    </div>
  );
}

export function ResetRssButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      className="btn btn-sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await postJson({ action: "reset-rss" });
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "恢复中…" : "重置默认订阅"}
    </button>
  );
}
