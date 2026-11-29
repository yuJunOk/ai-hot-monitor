import { getDb } from "@/lib/db";

export type LogLevel = "info" | "warn" | "error";
export type LogScope = "scan" | "digest" | "source" | "system" | "notify";

export type RunLogRow = {
  id: number;
  level: LogLevel;
  scope: string;
  event: string;
  message: string;
  detail: string;
  created_at: string;
};

const KEEP_DAYS = 14;
const MAX_ROWS = 2000;

function write(
  level: LogLevel,
  scope: LogScope,
  event: string,
  message: string,
  detail?: unknown,
) {
  let detailText = "";
  if (detail !== undefined) {
    try {
      detailText =
        typeof detail === "string" ? detail : JSON.stringify(detail);
    } catch {
      detailText = String(detail);
    }
  }
  getDb()
    .prepare(
      `INSERT INTO run_logs(level, scope, event, message, detail)
       VALUES(?, ?, ?, ?, ?)`,
    )
    .run(level, scope, event, message.slice(0, 2000), detailText.slice(0, 8000));

  // 顺手裁剪，避免无限涨
  try {
    const db = getDb();
    db.prepare(
      `DELETE FROM run_logs WHERE created_at < datetime('now', ?)`,
    ).run(`-${KEEP_DAYS} days`);
    db.prepare(
      `DELETE FROM run_logs WHERE id NOT IN (
         SELECT id FROM run_logs ORDER BY id DESC LIMIT ?
       )`,
    ).run(MAX_ROWS);
  } catch {
    /* ignore prune errors */
  }
}

export function logInfo(scope: LogScope, event: string, message: string, detail?: unknown) {
  write("info", scope, event, message, detail);
}

export function logWarn(scope: LogScope, event: string, message: string, detail?: unknown) {
  write("warn", scope, event, message, detail);
}

export function logError(scope: LogScope, event: string, message: string, detail?: unknown) {
  write("error", scope, event, message, detail);
}

export function listLogs(opts?: {
  level?: LogLevel | "all";
  scope?: string;
  limit?: number;
  offset?: number;
}): { rows: RunLogRow[]; total: number } {
  const level = opts?.level && opts.level !== "all" ? opts.level : null;
  const scope = opts?.scope && opts.scope !== "all" ? opts.scope : null;
  const limit = Math.min(200, Math.max(1, opts?.limit ?? 50));
  const offset = Math.max(0, opts?.offset ?? 0);

  const where: string[] = [];
  const args: unknown[] = [];
  if (level) {
    where.push("level = ?");
    args.push(level);
  }
  if (scope) {
    where.push("scope = ?");
    args.push(scope);
  }
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const total = (
    getDb()
      .prepare(`SELECT COUNT(*) AS n FROM run_logs ${clause}`)
      .get(...args) as { n: number }
  ).n;

  const rows = getDb()
    .prepare(
      `SELECT * FROM run_logs ${clause}
       ORDER BY id DESC LIMIT ? OFFSET ?`,
    )
    .all(...args, limit, offset) as RunLogRow[];

  return { rows, total };
}

export function clearLogs() {
  getDb().prepare("DELETE FROM run_logs").run();
}
