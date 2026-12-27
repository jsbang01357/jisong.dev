export const GITHUB_USER = "jsbang01357";
export const GITHUB_TTL = 3600;

export function parseGitHubContributions(html) {
  if (typeof html !== "string" || !html) return null;
  let total = null;
  const headingMatch = html.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi) || [];
  for (const h of headingMatch) {
    const plain = h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const m = plain.match(/([\d,]+)\s+contributions?\b/i);
    if (m) {
      total = Number(m[1].replaceAll(",", ""));
      break;
    }
  }

  const byDate = new Map();
  const tdRe = /<td\b[^>]*>/gi;
  let match;
  while ((match = tdRe.exec(html)) !== null) {
    const tag = match[0];
    const dateM = tag.match(/\bdata-date="(\d{4}-\d{2}-\d{2})"/);
    const levelM = tag.match(/\bdata-level="([0-4])"/);
    if (dateM && levelM) {
      byDate.set(dateM[1], Number(levelM[1]));
    }
  }

  if (byDate.size === 0) return null;

  const days = [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const activeDays = days.reduce((acc, [, level]) => acc + (level > 0 ? 1 : 0), 0);

  return {
    user: GITHUB_USER,
    total,
    activeDays,
    start: days[0][0],
    end: days[days.length - 1][0],
    days,
  };
}

export async function githubActivityResponse(req, url, edge = {}, fetcher = fetch) {
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        Allow: "GET",
      },
    });
  }

  const cache = edge?.cache || null;
  const cacheKey = cache ? new Request(url.origin + "/sns/github.json") : null;
  if (cache && cacheKey) {
    const hit = await cache.match(cacheKey);
    if (hit) {
      const out = new Response(hit.body, hit);
      out.headers.set("X-Edge-Cache", "HIT");
      return out;
    }
  }

  try {
    const upstream = await fetcher(
      `https://github.com/users/${GITHUB_USER}/contributions`,
      {
        headers: {
          "User-Agent": "jisong.dev/1.0 (+https://jisong.dev/sns/)",
          Accept: "text/html",
        },
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!upstream.ok) {
      return Response.json(
        { error: "upstream_error", status: upstream.status },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }
    const parsed = parseGitHubContributions(await upstream.text());
    if (!parsed) {
      return Response.json(
        { error: "parse_error" },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }
    const payload = { ...parsed, updatedAt: Math.floor(Date.now() / 1000) };
    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": `public, max-age=1800, s-maxage=${GITHUB_TTL}, stale-while-revalidate=86400`,
      "X-Content-Type-Options": "nosniff",
      "X-Edge-Cache": "MISS",
    };
    const res = new Response(JSON.stringify(payload), { status: 200, headers });
    if (cache && cacheKey) {
      const stored = new Response(res.clone().body, res);
      stored.headers.set("Cache-Control", `public, max-age=${GITHUB_TTL}`);
      const put = cache.put(cacheKey, stored);
      if (edge.waitUntil) edge.waitUntil(put);
      else await put;
    }
    return res;
  } catch {
    return Response.json(
      { error: "upstream_timeout" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
