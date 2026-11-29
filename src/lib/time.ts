/** SQLite `datetime('now')` 存的是 UTC（无时区后缀）。展示时转成本地时间。 */

export function parseUtcSqlite(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(trimmed.replace(" ", "T") + "Z");
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatLocalDateTime(raw: string | null | undefined): string {
  const d = parseUtcSqlite(raw);
  if (!d) return "从未";
  return d.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export function formatLocalTime(raw: string | null | undefined): string {
  const d = parseUtcSqlite(raw);
  if (!d) return "--:--";
  return d.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatLocalDay(raw: string | null | undefined): string {
  const d = parseUtcSqlite(raw);
  if (!d) return "未知日期";
  return d.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}
