import type { RawItem } from "@/lib/types";

export type SourceContext = {
  customRssUrls: string[];
  crawlUrls: string[];
};

export interface Source {
  id: string;
  name: string;
  minIntervalMs: number;
  ready(): boolean;
  /** 一次传入全部关键词；源侧按 OR / 本地过滤处理。 */
  search(
    keywords: string[],
    since: Date,
    ctx: SourceContext,
  ): Promise<RawItem[]>;
}

export const UA =
  "XianHotMonitor/0.1 (+local; product-dev hotspot watcher)";
