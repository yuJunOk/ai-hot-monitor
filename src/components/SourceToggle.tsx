"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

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

export function RemoveFixedSource({
  id,
  ready,
}: {
  id: string;
  ready: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      className="btn btn-sm btn-danger"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await fetch(`/api/sources?sourceId=${encodeURIComponent(id)}`, {
            method: "DELETE",
          });
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
      title={!ready ? "未就绪也可删除" : undefined}
    >
      {busy ? "删除中…" : "删除"}
    </button>
  );
}

export function BuiltinFixedAddBar({
  items,
}: {
  items: { id: string; label: string; ready: boolean }[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  if (items.length === 0) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[0.75rem] text-ink-faint">从内置新增</span>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className="btn btn-sm"
          disabled={busyId === item.id || !item.ready}
          title={!item.ready ? "未就绪，配好凭证后再加" : undefined}
          onClick={async () => {
            setBusyId(item.id);
            try {
              await postJson({ action: "add-source", sourceId: item.id });
              router.refresh();
            } finally {
              setBusyId(null);
            }
          }}
        >
          {busyId === item.id ? "…" : `+ ${item.label}`}
        </button>
      ))}
    </div>
  );
}
