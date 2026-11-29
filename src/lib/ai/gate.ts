import type { GateVerdict, RawItem } from "@/lib/types";
import { chatJson, openRouterReady } from "./openrouter";

const gateSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    results: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          itemKey: { type: "string" },
          relevant: { type: "boolean" },
          credible: { type: "boolean" },
          rejectReason: { type: "string" },
          heat: { type: "number" },
          why: { type: "string" },
        },
        required: [
          "itemKey",
          "relevant",
          "credible",
          "rejectReason",
          "heat",
          "why",
        ],
      },
    },
  },
  required: ["results"],
} as const;

function itemKey(item: RawItem) {
  return `${item.sourceId}::${item.externalId}`;
}

/** 无 OpenRouter 时的保守本地启发式，便于离线开发联调。 */
function heuristic(items: RawItem[], topic: string): GateVerdict[] {
  const parts = topic.toLowerCase().split(/\s+/).filter(Boolean);
  return items.map((it) => {
    const hay = `${it.title} ${it.summary}`.toLowerCase();
    const relevant = parts.some((p) => hay.includes(p));
    const spammy =
      /加微信|赚钱秘籍|刷单|博彩|代开发票|私聊领取/.test(hay);
    const credible = relevant && !spammy;
    return {
      itemKey: itemKey(it),
      relevant,
      credible,
      rejectReason: !relevant
        ? "与监控主题无关"
        : spammy
          ? "疑似营销/垃圾内容"
          : "",
      heat: credible ? 55 : 10,
      why: credible ? "本地启发式：标题摘要命中主题" : "未通过本地启发式",
    };
  });
}

export async function gateItems(
  topic: string,
  items: RawItem[],
): Promise<GateVerdict[]> {
  if (!items.length) return [];
  if (!openRouterReady()) return heuristic(items, topic);

  const payload = items.map((it) => ({
    itemKey: itemKey(it),
    source: it.sourceId,
    title: it.title,
    url: it.url,
    summary: it.summary.slice(0, 400),
    author: it.author,
    publishedAt: it.publishedAt,
  }));

  const system = `你是「先声」热点把关员。判断条目是否与监控主题真正相关，并识别假冒/标题党/旧闻翻炒/无来源谣言。
用户很关心：新出圈的 AI 工具、免费额度、限免模型、划算订阅、API 降价。这类「能白嫖/更划算」的真实产品活动应判定为 credible，不要当成营销软文拦掉。
仍应拦截：加微引流、刷单、无具体产品的鸡汤软文、明显旧闻翻炒。
通过标准：relevant=true 且 credible=true。
heat 为 0-100。rejectReason 在拦截时用中文简述，通过时为空字符串。why 用一句中文说明为何值得看或不值得。
必须对每个输入条目返回一条 results，itemKey 原样回传。`;

  const data = await chatJson<{ results: GateVerdict[] }>({
    system,
    user: JSON.stringify({ topic, items: payload }, null, 0),
    schemaName: "gate_result",
    schema: gateSchema as unknown as Record<string, unknown>,
  });

  return data.results ?? [];
}

const digestSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    title: { type: "string" },
    bullets: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          headline: { type: "string" },
          note: { type: "string" },
          url: { type: "string" },
        },
        required: ["headline", "note", "url"],
      },
    },
  },
  required: ["title", "bullets"],
} as const;

function digestStamp() {
  return new Date().toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/** 候选池：最热一批 + 最新一批，去重后交给 AI。 */
export function pickDigestCandidates(
  items: { title: string; url: string; why: string; heat: number; created_at?: string }[],
  limit = 16,
) {
  const byHeat = [...items].sort((a, b) => b.heat - a.heat).slice(0, 10);
  const byNew = [...items]
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""))
    .slice(0, 10);
  const map = new Map<string, (typeof items)[number]>();
  for (const it of [...byHeat, ...byNew]) {
    if (!map.has(it.url)) map.set(it.url, it);
  }
  return [...map.values()]
    .sort((a, b) => b.heat - a.heat || (b.created_at || "").localeCompare(a.created_at || ""))
    .slice(0, limit);
}

export async function makeDigest(
  items: { title: string; url: string; why: string; heat: number; created_at?: string }[],
  opts?: { windowHours?: number },
): Promise<{ title: string; body: string }> {
  const hours = opts?.windowHours ?? 24;
  const windowText =
    hours % 24 === 0
      ? hours === 24
        ? "近 1 天"
        : `近 ${hours / 24} 天`
      : `近 ${hours} 小时`;
  const stamp = digestStamp();
  const titleOk = `先声简报 · ${windowText}`;
  const titleEmpty = `先声简报 · 暂无`;

  if (!items.length) {
    return {
      title: titleEmpty,
      body: `${windowText}内还没有通过把关的热点，先去扫一轮关键词。`,
    };
  }

  const candidates = pickDigestCandidates(items);
  if (!openRouterReady()) {
    const picked = candidates.slice(0, 5);
    const body = [
      `生成于 ${stamp} · ${windowText} · 最热与最新`,
      "",
      ...picked.map(
        (it, i) =>
          `${i + 1}. ${it.title}\n   热度 ${it.heat}${it.why ? ` · ${it.why}` : ""}\n   ${it.url}`,
      ),
    ].join("\n");
    return { title: titleOk, body };
  }

  const data = await chatJson<{
    title: string;
    bullets: { headline: string; note: string; url: string }[];
  }>({
    system: `你是「先声」编辑。候选都来自「${windowText}」已通过把关的热点，并已按最热与最新取样。
请总结成一期中文简报，最多 5 条：
1) 先写最热、影响最大的；
2) 再补这一时间窗内值得看的最新动态；
3) 合并同一话题，禁止重复条目；
4) 每条：短标题 + 一句为什么值得看；url 必须来自候选，禁止编造。
title 固定「先声简报」。若无法整理：bullets 为空数组。`,
    user: JSON.stringify({
      window: windowText,
      generatedAt: stamp,
      candidates: candidates.map((it) => ({
        title: it.title,
        url: it.url,
        why: it.why,
        heat: it.heat,
        created_at: it.created_at ?? null,
      })),
    }),
    schemaName: "scope_digest",
    schema: digestSchema as unknown as Record<string, unknown>,
  });

  const bullets = (data.bullets ?? []).slice(0, 5);
  if (!bullets.length) {
    return {
      title: titleEmpty,
      body: `${windowText}内暂时整理不出简报，稍后再扫一轮试试。`,
    };
  }
  const body = [
    `生成于 ${stamp} · ${windowText} · 最热与最新`,
    "",
    ...bullets.map((b, i) => `${i + 1}. ${b.headline}\n   ${b.note}\n   ${b.url}`),
  ].join("\n");
  return { title: titleOk, body };
}
