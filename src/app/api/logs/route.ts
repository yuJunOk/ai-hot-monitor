import { NextResponse } from "next/server";
import { clearLogs, listLogs, type LogLevel } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const level = (searchParams.get("level") || "all") as LogLevel | "all";
  const scope = searchParams.get("scope") || "all";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(10, Number(searchParams.get("pageSize") || 50)));
  const { rows, total } = listLogs({
    level,
    scope,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  });
  return NextResponse.json({ rows, total, page, pageSize });
}

export async function DELETE() {
  clearLogs();
  return NextResponse.json({ ok: true });
}
