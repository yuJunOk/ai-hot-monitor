import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { WatchRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = getDb()
    .prepare("SELECT * FROM watches ORDER BY id DESC")
    .all() as WatchRow[];
  return NextResponse.json({ watches: rows });
}

export async function POST(req: Request) {
  const body = (await req.json()) as {
    keyword?: string;
    intervalMinutes?: number;
  };
  const keyword = (body.keyword || "").trim();
  if (!keyword) {
    return NextResponse.json({ error: "keyword 必填" }, { status: 400 });
  }
  const interval = Math.max(5, Number(body.intervalMinutes) || 10);
  try {
    const info = getDb()
      .prepare(
        "INSERT INTO watches(keyword, interval_minutes) VALUES(?, ?)",
      )
      .run(keyword, interval);
    const watch = getDb()
      .prepare("SELECT * FROM watches WHERE id = ?")
      .get(Number(info.lastInsertRowid));
    return NextResponse.json({ watch });
  } catch {
    return NextResponse.json({ error: "关键词已存在" }, { status: 409 });
  }
}
