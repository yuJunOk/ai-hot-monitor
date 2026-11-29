import type { RawItem } from "@/lib/types";
import { apiOrQuery, matchAnyKeyword } from "./match";
import type { Source, SourceContext } from "./types";
import { UA } from "./types";

type HnHit = {
  objectID: string;
  title?: string;
  story_title?: string;
  url?: string;
  story_url?: string;
  author?: string;
  created_at?: string;
  story_text?: string;
  comment_text?: string;
};

export const hnSource: Source = {
  id: "hn",
  name: "Hacker News",
  minIntervalMs: 10_000,
  ready: () => true,
  async search(keywords, since, _ctx: SourceContext): Promise<RawItem[]> {
    const query = apiOrQuery(keywords);
    if (!query) return [];
    const url = new URL("https://hn.algolia.com/api/v1/search_by_date");
    url.searchParams.set("query", query);
    url.searchParams.set("tags", "story");
    url.searchParams.set("hitsPerPage", "30");
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`HN ${res.status}`);
    const data = (await res.json()) as { hits: HnHit[] };
    const sinceMs = since.getTime();
    return (data.hits ?? [])
      .map((h): RawItem | null => {
        const title = h.title || h.story_title || "";
        const link =
          h.url ||
          h.story_url ||
          `https://news.ycombinator.com/item?id=${h.objectID}`;
        if (!title) return null;
        const summary = (h.story_text || h.comment_text || "").slice(0, 500);
        if (!matchAnyKeyword(`${title} ${summary}`, keywords)) return null;
        const publishedAt = h.created_at ?? null;
        if (publishedAt && new Date(publishedAt).getTime() < sinceMs) return null;
        return {
          sourceId: "hn",
          externalId: h.objectID,
          title,
          url: link,
          summary,
          publishedAt,
          author: h.author ?? null,
        };
      })
      .filter((x): x is RawItem => Boolean(x));
  },
};
