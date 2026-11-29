import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = (await req.json()) as {
    enabled?: boolean;
    intervalMinutes?: number;
  };
  if (typeof body.enabled === "boolean") {
    getDb()
      .prepare("UPDATE watches SET enabled = ? WHERE id = ?")
      .run(body.enabled ? 1 : 0, Number(id));
  }
  if (body.intervalMinutes != null) {
    getDb()
      .prepare("UPDATE watches SET interval_minutes = ? WHERE id = ?")
      .run(Math.max(5, Number(body.intervalMinutes)), Number(id));
  }
  const watch = getDb()
    .prepare("SELECT * FROM watches WHERE id = ?")
    .get(Number(id));
  return NextResponse.json({ watch });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  getDb().prepare("DELETE FROM watches WHERE id = ?").run(Number(id));
  return NextResponse.json({ ok: true });
}
