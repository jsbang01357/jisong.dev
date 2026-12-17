import { reserveImages } from "./dimensions.js";
import { esc as e, plain } from "./content.js";
const origin = "https://jisong.dev";
const href = (p) => "/posts/" + p.id + "/";
const dateKST = (iso) =>
  new Date(Date.parse(iso) + 32400000).toISOString().slice(0, 10);
const day = (p) => dateKST(p.published);
// An initial Brunch import records the transfer time, not an editorial change.
const modified = (p) =>
  (p.source && p.revision === 1) || p.updated <= p.published
    ? p.published
    : p.updated;
const jsonLD = (data) =>
  '<script type="application/ld+json">' +
  JSON.stringify(data).replaceAll("<", "\\u003c") +
  "</script>";
// Reverse one layer of the five escapes emitted by clean(), after stripping tags.
const text = (html) =>
  plain(html).replace(
    /&(amp|lt|gt|quot|#39);/g,
    (_, key) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" })[key],
  );
function summary(p) {
  const intro = text(p.body);
  const sub = p.subtitle?.trim();
  const description =
    sub && !intro.startsWith(sub) && sub !== p.title
      ? [sub, intro].filter(Boolean).join(" · ")
      : intro;
  return (description || p.title)
    .slice(0, 160)
    .replace(/[\uD800-\uDBFF]$/, "")
    .trimEnd();
}
function listGraph(rows, lang) {
  const page = origin + (lang === "ko" ? "" : "/" + lang) + "/posts/";
  return jsonLD({
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": page + "#entries",
    mainEntityOfPage: { "@id": page + "#page" },
    numberOfItems: rows.length,
    itemListElement: rows.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: p.title,
      url: origin + href(p),
      item: {
        "@id": origin + href(p) + "#article",
        "@type": "BlogPosting",
        inLanguage: "ko",
        headline: p.title,
        url: origin + href(p),
      },
    })),
  });
}

const securityHeaders = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};
const output = (s, type = "text/html", status = 200) =>
  new Response(s, {
    status,
    headers: {
      ...securityHeaders,
      "Content-Type": type + "; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
const label = (p) => p.series || "에세이";
const minutes = (p) => Math.max(1, Math.ceil(plain(p.body).length / 500));
function archive(rows, lang) {
  const [search, all, newest, oldest, count, sort] = {
    ko: ["제목과 본문 검색", "전체", "최신순", "오래된순", "편", "정렬"],
    en: [
      "Search Korean posts",
      "All",
      "Newest",
      "Oldest",
      " posts",
      "Sort posts",
    ],
    ja: ["記事を検索", "すべて", "新しい順", "古い順", "件", "並び順"],
  }[lang];
  return `<div class="tools"><input id="find" type="search" placeholder="${search}" aria-label="${search}"><select id="sort" aria-label="${sort}"><option>${newest}</option><option>${oldest}</option></select><a href="/rss.xml">RSS ↗</a></div>
 <div class="topics">${[all, ...new Set(rows.map(label))].map((x, i) => `<button ${i ? 'lang="ko"' : ""} aria-pressed="${!i}" data-topic="${i ? e(x) : ""}">${e(x)}</button>`).join("")}</div>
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
 <p class="total" aria-live="polite"><b id="total">${rows.length}</b>${count}</p>
 <section lang="ko" class="entries" aria-label="글 목록">${rows.map((p) => `<a href="${href(p)}" data-group="${e(label(p))}"><time datetime="${p.published}">${day(p)}</time><span><strong>${e(p.title)}</strong><small>${e(label(p))} · ${minutes(p)}분</small></span><span aria-hidden="true">↗</span></a>`).join("")}</section>`;
}
function detail(shell, p, rows) {
  const title = p.title + " · 방지송",
    desc = summary(p),
    url = origin + href(p),
    image = origin + (p.cover || "/jisong-share.jpg");
  const data = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": url + "#article",
    isPartOf: { "@id": origin + "/posts/#page" },
    articleSection: label(p),
    ...(p.source
      ? { isBasedOn: "https://brunch.co.kr/@jsbang/" + p.source }
      : {}),
    url,
    headline: p.title,
    description: desc,
    inLanguage: "ko",
    image,
    datePublished: p.published,
    dateModified: modified(p),
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url + "#page",
      url,
      name: title,
      inLanguage: "ko",
      isPartOf: { "@id": origin + "/#website" },
      mainEntity: { "@id": url + "#article" },
      breadcrumb: {
        "@type": "BreadcrumbList",
        "@id": url + "#breadcrumb",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "방지송",
            item: origin + "/",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "글",
            item: origin + "/posts/",
          },
          { "@type": "ListItem", position: 3, name: p.title, item: url },
        ],
      },
    },
    author: {
      "@type": "Person",
      "@id": origin + "/#jisong-bang",
      name: "방지송",
      alternateName: "Jisong Bang",
      url: origin + "/",
    },
  };
  const i = rows.indexOf(p);
  const series = p.series
    ? rows.filter((r) => r.series === p.series).reverse()
    : [];
  const link = (r, l) =>
    r ? `<a href="${href(r)}">${l} · ${e(r.title)}</a>` : "";
  const article = `<article class="reader"><a href="/posts/">← 전체 글</a><header><small>${e(label(p))}</small><h1>${e(p.title)}</h1><p>${e(p.subtitle)}</p><div><a rel="author" href="/">방지송</a> · <time datetime="${p.published}">${day(p)}</time> · ${minutes(p)}분</div></header>
 <div class="read-tools"><button id="font">명조체</button><button id="focus">집중 읽기</button><button id="copy">링크 복사</button></div>
 ${p.cover ? '<img class="cover" fetchpriority="high" src="' + p.cover + '" alt="' + e(p.title) + ' 표지">' : ""}<div class="prose">${p.body}</div>
 ${p.source ? '<a href="https://brunch.co.kr/@jsbang/' + p.source + '">브런치 원문 ↗</a>' : ""}
 ${series.length ? `<details open><summary>${e(p.series)} · ${series.length}편</summary>${series.map((r) => `<a href="${href(r)}" ${r === p ? 'aria-current="page"' : ""}>${e(r.title)}</a>`).join("")}</details>` : ""}
 <nav class="adjacent" aria-label="다른 글">${link(rows[i + 1], "← 이전 글")}${link(rows[i - 1], "다음 글 →")}</nav></article><progress id="progress" max="1" value="0" aria-label="읽기 진행률"></progress>`;
  return shell
    .replace(/<title>.*?<\/title>/, () => "<title>" + e(title) + "</title>")
    .replace(
      /<meta (name="(?:description|author|twitter:[^"]+)"|property="(?:og|article):[^"]+") [^>]+>|<link rel="alternate" hreflang[^>]+>|<link rel="canonical"[^>]+>/g,
      "",
    )
    .replace(/<script type="application\/ld\+json">[\s\S]+?<\/script>/g, "")
    .replace(
      "</head>",
      () =>
        `<link rel="canonical" href="${url}"><meta name="description" content="${e(desc)}"><meta property="og:type" content="article"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:image" content="${image}"><meta property="og:url" content="${url}"><meta name="author" content="방지송"><meta property="og:locale" content="ko_KR"><meta property="og:site_name" content="방지송 · Jisong Bang"><meta property="article:author" content="${origin}/"><meta property="article:published_time" content="${p.published}"><meta property="article:modified_time" content="${modified(p)}"><meta property="article:section" content="${e(label(p))}"><meta property="og:image:alt" content="${p.cover ? e(p.title) + " 표지" : "방지송 · Jisong Bang"}"><meta name="twitter:card" content="summary_large_image">${jsonLD(data)}</head>`,
    )
    .replace(
      /<main [^>]+>[\s\S]*?<\/main>/,
      () =>
        '<main class="content" id="main" tabindex="-1">' + article + "</main>",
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
    ? "id,title,series,published,updated,source,revision"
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
      `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>방지송의 글</title><link>${origin}/posts/</link><description>의학과 공학 사이</description><language>ko</language>${rows.map((p) => `<item><title>${e(p.title)}</title><link>${origin + href(p)}</link><guid>${origin + href(p)}</guid><pubDate>${new Date(p.published).toUTCString()}</pubDate><description>${e(summary(p))}</description></item>`).join("")}</channel></rss>`,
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
              `<url><loc>${origin + href(p)}</loc><lastmod>${modified(p)}</lastmod></url>`,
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
          p.subtitle + " " + text(p.body),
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
      ? output(await reserveImages(detail(shell, p, rows), env.store))
      : output("Not found", "text/plain", 404);
  }
  const lang = path.startsWith("/en/")
    ? "en"
    : path.startsWith("/ja/")
      ? "ja"
      : "ko";
  const result = shell
    .replace("</head>", () => listGraph(rows, lang) + "</head>")
    .replace("<!-- archive -->", () => archive(rows, lang));
  return output(await reserveImages(result, env.store));
}
