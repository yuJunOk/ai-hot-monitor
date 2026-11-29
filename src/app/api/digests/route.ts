import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { DigestRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = getDb()
    .prepare(
      `SELECT d.*, s.name AS scope_name
       FROM digests d
       LEFT JOIN scopes s ON s.id = d.scope_id
       ORDER BY d.created_at DESC LIMIT 20`,
    )
    .all() as (DigestRow & { scope_name?: string })[];
  return NextResponse.json({ digests: rows });
}
