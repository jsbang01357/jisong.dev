import { seriesSlug } from "./series.js";

// Public journal pages are rendered from the Durable Object on every request,
// which costs about a second away from its home region. Keep a short copy in
// the colo's Cache API. Admin writes purge the copies in the writer's colo;
// other colos expire within EDGE_TTL, so scheduled posts appear at most that
// late. Browsers still revalidate on every visit.
export const EDGE_TTL = 120;
const ORIGINAL = "X-Browser-Cache-Control";
const LANGS = ["", "/en", "/ja"];
const SHARED = [
  "/posts/feed.json",
  "/rss.xml",
  "/sitemap.xml",
  "/search-ko.json",
  "/search-en.json",
  "/search-ja.json",
];

export async function cachedPublic(req, url, render, { cache, waitUntil }) {
  if (!cache || req.method !== "GET" || url.search) return render();
  const key = new Request(url.origin + url.pathname);
  const hit = await cache.match(key);
  if (hit) return restore(hit, "HIT");
  const res = await render();
  if (res.status !== 200) return res;
  const stored = new Response(res.clone().body, res);
  stored.headers.set(ORIGINAL, res.headers.get("Cache-Control") || "no-store");
  stored.headers.set("Cache-Control", `public, max-age=${EDGE_TTL}`);
  const put = cache.put(key, stored);
  if (waitUntil) waitUntil(put);
  else await put;
  return restore(res.clone(), "MISS");
}

function restore(res, state) {
  const out = new Response(res.body, res);
  const browser = out.headers.get(ORIGINAL);
  if (browser) out.headers.set("Cache-Control", browser);
  out.headers.delete(ORIGINAL);
  out.headers.set("X-Edge-Cache", state);
  return out;
}

export async function publicPaths(env) {
  const { results } = await env.DB.prepare(
    "SELECT id, series FROM posts",
  ).all();
  const paths = new Set(SHARED);
  for (const lang of LANGS) {
    paths.add(`${lang}/posts/`);
    paths.add(`${lang}/posts/series/`);
    for (const p of results) {
      paths.add(`${lang}/posts/${p.id}/`);
      const slug = seriesSlug(p.series);
      if (slug) paths.add(`${lang}/posts/series/${slug}/`);
    }
  }
  return [...paths];
}

export async function purgePublic(env, origin, cache) {
  if (!cache) return 0;
  const paths = await publicPaths(env);
  await Promise.all(paths.map((p) => cache.delete(new Request(origin + p))));
  return paths.length;
}
