import * as cheerio from "cheerio";
import { createHash } from "node:crypto";
import type { RawItem } from "@/lib/types";
import { matchAnyKeyword } from "./match";
import type { Source, SourceContext } from "./types";
import { UA } from "./types";

async function fetchPage(url: string): Promise<RawItem | null> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`crawl ${res.status} ${url}`);
  const buf = await res.arrayBuffer();
  if (buf.byteLength > 1_500_000) throw new Error(`crawl too large ${url}`);
  const html = new TextDecoder("utf-8", { fatal: false }).decode(buf);
  const $ = cheerio.load(html);
  $("script,style,noscript").remove();
  const title =
    $("title").first().text().trim() ||
    $("h1").first().text().trim() ||
    url;
  const summary = $("body").text().replace(/\s+/g, " ").trim().slice(0, 500);
  const hash = createHash("sha1").update(summary).digest("hex").slice(0, 16);
  return {
    sourceId: "crawl",
    externalId: `${hash}:${url}`,
    title,
    url,
    summary,
    publishedAt: null,
    author: null,
  };
}

export const crawlSource: Source = {
  id: "crawl",
  name: "页面爬取",
  minIntervalMs: 15 * 60_000,
  ready: () => true,
  async search(keywords, _since, ctx: SourceContext): Promise<RawItem[]> {
    if (!ctx.crawlUrls.length || !keywords.length) return [];
    const settled = await Promise.allSettled(
      ctx.crawlUrls.map((u) => fetchPage(u)),
    );
    const out: RawItem[] = [];
    for (const r of settled) {
      if (r.status !== "fulfilled" || !r.value) continue;
      const item = r.value;
      if (matchAnyKeyword(`${item.title} ${item.summary}`, keywords)) {
        out.push(item);
      }
    }
    return out;
  },
};
