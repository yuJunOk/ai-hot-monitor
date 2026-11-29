"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

type BatchResult = {
  keywords?: string[];
  accepted?: number;
  rejected?: number;
  fetched?: number;
  sourceErrors?: { id: string; error: string }[];
  error?: string;
};

type ScanPayload = {
  skipped?: boolean;
  reason?: string;
  batch?: BatchResult | null;
  digest?: { digest?: { title: string }; error?: string } | null;
  error?: string;
};

type Phase = "idle" | "running" | "done" | "error";

type Summary = {
  ok: boolean;
  headline: string;
  fetched: number;
  accepted: number;
  rejected: number;
  notes: string[];
};

const STEPS = ["拉取来源", "去重", "AI 把关", "生成简报"] as const;

function formatElapsed(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  return `${Math.floor(s / 60)}m${String(s % 60).padStart(2, "0")}s`;
}

function summarize(data: ScanPayload): Summary {
  if (data.skipped) {
    return {
      ok: true,
      headline: "已有扫描在跑",
      fetched: 0,
      accepted: 0,
      rejected: 0,
      notes: [],
    };
  }

  const batch = data.batch;
  if (!batch) {
    return {
      ok: true,
      headline: data.digest ? "简报已更新" : "还没有关键词",
      fetched: 0,
      accepted: 0,
      rejected: 0,
      notes: data.digest?.digest?.title ? [data.digest.digest.title] : [],
    };
  }

  if (batch.error) {
    return {
      ok: false,
      headline: "扫描失败",
      fetched: 0,
      accepted: 0,
      rejected: 0,
      notes: [batch.error],
    };
  }

  const fetched = batch.fetched ?? 0;
  const accepted = batch.accepted ?? 0;
  const rejected = batch.rejected ?? 0;
  const notes: string[] = [];
  const n = batch.keywords?.length ?? 0;
  if (n) notes.push(`关键词 ${n} 个一起扫`);
  for (const e of (batch.sourceErrors ?? []).slice(0, 2)) {
    notes.push(`${e.id}: ${e.error}`);
  }
  if (data.digest?.error) notes.unshift(`简报：${data.digest.error}`);
  else if (data.digest?.digest?.title) notes.unshift(data.digest.digest.title);

  let headline = "本轮完成";
  if (accepted > 0) headline = `新增 ${accepted} 条`;
  else if (fetched > 0) headline = "无新增，有过滤";
  else headline = "没有新消息";

  return {
    ok: !data.digest?.error,
    headline,
    fetched,
    accepted,
    rejected,
    notes: notes.slice(0, 3),
  };
}

export function ScanButton({
  label = "立即扫描",
  body = { force: true },
  children,
  inline = false,
}: {
  label?: string;
  body?: Record<string, unknown>;
  children?: ReactNode;
  inline?: boolean;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null);
  const startedAt = useRef(0);
  const dismissTimer = useRef<number | null>(null);

  useEffect(() => {
    if (phase !== "running") return;
    const stepTimer = window.setInterval(() => {
      setStep((s) => Math.min(s + 1, STEPS.length - 1));
    }, 3200);
    const tick = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAt.current);
    }, 200);
    return () => {
      window.clearInterval(stepTimer);
      window.clearInterval(tick);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== "done" && phase !== "error") return;
    if (dismissTimer.current) window.clearTimeout(dismissTimer.current);
    dismissTimer.current = window.setTimeout(() => {
      setPhase("idle");
      setSummary(null);
    }, 4500);
    return () => {
      if (dismissTimer.current) window.clearTimeout(dismissTimer.current);
    };
  }, [phase]);

  async function run() {
    if (phase === "running") return;
    if (dismissTimer.current) window.clearTimeout(dismissTimer.current);
    startedAt.current = Date.now();
    setPhase("running");
    setStep(0);
    setElapsedMs(0);
    setSummary(null);

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as ScanPayload;
      if (!res.ok) throw new Error(data.error || "扫描失败");

      const next = summarize(data);
      setSummary(next);
      setPhase(next.ok ? "done" : "error");
      setElapsedMs(Date.now() - startedAt.current);
      router.refresh();
    } catch (e) {
      setSummary({
        ok: false,
        headline: "扫描失败",
        fetched: 0,
        accepted: 0,
        rejected: 0,
        notes: [e instanceof Error ? e.message : "未知错误"],
      });
      setPhase("error");
      setElapsedMs(Date.now() - startedAt.current);
    }
  }

  const busy = phase === "running";
  const withHeader = Boolean(children);
  const tipOpen = phase === "done" || phase === "error";

  const button = (
    <button
      type="button"
      disabled={busy}
      onClick={run}
      aria-busy={busy}
      className={`btn ${
        withHeader ? "" : inline ? "btn-sm" : "btn-primary"
      }`}
    >
      {busy ? "扫描中…" : label}
    </button>
  );

  const statusLeft = busy ? (
    <p className="scan-status" role="status" aria-live="polite">
      <span className="scan-status-steps">
        {STEPS.map((name, i) => (
          <span
            key={name}
            className={
              i < step ? "is-past" : i === step ? "is-now" : "is-next"
            }
          >
            {i > 0 ? <span className="scan-status-sep" aria-hidden>/</span> : null}
            {name}
          </span>
        ))}
      </span>
      <span className="wire tabular-nums text-ink-faint">
        {formatElapsed(elapsedMs)}
      </span>
    </p>
  ) : tipOpen && summary ? (
    <p className="scan-status" role="status" aria-live="polite">
      <span className={phase === "error" ? "text-alert" : "text-live"}>
        {summary.headline}
      </span>
      <span className="text-ink-faint">
        {summary.fetched}/{summary.accepted}/{summary.rejected} ·{" "}
        {formatElapsed(elapsedMs)}
      </span>
    </p>
  ) : null;

  const tip = tipOpen && summary && summary.notes[0] ? (
    <div
      className={`scan-tip ${phase === "error" ? "is-error" : "is-done"}`}
      role="status"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-[0.75rem] text-ink-soft">
          {summary.notes[0]}
        </p>
        <button
          type="button"
          className="btn btn-quiet btn-sm shrink-0"
          onClick={() => {
            setPhase("idle");
            setSummary(null);
          }}
        >
          关闭
        </button>
      </div>
    </div>
  ) : null;

  const controls = (
    <div className="scan-controls">
      {statusLeft}
      {button}
      {tip}
    </div>
  );

  if (withHeader) {
    return (
      <div className="section-rule items-end">
        <div className="min-w-0">{children}</div>
        {controls}
      </div>
    );
  }

  return controls;
}
