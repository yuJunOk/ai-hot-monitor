import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { ItemRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || "accepted";
  const limit = Math.min(100, Number(searchParams.get("limit") || 40));
  const rows = getDb()
    .prepare(
      `SELECT * FROM items WHERE status = ? ORDER BY created_at DESC LIMIT ?`,
    )
    .all(status, limit) as ItemRow[];
  return NextResponse.json({ items: rows });
}
