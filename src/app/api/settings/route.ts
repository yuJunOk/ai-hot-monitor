import { NextResponse } from "next/server";
import {
  getAppConfigPublic,
  patchAppConfig,
  type AppConfigPatch,
} from "@/lib/app-config";
import {
  digestIntervalMinutes,
  digestWindowHours,
  setDigestIntervalMinutes,
  setDigestWindowHours,
} from "@/lib/digest-settings";
import { sendTestNotification } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = getAppConfigPublic();
  return NextResponse.json({
    ...cfg,
    digest: {
      windowHours: digestWindowHours(),
      intervalMinutes: digestIntervalMinutes(),
    },
  });
}

export async function PATCH(req: Request) {
  const body = (await req.json()) as AppConfigPatch & {
    digestWindowHours?: number;
    digestIntervalMinutes?: number;
  };

  if (typeof body.digestWindowHours === "number") {
    setDigestWindowHours(body.digestWindowHours);
  }
  if (typeof body.digestIntervalMinutes === "number") {
    setDigestIntervalMinutes(body.digestIntervalMinutes);
  }

  patchAppConfig(body);

  return NextResponse.json({
    ...getAppConfigPublic(),
    digest: {
      windowHours: digestWindowHours(),
      intervalMinutes: digestIntervalMinutes(),
    },
  });
}

export async function POST(req: Request) {
  const body = (await req.json()) as { action?: string };
  if (body.action === "test-notify") {
    const result = await sendTestNotification();
    return NextResponse.json({ result });
  }
  return NextResponse.json({ error: "未知 action" }, { status: 400 });
}
