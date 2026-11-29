import { NextResponse } from "next/server";
import { runDueScans } from "@/lib/scanner";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    force?: boolean;
  };
  const result = await runDueScans(Boolean(body.force));
  return NextResponse.json(result);
}
