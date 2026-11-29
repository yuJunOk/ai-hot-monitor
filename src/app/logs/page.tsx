import Link from "next/link";
import { LogClearButton } from "@/components/LogClearButton";
import { SiteChrome } from "@/components/SiteChrome";
import { listLogs, type LogLevel } from "@/lib/logger";
import { formatLocalDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

const LEVELS = [
  { id: "all", label: "全部" },
  { id: "info", label: "信息" },
  { id: "warn", label: "警告" },
  { id: "error", label: "错误" },
] as const;

const SCOPES = [
  { id: "all", label: "全部范围" },
  { id: "scan", label: "扫描" },
  { id: "digest", label: "简报" },
  { id: "source", label: "来源" },
  { id: "notify", label: "通知" },
  { id: "system", label: "系统" },
] as const;

function levelClass(level: string) {
  if (level === "error") return "tag tag-alert";
  if (level === "warn") return "tag";
  return "tag tag-live";
}

export default async function LogsPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string; scope?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const level = (sp.level || "all") as LogLevel | "all";
  const scope = sp.scope || "all";
  const page = Math.max(1, Number(sp.page || 1));
  const pageSize = 50;
  const { rows, total } = listLogs({
    level,
    scope,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function href(next: { level?: string; scope?: string; page?: number }) {
    const q = new URLSearchParams();
    const l = next.level ?? level;
    const s = next.scope ?? scope;
    const p = next.page ?? page;
    if (l !== "all") q.set("level", l);
    if (s !== "all") q.set("scope", s);
    if (p > 1) q.set("page", String(p));
    const str = q.toString();
    return str ? `/logs?${str}` : "/logs";
  }

  return (
    <SiteChrome active="/logs">
      <div className="mb-7 max-w-3xl">
        <div className="section-rule items-end">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="masthead text-[1.5rem] leading-none tracking-[-0.025em]">
              日志
            </h2>
            <span className="section-note">共 {total} 条</span>
          </div>
          <LogClearButton />
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {LEVELS.map((l) => (
          <Link
            key={l.id}
            href={href({ level: l.id, page: 1 })}
            className={`btn btn-sm ${level === l.id ? "btn-primary" : ""}`}
          >
            {l.label}
          </Link>
        ))}
        <span className="mx-1 text-ink-faint" aria-hidden>
          ·
        </span>
        {SCOPES.map((s) => (
          <Link
            key={s.id}
            href={href({ scope: s.id, page: 1 })}
            className={`btn btn-sm ${scope === s.id ? "btn-primary" : ""}`}
          >
            {s.label}
          </Link>
        ))}
      </div>

      <ul className="border-t border-line">
        {rows.length === 0 ? (
          <li className="py-7 text-[0.8125rem] text-ink-soft">暂无日志</li>
        ) : (
          rows.map((row) => (
            <li key={row.id} className="border-b border-line py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className={levelClass(row.level)}>{row.level}</span>
                <span className="tag tag-plain">{row.scope}</span>
                <span className="wire text-[0.6875rem] text-ink-faint">
                  {formatLocalDateTime(row.created_at)}
                </span>
                <span className="text-[0.6875rem] text-ink-faint">{row.event}</span>
              </div>
              <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink">
                {row.message}
              </p>
              {row.detail ? (
                <details className="mt-1.5">
                  <summary className="cursor-pointer text-[0.6875rem] text-ink-faint">
                    详情
                  </summary>
                  <pre className="mt-1.5 max-h-40 overflow-auto whitespace-pre-wrap break-all text-[0.6875rem] text-ink-soft">
                    {row.detail}
                  </pre>
                </details>
              ) : null}
            </li>
          ))
        )}
      </ul>

      {totalPages > 1 ? (
        <nav className="pager mt-4" aria-label="日志分页">
          <p className="pager-meta">
            第 {page}/{totalPages} 页
          </p>
          <div className="pager-nav">
            <Link
              href={href({ page: Math.max(1, page - 1) })}
              className={`btn btn-sm ${page <= 1 ? "pointer-events-none opacity-40" : ""}`}
            >
              上一页
            </Link>
            <Link
              href={href({ page: Math.min(totalPages, page + 1) })}
              className={`btn btn-sm ${page >= totalPages ? "pointer-events-none opacity-40" : ""}`}
            >
              下一页
            </Link>
          </div>
        </nav>
      ) : null}
    </SiteChrome>
  );
}
