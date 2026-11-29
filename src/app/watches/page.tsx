import { ScanButton } from "@/components/ScanButton";
import { SiteChrome } from "@/components/SiteChrome";
import { WatchDelete, WatchForm, WatchToggle } from "@/components/WatchForm";
import { getDb } from "@/lib/db";
import { formatLocalDateTime } from "@/lib/time";
import type { WatchRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default function WatchesPage() {
  const watches = getDb()
    .prepare("SELECT * FROM watches ORDER BY id DESC")
    .all() as WatchRow[];
  const active = watches.filter((w) => w.enabled === 1);
  const interval = active.length
    ? Math.min(...active.map((w) => w.interval_minutes))
    : 10;
  const lastScan = active
    .map((w) => w.last_scanned_at)
    .filter(Boolean)
    .sort()
    .at(-1);

  return (
    <SiteChrome active="/watches">
      <div className="mb-7 max-w-3xl">
        <ScanButton label="立即扫描">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="masthead text-[1.5rem] leading-none tracking-[-0.025em]">
              关键词
            </h2>
            <span className="section-note">
              {active.length}/{watches.length} · 一起扫 · 约每 {interval} 分钟
              {lastScan ? (
                <>
                  {" "}
                  · 上次{" "}
                  <span className="wire">{formatLocalDateTime(lastScan)}</span>
                </>
              ) : null}
            </span>
          </div>
        </ScanButton>
      </div>

      <WatchForm />

      <ul className="mt-6 border-t border-line">
        {watches.length === 0 ? (
          <li className="py-7 text-[0.8125rem] text-ink-soft">暂无</li>
        ) : (
          watches.map((w) => (
            <li
              key={w.id}
              className="flex flex-col gap-3 border-b border-line py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[0.9375rem] font-medium">{w.keyword}</p>
                  {w.enabled ? (
                    <span className="tag tag-live">监控中</span>
                  ) : (
                    <span className="tag">已暂停</span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <WatchToggle id={w.id} enabled={w.enabled === 1} />
                <WatchDelete id={w.id} />
              </div>
            </li>
          ))
        )}
      </ul>
    </SiteChrome>
  );
}
