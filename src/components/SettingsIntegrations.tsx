"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AppConfigPublic } from "@/lib/app-config";

type Props = { initial: AppConfigPublic };

export function SettingsIntegrations({ initial }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<Record<string, string>>({});

  const [orKey, setOrKey] = useState("");
  const [orModel, setOrModel] = useState(initial.openRouter.model);
  const [orReferer, setOrReferer] = useState(initial.openRouter.httpReferer);

  const [twKey, setTwKey] = useState("");

  const [whUrl, setWhUrl] = useState(initial.webhook.url);
  const [whKind, setWhKind] = useState(initial.webhook.kind);

  const [smtpHost, setSmtpHost] = useState(initial.email.host);
  const [smtpPort, setSmtpPort] = useState(initial.email.port);
  const [smtpSecure, setSmtpSecure] = useState(initial.email.secure);
  const [smtpUser, setSmtpUser] = useState(initial.email.user);
  const [smtpPass, setSmtpPass] = useState("");
  const [smtpFrom, setSmtpFrom] = useState(initial.email.from);
  const [emailTo, setEmailTo] = useState(initial.email.to);

  async function patch(section: string, body: Record<string, unknown>) {
    setBusy(section);
    setMsg((m) => ({ ...m, [section]: "" }));
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "保存失败");
      setMsg((m) => ({ ...m, [section]: "已保存" }));
      router.refresh();
    } catch (e) {
      setMsg((m) => ({
        ...m,
        [section]: e instanceof Error ? e.message : "保存失败",
      }));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-6 space-y-6">
      <section className="panel p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[0.9375rem] font-medium">OpenRouter</h3>
            {initial.openRouter.ready ? (
              <p className="mt-0.5 text-[0.75rem] text-ink-faint">
                Key {initial.openRouter.apiKeyHint}
              </p>
            ) : null}
          </div>
          <StatusTag ready={initial.openRouter.ready} />
        </div>
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            void patch("openRouter", {
              openRouter: {
                ...(orKey.trim() ? { apiKey: orKey.trim() } : {}),
                model: orModel,
                httpReferer: orReferer,
              },
            }).then(() => setOrKey(""));
          }}
        >
          <label className="field sm:col-span-2">
            <span className="field-label">API Key</span>
            <input
              type="password"
              value={orKey}
              onChange={(e) => setOrKey(e.target.value)}
              className="input wire"
              placeholder={initial.openRouter.ready ? "留空不改" : ""}
              autoComplete="off"
            />
          </label>
          <label className="field">
            <span className="field-label">模型</span>
            <input
              value={orModel}
              onChange={(e) => setOrModel(e.target.value)}
              className="input"
              placeholder="baidu/ernie-5.5-flash-preview:free"
            />
          </label>
          <label className="field">
            <span className="field-label">HTTP Referer</span>
            <input
              value={orReferer}
              onChange={(e) => setOrReferer(e.target.value)}
              className="input wire"
              placeholder="http://localhost:3000"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy === "openRouter"}
            >
              {busy === "openRouter" ? "保存中…" : "保存"}
            </button>
            {initial.openRouter.ready ? (
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy === "openRouter"}
                onClick={() =>
                  void patch("openRouter", {
                    openRouter: { clearApiKey: true },
                  }).then(() => setOrKey(""))
                }
              >
                清除 Key
              </button>
            ) : null}
            {msg.openRouter ? (
              <span className="text-[0.75rem] text-ink-soft">{msg.openRouter}</span>
            ) : null}
          </div>
        </form>
      </section>

      <section className="panel p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[0.9375rem] font-medium">Twitter / X</h3>
            {initial.twitter.ready ? (
              <p className="mt-0.5 text-[0.75rem] text-ink-faint">
                Key {initial.twitter.apiKeyHint}
              </p>
            ) : null}
          </div>
          <StatusTag ready={initial.twitter.ready} />
        </div>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!twKey.trim()) return;
            void patch("twitter", {
              twitter: { apiKey: twKey.trim() },
            }).then(() => setTwKey(""));
          }}
        >
          <label className="field">
            <span className="field-label">API Key</span>
            <input
              type="password"
              value={twKey}
              onChange={(e) => setTwKey(e.target.value)}
              className="input wire"
              placeholder={initial.twitter.ready ? "留空不改" : ""}
              autoComplete="off"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy === "twitter" || !twKey.trim()}
            >
              {busy === "twitter" ? "保存中…" : "保存"}
            </button>
            {initial.twitter.ready ? (
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy === "twitter"}
                onClick={() =>
                  void patch("twitter", {
                    twitter: { clearApiKey: true },
                  }).then(() => setTwKey(""))
                }
              >
                清除 Key
              </button>
            ) : null}
            {msg.twitter ? (
              <span className="text-[0.75rem] text-ink-soft">{msg.twitter}</span>
            ) : null}
          </div>
        </form>
      </section>

      <section className="panel p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[0.9375rem] font-medium">Webhook</h3>
          </div>
          <StatusTag ready={initial.webhook.ready} />
        </div>
        <form
          className="grid gap-3 sm:grid-cols-[1fr_10rem]"
          onSubmit={(e) => {
            e.preventDefault();
            void patch("webhook", {
              webhook: { url: whUrl, kind: whKind },
            });
          }}
        >
          <label className="field">
            <span className="field-label">Webhook URL</span>
            <input
              value={whUrl}
              onChange={(e) => setWhUrl(e.target.value)}
              className="input wire"
              placeholder="https://…"
            />
          </label>
          <label className="field">
            <span className="field-label">类型</span>
            <select
              value={whKind}
              onChange={(e) => setWhKind(e.target.value)}
              className="input"
            >
              <option value="generic">generic</option>
              <option value="feishu">feishu</option>
              <option value="dingtalk">dingtalk</option>
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy === "webhook"}
            >
              {busy === "webhook" ? "保存中…" : "保存"}
            </button>
            {initial.webhook.ready ? (
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy === "webhook"}
                onClick={() => {
                  setWhUrl("");
                  void patch("webhook", { webhook: { clearUrl: true } });
                }}
              >
                清除 URL
              </button>
            ) : null}
            {msg.webhook ? (
              <span className="text-[0.75rem] text-ink-soft">{msg.webhook}</span>
            ) : null}
          </div>
        </form>
      </section>

      <section className="panel p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[0.9375rem] font-medium">邮件</h3>
            {initial.email.passHint ? (
              <p className="mt-0.5 text-[0.75rem] text-ink-faint">
                密码 {initial.email.passHint}
              </p>
            ) : null}
          </div>
          <StatusTag ready={initial.email.ready} />
        </div>
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            void patch("email", {
              email: {
                host: smtpHost,
                port: smtpPort,
                secure: smtpSecure,
                user: smtpUser,
                ...(smtpPass.trim() ? { pass: smtpPass.trim() } : {}),
                from: smtpFrom,
                to: emailTo,
              },
            }).then(() => setSmtpPass(""));
          }}
        >
          <label className="field">
            <span className="field-label">SMTP Host</span>
            <input
              value={smtpHost}
              onChange={(e) => setSmtpHost(e.target.value)}
              className="input wire"
              placeholder="smtp.example.com"
            />
          </label>
          <label className="field">
            <span className="field-label">端口</span>
            <input
              value={smtpPort}
              onChange={(e) => setSmtpPort(e.target.value)}
              className="input num"
              placeholder="587"
            />
          </label>
          <label className="field">
            <span className="field-label">加密</span>
            <select
              value={smtpSecure}
              onChange={(e) => setSmtpSecure(e.target.value)}
              className="input"
            >
              <option value="false">STARTTLS / 否（587）</option>
              <option value="true">SSL（465）</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">SMTP 用户</span>
            <input
              value={smtpUser}
              onChange={(e) => setSmtpUser(e.target.value)}
              className="input"
              autoComplete="off"
            />
          </label>
          <label className="field">
            <span className="field-label">SMTP 密码</span>
            <input
              type="password"
              value={smtpPass}
              onChange={(e) => setSmtpPass(e.target.value)}
              className="input"
              placeholder={initial.email.passHint ? "留空不改" : ""}
              autoComplete="new-password"
            />
          </label>
          <label className="field">
            <span className="field-label">发件人 From</span>
            <input
              value={smtpFrom}
              onChange={(e) => setSmtpFrom(e.target.value)}
              className="input"
              placeholder="可选"
            />
          </label>
          <label className="field sm:col-span-2">
            <span className="field-label">收件邮箱</span>
            <input
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              className="input"
              placeholder="you@example.com"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy === "email"}
            >
              {busy === "email" ? "保存中…" : "保存"}
            </button>
            {initial.email.passHint ? (
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy === "email"}
                onClick={() =>
                  void patch("email", {
                    email: { clearPass: true },
                  }).then(() => setSmtpPass(""))
                }
              >
                清除密码
              </button>
            ) : null}
            {msg.email ? (
              <span className="text-[0.75rem] text-ink-soft">{msg.email}</span>
            ) : null}
          </div>
        </form>
      </section>
    </div>
  );
}

function StatusTag({ ready }: { ready: boolean }) {
  return (
    <span className={`tag shrink-0 ${ready ? "tag-live" : "tag-alert"}`}>
      {ready ? "已配置" : "未配置"}
    </span>
  );
}
