export type RawItem = {
  sourceId: string;
  externalId: string;
  title: string;
  url: string;
  summary: string;
  publishedAt: string | null;
  author?: string | null;
};

export type GateVerdict = {
  itemKey: string;
  relevant: boolean;
  credible: boolean;
  rejectReason: string;
  heat: number;
  why: string;
};

export type WatchRow = {
  id: number;
  keyword: string;
  enabled: number;
  interval_minutes: number;
  last_scanned_at: string | null;
  created_at: string;
};

export type ScopeRow = {
  id: number;
  name: string;
  enabled: number;
  interval_minutes: number;
  last_scanned_at: string | null;
  created_at: string;
};

export type ItemRow = {
  id: number;
  source_id: string;
  external_id: string;
  title: string;
  url: string;
  summary: string;
  published_at: string | null;
  author: string | null;
  watch_id: number | null;
  scope_id: number | null;
  status: "accepted" | "rejected" | "pending";
  heat: number;
  why: string;
  reject_reason: string;
  notified: number;
  created_at: string;
};

export type DigestRow = {
  id: number;
  scope_id: number;
  title: string;
  body: string;
  created_at: string;
};

export type SourceStatusRow = {
  source_id: string;
  enabled: number;
  last_ok_at: string | null;
  last_error: string | null;
  last_error_at: string | null;
};

export type CustomFeedRow = {
  id: number;
  kind: "rss" | "crawl";
  url: string;
  label: string;
  enabled: number;
  builtin_key: string | null;
  created_at: string;
};

export type SettingRow = {
  key: string;
  value: string;
};
