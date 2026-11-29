import type { RawItem } from "@/lib/types";
import { matchAnyKeyword } from "./match";
import type { Source, SourceContext } from "./types";
import { UA } from "./types";

type V2Topic = {
  id: number;
  title: string;
  url: string;
  content?: string;
  content_rendered?: string;
  created?: number;
  member?: { username?: string };
};

export const v2exSource: Source = {
  id: "v2ex",
  name: "V2EX",
  minIntervalMs: 60_000,
  ready: () => true,
  async search(keywords, since, _ctx: SourceContext): Promise<RawItem[]> {
    if (!keywords.length) return [];
    const res = await fetch("https://www.v2ex.com/api/topics/hot.json", {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`V2EX ${res.status}`);
    const topics = (await res.json()) as V2Topic[];
    const sinceMs = since.getTime();
    return (topics ?? [])
      .map((t): RawItem | null => {
        const summary = (t.content || t.content_rendered || "").slice(0, 500);
        if (!matchAnyKeyword(`${t.title} ${summary}`, keywords)) return null;
        const publishedAt = t.created
          ? new Date(t.created * 1000).toISOString()
          : null;
        if (publishedAt && new Date(publishedAt).getTime() < sinceMs) return null;
        return {
          sourceId: "v2ex",
          externalId: String(t.id),
          title: t.title,
          url: t.url,
          summary,
          publishedAt,
          author: t.member?.username ?? null,
        };
      })
      .filter((x): x is RawItem => Boolean(x));
  },
};
