import type { RawItem } from "@/lib/types";
import { apiOrQuery, matchAnyKeyword } from "./match";
import type { Source, SourceContext } from "./types";
import { UA } from "./types";

type RedditChild = {
  data: {
    id: string;
    title: string;
    url: string;
    permalink: string;
    selftext?: string;
    author?: string;
    created_utc?: number;
  };
};

export const redditSource: Source = {
  id: "reddit",
  name: "Reddit",
  minIntervalMs: 60_000,
  ready: () => true,
  async search(keywords, since, _ctx: SourceContext): Promise<RawItem[]> {
    const query = apiOrQuery(keywords);
    if (!query) return [];
    const url = new URL("https://www.reddit.com/search.json");
    url.searchParams.set("q", query);
    url.searchParams.set("sort", "new");
    url.searchParams.set("limit", "25");
    url.searchParams.set("t", "week");
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Reddit ${res.status}`);
    const data = (await res.json()) as { data?: { children?: RedditChild[] } };
    const sinceMs = since.getTime();
    return (data.data?.children ?? [])
      .map((c): RawItem | null => {
        const d = c.data;
        if (!d?.id || !d.title) return null;
        const publishedAt = d.created_utc
          ? new Date(d.created_utc * 1000).toISOString()
          : null;
        if (publishedAt && new Date(publishedAt).getTime() < sinceMs) return null;
        const summary = (d.selftext || "").slice(0, 500);
        if (!matchAnyKeyword(`${d.title} ${summary}`, keywords)) return null;
        const link = d.url?.startsWith("http")
          ? d.url
          : `https://www.reddit.com${d.permalink}`;
        return {
          sourceId: "reddit",
          externalId: d.id,
          title: d.title,
          url: link,
          summary,
          publishedAt,
          author: d.author ?? null,
        };
      })
      .filter((x): x is RawItem => Boolean(x));
  },
};
