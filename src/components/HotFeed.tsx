"use client";

import { useEffect, useMemo, useState } from "react";
import { formatLocalTime, parseUtcSqlite } from "@/lib/time";

export type FeedItem = {
  id: number;
  title: string;
  url: string;
  why: string;
  heat: number;
  source_id: string;
  created_at: string;
  keyword?: string | null;
  reject_reason?: string;
};

type SortKey = "newest" | "heat-desc" | "heat-asc";
type RangeKey = "today" | "3d" | "7d" | "all";

const PAGE_SIZES = [10, 20, 50] as const;

const RANGES: { id: RangeKey; label: string }[] = [
  { id: "today", label: "今天" },
  { id: "3d", label: "近 3 天" },
  { id: "7d", label: "近 7 天" },
  { id: "all", label: "全部" },
];

function startOfLocalDay(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function inRange(createdAt: string, range: RangeKey) {
  if (range === "all") return true;
  const t = parseUtcSqlite(createdAt)?.getTime();
  if (t == null) return true;
  const now = Date.now();
  if (range === "today") return t >= startOfLocalDay();
  if (range === "3d") return t >= now - 3 * 24 * 3600_000;
  return t >= now - 7 * 24 * 3600_000;
}

function sortItems(items: FeedItem[], sort: SortKey) {
  const list = [...items];
  if (sort === "heat-desc") {
    list.sort(
      (a, b) => b.heat - a.heat || b.created_at.localeCompare(a.created_at),
    );
  } else if (sort === "heat-asc") {
    list.sort(
      (a, b) => a.heat - b.heat || b.created_at.localeCompare(a.created_at),
    );
  } else {
    list.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  return list;
}

function pageWindow(current: number, total: number) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, current]);
  for (let d = 1; d <= 2; d++) {
    pages.add(current - d);
    pages.add(current + d);
  }
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  }
  return out;
}

export function HotFeed({
  items,
  empty,
  defaultRange = "today",
  showRange = true,
  pageSize: defaultPageSize = 20,
}: {
  items: FeedItem[];
  empty: string;
  defaultRange?: RangeKey;
  showRange?: boolean;
  pageSize?: number;
}) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [range, setRange] = useState<RangeKey>(defaultRange);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(
    PAGE_SIZES.includes(defaultPageSize as (typeof PAGE_SIZES)[number])
      ? defaultPageSize
      : 20,
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const ranged = items.filter((it) => inRange(it.created_at, range));
    const base = needle
      ? ranged.filter((it) => {
          const hay = `${it.title} ${it.why} ${it.source_id} ${it.keyword ?? ""}`.toLowerCase();
          return hay.includes(needle);
        })
      : ranged;
    return sortItems(base, sort);
  }, [items, q, sort, range]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const from = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, filtered.length);

  useEffect(() => {
    setPage(1);
  }, [q, sort, range, pageSize, items.length]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  if (items.length === 0) {
    return (
      <div className="panel-flat mt-4 px-5 py-9 text-[0.8125rem] leading-relaxed text-ink-soft">
        {empty}
      </div>
    );
  }

  return (
    <div className="mt-3">
      {showRange ? (
        <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="时间范围">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={range === r.id}
              className={`btn btn-sm ${range === r.id ? "btn-primary" : ""}`}
              onClick={() => setRange(r.id)}
            >
              {r.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="field min-w-0 flex-1">
          <span className="field-label">搜索</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="搜标题、关键词…"
            className="input"
          />
        </label>
        <label className="field sm:w-36">
          <span className="field-label">排序</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="input"
          >
            <option value="newest">最新</option>
            <option value="heat-desc">最热</option>
            <option value="heat-asc">热度低</option>
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="panel-flat mt-3 px-5 py-8 text-[0.8125rem] text-ink-soft">
          {q.trim()
            ? `没有匹配「${q.trim()}」的内容，换个词或扩大时间范围试试。`
            : "这个时间范围内还没有通过的消息。点「立即扫描」或换到「全部」看看。"}
        </div>
      ) : (
        <>
          <ul className="mt-1 border-t border-line" aria-label="消息列表">
            {pageItems.map((it) => (
              <li key={it.id} className="border-b border-line py-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="min-w-0 text-[0.75rem] text-ink-faint">
                    {it.keyword ? (
                      <span className="font-medium text-ink-soft">{it.keyword}</span>
                    ) : null}
                    {it.keyword ? <span aria-hidden> · </span> : null}
                    <span className="wire">{it.source_id}</span>
                    <span aria-hidden> · </span>
                    <span className="wire tabular-nums">
                      {formatLocalTime(it.created_at)}
                    </span>
                  </p>
                  <p
                    className="text-[0.75rem] text-ink-faint"
                    title={`热度 ${it.heat}`}
                  >
                    热度 <span className="num text-ink">{it.heat}</span>
                  </p>
                </div>
                <a
                  href={it.url}
                  target="_blank"
                  rel="noreferrer"
                  className="feed-title mt-1.5 block"
                >
                  {it.title}
                </a>
                {it.why ? (
                  <p className="feed-excerpt mt-1.5">{it.why}</p>
                ) : null}
              </li>
            ))}
          </ul>

          <nav className="pager" aria-label="分页">
            <div className="pager-meta">
              <p>
                共 <span className="num text-ink">{filtered.length}</span> 条
                {filtered.length > 0 ? (
                  <>
                    {" "}
                    · 第 <span className="num text-ink">{from}</span>–
                    <span className="num text-ink">{to}</span> 条
                  </>
                ) : null}
              </p>
              <label className="pager-size">
                每页
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="pager-select"
                  aria-label="每页条数"
                >
                  {PAGE_SIZES.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="pager-nav">
              <button
                type="button"
                className="btn btn-sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                上一页
              </button>
              {pageWindow(safePage, totalPages).map((p, idx) =>
                p === "…" ? (
                  <span
                    key={`e-${idx}`}
                    className="inline-flex h-7 items-center px-1 text-[0.75rem] text-ink-faint"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    className={`btn btn-sm ${
                      p === safePage ? "btn-primary" : ""
                    }`}
                    aria-current={p === safePage ? "page" : undefined}
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </button>
                ),
              )}
              <button
                type="button"
                className="btn btn-sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                下一页
              </button>
            </div>
          </nav>
        </>
      )}
    </div>
  );
}
