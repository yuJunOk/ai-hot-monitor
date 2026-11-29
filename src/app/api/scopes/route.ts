import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { ScopeRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = getDb()
    .prepare("SELECT * FROM scopes ORDER BY id DESC")
    .all() as ScopeRow[];
  return NextResponse.json({ scopes: rows });
}

export async function POST(req: Request) {
  const body = (await req.json()) as {
    name?: string;
    intervalMinutes?: number;
  };
  const name = (body.name || "").trim();
  if (!name) {
    return NextResponse.json({ error: "name 必填" }, { status: 400 });
  }
  const interval = Math.max(30, Number(body.intervalMinutes) || 120);
  try {
    const info = getDb()
      .prepare("INSERT INTO scopes(name, interval_minutes) VALUES(?, ?)")
      .run(name, interval);
    const scope = getDb()
      .prepare("SELECT * FROM scopes WHERE id = ?")
      .get(Number(info.lastInsertRowid));
    return NextResponse.json({ scope });
  } catch {
    return NextResponse.json({ error: "范围已存在" }, { status: 409 });
  }
}
