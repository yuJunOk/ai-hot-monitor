import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const globalForDb = globalThis as unknown as {
  __xianDb?: DatabaseSync;
  __xianFeedCol?: boolean;
  __xianRunLogs?: boolean;
};

function dbPath() {
  const dir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, "xian.sqlite");
}

function migrate(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS watches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      keyword TEXT NOT NULL UNIQUE,
      enabled INTEGER NOT NULL DEFAULT 1,
      interval_minutes INTEGER NOT NULL DEFAULT 10,
      last_scanned_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS scopes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      enabled INTEGER NOT NULL DEFAULT 1,
      interval_minutes INTEGER NOT NULL DEFAULT 120,
      last_scanned_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id TEXT NOT NULL,
      external_id TEXT NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      published_at TEXT,
      author TEXT,
      watch_id INTEGER,
      scope_id INTEGER,
      status TEXT NOT NULL DEFAULT 'pending',
      heat INTEGER NOT NULL DEFAULT 0,
      why TEXT NOT NULL DEFAULT '',
      reject_reason TEXT NOT NULL DEFAULT '',
      notified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(source_id, external_id)
    );
    CREATE INDEX IF NOT EXISTS idx_items_status_created ON items(status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_items_url ON items(url);
    CREATE TABLE IF NOT EXISTS digests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scope_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS source_status (
      source_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 1,
      last_ok_at TEXT,
      last_error TEXT,
      last_error_at TEXT
    );
    CREATE TABLE IF NOT EXISTS custom_feeds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL CHECK(kind IN ('rss','crawl')),
      url TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      builtin_key TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER,
      channel TEXT NOT NULL,
      ok INTEGER NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS run_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level TEXT NOT NULL CHECK(level IN ('info','warn','error')),
      scope TEXT NOT NULL DEFAULT 'system',
      event TEXT NOT NULL,
      message TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_run_logs_created ON run_logs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_run_logs_level ON run_logs(level, created_at DESC);
  `);
  const cols = db.prepare("PRAGMA table_info(custom_feeds)").all() as {
    name: string;
  }[];
  if (!cols.some((c) => c.name === "builtin_key")) {
    db.exec("ALTER TABLE custom_feeds ADD COLUMN builtin_key TEXT");
  }
  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_feeds_builtin ON custom_feeds(builtin_key) WHERE builtin_key IS NOT NULL",
  );
}

function ensureFeedColumn(db: DatabaseSync) {
  if (globalForDb.__xianFeedCol) return;
  const cols = db.prepare("PRAGMA table_info(custom_feeds)").all() as {
    name: string;
  }[];
  if (!cols.some((c) => c.name === "builtin_key")) {
    db.exec("ALTER TABLE custom_feeds ADD COLUMN builtin_key TEXT");
  }
  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_feeds_builtin ON custom_feeds(builtin_key) WHERE builtin_key IS NOT NULL",
  );
  globalForDb.__xianFeedCol = true;
}

function ensureRunLogs(db: DatabaseSync) {
  if (globalForDb.__xianRunLogs) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS run_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level TEXT NOT NULL CHECK(level IN ('info','warn','error')),
      scope TEXT NOT NULL DEFAULT 'system',
      event TEXT NOT NULL,
      message TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_run_logs_created ON run_logs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_run_logs_level ON run_logs(level, created_at DESC);
  `);
  globalForDb.__xianRunLogs = true;
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__xianDb) {
    const db = new DatabaseSync(dbPath());
    migrate(db);
    globalForDb.__xianDb = db;
  }
  ensureFeedColumn(globalForDb.__xianDb);
  ensureRunLogs(globalForDb.__xianDb);
  return globalForDb.__xianDb;
}

export function setting(key: string, fallback = ""): string {
  const row = getDb()
    .prepare("SELECT value FROM settings WHERE key = ?")
    .get(key) as { value: string } | undefined;
  return row?.value ?? fallback;
}

export function setSetting(key: string, value: string) {
  getDb()
    .prepare(
      "INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    )
    .run(key, value);
}
