import Parser from "rss-parser";
import type { RawItem } from "@/lib/types";
import { apiOrQuery, matchAnyKeyword } from "./match";
import type { Source, SourceContext } from "./types";
import { UA } from "./types";

const parser = new Parser({
  timeout: 15000,
  headers: { "User-Agent": UA },
});

export const googleNewsSource: Source = {
  id: "google-news",
  name: "Google News",
  minIntervalMs: 30_000,
  ready: () => true,
  async search(keywords, since, _ctx: SourceContext): Promise<RawItem[]> {
    const query = apiOrQuery(keywords);
    if (!query) return [];
    const feedUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=zh-CN&gl=CN&ceid=CN:zh-Hans`;
    const feed = await parser.parseURL(feedUrl);
    const sinceMs = since.getTime();
    return (feed.items ?? [])
      .map((item, i): RawItem | null => {
        const link = item.link || item.guid || "";
        const title = item.title || "";
        if (!link || !title) return null;
        const summary = (item.contentSnippet || item.content || "").slice(0, 500);
        if (!matchAnyKeyword(`${title} ${summary}`, keywords)) return null;
        const publishedAt = item.isoDate || item.pubDate || null;
        if (publishedAt && new Date(publishedAt).getTime() < sinceMs) return null;
        return {
          sourceId: "google-news",
          externalId: item.guid || link || `gn-${i}`,
          title,
          url: link,
          summary,
          publishedAt,
          author: item.creator || null,
        };
      })
      .filter((x): x is RawItem => Boolean(x))
      .slice(0, 30);
  },
};
