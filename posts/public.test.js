import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { publicPage } from "./public.js";

const root = "https://jisong.dev";
const first = "2020-01-01T20:30:00.000Z";
const changed = "2021-01-01T00:00:00.000Z";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
const title = 'A & B </script><script>alert(1)</script> "$&"';
const insert = db.prepare(
  "INSERT INTO posts (title,subtitle,series,body,media,cover,source,published,updated,revision) VALUES(?, '의학', '기록', '<p>A &amp; B</p>', '[]','',?,?,?,?)",
);
insert.run(title, 12, first, changed, 1);
insert.run("수정한 글", null, first, changed, 2);
insert.run("HIDDEN_DRAFT", null, null, changed, 1);
insert.run("HIDDEN_SCHEDULED", null, "2999-01-01T00:00:00.000Z", changed, 1);

const env = {
  ASSETS: {
    fetch(url) {
      const path = new URL(url).pathname;
      return new Response(
        readFileSync(
          new URL(
            "../site" + path + (path.endsWith("/") ? "index.html" : ""),
            import.meta.url,
          ),
        ),
      );
    },
  },
  DB: {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {
        bind(...args) {
          return {
            first: () => stmt.get(...args),
            all: () => ({ results: stmt.all(...args) }),
          };
        },
      };
    },
  },
};
const fetchPath = (path) =>
  publicPage(new Request(root + path), env, new URL(path, root));
async function html(path) {
  const res = await fetchPath(path);
  assert.equal(res.status, 200, path);
  const s = await res.text();
  assert.doesNotMatch(s, /HIDDEN_|\/posts\/[34]\//);
  if (path.endsWith(".json")) {
    assert.match(res.headers.get("content-type"), /^application\/json/);
    assert(JSON.parse(s).some((r) => r[0] === "/posts/1/" && r[1] === title));
  } else assert(!s.includes("<script>alert(1)</script>"));
  return s;
}
const graphs = (s) =>
  [
    ...s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
  ].map((m) => JSON.parse(m[1]));

test("Korean article replaces archive metadata and joins author, website and collection", async () => {
  const s = await html("/posts/1/");
  const graph = graphs(s);
  assert.equal(graph.length, 1);
  const [article] = graph;
  assert.equal(article.headline, title);
  assert.equal(article.description, "의학 · A & B");
  assert.equal(article.author["@id"], root + "/#jisong-bang");
  assert.equal(article.isPartOf["@id"], root + "/posts/#page");
  assert.equal(article.isBasedOn, "https://brunch.co.kr/@jisongbang/12");
  const page = article.mainEntityOfPage;
  assert.equal(page.mainEntity["@id"], article["@id"]);
  assert.equal(page.isPartOf["@id"], root + "/#website");
  assert.deepEqual(
    page.breadcrumb.itemListElement.map((i) => i.item),
    ["/", "/posts/", "/posts/1/"].map((x) => root + x),
  );
  const head = s.split("</head>")[0];
  assert.doesNotMatch(head, /hreflang|&amp;amp;/);
  assert.equal(head.match(/rel="canonical"/g).length, 1);
  assert(head.includes('rel="canonical" href="' + article.url + '"'));
  assert.equal(
    head.match(/<title>(.+?)<\/title>/)[1],
    head.match(/property="og:title" content="([^"]+)"/)[1],
  );
  assert.equal(head.match(/name="twitter:card"/g).length, 1);
  assert(s.includes("2020-01-02"));
});

test("metadata and sitemap use publication until first edit, never transfer time", async () => {
  const sitemap = await html("/sitemap.xml");
  for (const [id, modified] of [
    [1, first],
    [2, changed],
  ]) {
    const s = await html("/posts/" + id + "/");
    const [a] = graphs(s);
    assert.equal(a.dateModified, modified);
    assert(
      s.includes('property="article:published_time" content="' + first + '"'),
    );
    assert(
      s.includes('property="article:modified_time" content="' + modified + '"'),
    );
    assert(
      sitemap.includes(
        "<loc>" + a.url + "</loc><lastmod>" + modified + "</lastmod>",
      ),
    );
  }
});
test("all locale lists reference the same Korean originals and exclude drafts", async () => {
  for (const prefix of ["/", "/en/", "/ja/"]) {
    const path = prefix + "posts/";
    const s = await html(path);
    const list = graphs(s).find((g) => g["@type"] === "ItemList");
    assert.equal(list.mainEntityOfPage["@id"], root + path + "#page");
    assert.equal(list.numberOfItems, 2);
    assert.deepEqual(
      list.itemListElement.map((i) => i.url),
      [2, 1].map((id) => root + "/posts/" + id + "/"),
    );
    assert.equal(s.match(/<link rel="alternate" hreflang=/g).length, 4);
  }
  for (const path of [
    "/rss.xml",
    "/search-en.json",
    "/search-ja.json",
    "/search-ko.json",
  ])
    await html(path);
  for (const path of ["/posts/3/", "/posts/4/", "/posts/01/", "/en/posts/1/"])
    assert.equal((await fetchPath(path)).status, 404);
  const redirect = await fetchPath("/posts/1?ref=test");
  assert.equal(redirect.status, 301);
  assert.equal(redirect.headers.get("Location"), root + "/posts/1/?ref=test");
});

test("intrinsic image size is optional and only looked up for rendered assets", async () => {
  const { dimensions, reserveImages } = await import("./dimensions.js");
  const bytes = (hex) => Uint8Array.from(Buffer.from(hex, "hex")).buffer;
  assert.deepEqual(
    dimensions(bytes("89504e470d0a1a0a0000000d494844520000012c00000190")),
    [300, 400],
  );
  assert.deepEqual(
    dimensions(bytes("ffd8ffe000040000ffc20008080190012c00")),
    [300, 400],
  );
  assert.equal(dimensions(bytes("ffd8ffe000040000ffc2")), undefined);
  assert.deepEqual(dimensions(bytes("4749463839612c019001")), [300, 400]);
  const rotated = bytes(
    "ffd8ffe1001e45786966000049492a00080000000100120103000100000006000000ffc20008080190012c00",
  );
  assert.deepEqual(dimensions(rotated), [400, 300]);
  const key = "c".repeat(64) + ".png";
  const tag = '<img src="/posts/media/' + key + '" alt="">';
  const sized = await reserveImages(tag, {
    imageSizes(names) {
      assert.deepEqual(names, [key]);
      return { [key]: [300, 400] };
    },
  });
  assert.match(sized, /width="300" height="400"/);
});

test("series pages, pinned posts, related works, feed.json, and optional EN/JA translations render and enforce visibility", async () => {
  db.prepare(
    "INSERT INTO posts (title,subtitle,series,body,media,cover,published,updated,revision,pinned,related,translations) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
  ).run(
    "의료 AI 기록 검토",
    "부제목",
    "의료를 구조화하다",
    "<p>한국어 원문입니다.</p>",
    "[]",
    "",
    "2026-12-10T00:00:00.000Z",
    "2026-12-10T00:00:00.000Z",
    1,
    1,
    JSON.stringify(["work/medicalframe/", "research/estroframe/"]),
    JSON.stringify({
      en: {
        title: "Clinical AI Chart Review",
        subtitle: "English subtitle",
        body: "<p>English translated essay.</p>",
      },
    }),
  );

  // Series index & detail in ko/en/ja (verify no Korean "목차" leak in EN)
  for (const pre of ["", "/en", "/ja"]) {
    const sIdx = await html(`${pre}/posts/series/`);
    assert(sIdx.includes(`${pre}/posts/series/structuring-medicine/`));
    if (pre === "/en") {
      assert(sIdx.includes("Browse episodes →"));
      assert(!sIdx.includes("목차"));
    }
    const sDet = await html(`${pre}/posts/series/structuring-medicine/`);
    assert(sDet.includes(pre === "/en" ? "Clinical AI Chart Review" : "의료 AI 기록 검토"));
  }
  assert.equal((await fetchPath("/posts/series/non-existent/")).status, 404);
  assert.equal((await fetchPath("/posts/series")).status, 301);

  // Optional translation: /en/posts/5/ is 200 with hreflang, /ja/posts/5/ is 404
  const enArticle = await html("/en/posts/5/");
  const enHead = enArticle.split("</head>")[0];
  assert(enArticle.includes("<h1>Clinical AI Chart Review</h1>"));
  assert(enHead.includes('hreflang="ko" href="https://jisong.dev/posts/5/"'));
  assert(enHead.includes('hreflang="en" href="https://jisong.dev/en/posts/5/"'));
  assert(!enHead.includes('hreflang="ja"'));
  assert(enArticle.includes('href="/en/work/medicalframe/"'));
  assert.equal((await fetchPath("/ja/posts/5/")).status, 404);

  // Pinned post appears in featured section and feed.json (including localized series & recentByLocale)
  const koArchive = await html("/posts/");
  assert(koArchive.includes("대표 글 · 의료를 구조화하다"));
  const feedRes = await fetchPath("/posts/feed.json");
  assert.equal(feedRes.status, 200);
  const feed = await feedRes.json();
  assert.equal(feed.recent[0].id, 5);
  assert.equal(feed.recent[0].pinned, true);
  assert.equal(feed.recent[0].seriesLocalized.en, "Structuring Medicine");
  assert.equal(feed.recentByLocale.en[0].id, 5);
  assert.equal(feed.recent[0].translations.en.href, "/en/posts/5/");
  // "Recent" means newest: an unpinned newer post comes before the pinned one
  db.prepare(
    "INSERT INTO posts (title,subtitle,series,body,media,cover,published,updated,revision,pinned) VALUES('새 글','','기록','<p>새 글</p>','[]','','2026-12-11T00:00:00.000Z','2026-12-11T00:00:00.000Z',1,0)",
  ).run();
  const newer = await (await fetchPath("/posts/feed.json")).json();
  assert.equal(newer.recent[0].title, "새 글");
  assert.equal(newer.recent[1].id, 5);
  assert.equal(newer.recentByLocale.ko[0].title, "새 글");
  assert.equal(newer.recentByLocale.en[0].id, 5);
  assert(feed.byWork["work/medicalframe/"].some((p) => p.id === 5));
  assert(Array.isArray(feed.byWork["work/jisong-dev/"]));

  // Sitemap includes series pages and translated post URL
  const sitemap = await html("/sitemap.xml");
  assert(sitemap.includes("<loc>https://jisong.dev/posts/series/structuring-medicine/</loc>"));
  assert(sitemap.includes("<loc>https://jisong.dev/en/posts/5/</loc>"));
  assert(!sitemap.includes("<loc>https://jisong.dev/ja/posts/5/</loc>"));
});

test("view counts stay private below the public threshold", async () => {
  db.prepare("INSERT OR REPLACE INTO post_views(id, views) VALUES(1, 7), (2, 250)").run();
  const list = await html("/posts/");
  assert.doesNotMatch(list, /조회 7\b/);
  assert.match(list, /조회 250/);
  assert.doesNotMatch(await html("/posts/1/"), /조회 7\b/);
  assert.match(await html("/posts/2/"), /조회 250/);
  db.prepare("DELETE FROM post_views").run();
});

test("descriptions end on a sentence or word boundary", async () => {
  const { clip } = await import("./public.js");
  assert.equal(clip("짧은 글", 160), "짧은 글");
  const long = "첫 문장이다. ".repeat(10) + "2021년 5월에 시험을 봤다";
  const out = clip(long, 80);
  assert.ok(out.length <= 80 && out.endsWith("다."), out);
  const words = "word ".repeat(40);
  assert.match(clip(words, 50), /word…$/);
});
