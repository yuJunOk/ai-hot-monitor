import Link from "next/link";
import type { ReactNode } from "react";

const NAV = [
  { href: "/", label: "消息" },
  { href: "/watches", label: "关键词" },
  { href: "/sources", label: "来源" },
  { href: "/logs", label: "日志" },
  { href: "/settings", label: "设置" },
];

export function SiteChrome({
  children,
  active,
  actions,
}: {
  children: ReactNode;
  active?: string;
  /** 页头右上角的操作区 */
  actions?: ReactNode;
}) {
  const now = new Date();
  const dateLine = now.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="mx-auto flex w-full max-w-[68rem] flex-1 flex-col px-5 py-7 sm:px-8">
      <header>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="masthead text-[1.75rem] leading-none tracking-[-0.03em]">
                先声
              </h1>
              <span className="tag tag-live">监控运行中</span>
            </div>
            <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-soft">
              按你设的关键词盯消息，过滤标题党后再通知。
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-4">
            {actions}
            <time className="wire text-[0.6875rem] tabular-nums text-ink-faint">
              {dateLine}
            </time>
          </div>
        </div>

        <nav
          aria-label="主导航"
          className="mt-5 flex gap-1 overflow-x-auto border-b border-line"
        >
          {NAV.map((item) => {
            const on = active === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={on ? "page" : undefined}
                className={`relative shrink-0 px-3 py-2 text-[0.8125rem] transition-colors ${
                  on
                    ? "font-medium text-ink after:absolute after:inset-x-0 after:-bottom-px after:h-[1.5px] after:bg-ink"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 py-7">{children}</main>

      <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[0.6875rem] text-ink-faint">
        <span>配置存在本机数据库</span>
        <span>本地小工具</span>
      </footer>
    </div>
  );
}
