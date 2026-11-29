import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  addBackDefaultRss,
  addBackFixedSource,
  ensureSourceRows,
  listSourceMeta,
  removeFixedSource,
  resetDefaultRss,
} from "@/lib/sources";
import type { CustomFeedRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  ensureSourceRows();
  const feeds = getDb()
    .prepare("SELECT * FROM custom_feeds ORDER BY id DESC")
    .all() as CustomFeedRow[];
  return NextResponse.json({ sources: listSourceMeta(), feeds });
}

export async function PATCH(req: Request) {
  const body = (await req.json()) as {
    feedId?: number;
    enabled?: boolean;
    url?: string;
    label?: string;
  };
  ensureSourceRows();

  if (!body.feedId) {
    return NextResponse.json({ error: "参数无效" }, { status: 400 });
  }

  const id = Number(body.feedId);
  const current = getDb()
    .prepare("SELECT * FROM custom_feeds WHERE id = ?")
    .get(id) as CustomFeedRow | undefined;
  if (!current) {
    return NextResponse.json({ error: "订阅不存在" }, { status: 404 });
  }
  const url = (body.url ?? current.url).trim();
  if (!/^https?:\/\//i.test(url)) {
    return NextResponse.json({ error: "需要合法 http(s) URL" }, { status: 400 });
  }
  const label = (body.label ?? current.label).trim();
  const enabled =
    typeof body.enabled === "boolean" ? (body.enabled ? 1 : 0) : current.enabled;
  try {
    getDb()
      .prepare(
        "UPDATE custom_feeds SET url = ?, label = ?, enabled = ? WHERE id = ?",
      )
      .run(url, label, enabled, id);
  } catch {
    return NextResponse.json({ error: "URL 已存在" }, { status: 409 });
  }
  const feed = getDb()
    .prepare("SELECT * FROM custom_feeds WHERE id = ?")
    .get(id);
  return NextResponse.json({ feed });
}

export async function POST(req: Request) {
  const body = (await req.json()) as {
    action?: "reset-rss" | "add-source";
    sourceId?: string;
    builtinKey?: string;
    kind?: "rss" | "crawl";
    url?: string;
    label?: string;
  };
  ensureSourceRows();
  if (body.action === "reset-rss") {
    resetDefaultRss();
    return NextResponse.json({ ok: true });
  }
  if (body.action === "add-source") {
    const sourceId = (body.sourceId || "").trim();
    if (!addBackFixedSource(sourceId)) {
      return NextResponse.json({ error: "没有这条内置固定源" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, sources: listSourceMeta() });
  }
  if (body.builtinKey) {
    const added = addBackDefaultRss(body.builtinKey);
    if (!added) {
      return NextResponse.json({ error: "没有这条默认订阅" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }
  const kind = body.kind;
  const url = (body.url || "").trim();
  if (!kind || !url || !/^https?:\/\//i.test(url)) {
    return NextResponse.json({ error: "需要合法 http(s) URL" }, { status: 400 });
  }
  try {
    const info = getDb()
      .prepare(
        "INSERT INTO custom_feeds(kind, url, label, enabled) VALUES(?, ?, ?, 1)",
      )
      .run(kind, url, (body.label || "").trim());
    const feed = getDb()
      .prepare("SELECT * FROM custom_feeds WHERE id = ?")
      .get(Number(info.lastInsertRowid));
    return NextResponse.json({ feed });
  } catch {
    return NextResponse.json({ error: "URL 已存在" }, { status: 409 });
  }
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url);
  const sourceId = searchParams.get("sourceId");
  if (sourceId) {
    ensureSourceRows();
    if (!removeFixedSource(sourceId)) {
      return NextResponse.json({ error: "不能删除这条来源" }, { status: 400 });
    }
    return NextResponse.json({ ok: true, sources: listSourceMeta() });
  }
  const id = Number(searchParams.get("id"));
  if (!id) return NextResponse.json({ error: "id 必填" }, { status: 400 });
  getDb().prepare("DELETE FROM custom_feeds WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
