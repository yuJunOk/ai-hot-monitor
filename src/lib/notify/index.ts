import nodemailer from "nodemailer";
import {
  getNotifyEmailTo,
  getSmtpFrom,
  getSmtpHost,
  getSmtpPass,
  getSmtpPort,
  getSmtpSecure,
  getSmtpUser,
  getWebhookKind,
  getWebhookUrl,
} from "@/lib/app-config";
import { getDb } from "@/lib/db";
import type { ItemRow } from "@/lib/types";

function logNotif(itemId: number | null, channel: string, ok: boolean, detail: string) {
  getDb()
    .prepare(
      "INSERT INTO notifications(item_id, channel, ok, detail) VALUES(?, ?, ?, ?)",
    )
    .run(itemId, channel, ok ? 1 : 0, detail.slice(0, 500));
}

export function webhookReady() {
  return Boolean(getWebhookUrl());
}

export function emailReady() {
  return Boolean(
    getSmtpHost() && getSmtpUser() && getSmtpPass() && getNotifyEmailTo(),
  );
}

function formatItem(item: Pick<ItemRow, "title" | "url" | "why" | "heat" | "source_id">) {
  return `【先声】${item.title}\n热度 ${item.heat} · 来源 ${item.source_id}\n${item.why}\n${item.url}`;
}

async function sendWebhook(text: string) {
  const url = getWebhookUrl();
  if (!url) return { ok: false, detail: "未配置 Webhook URL" };
  const kind = getWebhookKind().toLowerCase();
  let body: unknown;
  if (kind === "feishu") {
    body = { msg_type: "text", content: { text } };
  } else if (kind === "dingtalk") {
    body = { msgtype: "text", text: { content: text } };
  } else {
    body = { text, source: "xian" };
  }
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    return { ok: false, detail: `webhook ${res.status}` };
  }
  return { ok: true, detail: "ok" };
}

async function sendEmail(subject: string, text: string) {
  if (!emailReady()) return { ok: false, detail: "SMTP 未就绪" };
  const port = Number(getSmtpPort() || 587);
  const secure = getSmtpSecure() === "true" || port === 465;
  const transporter = nodemailer.createTransport({
    host: getSmtpHost(),
    port,
    secure,
    auth: {
      user: getSmtpUser(),
      pass: getSmtpPass(),
    },
  });
  await transporter.sendMail({
    from: getSmtpFrom() || getSmtpUser(),
    to: getNotifyEmailTo(),
    subject,
    text,
  });
  return { ok: true, detail: "ok" };
}

export async function notifyHit(item: ItemRow) {
  const text = formatItem(item);
  const results: { channel: string; ok: boolean; detail: string }[] = [];

  try {
    const r = await sendWebhook(text);
    results.push({ channel: "webhook", ...r });
    logNotif(item.id, "webhook", r.ok, r.detail);
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    results.push({ channel: "webhook", ok: false, detail });
    logNotif(item.id, "webhook", false, detail);
  }

  try {
    const r = await sendEmail(`先声 · ${item.title}`.slice(0, 80), text);
    results.push({ channel: "email", ...r });
    logNotif(item.id, "email", r.ok, r.detail);
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    results.push({ channel: "email", ok: false, detail });
    logNotif(item.id, "email", false, detail);
  }

  // 浏览器通知由前端轮询 accepted 且未读的条目触发；此处记一条 page 渠道占位
  logNotif(item.id, "page", true, "queued");
  results.push({ channel: "page", ok: true, detail: "queued" });
  return results;
}

export async function sendTestNotification() {
  const text = `【先声】测试通知 ${new Date().toLocaleString("zh-CN")}`;
  const out: Record<string, { ok: boolean; detail: string }> = {};
  try {
    out.webhook = await sendWebhook(text);
  } catch (e) {
    out.webhook = {
      ok: false,
      detail: e instanceof Error ? e.message : String(e),
    };
  }
  try {
    out.email = await sendEmail("先声 · 测试通知", text);
  } catch (e) {
    out.email = {
      ok: false,
      detail: e instanceof Error ? e.message : String(e),
    };
  }
  return out;
}
