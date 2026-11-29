/** 命中任一关键词即可（IN 语义）。多词短语要求全部命中。 */
export function matchAnyKeyword(text: string, keywords: string[]): boolean {
  const hay = text.toLowerCase();
  return keywords.some((kw) => {
    const q = kw.trim().toLowerCase();
    if (!q) return false;
    if (hay.includes(q)) return true;
    const parts = q.split(/\s+/).filter(Boolean);
    return parts.length > 0 && parts.every((p) => hay.includes(p));
  });
}

/** 搜索 API 用的 OR 查询，超长则截断关键词个数。 */
export function apiOrQuery(keywords: string[], maxLen = 400): string {
  const parts = keywords.map((k) => k.trim()).filter(Boolean);
  if (!parts.length) return "";
  let out = parts[0];
  for (let i = 1; i < parts.length; i++) {
    const next = `${out} OR ${parts[i]}`;
    if (next.length > maxLen) break;
    out = next;
  }
  return out;
}

export function firstMatchingKeyword(
  text: string,
  keywords: string[],
): string | null {
  const hay = text.toLowerCase();
  for (const kw of keywords) {
    const q = kw.trim().toLowerCase();
    if (!q) continue;
    if (hay.includes(q)) return kw;
    const parts = q.split(/\s+/).filter(Boolean);
    if (parts.length > 0 && parts.every((p) => hay.includes(p))) return kw;
  }
  return null;
}
