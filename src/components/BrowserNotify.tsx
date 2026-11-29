"use client";

import { useEffect, useRef, useState } from "react";

type Item = {
  id: number;
  title: string;
  url: string;
  why: string;
};

/** 页头用的通知开关按钮 */
export function NotifyToggle() {
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">(
    "default",
  );

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPerm("unsupported");
      return;
    }
    setPerm(Notification.permission);
  }, []);

  async function ask() {
    if (!("Notification" in window)) return;
    const p = await Notification.requestPermission();
    setPerm(p);
  }

  if (perm === "unsupported") return null;

  if (perm === "granted") {
    return <span className="tag tag-live shrink-0">通知已开</span>;
  }

  return (
    <button type="button" onClick={ask} className="btn btn-sm shrink-0">
      开启通知
    </button>
  );
}

/** 新命中横幅，只在有新内容时出现 */
export function NotifyBanner() {
  const [flash, setFlash] = useState<Item | null>(null);
  const seen = useRef<Set<number>>(new Set());
  const primed = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return;

    let alive = true;
    async function tick() {
      try {
        const res = await fetch("/api/items?status=accepted&limit=8");
        const data = (await res.json()) as { items: Item[] };
        if (!alive) return;
        for (const it of data.items ?? []) {
          if (seen.current.has(it.id)) continue;
          if (!primed.current) {
            seen.current.add(it.id);
            continue;
          }
          seen.current.add(it.id);
          setFlash(it);
          if (Notification.permission === "granted") {
            new Notification(`先声 · ${it.title}`, {
              body: it.why || it.url,
              tag: `xian-${it.id}`,
            });
          }
          break;
        }
        primed.current = true;
      } catch {
        /* ignore */
      }
    }
    tick();
    const id = setInterval(tick, 25_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  if (!flash) return null;

  return (
    <div className="flash-in mb-4 flex items-start gap-3 border-l-2 border-alert bg-alert-soft px-3.5 py-2.5">
      <span className="tag tag-alert mt-1 shrink-0">新命中</span>
      <div className="min-w-0 flex-1">
        <a
          href={flash.url}
          target="_blank"
          rel="noreferrer"
          className="feed-title block"
        >
          {flash.title}
        </a>
        {flash.why ? (
          <p className="mt-1 text-[0.75rem] leading-relaxed text-ink-soft">
            {flash.why}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => setFlash(null)}
        className="btn btn-quiet btn-sm shrink-0"
        aria-label="关闭"
      >
        ✕
      </button>
    </div>
  );
}
