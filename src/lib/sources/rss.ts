import Parser from "rss-parser";
import type { RawItem } from "@/lib/types";
import { matchAnyKeyword } from "./match";
import type { Source, SourceContext } from "./types";
import { UA } from "./types";

const parser = new Parser({
  timeout: 15000,
  headers: { "User-Agent": UA },
});

/** 默认 RSS。写入 custom_feeds 后由用户删改；重置时按 key 恢复。 */
export const DEFAULT_RSS: { key: string; label: string; url: string }[] = [
  { key: "jiqizhixin", label: "机器之心", url: "https://www.jiqizhixin.com/rss" },
  { key: "qbitai", label: "量子位", url: "https://www.qbitai.com/feed" },
  { key: "infoq", label: "InfoQ 中文", url: "https://www.infoq.cn/feed" },
  { key: "sspai", label: "少数派", url: "https://sspai.com/feed" },
  { key: "solidot", label: "Solidot", url: "https://www.solidot.org/index.rss" },
  { key: "openai", label: "OpenAI Blog", url: "https://openai.com/blog/rss.xml" },
  { key: "google-ai", label: "Google AI Blog", url: "https://blog.google/technology/ai/rss/" },
  { key: "huggingface", label: "Hugging Face Blog", url: "https://huggingface.co/blog/feed.xml" },
  { key: "github-blog", label: "GitHub Blog", url: "https://github.blog/feed/" },
  { key: "simonw", label: "Simon Willison", url: "https://simonwillison.net/atom/everything/" },
  { key: "marktechpost", label: "MarkTechPost", url: "https://www.marktechpost.com/feed/" },
  { key: "product-hunt", label: "Product Hunt", url: "https://www.producthunt.com/feed" },
];

async function parseOne(
  feedUrl: string,
  keywords: string[],
  since: Date,
  sourceTag: string,
): Promise<RawItem[]> {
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
        sourceId: sourceTag,
        externalId: item.guid || link || `${sourceTag}-${i}`,
        title,
        url: link,
        summary,
        publishedAt,
        author: item.creator || feed.title || null,
      };
    })
    .filter((x): x is RawItem => Boolean(x));
}

export const rssSource: Source = {
  id: "rss",
  name: "官方与媒体 RSS",
  minIntervalMs: 60_000,
  ready: () => true,
  async search(keywords, since, ctx: SourceContext): Promise<RawItem[]> {
    if (!keywords.length) return [];
    const feeds = ctx.customRssUrls;
    const settled = await Promise.allSettled(
      feeds.map((u) => parseOne(u, keywords, since, "rss")),
    );
    const out: RawItem[] = [];
    for (const r of settled) {
      if (r.status === "fulfilled") out.push(...r.value);
    }
    return out.slice(0, 60);
  },
};
