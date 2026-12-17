import { esc as e, plain } from "./content.js";
const origin = "https://jisong.dev";
const href = (p) => "/posts/" + p.id + "/";
const day = (p) =>
  new Date(Date.parse(p.published) + 32400000).toISOString().slice(0, 10);
const output = (s, type = "text/html", status = 200) =>
  new Response(s, {
    status,
    headers: {
      "Content-Type": type + "; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
const label = (p) => p.series || "에세이";
const minutes = (p) => Math.max(1, Math.ceil(plain(p.body).length / 500));
function archive(rows, lang) {
  const [search, all, newest, oldest, count] = {
    ko: ["제목과 본문 검색", "전체", "최신순", "오래된순", "편"],
    en: ["Search Korean posts", "All", "Newest", "Oldest", " posts"],
    ja: ["記事を検索", "すべて", "新しい順", "古い順", "件"],
  }[lang];
  return `<div class="tools"><input id="find" type="search" placeholder="${search}" aria-label="${search}"><select id="sort" aria-label="정렬"><option>${newest}</option><option>${oldest}</option></select><a href="/rss.xml">RSS ↗</a></div>
 <div class="topics">${[all, ...new Set(rows.map(label))].map((x, i) => `<button aria-pressed="${!i}" data-topic="${i ? e(x) : ""}">${e(x)}</button>`).join("")}</div>
 <div class="featured">${rows
   .filter(
     (p, i) => p.cover && rows.findIndex((r) => r.cover === p.cover) === i,
   )
   .slice(0, 2)
   .map(
     (p) =>
       `<a lang="ko" href="${href(p)}"><img src="${p.cover}" alt=""><small>${e(label(p))}</small><strong>${e(p.title)}</strong></a>`,
   )
   .join("")}</div>
 <p class="total"><b id="total">${rows.length}</b>${count}</p>
 <section lang="ko" class="entries">${rows.map((p) => `<a href="${href(p)}" data-group="${e(label(p))}"><time>${day(p)}</time><span><strong>${e(p.title)}</strong><small>${e(label(p))} · ${minutes(p)}분</small></span><span aria-hidden="true">↗</span></a>`).join("")}</section>`;
}
function detail(shell, p, rows) {
  const title = p.title + " · 방지송",
    desc = p.subtitle || plain(p.body).slice(0, 140) || p.title,
    url = origin + href(p),
    image = origin + (p.cover || "/jisong-share.jpg");
  const data = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    url,
    headline: p.title,
    description: desc,
    inLanguage: "ko",
    image,
    datePublished: p.published,
    dateModified: p.updated > p.published ? p.updated : p.published,
    mainEntityOfPage: url,
    author: {
      "@type": "Person",
      "@id": origin + "/#jisong-bang",
      name: "방지송",
      url: origin + "/",
    },
  };
  const i = rows.indexOf(p);
  const series = p.series
    ? rows.filter((r) => r.series === p.series).reverse()
    : [];
  const link = (r, l) =>
    r ? `<a href="${href(r)}">${l} · ${e(r.title)}</a>` : "";
  const article = `<article class="reader"><a href="/posts/">← 전체 글</a><header><small>${e(label(p))}</small><h1>${e(p.title)}</h1><p>${e(p.subtitle)}</p><div>방지송 · <time datetime="${p.published}">${day(p)}</time> · ${minutes(p)}분</div></header>
 <div class="read-tools"><button id="font">명조체</button><button id="focus">집중 읽기</button><button id="copy">링크 복사</button></div>
 ${p.cover ? '<img class="cover" src="' + p.cover + '" alt="">' : ""}<div class="prose">${p.body}</div>
 ${p.source ? '<a href="https://brunch.co.kr/@jsbang/' + p.source + '">브런치 원문 ↗</a>' : ""}
 ${series.length ? `<details open><summary>${e(p.series)} · ${series.length}편</summary>${series.map((r) => `<a href="${href(r)}" ${r === p ? 'aria-current="page"' : ""}>${e(r.title)}</a>`).join("")}</details>` : ""}
 <div class="adjacent">${link(rows[i + 1], "← 이전 글")}${link(rows[i - 1], "다음 글 →")}</div></article><progress id="progress" max="1" value="0" aria-label="읽기 진행률"></progress>`;
  return shell
    .replace(/<title>.*?<\/title>/, () => "<title>" + e(title) + "</title>")
    .replace(
      /<meta (name="description"|property="og:[^"]+") [^>]+>|<link rel="alternate" hreflang[^>]+>|<link rel="canonical"[^>]+>/g,
      "",
    )
    .replace(
      /<script type="application\/ld\+json">[\s\S]+?<\/script>/,
      () =>
        `<link rel="canonical" href="${url}"><meta name="description" content="${e(desc)}"><meta property="og:type" content="article"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:image" content="${image}"><meta property="og:url" content="${url}"><script type="application/ld+json">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>`,
    )
    .replace(
      /<main [^>]+>[\s\S]*?<\/main>/,
      () => '<main class="content" id="main">' + article + "</main>",
    );
}
export async function publicPage(req, env, url) {
  const path = url.pathname;
  if (/posts(?:\/\d+)?$/.test(path))
    return Response.redirect(url.origin + path + "/" + url.search, 301);
  const d = path.match(/^\/posts\/([1-9]\d*)\/$/);
  if (path.includes("/posts/") && !d && !/^\/(en\/|ja\/)?posts\/$/.test(path))
    return output("Not found", "text/plain", 404);
  const now = new Date().toISOString();
  const slim = d || path === "/sitemap.xml";
  const fields = slim
    ? "id,title,series,published,updated"
    : "id,title,subtitle,series,cover,published,updated,source,body";
  const { results: rows } = await env.DB.prepare(
    "SELECT " +
      fields +
      " FROM posts WHERE published<=? ORDER BY published DESC,id DESC",
  )
    .bind(now)
    .all();
  if (path === "/rss.xml")
    return output(
      `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>방지송의 글</title><link>${origin}/posts/</link><description>의학과 공학 사이</description><language>ko</language>${rows.map((p) => `<item><title>${e(p.title)}</title><link>${origin + href(p)}</link><guid>${origin + href(p)}</guid><pubDate>${new Date(p.published).toUTCString()}</pubDate><description>${e(p.subtitle || plain(p.body).slice(0, 200))}</description></item>`).join("")}</channel></rss>`,
      "application/rss+xml",
    );
  const base = await env.ASSETS.fetch(new URL(d ? "/posts/" : path, url).href);
  if (!base.ok) return base;
  if (path === "/sitemap.xml")
    return output(
      (await base.text()).replace(
        "</urlset>",
        rows
          .map(
            (p) =>
              `<url><loc>${origin + href(p)}</loc><lastmod>${p.updated > p.published ? p.updated : p.published}</lastmod></url>`,
          )
          .join("") + "</urlset>",
      ),
      "application/xml",
    );
  if (path.startsWith("/search-"))
    return output(
      JSON.stringify([
        ...(await base.json()),
        ...rows.map((p) => [
          href(p),
          p.title,
          label(p),
          p.subtitle + " " + plain(p.body),
        ]),
      ]),
      "application/json",
    );
  const shell = await base.text();
  if (d) {
    const p = rows.find((r) => r.id === Number(d[1]));
    if (p)
      Object.assign(
        p,
        await env.DB.prepare(
          "SELECT body,subtitle,cover,source FROM posts WHERE id=? AND published<=?",
        )
          .bind(p.id, now)
          .first(),
      );
    return p?.body != null
      ? output(detail(shell, p, rows))
      : output("Not found", "text/plain", 404);
  }
  return output(
    shell.replace("<!-- archive -->", () =>
      archive(
        rows,
        path.startsWith("/en/") ? "en" : path.startsWith("/ja/") ? "ja" : "ko",
      ),
    ),
  );
}
