import {
  getOpenRouterApiKey,
  getOpenRouterModel,
  getOpenRouterReferer,
} from "@/lib/app-config";

export function openRouterReady() {
  return Boolean(getOpenRouterApiKey());
}

export function openRouterModel() {
  return getOpenRouterModel();
}

export async function chatJson<T>(args: {
  system: string;
  user: string;
  schemaName: string;
  schema: Record<string, unknown>;
}): Promise<T> {
  const key = getOpenRouterApiKey();
  if (!key) throw new Error("缺少 OpenRouter API Key");

  const referer = getOpenRouterReferer();
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(referer ? { "HTTP-Referer": referer } : {}),
      "X-OpenRouter-Title": "Xian Hot Monitor",
    },
    body: JSON.stringify({
      model: openRouterModel(),
      temperature: 0.2,
      messages: [
        { role: "system", content: args.system },
        { role: "user", content: args.user },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: args.schemaName,
          strict: true,
          schema: args.schema,
        },
      },
      provider: {
        require_parameters: true,
      },
    }),
    signal: AbortSignal.timeout(60_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`OpenRouter ${res.status}: ${body.slice(0, 400)}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenRouter 返回空内容");
  return JSON.parse(content) as T;
}
