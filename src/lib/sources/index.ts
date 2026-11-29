import { getDb } from "@/lib/db";
import type { SourceStatusRow } from "@/lib/types";
import { crawlSource } from "./crawl";
import { githubSource } from "./github";
import { googleNewsSource } from "./google-news";
import { hnSource } from "./hn";
import { redditSource } from "./reddit";
import { DEFAULT_RSS, rssSource } from "./rss";
import type { Source, SourceContext } from "./types";
import { twitterSource } from "./twitter";
import { v2exSource } from "./v2ex";

export const ALL_SOURCES: Source[] = [
  hnSource,
  googleNewsSource,
  rssSource,
  githubSource,
  redditSource,
  v2exSource,
  twitterSource,
  crawlSource,
];

/** 固定源默认不装上：国内易超时 / 需密钥的项，按需从内置加回。 */
const DEFAULT_OFF = new Set([
  "v2ex",
  "reddit",
  "google-news",
  "github",
  "twitter",
]);

export function ensureSourceRows() {
  const db = getDb();
  const stmt = db.prepare(
    "INSERT OR IGNORE INTO source_status(source_id, enabled) VALUES(?, ?)",
  );
  for (const s of ALL_SOURCES) {
    stmt.run(s.id, DEFAULT_OFF.has(s.id) ? 0 : 1);
  }

  const pruned = db
    .prepare("SELECT value FROM settings WHERE key = ?")
    .get("disabled_unreachable_sources") as { value: string } | undefined;
  if (!pruned) {
    db.prepare(
      `UPDATE source_status
       SET enabled = 0, last_error = NULL, last_error_at = NULL
       WHERE source_id IN ('v2ex','reddit','google-news','github','twitter')
         AND last_ok_at IS NULL`,
    ).run();
    db.prepare(
      "INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    ).run("disabled_unreachable_sources", "1");
  }
  db.prepare(
    "UPDATE source_status SET enabled = 1 WHERE source_id IN ('rss','crawl')",
  ).run();
  seedDefaultRssOnce();
}

/** 扫描引擎，不在「固定来源」里单列；由 RSS / 网页订阅驱动。 */
const ENGINE_IDS = new Set(["rss", "crawl"]);

export function listFixedSourceMeta() {
  return listSourceMeta().filter((s) => !ENGINE_IDS.has(s.id));
}

export function removeFixedSource(sourceId: string) {
  if (ENGINE_IDS.has(sourceId)) return false;
  if (!ALL_SOURCES.some((s) => s.id === sourceId)) return false;
  getDb()
    .prepare(
      "UPDATE source_status SET enabled = 0, last_error = NULL, last_error_at = NULL WHERE source_id = ?",
    )
    .run(sourceId);
  return true;
}

export function addBackFixedSource(sourceId: string) {
  if (ENGINE_IDS.has(sourceId)) return false;
  const source = ALL_SOURCES.find((s) => s.id === sourceId);
  if (!source) return false;
  getDb()
    .prepare("UPDATE source_status SET enabled = 1 WHERE source_id = ?")
    .run(sourceId);
  return true;
}

function upsertDefaultRss(
  d: (typeof DEFAULT_RSS)[number],
  overwrite: boolean,
) {
  const db = getDb();
  const byKey = db
    .prepare("SELECT id FROM custom_feeds WHERE builtin_key = ?")
    .get(d.key) as { id: number } | undefined;
  if (byKey) {
    if (!overwrite) return;
    db.prepare(
      "UPDATE custom_feeds SET kind = 'rss', url = ?, label = ?, enabled = 1 WHERE id = ?",
    ).run(d.url, d.label, byKey.id);
    return;
  }
  const byUrl = db
    .prepare("SELECT id FROM custom_feeds WHERE url = ?")
    .get(d.url) as { id: number } | undefined;
  if (byUrl) {
    db.prepare(
      "UPDATE custom_feeds SET builtin_key = ?, kind = 'rss', label = ?, enabled = 1 WHERE id = ?",
    ).run(d.key, d.label, byUrl.id);
    return;
  }
  db.prepare(
    "INSERT INTO custom_feeds(kind, url, label, enabled, builtin_key) VALUES('rss', ?, ?, 1, ?)",
  ).run(d.url, d.label, d.key);
}

function seedDefaultRssOnce() {
  const db = getDb();
  const seeded = db
    .prepare("SELECT value FROM settings WHERE key = ?")
    .get("rss_defaults_seeded") as { value: string } | undefined;
  if (seeded) return;
  for (const d of DEFAULT_RSS) upsertDefaultRss(d, false);
  db.prepare(
    "INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run("rss_defaults_seeded", "1");
}

export function resetDefaultRss() {
  for (const d of DEFAULT_RSS) upsertDefaultRss(d, true);
}

export { firstMatchingKeyword, matchAnyKeyword } from "./match";

export function addBackDefaultRss(key: string) {
  const d = DEFAULT_RSS.find((item) => item.key === key);
  if (!d) return null;
  upsertDefaultRss(d, true);
  return d;
}

export function getSourceContext(): SourceContext {
  const rows = getDb()
    .prepare("SELECT kind, url FROM custom_feeds WHERE enabled = 1")
    .all() as { kind: string; url: string }[];
  return {
    customRssUrls: rows.filter((r) => r.kind === "rss").map((r) => r.url),
    crawlUrls: rows.filter((r) => r.kind === "crawl").map((r) => r.url),
  };
}

export function listSourceMeta() {
  ensureSourceRows();
  const status = getDb()
    .prepare("SELECT * FROM source_status")
    .all() as SourceStatusRow[];
  const map = new Map(status.map((s) => [s.source_id, s]));
  return ALL_SOURCES.map((s) => {
    const st = map.get(s.id);
    return {
      id: s.id,
      name: s.name,
      minIntervalMs: s.minIntervalMs,
      ready: s.ready(),
      enabled: (st?.enabled ?? 1) === 1,
      lastOkAt: st?.last_ok_at ?? null,
      lastError: st?.last_error ?? null,
      lastErrorAt: st?.last_error_at ?? null,
    };
  });
}

export function enabledSources(): Source[] {
  ensureSourceRows();
  const status = getDb()
    .prepare("SELECT source_id, enabled FROM source_status")
    .all() as { source_id: string; enabled: number }[];
  const enabled = new Set(
    status.filter((s) => s.enabled === 1).map((s) => s.source_id),
  );
  return ALL_SOURCES.filter((s) => enabled.has(s.id) && s.ready());
}

const lastHit = new Map<string, number>();

export async function searchAll(
  keywords: string[],
  since: Date,
): Promise<{ items: import("@/lib/types").RawItem[]; errors: { id: string; error: string }[] }> {
  const queries = keywords.map((k) => k.trim()).filter(Boolean);
  if (!queries.length) return { items: [], errors: [] };

  const sources = enabledSources();
  const ctx = getSourceContext();
  const now = Date.now();
  const runnable = sources.filter((s) => {
    const last = lastHit.get(s.id) ?? 0;
    return now - last >= s.minIntervalMs;
  });

  const settled = await Promise.allSettled(
    runnable.map(async (s) => {
      lastHit.set(s.id, Date.now());
      try {
        const items = await s.search(queries, since, ctx);
        getDb()
          .prepare(
            "UPDATE source_status SET last_ok_at = datetime('now'), last_error = NULL WHERE source_id = ?",
          )
          .run(s.id);
        return { id: s.id, items };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        getDb()
          .prepare(
            "UPDATE source_status SET last_error = ?, last_error_at = datetime('now') WHERE source_id = ?",
          )
          .run(msg.slice(0, 500), s.id);
        throw e;
      }
    }),
  );

  const items: import("@/lib/types").RawItem[] = [];
  const errors: { id: string; error: string }[] = [];
  settled.forEach((r, i) => {
    const id = runnable[i].id;
    if (r.status === "fulfilled") items.push(...r.value.items);
    else
      errors.push({
        id,
        error: r.reason instanceof Error ? r.reason.message : String(r.reason),
      });
  });
  return { items, errors };
}
