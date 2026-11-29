"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LogClearButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      className="btn btn-sm btn-danger"
      disabled={busy}
      onClick={async () => {
        if (!window.confirm("清空全部运行日志？")) return;
        setBusy(true);
        try {
          await fetch("/api/logs", { method: "DELETE" });
          router.refresh();
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "清空中…" : "清空"}
    </button>
  );
}
