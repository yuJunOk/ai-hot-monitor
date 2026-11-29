import {
  BuiltinRssAddBar,
  CrawlFeedForm,
  FeedRow,
  ResetRssButton,
  RssFeedForm,
} from "@/components/FeedForm";
import { SiteChrome } from "@/components/SiteChrome";
import { SourceErrorTip } from "@/components/SourceErrorTip";
import {
  BuiltinFixedAddBar,
  RemoveFixedSource,
} from "@/components/SourceToggle";
import { getDb } from "@/lib/db";
import { ensureSourceRows, listFixedSourceMeta } from "@/lib/sources";
import { DEFAULT_RSS } from "@/lib/sources/rss";
import { formatLocalDateTime } from "@/lib/time";
import type { CustomFeedRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default function SourcesPage() {
  ensureSourceRows();
  const sources = listFixedSourceMeta();
  const activeSources = sources.filter((s) => s.enabled);
  const missingSources = sources.filter((s) => !s.enabled);
  const feeds = (
    getDb()
      .prepare("SELECT * FROM custom_feeds ORDER BY kind ASC, id ASC")
      .all() as CustomFeedRow[]
  ).map(
    (f): CustomFeedRow => ({
      id: f.id,
      kind: f.kind,
      url: f.url,
      label: f.label,
      enabled: f.enabled,
      builtin_key: f.builtin_key ?? null,
      created_at: f.created_at,
    }),
  );
  const rssFeeds = feeds.filter((f) => f.kind === "rss");
  const crawlFeeds = feeds.filter((f) => f.kind === "crawl");
  const presentKeys = new Set(
    rssFeeds.map((f) => f.builtin_key).filter((k): k is string => Boolean(k)),
  );
  const missingRss = DEFAULT_RSS.filter((d) => !presentKeys.has(d.key));

  return (
    <SiteChrome active="/sources">
      <div className="mb-7 max-w-2xl">
        <div className="section-rule">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="masthead text-[1.5rem] leading-none tracking-[-0.025em]">
              来源
            </h2>
            <span className="section-note">
              固定 {activeSources.length} · RSS{" "}
              {rssFeeds.filter((f) => f.enabled).length}/{rssFeeds.length} · 网页{" "}
              {crawlFeeds.filter((f) => f.enabled).length}/{crawlFeeds.length}
            </span>
          </div>
        </div>
      </div>

      <section>
        <div className="section-rule max-w-2xl">
          <h3 className="section-h">固定来源</h3>
        </div>
        <div className="mt-4">
          <BuiltinFixedAddBar
            items={missingSources.map((s) => ({
              id: s.id,
              label: s.name,
              ready: s.ready,
            }))}
          />
        </div>
        <ul className="border-t border-line">
          {activeSources.length === 0 ? (
            <li className="py-5 text-[0.8125rem] text-ink-soft">暂无</li>
          ) : (
            activeSources.map((s) => (
              <li
                key={s.id}
                className="flex flex-col gap-2.5 border-b border-line py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[0.9375rem] font-medium">{s.name}</p>
                    {s.ready ? (
                      <span className="tag tag-live">可用</span>
                    ) : (
                      <span className="tag tag-alert">未就绪</span>
                    )}
                  </div>
                  <p className="mt-1 text-[0.75rem] text-ink-faint">
                    最短间隔 {Math.round(s.minIntervalMs / 1000)} 秒 · 上次成功{" "}
                    <span className="wire">
                      {formatLocalDateTime(s.lastOkAt)}
                    </span>
                  </p>
                  {s.lastError ? <SourceErrorTip message={s.lastError} /> : null}
                </div>
                <RemoveFixedSource id={s.id} ready={s.ready} />
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="mt-10">
        <div className="section-rule max-w-2xl items-end">
          <h3 className="section-h">RSS 订阅</h3>
          <ResetRssButton />
        </div>
        <div className="mt-4">
          <BuiltinRssAddBar items={missingRss} />
        </div>
        <RssFeedForm />
        <ul className="mt-5 border-t border-line">
          {rssFeeds.length === 0 ? (
            <li className="py-5 text-[0.8125rem] text-ink-soft">暂无</li>
          ) : (
            rssFeeds.map((f) => <FeedRow key={f.id} feed={f} />)
          )}
        </ul>
      </section>

      <section className="mt-10">
        <div className="section-rule max-w-2xl">
          <h3 className="section-h">网页</h3>
        </div>
        <div className="mt-4">
          <CrawlFeedForm />
        </div>
        <ul className="mt-5 border-t border-line">
          {crawlFeeds.length === 0 ? (
            <li className="py-5 text-[0.8125rem] text-ink-soft">暂无</li>
          ) : (
            crawlFeeds.map((f) => <FeedRow key={f.id} feed={f} />)
          )}
        </ul>
      </section>
    </SiteChrome>
  );
}
