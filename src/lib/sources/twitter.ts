import { getTwitterApiKey } from "@/lib/app-config";
import type { RawItem } from "@/lib/types";
import { apiOrQuery, matchAnyKeyword } from "./match";
import type { Source, SourceContext } from "./types";

type Tweet = {
  id: string;
  url?: string;
  text?: string;
  createdAt?: string;
  author?: { userName?: string; name?: string };
};

/**
 * twitterapi.io advanced_search — 字段以 docs/接口对照.md 为准。
 * 时间窗用 since_time / until_time（Unix 秒）写进 query。
 */
export const twitterSource: Source = {
  id: "twitter",
  name: "Twitter / X",
  minIntervalMs: 30_000,
  ready: () => Boolean(getTwitterApiKey()),
  async search(keywords, since, _ctx: SourceContext): Promise<RawItem[]> {
    const key = getTwitterApiKey();
    if (!key) return [];
    const base = apiOrQuery(keywords, 400);
    if (!base) return [];

    const sinceSec = Math.floor(since.getTime() / 1000);
    const untilSec = Math.floor(Date.now() / 1000);
    const q = `(${base}) since_time:${sinceSec} until_time:${untilSec}`.slice(
      0,
      512,
    );

    const url = new URL(
      "https://api.twitterapi.io/twitter/tweet/advanced_search",
    );
    url.searchParams.set("query", q);
    url.searchParams.set("queryType", "Latest");
    url.searchParams.set("cursor", "");

    const res = await fetch(url, {
      headers: { "X-API-Key": key },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Twitter ${res.status} ${body.slice(0, 200)}`);
    }
    const data = (await res.json()) as { tweets?: Tweet[] };
    return (data.tweets ?? [])
      .map((t): RawItem | null => {
        const text = t.text || "";
        if (!matchAnyKeyword(text, keywords)) return null;
        return {
          sourceId: "twitter",
          externalId: t.id,
          title: text.slice(0, 120) || `tweet-${t.id}`,
          url: t.url || `https://x.com/i/status/${t.id}`,
          summary: text.slice(0, 500),
          publishedAt: t.createdAt ?? null,
          author: t.author?.userName || t.author?.name || null,
        };
      })
      .filter((x): x is RawItem => Boolean(x));
  },
};
