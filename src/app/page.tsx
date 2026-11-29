import Link from "next/link";
import { NotifyBanner, NotifyToggle } from "@/components/BrowserNotify";
import { DigestCard } from "@/components/DigestCard";
import { HotFeed, type FeedItem } from "@/components/HotFeed";
import { ScanButton } from "@/components/ScanButton";
import { SiteChrome } from "@/components/SiteChrome";
import { getDb } from "@/lib/db";
import { digestWindowHours, windowLabel } from "@/lib/digest-settings";
import type { DigestRow, ItemRow } from "@/lib/types";

export const dynamic = "force-dynamic";

function isEmptyDigest(d: DigestRow) {
  return (
    d.title.includes("本期暂无") ||
    d.title.includes("暂无") ||
    d.body.includes("本期未收集到可信热点") ||
    d.body.includes("还没有通过把关") ||
    d.body.includes("整理不出简报") ||
    d.body.includes("暂无")
  );
}

function toFeedItem(it: ItemRow & { keyword?: string | null }): FeedItem {
  return {
    id: it.id,
    title: it.title,
    url: it.url,
    why: it.why,
    heat: it.heat,
    source_id: it.source_id,
    created_at: it.created_at,
    keyword: it.keyword ?? null,
  };
}

export default function HomePage() {
  const watchCount = (
    getDb()
      .prepare(`SELECT COUNT(*) AS n FROM watches WHERE enabled = 1`)
      .get() as { n: number }
  ).n;

  const accepted = (
    getDb()
      .prepare(
        `SELECT i.*, w.keyword AS keyword
         FROM items i
         LEFT JOIN watches w ON w.id = i.watch_id
         WHERE i.status = 'accepted'
         ORDER BY i.created_at DESC`,
      )
      .all() as (ItemRow & { keyword?: string | null })[]
  ).map(toFeedItem);

  const rejected = getDb()
    .prepare(
      `SELECT * FROM items WHERE status = 'rejected'
       ORDER BY created_at DESC LIMIT 12`,
    )
    .all() as ItemRow[];

  const digests = getDb()
    .prepare(
      `SELECT * FROM digests
       WHERE scope_id = 0
       ORDER BY created_at DESC LIMIT 6`,
    )
    .all() as DigestRow[];

  const latestDigest = digests.find((d) => !isEmptyDigest(d)) ?? null;
  const digestWindow = windowLabel(digestWindowHours());
  const rejectedCount = (
    getDb()
      .prepare(`SELECT COUNT(*) AS n FROM items WHERE status = 'rejected'`)
      .get() as { n: number }
  ).n;

  return (
    <SiteChrome active="/" actions={<NotifyToggle />}>
      <NotifyBanner />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[0.8125rem] text-ink-soft">
          {watchCount > 0
            ? `${watchCount} 个关键词监控中`
            : "还没有关键词"}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {watchCount === 0 ? (
            <Link href="/watches" className="btn btn-primary btn-sm">
              去加关键词
            </Link>
          ) : null}
          <ScanButton label="立即扫描" />
        </div>
      </div>

      <section className="column-fade panel-flat px-4 py-4 sm:px-5">
        <div className="section-rule">
          <div className="min-w-0">
            <h2 className="section-h">今日摘要</h2>
          </div>
          <span className="section-note">{digestWindow}</span>
        </div>
        {latestDigest ? (
          <DigestCard title={latestDigest.title} body={latestDigest.body} />
        ) : (
          <p className="mt-4 text-[0.8125rem] text-ink-soft">暂无摘要</p>
        )}
      </section>

      <section className="column-fade mt-9" style={{ animationDelay: "40ms" }}>
        <div className="section-rule">
          <div className="min-w-0">
            <h2 className="section-h">消息</h2>
            <p className="mt-1 text-[0.75rem] text-ink-faint">
              已通过 {accepted.length} 条 · 用时间范围代替「最新 / 历史」
            </p>
          </div>
        </div>

        <HotFeed
          items={accepted}
          defaultRange="today"
          empty={watchCount === 0 ? "还没有关键词" : "暂无消息"}
        />
      </section>

      <section className="column-fade mt-10" style={{ animationDelay: "70ms" }}>
        <div className="section-rule">
          <h2 className="section-h">已过滤</h2>
          <span className="section-note">共 {rejectedCount} 条</span>
        </div>
        {rejected.length === 0 ? (
          <p className="mt-3 text-[0.8125rem] text-ink-soft">暂无</p>
        ) : (
          <details className="group mt-3">
            <summary className="btn btn-quiet btn-sm cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">
                展开最近 {rejected.length} 条
              </span>
              <span className="hidden group-open:inline">收起</span>
            </summary>
            <ul className="mt-1 divide-y divide-line">
              {rejected.map((it) => (
                <li key={it.id} className="py-3">
                  <p className="text-[0.8125rem] leading-snug text-ink-soft line-through decoration-line">
                    {it.title}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[0.6875rem] text-ink-faint">
                    <span className="wire">{it.source_id}</span>
                    <span aria-hidden>·</span>
                    <span className="text-alert">
                      {it.reject_reason || "未通过"}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </SiteChrome>
  );
}
