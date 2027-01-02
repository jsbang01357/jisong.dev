import { reserveImages } from "./dimensions.js";
import { esc as e, outline, plain } from "./content.js";
import {
  PORTFOLIO_WORKS,
  postTranslation,
  resolveRelatedWorks,
  seriesMeta,
  seriesSlug,
} from "./series.js";

const origin = "https://jisong.dev";
const LOCALE_CODE = { ko: "ko_KR", en: "en_US", ja: "ja_JP" };
const PREFIX = { ko: "", en: "/en", ja: "/ja" };

const postHref = (p, lang = "ko") =>
  lang !== "ko" && postTranslation(p, lang)
    ? `${PREFIX[lang]}/posts/${p.id}/`
    : `/posts/${p.id}/`;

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

function summary(p, lang = "ko") {
  const tr = lang !== "ko" ? postTranslation(p, lang) : null;
  const bodyHtml = tr ? tr.body : p.body;
  const titleText = tr ? tr.title : p.title;
  const sub = (tr ? tr.subtitle : p.subtitle)?.trim();
  const intro = text(bodyHtml);
  const description =
    sub && !intro.startsWith(sub) && sub !== titleText
      ? [sub, intro].filter(Boolean).join(" · ")
      : intro;
  return clip(description || titleText, 160);
}

// Search snippets and AI summaries quote this: end on a sentence, or at least
// on a word, instead of mid-word ("2021년 5").
export function clip(s, max) {
  if (s.length <= max) return s;
  const head = s.slice(0, max).replace(/[\uD800-\uDBFF]$/, "");
  const sentence = Math.max(
    ...[". ", "다. ", "요. ", "! ", "? ", "。", "．"].map((m) => {
      const i = head.lastIndexOf(m);
      return i < 0 ? -1 : i + m.trimEnd().length;
    }),
  );
  if (sentence >= max * 0.5) return head.slice(0, sentence).trimEnd();
  const space = head.lastIndexOf(" ");
  return (space >= max * 0.5 ? head.slice(0, space) : head).trimEnd() + "…";
}

function authorNode(lang) {
  const koFirst = lang === "ko";
  return {
    "@type": "Person",
    "@id": origin + "/#jisong-bang",
    name: koFirst ? "방지송" : "Jisong Bang",
    alternateName: koFirst ? "Jisong Bang" : "방지송",
    url: origin + "/",
  };
}

function listGraph(rows, lang, pageUrl) {
  return jsonLD({
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": pageUrl + "#entries",
    mainEntityOfPage: { "@id": pageUrl + "#page" },
    numberOfItems: rows.length,
    itemListElement: rows.map((p, i) => {
      const tr = lang !== "ko" ? postTranslation(p, lang) : null;
      const itemUrl = origin + postHref(p, lang);
      const itemLang = tr ? lang : "ko";
      const headline = tr ? tr.title : p.title;
      return {
        "@type": "ListItem",
        position: i + 1,
        name: headline,
        url: itemUrl,
        item: {
          "@id": itemUrl + "#article",
          "@type": "BlogPosting",
          inLanguage: itemLang,
          headline,
          url: itemUrl,
        },
      };
    }),
  });
}

const securityHeaders = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  // Keep in step with site/_headers (Cloudflare injects inline scripts).
  "Content-Security-Policy":
    "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; upgrade-insecure-requests",
};

const output = (
  s,
  type = "text/html",
  status = 200,
  cacheControl = "public, max-age=60, stale-while-revalidate=300",
) =>
  new Response(s, {
    status,
    headers: {
      ...securityHeaders,
      "Content-Type": type + "; charset=utf-8",
      "Cache-Control": cacheControl,
    },
  });

async function notFound(env, url) {
  try {
    const res = await env.ASSETS.fetch(new URL("/404.html", url).href);
    if (res.ok) {
      return new Response(await res.text(), {
        status: 404,
        headers: {
          ...securityHeaders,
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex",
        },
      });
    }
  } catch {}
  return new Response("Not found", {
    status: 404,
    headers: {
      ...securityHeaders,
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

// Small counts read as "nobody reads this"; the admin stats panel keeps
// every number. Show the count publicly only from this threshold.
export const PUBLIC_VIEWS_MIN = 100;
const label = (p) => p.series || "에세이";
const minutes = (p, lang = "ko") => {
  const tr = lang !== "ko" ? postTranslation(p, lang) : null;
  const bodyHtml = tr ? tr.body : p.body;
  return bodyHtml ? Math.max(1, Math.ceil(plain(bodyHtml).length / 500)) : 1;
};

function groupSeries(rows) {
  const map = new Map();
  for (const p of rows) {
    if (!p.series?.trim()) continue;
    const slug = seriesSlug(p.series);
    if (!map.has(slug)) {
      map.set(slug, { name: p.series.trim(), slug, posts: [] });
    }
    map.get(slug).posts.push(p);
  }
  return [...map.values()].map((g) => ({
    ...g,
    chronological: [...g.posts].reverse(),
    cover: g.posts.find((p) => p.cover)?.cover || "",
    totalMinutes: g.posts.reduce((acc, p) => acc + minutes(p), 0),
    lastmod: g.posts.reduce(
      (acc, p) => (modified(p) > acc ? modified(p) : acc),
      g.posts[0].published,
    ),
  }));
}

function relatedWorksHtml(workKeys, lang) {
  if (!workKeys.length) return "";
  const heading = {
    ko: "연결된 작업 · 연구 · 저서",
    en: "Related Work, Research & Books",
    ja: "関連する代表作・研究・著書",
  }[lang];
  const prefix = PREFIX[lang];
  const cards = workKeys
    .map((key) => {
      const info = PORTFOLIO_WORKS[key]?.[lang] || PORTFOLIO_WORKS[key]?.ko;
      if (!info) return "";
      return `<a class="related-card" href="${prefix}/${key}"><small>${e(info.kind)}</small><strong>${e(info.title)}</strong></a>`;
    })
    .filter(Boolean)
    .join("");
  if (!cards) return "";
  return `<section class="related-works" aria-label="${e(heading)}"><h2>${e(heading)}</h2><div class="related-grid">${cards}</div></section>`;
}

function archive(rows, lang) {
  const copy = {
    ko: {
      search: "제목과 본문 검색",
      all: "전체",
      newest: "최신순",
      oldest: "오래된순",
      count: "편",
      sort: "정렬",
      seriesLink: "연재별 보기 →",
      pinBadge: "대표 글",
      minUnit: "분",
      viewsUnit: "조회 ",
      listLabel: "글 목록",
    },
    en: {
      search: "Search posts",
      all: "All",
      newest: "Newest",
      oldest: "Oldest",
      count: " posts",
      sort: "Sort posts",
      seriesLink: "Browse Series →",
      pinBadge: "Featured",
      minUnit: " min",
      viewsUnit: "",
      listLabel: "Post list",
    },
    ja: {
      search: "記事を検索",
      all: "すべて",
      newest: "新しい順",
      oldest: "古い順",
      count: "件",
      sort: "並び順",
      seriesLink: "連載一覧 →",
      pinBadge: "注目",
      minUnit: "分",
      viewsUnit: "閲覧 ",
      listLabel: "記事一覧",
    },
  }[lang];

  const seriesGroups = groupSeries(rows);
  const pinnedRows = rows.filter((p) => p.pinned);
  // The page shell already lists selected posts. Unpinned recent posts would repeat the first rows.
  const featuredRows = pinnedRows.slice(0, 4);

  const orderedRows = pinnedRows.length
    ? [...pinnedRows, ...rows.filter((p) => !p.pinned)]
    : rows;

  const seriesHref = `${PREFIX[lang]}/posts/series/`;

  return `<div class="tools"><input id="find" type="search" placeholder="${copy.search}" aria-label="${copy.search}"><select id="sort" aria-label="${copy.sort}"><option>${copy.newest}</option><option>${copy.oldest}</option></select>${seriesGroups.length ? `<a href="${seriesHref}">${copy.seriesLink}</a>` : ""}<a href="/rss.xml">RSS ↗</a></div>
 <div class="topics">${[copy.all, ...new Set(rows.map(label))].map((x, i) => `<button ${i ? 'lang="ko"' : ""} aria-pressed="${!i}" data-topic="${i ? e(x) : ""}">${e(x)}</button>`).join("")}</div>
 ${
   featuredRows.length
     ? `<div class="featured">${featuredRows
         .map((p) => {
           const tr = lang !== "ko" ? postTranslation(p, lang) : null;
           const itemTitle = tr ? tr.title : p.title;
           const badge = p.pinned ? `${copy.pinBadge} · ${label(p)}` : label(p);
           return `<a ${tr ? "" : 'lang="ko"'} class="${p.cover ? "" : "featured-text"}" href="${postHref(p, lang)}">${p.cover ? `<img src="${p.cover}" alt="">` : ""}<small>${e(badge)}</small><strong>${e(itemTitle)}</strong>${!p.cover ? `<p>${e(summary(p, lang))}</p>` : ""}</a>`;
         })
         .join("")}</div>`
     : ""
 }
 <p class="total" aria-live="polite"><b id="total">${rows.length}</b>${copy.count}</p>
 <section class="entries" aria-label="${copy.listLabel}">${orderedRows
   .map((p) => {
     const tr = lang !== "ko" ? postTranslation(p, lang) : null;
     const itemTitle = tr ? tr.title : p.title;
     const langBadge = tr ? `[${lang.toUpperCase()}] ` : "";
     const pinText = p.pinned ? `${copy.pinBadge} · ` : "";
     const viewsText =
       p.views >= PUBLIC_VIEWS_MIN
         ? lang === "en"
           ? ` · ${p.views} views`
           : ` · ${copy.viewsUnit}${p.views}`
         : "";
     return `<a ${tr ? "" : 'lang="ko"'} href="${postHref(p, lang)}" data-group="${e(label(p))}"><time datetime="${p.published}">${day(p)}</time><span><strong>${e(langBadge + itemTitle)}</strong><small>${e(pinText + label(p))} · ${minutes(p, lang)}${copy.minUnit}${e(viewsText)}</small></span><span aria-hidden="true">↗</span></a>`;
   })
   .join("")}</section>`;
}

function rewriteLocaleLinks(shell, koPath, enPath, jaPath, activeLang) {
  const map = { ko: koPath, en: enPath, ja: jaPath };
  return shell.replace(
    /<div class="locales (mobile|desktop)"([^>]*)>[\s\S]*?<\/div>/g,
    (_, kind, rest) => {
      const links = [
        ["ko", "한국어"],
        ["en", "EN"],
        ["ja", "JA"],
      ]
        .map(([code, textLabel]) => {
          const href = map[code];
          if (!href) return "";
          const current =
            code === activeLang ? ' aria-current="true"' : " data-switch";
          return `<a href="${href}" lang="${code}" hreflang="${code}"${current}>${textLabel}</a>`;
        })
        .filter(Boolean)
        .join("");
      return `<div class="locales ${kind}"${rest}>${links}</div>`;
    },
  );
}

function replaceShellHead(shell, { title, desc, url, lang, image, alternates, ldHtml, extraMeta = "" }) {
  const altTags = alternates
    .map(
      ([code, href]) =>
        `<link rel="alternate" hreflang="${code}" href="${href}">`,
    )
    .join("");
  return shell
    .replace(/<html lang="[^"]+">/, `<html lang="${lang}">`)
    .replace(/<title>.*?<\/title>/, () => "<title>" + e(title) + "</title>")
    .replace(
      /<meta (name="(?:description|author|twitter:[^"]+)"|property="(?:og|article):[^"]+") [^>]+>|<link rel="alternate" hreflang[^>]+>|<link rel="canonical"[^>]+>/g,
      "",
    )
    .replace(/<script type="application\/ld\+json">[\s\S]+?<\/script>/g, "")
    .replace(
      "</head>",
      () =>
        `<link rel="canonical" href="${url}">${altTags}<meta name="description" content="${e(desc)}"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:image" content="${image}"><meta property="og:url" content="${url}"><meta property="og:locale" content="${LOCALE_CODE[lang]}"><meta property="og:site_name" content="방지송 · Jisong Bang"><meta name="twitter:card" content="summary_large_image">${extraMeta}${ldHtml}</head>`,
    );
}

function renderSeriesIndex(shell, groups, lang) {
  const prefix = PREFIX[lang];
  const path = `${prefix}/posts/series/`;
  const url = origin + path;
  const copy = {
    ko: {
      h1: "연재",
      title: "연재 모음 · 방지송의 글",
      desc: "의료를 구조화하다, 사고를 구현하다, 구조로 공부하다 등 주제별로 묶어 읽는 방지송의 연재 목록입니다.",
      intro: "주제별로 이어지는 글을 1화부터 순서대로 읽을 수 있습니다.",
      back: "← 전체 글 목록",
      rootName: "포트폴리오",
      postsName: "글",
      unit: "편",
      min: "분",
      toc: "연재 목차 →",
      start: "1화부터 읽기 →",
    },
    en: {
      h1: "Series",
      title: "Essay Series · Jisong Bang",
      desc: "Thematic essay series by Jisong Bang on clinical software, engineering models, and medical school.",
      intro: "Read multi-part essays in chronological order from the first installment.",
      back: "← All posts",
      rootName: "Portfolio",
      postsName: "Posts",
      unit: " posts",
      min: " min total",
      toc: "Browse episodes →",
      start: "Read from Part 1 →",
    },
    ja: {
      h1: "連載",
      title: "連載一覧 · Jisong Bang",
      desc: "医療ソフトウェア、モデル構築、医学の学びをテーマ別にまとめた連載一覧です。",
      intro: "テーマ別の連載を第1回から順番に読むことができます。",
      back: "← 記事一覧へ",
      rootName: "ポートフォリオ",
      postsName: "記事",
      unit: "件",
      min: "分",
      toc: "連載目次 →",
      start: "第1回から読む →",
    },
  }[lang];

  const alternates = [
    ["ko", origin + "/posts/series/"],
    ["en", origin + "/en/posts/series/"],
    ["ja", origin + "/ja/posts/series/"],
    ["x-default", origin + "/posts/series/"],
  ];

  const homePath = prefix ? `${prefix}/` : "/";
  const pageLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": url + "#page",
    url,
    inLanguage: lang,
    name: copy.title,
    description: copy.desc,
    isPartOf: { "@id": origin + "/#website" },
    author: authorNode(lang),
    breadcrumb: {
      "@type": "BreadcrumbList",
      "@id": url + "#breadcrumb",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: copy.rootName,
          item: origin + homePath,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: copy.postsName,
          item: origin + `${prefix}/posts/`,
        },
        { "@type": "ListItem", position: 3, name: copy.h1, item: url },
      ],
    },
    mainEntity: {
      "@type": "ItemList",
      "@id": url + "#series-list",
      numberOfItems: groups.length,
      itemListElement: groups.map((g, i) => {
        const m = seriesMeta(g.name, lang);
        return {
          "@type": "ListItem",
          position: i + 1,
          name: m.title,
          url: `${url}${g.slug}/`,
        };
      }),
    },
  };

  const cards = groups
    .map((g) => {
      const m = seriesMeta(g.name, lang);
      const firstPost = g.chronological[0];
      return `<article class="series-card">${g.cover ? `<a class="series-thumb" href="${path}${g.slug}/" tabindex="-1" aria-hidden="true"><img src="${g.cover}" alt=""></a>` : ""}<div class="series-body"><small>${g.posts.length}${copy.unit} · ${g.totalMinutes}${copy.min}</small><h2><a href="${path}${g.slug}/">${e(m.title)}</a></h2>${lang !== "ko" && m.title !== m.koName ? `<p class="series-ko" lang="ko">${e(m.koName)}</p>` : ""}<p>${e(m.summary)}</p><div class="casebar"><a href="${path}${g.slug}/">${e(copy.toc)}</a>${firstPost ? `<a href="${postHref(firstPost, lang)}">${copy.start}</a>` : ""}</div></div></article>`;
    })
    .join("");

  const mainHtml = `<header class="landing-heading"><h1>${e(copy.h1)}</h1></header><p class="intro">${e(copy.intro)}</p><div class="casebar"><a href="${prefix}/posts/">${e(copy.back)}</a></div><div class="series-grid">${cards}</div>`;
  const crumb = `<p class="path"><a href="${homePath}">${e(copy.rootName)}</a><span aria-hidden="true">/</span><a href="${prefix}/posts/">${e(copy.postsName)}</a><span aria-hidden="true">/</span><strong>${e(copy.h1)}</strong></p>`;

  let out = replaceShellHead(shell, {
    title: copy.title,
    desc: copy.desc,
    url,
    lang,
    image: origin + "/jisong-share.jpg",
    alternates,
    ldHtml: jsonLD(pageLd),
    extraMeta: `<meta property="og:type" content="website"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${e(copy.title)}">`,
  });
  out = rewriteLocaleLinks(
    out,
    "/posts/series/",
    "/en/posts/series/",
    "/ja/posts/series/",
    lang,
  );
  out = out.replace(/<p class="path">[\s\S]*?<\/p>/, () => crumb);
  out = out.replace(
    /<main [^>]+>[\s\S]*?<\/main>/,
    () => `<main id="main" class="content journal" tabindex="-1">${mainHtml}</main>`,
  );
  return out;
}

function renderSeriesDetail(shell, group, lang) {
  const prefix = PREFIX[lang];
  const meta = seriesMeta(group.name, lang);
  const path = `${prefix}/posts/series/${group.slug}/`;
  const url = origin + path;
  const copy = {
    ko: {
      seriesLabel: "연재",
      title: `${meta.title} · 방지송 연재`,
      rootName: "포트폴리오",
      postsName: "글",
      backSeries: "← 전체 연재",
      backPosts: "전체 글 목록",
      unit: "편",
      min: "분",
      ep: "화",
    },
    en: {
      seriesLabel: "Series",
      title: `${meta.title} · Series by Jisong Bang`,
      rootName: "Portfolio",
      postsName: "Posts",
      backSeries: "← All series",
      backPosts: "All posts",
      unit: " posts",
      min: " min",
      ep: "Part ",
    },
    ja: {
      seriesLabel: "連載",
      title: `${meta.title} · 連載 · Jisong Bang`,
      rootName: "ポートフォリオ",
      postsName: "記事",
      backSeries: "← 連載一覧",
      backPosts: "すべての記事",
      unit: "件",
      min: "分",
      ep: "第",
    },
  }[lang];

  const alternates = [
    ["ko", `${origin}/posts/series/${group.slug}/`],
    ["en", `${origin}/en/posts/series/${group.slug}/`],
    ["ja", `${origin}/ja/posts/series/${group.slug}/`],
    ["x-default", `${origin}/posts/series/${group.slug}/`],
  ];

  const homePath = prefix ? `${prefix}/` : "/";
  const pageLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": url + "#page",
    url,
    inLanguage: lang,
    name: copy.title,
    description: meta.summary,
    isPartOf: { "@id": origin + "/#website" },
    author: authorNode(lang),
    breadcrumb: {
      "@type": "BreadcrumbList",
      "@id": url + "#breadcrumb",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: copy.rootName,
          item: origin + homePath,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: copy.postsName,
          item: origin + `${prefix}/posts/`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: copy.seriesLabel,
          item: origin + `${prefix}/posts/series/`,
        },
        { "@type": "ListItem", position: 4, name: meta.title, item: url },
      ],
    },
  };

  const listHtml = group.chronological
    .map((p, idx) => {
      const tr = lang !== "ko" ? postTranslation(p, lang) : null;
      const itemTitle = tr ? tr.title : p.title;
      const itemSub = (tr ? tr.subtitle : p.subtitle) || summary(p, lang);
      const epLabel =
        lang === "en"
          ? `${copy.ep}${idx + 1}`
          : lang === "ja"
            ? `${copy.ep}${idx + 1}回`
            : `${idx + 1}${copy.ep}`;
      return `<a ${tr ? "" : 'lang="ko"'} href="${postHref(p, lang)}"><time datetime="${p.published}">${epLabel} · ${day(p)}</time><span><strong>${e(itemTitle)}</strong><small>${e(itemSub.slice(0, 110))} · ${minutes(p, lang)}${copy.min}</small></span><span aria-hidden="true">↗</span></a>`;
    })
    .join("");

  const relatedHtml = relatedWorksHtml(meta.works, lang);
  const mainHtml = `<header class="landing-heading"><h1>${e(meta.title)}</h1><span>${e(copy.seriesLabel)} · ${group.posts.length}${copy.unit}</span></header><p class="intro">${e(meta.summary)}</p><div class="casebar"><a href="${prefix}/posts/series/">${e(copy.backSeries)}</a><a href="${prefix}/posts/">${e(copy.backPosts)}</a></div><section class="entries" aria-label="${e(meta.title)}">${listHtml}</section>${relatedHtml}`;
  const crumb = `<p class="path"><a href="${homePath}">${e(copy.rootName)}</a><span aria-hidden="true">/</span><a href="${prefix}/posts/">${e(copy.postsName)}</a><span aria-hidden="true">/</span><a href="${prefix}/posts/series/">${e(copy.seriesLabel)}</a><span aria-hidden="true">/</span><strong>${e(meta.title)}</strong></p>`;

  let out = replaceShellHead(shell, {
    title: copy.title,
    desc: meta.summary,
    url,
    lang,
    image: origin + (group.cover || "/jisong-share.jpg"),
    alternates,
    ldHtml: jsonLD(pageLd) + listGraph(group.chronological, lang, url),
    extraMeta: `<meta property="og:type" content="website">${group.cover ? "" : '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'}<meta property="og:image:alt" content="${e(copy.title)}">`,
  });
  out = rewriteLocaleLinks(
    out,
    `/posts/series/${group.slug}/`,
    `/en/posts/series/${group.slug}/`,
    `/ja/posts/series/${group.slug}/`,
    lang,
  );
  out = out.replace(/<p class="path">[\s\S]*?<\/p>/, () => crumb);
  out = out.replace(
    /<main [^>]+>[\s\S]*?<\/main>/,
    () => `<main id="main" class="content journal" tabindex="-1">${mainHtml}</main>`,
  );
  return out;
}

function detail(shell, p, rows, lang = "ko") {
  const tr = lang !== "ko" ? postTranslation(p, lang) : null;
  const headline = tr ? tr.title : p.title;
  const sub = tr ? tr.subtitle : p.subtitle;
  const bodyHtml = tr ? tr.body : p.body;
  const authorLabel = lang === "ko" ? "방지송" : "Jisong Bang";
  const title = `${headline} · ${authorLabel}`,
    desc = summary(p, lang),
    path = `${PREFIX[lang]}/posts/${p.id}/`,
    url = origin + path,
    image = origin + (p.cover || "/jisong-share.jpg");

  const hasEn = !!postTranslation(p, "en");
  const hasJa = !!postTranslation(p, "ja");
  const alternates =
    hasEn || hasJa
      ? [
          ["ko", `${origin}/posts/${p.id}/`],
          ...(hasEn ? [["en", `${origin}/en/posts/${p.id}/`]] : []),
          ...(hasJa ? [["ja", `${origin}/ja/posts/${p.id}/`]] : []),
          ["x-default", `${origin}/posts/${p.id}/`],
        ]
      : [];

  const copy = {
    ko: {
      back: "← 전체 글",
      rootName: "방지송",
      postsName: "글",
      min: "분",
      views: p.views >= PUBLIC_VIEWS_MIN ? ` · 조회 ${p.views}` : "",
      serif: "명조체",
      focus: "집중 읽기",
      copyLink: "링크 복사",
      brunch: "브런치 원문 ↗",
      seriesCount: "편",
      prev: "← 이전 글",
      next: "다음 글 →",
      otherNav: "다른 글",
      coverAlt: " 표지",
      progressLabel: "읽기 진행률",
      crumbRoot: "포트폴리오",
    },
    en: {
      back: "← All posts",
      rootName: "Jisong Bang",
      postsName: "Posts",
      min: " min read",
      views: p.views >= PUBLIC_VIEWS_MIN ? ` · ${p.views} views` : "",
      serif: "Serif",
      focus: "Focus mode",
      copyLink: "Copy link",
      brunch: "Original on Brunch (KO) ↗",
      seriesCount: " parts",
      prev: "← Previous",
      next: "Next →",
      otherNav: "Adjacent posts",
      coverAlt: " cover",
      progressLabel: "Reading progress",
      crumbRoot: "Portfolio",
    },
    ja: {
      back: "← 記事一覧",
      rootName: "Jisong Bang",
      postsName: "記事",
      min: "分",
      views: p.views >= PUBLIC_VIEWS_MIN ? ` · 閲覧 ${p.views}` : "",
      serif: "明朝体",
      focus: "集中モード",
      copyLink: "リンクをコピー",
      brunch: "Brunch 原文 (韓国語) ↗",
      seriesCount: "件",
      prev: "← 前の記事",
      next: "次の記事 →",
      otherNav: "前後の記事",
      coverAlt: " 表紙",
      progressLabel: "読了の進捗",
      crumbRoot: "ポートフォリオ",
    },
  }[lang];

  const sMeta = p.series ? seriesMeta(p.series, lang) : null;
  const sectionLabel = sMeta ? sMeta.title : lang === "en" ? "Essay" : lang === "ja" ? "エッセイ" : "에세이";

  const homePath = PREFIX[lang] ? `${PREFIX[lang]}/` : "/";
  const data = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": url + "#article",
    isPartOf: { "@id": origin + `${PREFIX[lang]}/posts/#page` },
    articleSection: sectionLabel,
    ...(p.source
      ? { isBasedOn: "https://brunch.co.kr/@jisongbang/" + p.source }
      : {}),
    ...(lang !== "ko"
      ? { translationOfWork: { "@id": `${origin}/posts/${p.id}/#article` } }
      : {}),
    url,
    headline,
    description: desc,
    inLanguage: lang,
    image,
    datePublished: p.published,
    dateModified: modified(p),
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url + "#page",
      url,
      name: title,
      inLanguage: lang,
      isPartOf: { "@id": origin + "/#website" },
      mainEntity: { "@id": url + "#article" },
      breadcrumb: {
        "@type": "BreadcrumbList",
        "@id": url + "#breadcrumb",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: copy.rootName,
            item: origin + homePath,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: copy.postsName,
            item: origin + `${PREFIX[lang]}/posts/`,
          },
          { "@type": "ListItem", position: 3, name: headline, item: url },
        ],
      },
    },
    author: authorNode(lang),
    publisher: { "@id": origin + "/#jisong-bang" },
  };

  const i = rows.indexOf(p);
  const series = p.series
    ? rows.filter((r) => r.series === p.series).reverse()
    : [];
  const link = (r, l) => {
    if (!r) return "";
    const rTr = lang !== "ko" ? postTranslation(r, lang) : null;
    const rTitle = rTr ? rTr.title : r.title;
    return `<a href="${postHref(r, lang)}">${l} · ${e(rTitle)}</a>`;
  };

  const availableLangs = [
    ["ko", `/posts/${p.id}/`, "한국어 원문"],
    ...(hasEn ? [["en", `/en/posts/${p.id}/`, "English"]] : []),
    ...(hasJa ? [["ja", `/ja/posts/${p.id}/`, "日本語"]] : []),
  ];
  const langBar =
    availableLangs.length > 1
      ? `<div class="post-translations">${availableLangs
          .map(([code, href, l]) =>
            code === lang
              ? `<strong aria-current="page">${l}</strong>`
              : `<a href="${href}" hreflang="${code}">${l}</a>`,
          )
          .join(" · ")}</div>`
      : "";

  const seriesHeader = sMeta
    ? `<a class="series-badge" href="${PREFIX[lang]}/posts/series/${sMeta.slug}/"><small>${e(sMeta.title)}</small></a>`
    : `<small>${e(sectionLabel)}</small>`;

  const relatedHtml = relatedWorksHtml(resolveRelatedWorks(p), lang);

  const article = `<article class="reader" data-post-id="${p.id}"><a href="${PREFIX[lang]}/posts/">${copy.back}</a><header>${seriesHeader}<h1>${e(headline)}</h1><p>${e(sub)}</p><div><a rel="author" href="${homePath}">${authorLabel}</a> · <time datetime="${p.published}">${day(p)}</time> · ${minutes(p, lang)}${copy.min}${e(copy.views)}</div>${langBar}</header>
 <div class="read-tools"><button id="font">${copy.serif}</button><button id="focus">${copy.focus}</button><button id="copy">${copy.copyLink}</button></div>
 ${p.cover ? '<img class="cover" fetchpriority="high" src="' + p.cover + '" alt="' + e(headline) + copy.coverAlt + '">' : ""}<div class="prose">${outline(bodyHtml)}</div>
 ${p.source ? '<a href="https://brunch.co.kr/@jisongbang/' + p.source + '">' + copy.brunch + "</a>" : ""}
 ${relatedHtml}
 ${
   series.length
     ? `<details open><summary>${e(sMeta.title)} · ${series.length}${copy.seriesCount}</summary>${series
         .map((r) => {
           const rTr = lang !== "ko" ? postTranslation(r, lang) : null;
           return `<a href="${postHref(r, lang)}" ${r === p ? 'aria-current="page"' : ""}>${e(rTr ? rTr.title : r.title)}</a>`;
         })
         .join("")}</details>`
     : ""
 }
 <nav class="adjacent" aria-label="${copy.otherNav}">${link(rows[i + 1], copy.prev)}${link(rows[i - 1], copy.next)}</nav></article><progress id="progress" max="1" value="0" aria-label="${copy.progressLabel}"></progress>`;

  const extraMeta = `<meta property="og:type" content="article"><meta name="author" content="${authorLabel}"><meta property="article:author" content="${origin}/"><meta property="article:published_time" content="${p.published}"><meta property="article:modified_time" content="${modified(p)}"><meta property="article:section" content="${e(sectionLabel)}">${p.cover ? "" : '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'}<meta property="og:image:alt" content="${p.cover ? e(headline) + copy.coverAlt : "방지송 · Jisong Bang"}">`;

  const crumb = `<p class="path"><a href="${homePath}">${e(copy.crumbRoot)}</a><span aria-hidden="true">/</span><a href="${PREFIX[lang]}/posts/">${e(copy.postsName)}</a><span aria-hidden="true">/</span><strong>${e(headline)}</strong></p>`;

  let out = replaceShellHead(shell, {
    title,
    desc,
    url,
    lang,
    image,
    alternates,
    ldHtml: jsonLD(data),
    extraMeta,
  });
  out = rewriteLocaleLinks(
    out,
    `/posts/${p.id}/`,
    hasEn ? `/en/posts/${p.id}/` : "/en/posts/",
    hasJa ? `/ja/posts/${p.id}/` : "/ja/posts/",
    lang,
  );
  out = out.replace(/<p class="path">[\s\S]*?<\/p>/, () => crumb);
  return out.replace(
    /<main [^>]+>[\s\S]*?<\/main>/,
    () =>
      '<main class="content" id="main" tabindex="-1">' + article + "</main>",
  );
}

function buildFeedJson(rows) {
  const toCard = (p) => {
    const en = postTranslation(p, "en");
    const ja = postTranslation(p, "ja");
    const sSlug = p.series ? seriesSlug(p.series) : "";
    const sLocalized = p.series
      ? {
          ko: seriesMeta(p.series, "ko").title,
          en: seriesMeta(p.series, "en").title,
          ja: seriesMeta(p.series, "ja").title,
        }
      : { ko: "에세이", en: "Essay", ja: "エッセイ" };
    return {
      id: p.id,
      href: `/posts/${p.id}/`,
      title: p.title,
      subtitle: p.subtitle || "",
      series: label(p),
      seriesLocalized: sLocalized,
      seriesSlug: sSlug,
      published: p.published,
      day: day(p),
      minutes: minutes(p),
      pinned: !!p.pinned,
      translations: {
        ...(en ? { en: { title: en.title, href: `/en/posts/${p.id}/` } } : {}),
        ...(ja ? { ja: { title: ja.title, href: `/ja/posts/${p.id}/` } } : {}),
      },
    };
  };
  const prioritized = [
    ...rows.filter((p) => p.pinned),
    ...rows.filter((p) => !p.pinned),
  ];
  // Home labels this list "recent", so pinned posts do not jump the queue here.
  const recentFor = (lang) => {
    if (lang === "ko") return rows.slice(0, 4).map(toCard);
    const translated = rows.filter((p) => postTranslation(p, lang));
    const rest = rows.filter((p) => !postTranslation(p, lang));
    return [...translated, ...rest].slice(0, 4).map(toCard);
  };
  const byWork = {};
  for (const key of Object.keys(PORTFOLIO_WORKS)) byWork[key] = [];
  for (const p of prioritized) {
    for (const w of resolveRelatedWorks(p)) {
      if (byWork[w] && byWork[w].length < 4) {
        byWork[w].push(toCard(p));
      }
    }
  }
  const series = groupSeries(rows).map((g) => ({
    slug: g.slug,
    count: g.posts.length,
    title: {
      ko: seriesMeta(g.name, "ko").title,
      en: seriesMeta(g.name, "en").title,
      ja: seriesMeta(g.name, "ja").title,
    },
  }));
  return {
    updatedAt: new Date().toISOString(),
    totalPosts: rows.length,
    recent: rows.slice(0, 4).map(toCard),
    recentByLocale: {
      ko: recentFor("ko"),
      en: recentFor("en"),
      ja: recentFor("ja"),
    },
    series,
    byWork,
  };
}

export async function publicPage(req, env, url) {
  const path = url.pathname;
  if (path === "/posts/feed.json") {
    const now = new Date().toISOString();
    const { results: rows } = await env.DB.prepare(
      "SELECT id, title, subtitle, series, cover, published, updated, source, revision, pinned, related, translations, body FROM posts WHERE published<=? ORDER BY published DESC, id DESC",
    )
      .bind(now)
      .all();
    return output(
      JSON.stringify(buildFeedJson(rows)),
      "application/json",
      200,
      "public, max-age=300, stale-while-revalidate=3600",
    );
  }
  if (
    /^\/(?:(?:en|ja)\/)?posts(?:\/[1-9]\d*|\/series(?:\/[a-z0-9-]+)?)?$/.test(
      path,
    )
  ) {
    return Response.redirect(url.origin + path + "/" + url.search, 301);
  }

  const detailMatch = path.match(/^\/(?:(en|ja)\/)?posts\/([1-9]\d*)\/$/);
  const seriesIndexMatch = path.match(/^\/(?:(en|ja)\/)?posts\/series\/$/);
  const seriesDetailMatch = path.match(
    /^\/(?:(en|ja)\/)?posts\/series\/([a-z0-9-]+)\/$/,
  );
  const archiveMatch = path.match(/^\/(?:(en|ja)\/)?posts\/$/);

  if (
    path.includes("/posts/") &&
    !detailMatch &&
    !seriesIndexMatch &&
    !seriesDetailMatch &&
    !archiveMatch
  ) {
    return notFound(env, url);
  }

  const now = new Date().toISOString();
  const slim = path === "/sitemap.xml";
  const query = slim
    ? "SELECT id, title, series, published, updated, source, revision, pinned, related, translations FROM posts WHERE published<=? ORDER BY published DESC, id DESC"
    : "SELECT p.id, p.title, p.subtitle, p.series, p.cover, p.published, p.updated, p.source, p.revision, p.pinned, p.related, p.translations, p.body, COALESCE(v.views, 0) AS views FROM posts p LEFT JOIN post_views v ON v.id = p.id WHERE p.published<=? ORDER BY p.published DESC, p.id DESC";

  const { results: rows } = await env.DB.prepare(query).bind(now).all();

  if (path === "/rss.xml") {
    const latestBuild = rows.length
      ? new Date(
          rows.reduce(
            (acc, p) => (modified(p) > acc ? modified(p) : acc),
            modified(rows[0]),
          ),
        ).toUTCString()
      : new Date().toUTCString();
    return output(
      `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>방지송의 글</title><link>${origin}/posts/</link><atom:link href="${origin}/rss.xml" rel="self" type="application/rss+xml"/><description>의학과 공학 사이</description><language>ko</language><lastBuildDate>${latestBuild}</lastBuildDate>${rows.map((p) => `<item><title>${e(p.title)}</title><link>${origin}/posts/${p.id}/</link><guid isPermaLink="true">${origin}/posts/${p.id}/</guid><pubDate>${new Date(p.published).toUTCString()}</pubDate><description>${e(summary(p))}</description></item>`).join("")}</channel></rss>`,
      "application/rss+xml",
    );
  }

  const lang =
    detailMatch?.[1] ||
    seriesIndexMatch?.[1] ||
    seriesDetailMatch?.[1] ||
    archiveMatch?.[1] ||
    (path === "/search-en.json"
      ? "en"
      : path === "/search-ja.json"
        ? "ja"
        : "ko");

  const shellPath =
    path === "/sitemap.xml" || path.startsWith("/search-")
      ? path
      : `${PREFIX[lang]}/posts/`;
  const base = await env.ASSETS.fetch(new URL(shellPath, url).href);
  if (!base.ok) return base;

  if (path === "/sitemap.xml") {
    const groups = groupSeries(rows);
    const extraUrls = [];
    if (groups.length) {
      const latestAll = groups.reduce(
        (acc, g) => (g.lastmod > acc ? g.lastmod : acc),
        groups[0].lastmod,
      );
      for (const pre of ["", "/en", "/ja"]) {
        extraUrls.push(
          `<url><loc>${origin}${pre}/posts/series/</loc><lastmod>${latestAll}</lastmod></url>`,
        );
        for (const g of groups) {
          extraUrls.push(
            `<url><loc>${origin}${pre}/posts/series/${g.slug}/</loc><lastmod>${g.lastmod}</lastmod></url>`,
          );
        }
      }
    }
    for (const p of rows) {
      const mod = modified(p);
      extraUrls.push(
        `<url><loc>${origin}/posts/${p.id}/</loc><lastmod>${mod}</lastmod></url>`,
      );
      if (postTranslation(p, "en")) {
        extraUrls.push(
          `<url><loc>${origin}/en/posts/${p.id}/</loc><lastmod>${mod}</lastmod></url>`,
        );
      }
      if (postTranslation(p, "ja")) {
        extraUrls.push(
          `<url><loc>${origin}/ja/posts/${p.id}/</loc><lastmod>${mod}</lastmod></url>`,
        );
      }
    }
    let xml = await base.text();
    if (rows.length) {
      const latestDay = dateKST(
        rows.reduce(
          (acc, p) => (modified(p) > acc ? modified(p) : acc),
          modified(rows[0]),
        ),
      );
      xml = xml.replace(
        /(<loc>https:\/\/jisong\.dev\/(?:(?:en|ja)\/)?posts\/<\/loc><lastmod>)([^<]+)(<\/lastmod>)/g,
        (_, open, cur, close) => `${open}${latestDay > cur ? latestDay : cur}${close}`,
      );
    }
    const appended = extraUrls.length ? "  " + extraUrls.join("\n  ") + "\n" : "";
    return output(
      xml.replace("</urlset>", appended + "</urlset>"),
      "application/xml",
    );
  }

  if (path.startsWith("/search-")) {
    const searchLang = path.includes("-en.")
      ? "en"
      : path.includes("-ja.")
        ? "ja"
        : "ko";
    return output(
      JSON.stringify([
        ...(await base.json()),
        ...rows.map((p) => {
          const tr =
            searchLang !== "ko" ? postTranslation(p, searchLang) : null;
          return [
            postHref(p, searchLang),
            tr ? tr.title : p.title,
            label(p),
            (tr ? `${tr.subtitle} ${text(tr.body)} ` : "") +
              p.subtitle +
              " " +
              text(p.body),
          ];
        }),
      ]),
      "application/json",
    );
  }

  const shell = await base.text();

  if (seriesIndexMatch) {
    const groups = groupSeries(rows);
    if (!groups.length) return notFound(env, url);
    return output(
      await reserveImages(renderSeriesIndex(shell, groups, lang), env.store),
    );
  }

  if (seriesDetailMatch) {
    const groups = groupSeries(rows);
    const group = groups.find((g) => g.slug === seriesDetailMatch[2]);
    if (!group) return notFound(env, url);
    return output(
      await reserveImages(renderSeriesDetail(shell, group, lang), env.store),
    );
  }

  if (detailMatch) {
    const postId = Number(detailMatch[2]);
    const p = rows.find((r) => r.id === postId);
    if (!p) return notFound(env, url);
    if (lang !== "ko" && !postTranslation(p, lang)) {
      return notFound(env, url);
    }
    return output(
      await reserveImages(detail(shell, p, rows, lang), env.store),
    );
  }

  const pageUrl = `${origin}${PREFIX[lang]}/posts/`;
  const result = shell
    .replace("</head>", () => listGraph(rows, lang, pageUrl) + "</head>")
    .replace("<!-- archive -->", () => archive(rows, lang));
  return output(await reserveImages(result, env.store));
}
