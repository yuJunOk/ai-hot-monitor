import { getDb, setSetting } from "@/lib/db";

/** 只读网页写入的 settings；无行则用默认值。 */
export function cfg(dbKey: string, fallback = ""): string {
  const row = getDb()
    .prepare("SELECT value FROM settings WHERE key = ?")
    .get(dbKey) as { value: string } | undefined;
  if (row) return row.value;
  return fallback;
}

export function setCfg(dbKey: string, value: string) {
  setSetting(dbKey, value);
}

export function clearCfg(dbKey: string) {
  setSetting(dbKey, "");
}

export function secretHint(value: string): string {
  if (!value) return "";
  if (value.length <= 4) return "••••";
  return `••••${value.slice(-4)}`;
}

const KEYS = {
  openRouterApiKey: "cfg.openrouter_api_key",
  openRouterModel: "cfg.openrouter_model",
  openRouterReferer: "cfg.openrouter_http_referer",
  twitterApiKey: "cfg.twitterapi_io_key",
  webhookUrl: "cfg.webhook_url",
  webhookKind: "cfg.webhook_kind",
  smtpHost: "cfg.smtp_host",
  smtpPort: "cfg.smtp_port",
  smtpSecure: "cfg.smtp_secure",
  smtpUser: "cfg.smtp_user",
  smtpPass: "cfg.smtp_pass",
  smtpFrom: "cfg.smtp_from",
  notifyEmailTo: "cfg.notify_email_to",
} as const;

const DEFAULT_MODEL = "baidu/ernie-5.5-flash-preview:free";

export function getOpenRouterApiKey() {
  return cfg(KEYS.openRouterApiKey);
}

export function getOpenRouterModel() {
  return cfg(KEYS.openRouterModel, DEFAULT_MODEL) || DEFAULT_MODEL;
}

export function getOpenRouterReferer() {
  return cfg(KEYS.openRouterReferer);
}

export function getTwitterApiKey() {
  return cfg(KEYS.twitterApiKey);
}

export function getWebhookUrl() {
  return cfg(KEYS.webhookUrl);
}

export function getWebhookKind() {
  return cfg(KEYS.webhookKind, "generic") || "generic";
}

export function getSmtpHost() {
  return cfg(KEYS.smtpHost);
}

export function getSmtpPort() {
  return cfg(KEYS.smtpPort, "587") || "587";
}

export function getSmtpSecure() {
  return cfg(KEYS.smtpSecure, "false") || "false";
}

export function getSmtpUser() {
  return cfg(KEYS.smtpUser);
}

export function getSmtpPass() {
  return cfg(KEYS.smtpPass);
}

export function getSmtpFrom() {
  return cfg(KEYS.smtpFrom);
}

export function getNotifyEmailTo() {
  return cfg(KEYS.notifyEmailTo);
}

export type AppConfigPublic = {
  openRouter: {
    ready: boolean;
    apiKeyHint: string;
    model: string;
    httpReferer: string;
  };
  twitter: {
    ready: boolean;
    apiKeyHint: string;
  };
  webhook: {
    ready: boolean;
    url: string;
    kind: string;
  };
  email: {
    ready: boolean;
    host: string;
    port: string;
    secure: string;
    user: string;
    passHint: string;
    from: string;
    to: string;
  };
};

export function getAppConfigPublic(): AppConfigPublic {
  const orKey = getOpenRouterApiKey();
  const twKey = getTwitterApiKey();
  const smtpPass = getSmtpPass();
  const host = getSmtpHost();
  const user = getSmtpUser();
  const to = getNotifyEmailTo();
  return {
    openRouter: {
      ready: Boolean(orKey),
      apiKeyHint: secretHint(orKey),
      model: getOpenRouterModel(),
      httpReferer: getOpenRouterReferer(),
    },
    twitter: {
      ready: Boolean(twKey),
      apiKeyHint: secretHint(twKey),
    },
    webhook: {
      ready: Boolean(getWebhookUrl()),
      url: getWebhookUrl(),
      kind: getWebhookKind(),
    },
    email: {
      ready: Boolean(host && user && smtpPass && to),
      host,
      port: getSmtpPort(),
      secure: getSmtpSecure(),
      user,
      passHint: secretHint(smtpPass),
      from: getSmtpFrom(),
      to,
    },
  };
}

export type AppConfigPatch = {
  openRouter?: {
    apiKey?: string;
    clearApiKey?: boolean;
    model?: string;
    httpReferer?: string;
  };
  twitter?: {
    apiKey?: string;
    clearApiKey?: boolean;
  };
  webhook?: {
    url?: string;
    clearUrl?: boolean;
    kind?: string;
  };
  email?: {
    host?: string;
    port?: string;
    secure?: string;
    user?: string;
    pass?: string;
    clearPass?: boolean;
    from?: string;
    to?: string;
  };
};

function applySecret(
  dbKey: string,
  value: string | undefined,
  clear: boolean | undefined,
) {
  if (clear) {
    clearCfg(dbKey);
    return;
  }
  if (typeof value === "string" && value.trim()) {
    setCfg(dbKey, value.trim());
  }
}

function applyPlain(dbKey: string, value: string | undefined) {
  if (typeof value !== "string") return;
  setCfg(dbKey, value.trim());
}

export function patchAppConfig(body: AppConfigPatch) {
  if (body.openRouter) {
    applySecret(
      KEYS.openRouterApiKey,
      body.openRouter.apiKey,
      body.openRouter.clearApiKey,
    );
    applyPlain(KEYS.openRouterModel, body.openRouter.model);
    applyPlain(KEYS.openRouterReferer, body.openRouter.httpReferer);
  }
  if (body.twitter) {
    applySecret(
      KEYS.twitterApiKey,
      body.twitter.apiKey,
      body.twitter.clearApiKey,
    );
  }
  if (body.webhook) {
    if (body.webhook.clearUrl) clearCfg(KEYS.webhookUrl);
    else applyPlain(KEYS.webhookUrl, body.webhook.url);
    if (typeof body.webhook.kind === "string") {
      const kind = body.webhook.kind.trim().toLowerCase() || "generic";
      setCfg(KEYS.webhookKind, kind);
    }
  }
  if (body.email) {
    applyPlain(KEYS.smtpHost, body.email.host);
    applyPlain(KEYS.smtpPort, body.email.port);
    applyPlain(KEYS.smtpSecure, body.email.secure);
    applyPlain(KEYS.smtpUser, body.email.user);
    applySecret(KEYS.smtpPass, body.email.pass, body.email.clearPass);
    applyPlain(KEYS.smtpFrom, body.email.from);
    applyPlain(KEYS.notifyEmailTo, body.email.to);
  }
}
