import { getDb, setSetting, setting } from "@/lib/db";
import { gateItems, makeDigest } from "@/lib/ai/gate";
import {
  digestIntervalMinutes,
  digestWindowHours,
  windowLabel,
} from "@/lib/digest-settings";
import { logError, logInfo, logWarn } from "@/lib/logger";
import { notifyHit } from "@/lib/notify";
import { firstMatchingKeyword, searchAll } from "@/lib/sources";
import { parseUtcSqlite } from "@/lib/time";
import type { ItemRow, RawItem, WatchRow } from "@/lib/types";

const globalScan = globalThis as unknown as {
  __xianScanning?: boolean;
};

function dedupeKey(item: RawItem) {
  return `${item.sourceId}::${item.externalId}`;
}

function alreadySeen(item: RawItem): boolean {
  const row = getDb()
    .prepare(
      "SELECT id FROM items WHERE source_id = ? AND external_id = ? LIMIT 1",
    )
    .get(item.sourceId, item.externalId);
  if (row) return true;
  const byUrl = getDb()
    .prepare("SELECT id FROM items WHERE url = ? LIMIT 1")
    .get(item.url);
  return Boolean(byUrl);
}

function insertGated(
  item: RawItem,
  meta: {
    watchId: number | null;
    scopeId: number | null;
    status: "accepted" | "rejected";
    heat: number;
    why: string;
    rejectReason: string;
  },
): ItemRow | null {
  const db = getDb();
  try {
    const info = db
      .prepare(
        `INSERT INTO items(
          source_id, external_id, title, url, summary, published_at, author,
          watch_id, scope_id, status, heat, why, reject_reason
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        item.sourceId,
        item.externalId,
        item.title,
        item.url,
        item.summary,
        item.publishedAt,
        item.author ?? null,
        meta.watchId,
        meta.scopeId,
        meta.status,
        meta.heat,
        meta.why,
        meta.rejectReason,
      );
    return db
      .prepare("SELECT * FROM items WHERE id = ?")
      .get(Number(info.lastInsertRowid)) as ItemRow;
  } catch {
    return null;
  }
}

async function processBatch(
  topic: string,
  items: RawItem[],
  watches: WatchRow[],
) {
  const fresh = items.filter((it) => !alreadySeen(it));
  const map = new Map<string, RawItem>();
  for (const it of fresh) map.set(dedupeKey(it), it);
  const unique = [...map.values()].slice(0, 40);
  if (!unique.length) {
    return { accepted: 0, rejected: 0, errors: [] as string[] };
  }

  const byKeyword = new Map(watches.map((w) => [w.keyword, w.id]));
  const keywords = watches.map((w) => w.keyword);

  const verdicts = await gateItems(topic, unique);
  const byKey = new Map(verdicts.map((v) => [v.itemKey, v]));
  let accepted = 0;
  let rejected = 0;
  const acceptedTitles: string[] = [];

  for (const it of unique) {
    const v = byKey.get(dedupeKey(it));
    const pass = Boolean(v?.relevant && v?.credible);
    const hit =
      firstMatchingKeyword(`${it.title} ${it.summary}`, keywords) ??
      keywords[0] ??
      null;
    const watchId = hit ? (byKeyword.get(hit) ?? null) : null;
    const row = insertGated(it, {
      watchId,
      scopeId: null,
      status: pass ? "accepted" : "rejected",
      heat: Math.round(v?.heat ?? 0),
      why: v?.why ?? "",
      rejectReason: pass ? "" : v?.rejectReason || "未通过把关",
    });
    if (!row) continue;
    if (pass) {
      accepted += 1;
      if (acceptedTitles.length < 8) acceptedTitles.push(it.title);
      try {
        await notifyHit(row);
        getDb()
          .prepare("UPDATE items SET notified = 1 WHERE id = ?")
          .run(row.id);
      } catch (e) {
        logWarn(
          "notify",
          "notify_fail",
          `通知失败：${it.title.slice(0, 80)}`,
          e instanceof Error ? e.message : String(e),
        );
      }
    } else {
      rejected += 1;
    }
  }
  return { accepted, rejected, acceptedTitles, errors: [] as string[] };
}

/** 全部启用关键词一次扫描：源只拉一轮，命中任一关键词即可。 */
export async function scanKeywordSet(watches: WatchRow[]) {
  if (!watches.length) {
    return {
      keywords: [] as string[],
      accepted: 0,
      rejected: 0,
      fetched: 0,
      sourceErrors: [] as { id: string; error: string }[],
    };
  }

  const keywords = watches.map((w) => w.keyword);
  logInfo(
    "scan",
    "scan_start",
    `开始扫描 ${keywords.length} 个关键词`,
    { keywords },
  );

  const times = watches.map(
    (w) => parseUtcSqlite(w.last_scanned_at)?.getTime() ?? 0,
  );
  const oldest = Math.min(...times.filter((t) => t > 0));
  const since =
    Number.isFinite(oldest) && oldest > 0
      ? new Date(oldest)
      : new Date(Date.now() - 48 * 3600_000);

  const { items, errors } = await searchAll(keywords, since);
  for (const e of errors) {
    logWarn("source", "source_error", `${e.id}：${e.error}`, e);
  }

  const topic = `任一命中：${keywords.join("、")}`;
  const result = await processBatch(topic, items, watches);

  const ids = watches.map((w) => w.id);
  getDb()
    .prepare(
      `UPDATE watches SET last_scanned_at = datetime('now')
       WHERE id IN (${ids.map(() => "?").join(",")})`,
    )
    .run(...ids);

  logInfo(
    "scan",
    "scan_done",
    `扫描完成：抓取 ${items.length} · 新增 ${result.accepted} · 过滤 ${result.rejected}`,
    {
      fetched: items.length,
      accepted: result.accepted,
      rejected: result.rejected,
      titles: result.acceptedTitles,
      sourceErrors: errors.length,
    },
  );

  return {
    keywords,
    ...result,
    sourceErrors: errors,
    fetched: items.length,
  };
}

function digestDue(force: boolean) {
  if (force) return true;
  const raw = setting("last_digest_at");
  if (!raw) return true;
  const at = Date.parse(raw);
  if (Number.isNaN(at)) return true;
  return Date.now() - at >= digestIntervalMinutes() * 60_000;
}

/** 按可配置时间窗，从最热 + 最新里交给 AI 总结一期。 */
export async function writeDigest() {
  const hours = digestWindowHours();
  const accepted = getDb()
    .prepare(
      `SELECT title, url, why, heat, created_at FROM items
       WHERE status = 'accepted'
         AND created_at >= datetime('now', ?)
       ORDER BY heat DESC, created_at DESC LIMIT 60`,
    )
    .all(`-${hours} hours`) as {
    title: string;
    url: string;
    why: string;
    heat: number;
    created_at: string;
  }[];

  logInfo(
    "digest",
    "digest_start",
    `开始写简报（${windowLabel(hours)} · ${accepted.length} 条候选）`,
  );

  const digest = await makeDigest(accepted, { windowHours: hours });
  getDb()
    .prepare("INSERT INTO digests(scope_id, title, body) VALUES(0,?,?)")
    .run(digest.title, digest.body);
  setSetting("last_digest_at", new Date().toISOString());

  logInfo("digest", "digest_ok", `简报完成：${digest.title}`, {
    used: accepted.length,
    window: windowLabel(hours),
  });

  return { used: accepted.length, window: windowLabel(hours), digest };
}

export async function runDueScans(force = false) {
  if (globalScan.__xianScanning) {
    logWarn("scan", "scan_skip", "已有扫描在跑，跳过本轮");
    return { skipped: true, reason: "already running" };
  }
  globalScan.__xianScanning = true;
  try {
    const watches = getDb()
      .prepare("SELECT * FROM watches WHERE enabled = 1")
      .all() as WatchRow[];

    const intervalMs =
      (watches.length
        ? Math.min(...watches.map((w) => w.interval_minutes))
        : 10) * 60_000;
    const due =
      force ||
      watches.length === 0 ||
      watches.some((w) => {
        if (!w.last_scanned_at) return true;
        const t = parseUtcSqlite(w.last_scanned_at)?.getTime() ?? 0;
        return Date.now() - t >= intervalMs;
      });

    let batch: Awaited<ReturnType<typeof scanKeywordSet>> | {
      error: string;
      keywords: string[];
    } | null = null;

    if (due && watches.length) {
      try {
        batch = await scanKeywordSet(watches);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        logError("scan", "scan_fail", `扫描失败：${msg}`, msg);
        batch = {
          keywords: watches.map((w) => w.keyword),
          error: msg,
        };
      }
    } else if (!watches.length) {
      logWarn("scan", "scan_empty", "没有启用中的关键词");
      batch = {
        keywords: [],
        accepted: 0,
        rejected: 0,
        fetched: 0,
        sourceErrors: [],
      };
    }

    let digest: Awaited<ReturnType<typeof writeDigest>> | { error: string } | null =
      null;
    if (digestDue(force)) {
      try {
        digest = await writeDigest();
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        logError("digest", "digest_fail", `简报失败：${msg}`, msg);
        digest = { error: msg };
      }
    }

    return { skipped: false, batch, digest };
  } finally {
    globalScan.__xianScanning = false;
  }
}
