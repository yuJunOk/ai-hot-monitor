import type { RawItem } from "@/lib/types";
import { apiOrQuery, matchAnyKeyword } from "./match";
import type { Source, SourceContext } from "./types";
import { UA } from "./types";

type GhRepo = {
  id: number;
  full_name: string;
  html_url: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  owner?: { login?: string };
};

export const githubSource: Source = {
  id: "github",
  name: "GitHub",
  minIntervalMs: 16_000,
  ready: () => true,
  async search(keywords, since, _ctx: SourceContext): Promise<RawItem[]> {
    const base = apiOrQuery(keywords, 200);
    if (!base) return [];
    const q = `${base} created:>${since.toISOString().slice(0, 10)}`;
    const url = new URL("https://api.github.com/search/repositories");
    url.searchParams.set("q", q);
    url.searchParams.set("sort", "updated");
    url.searchParams.set("order", "desc");
    url.searchParams.set("per_page", "20");
    const res = await fetch(url, {
      headers: {
        "User-Agent": UA,
        Accept: "application/vnd.github+json",
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`GitHub ${res.status}`);
    const data = (await res.json()) as { items: GhRepo[] };
    return (data.items ?? [])
      .map((r): RawItem | null => {
        const title = r.full_name;
        const summary = (r.description || "").slice(0, 500);
        if (!matchAnyKeyword(`${title} ${summary}`, keywords)) return null;
        return {
          sourceId: "github",
          externalId: String(r.id),
          title,
          url: r.html_url,
          summary,
          publishedAt: r.created_at,
          author: r.owner?.login ?? null,
        };
      })
      .filter((x): x is RawItem => Boolean(x));
  },
};
