type Bullet = { headline: string; note: string; url: string };

function parseBullets(body: string): { meta: string; bullets: Bullet[] } {
  const lines = body.split(/\n/);
  const meta = lines[0]?.startsWith("生成于") ? lines[0] : "";
  const bullets: Bullet[] = [];
  let cur: Bullet | null = null;

  for (const raw of lines) {
    const line = raw.trimEnd();
    const head = line.match(/^\d+\.\s+(.+)$/);
    if (head) {
      if (cur) bullets.push(cur);
      cur = { headline: head[1].trim(), note: "", url: "" };
      continue;
    }
    if (!cur) continue;
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^https?:\/\//i.test(trimmed)) {
      cur.url = trimmed;
    } else if (!cur.note) {
      cur.note = trimmed;
    } else {
      cur.note = `${cur.note} ${trimmed}`;
    }
  }
  if (cur) bullets.push(cur);
  return { meta, bullets };
}

export function DigestCard({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  const { meta, bullets } = parseBullets(body);

  return (
    <article className="mt-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[1rem] font-semibold leading-snug tracking-[-0.01em]">
          {title}
        </h3>
        {meta ? (
          <p className="text-[0.6875rem] text-ink-faint">{meta}</p>
        ) : null}
      </div>

      {bullets.length > 0 ? (
        <ol className="mt-3 space-y-3.5">
          {bullets.map((b, i) => (
            <li key={`${b.url}-${i}`}>
              <p className="text-[0.875rem] font-medium leading-snug">
                <span className="wire mr-2 text-[0.6875rem] text-ink-faint">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {b.url ? (
                  <a
                    href={b.url}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:underline"
                  >
                    {b.headline}
                  </a>
                ) : (
                  b.headline
                )}
              </p>
              {b.note ? (
                <p className="mt-1 pl-7 text-[0.8125rem] leading-relaxed text-ink-soft">
                  {b.note}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2 whitespace-pre-wrap text-[0.8125rem] leading-relaxed text-ink-soft">
          {body}
        </p>
      )}
    </article>
  );
}
