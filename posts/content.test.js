import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { clean, outline } from "./content.js";
import {
  authenticate,
  changePassword,
  owner,
  recordAttempt,
} from "./auth.js";
import { backupToR2 } from "./backup.js";
import { classifyReferrer, ensureSchema, recordPostHit } from "./migrate.js";
import { media, studio } from "./studio.js";
test("stored markup has no executable attributes or remote embeds", () => {
  assert.equal(
    clean(
      '<script>alert(1)</script><p onclick="f()">글 &amp; <a href="javascript:alert()">링크</a></p>',
    ),
    "<p>글 &amp; 링크</p>",
  );
  assert.throws(() => clean('<img src="https://example.org/test.jpg">'));
});
test("admin fails closed without valid session", async () => {
  for (const url of [
    "https://jisong.dev/admin/",
    "https://example.workers.dev/admin/",
  ]) {
    assert.equal(await owner(new Request(url), {}), false);
    assert.equal(await owner(new Request(url), { LOCAL_PREVIEW: "1" }), false);
  }
});
test("rate limit isolates per-IP lockouts without blocking owner during multi-IP scan", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const sql = {
    exec(q, ...args) {
      const stmt = db.prepare(q);
      if (/^\s*(SELECT|INSERT.*RETURNING)/i.test(q)) {
        const rows = stmt.all(...args);
        return { toArray: () => rows, one: () => rows[0] };
      }
      stmt.run(...args);
      return { toArray: () => [], one: () => undefined };
    },
  };
  for (let i = 0; i < 80; i++) {
    assert.equal(recordAttempt(sql, `203.0.113.${i}`, 1000), true);
  }
  for (let t = 1; t <= 6; t++) {
    assert.equal(recordAttempt(sql, "198.51.100.1", 1000), true);
  }
  assert.equal(recordAttempt(sql, "198.51.100.1", 1000), false);
  assert.equal(recordAttempt(sql, "192.0.2.99", 1000), true);
});
test("login handles malformed PASSWORD_MAC cleanly with 401 instead of 500", async () => {
  const body = "email=owner%40example.com&password=test";
  const req = new Request("https://jisong.dev/admin/login", {
    method: "POST",
    headers: {
      Origin: "https://jisong.dev",
      "Content-Type": "application/x-www-form-urlencoded",
      "Content-Length": String(body.length),
    },
    body,
  });
  const res = await authenticate(req, {
    AUTH_KEY: "x".repeat(64),
    OWNER_EMAIL: "owner@example.com",
    PASSWORD_MAC: "short",
    store: { attempt: async () => true },
  });
  assert.equal(res.status, 401);

  // Safari with Referrer-Policy: no-referrer sends Origin: null + Sec-Fetch-Site: same-origin
  const safariSameOrigin = new Request("https://jisong.dev/admin/login", {
    method: "POST",
    headers: {
      Origin: "null",
      "Sec-Fetch-Site": "same-origin",
      "Content-Type": "application/x-www-form-urlencoded",
      "Content-Length": String(body.length),
    },
    body,
  });
  const safariRes = await authenticate(safariSameOrigin, {
    AUTH_KEY: "x".repeat(64),
    OWNER_EMAIL: "owner@example.com",
    PASSWORD_MAC: "short",
    store: { attempt: async () => true },
  });
  assert.equal(safariRes.status, 401);

  // Cross-site Origin: null must still fail closed with 403
  const crossSiteNull = new Request("https://jisong.dev/admin/login", {
    method: "POST",
    headers: {
      Origin: "null",
      "Sec-Fetch-Site": "cross-site",
      "Content-Type": "application/x-www-form-urlencoded",
      "Content-Length": String(body.length),
    },
    body,
  });
  const crossRes = await authenticate(crossSiteNull, {
    AUTH_KEY: "x".repeat(64),
    OWNER_EMAIL: "owner@example.com",
    PASSWORD_MAC: "short",
    store: { attempt: async () => true },
  });
  assert.equal(crossRes.status, 403);
});
test("public media is indexable and cacheable while unpublished media stays 404 and admin media stays noindex", async () => {
  const pubImg = "/posts/media/" + "a".repeat(64) + ".webp";
  const privImg = "/posts/media/" + "b".repeat(64) + ".webp";
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const ins = db.prepare(
    "INSERT INTO posts(title,subtitle,series,body,cover,media,published,updated) VALUES('t','','','<p>x</p>','',?,?,?)",
  );
  ins.run(
    JSON.stringify([pubImg]),
    "2020-01-01T00:00:00.000Z",
    "2020-01-01T00:00:00.000Z",
  );
  ins.run(
    JSON.stringify([privImg]),
    "2999-01-01T00:00:00.000Z",
    "2020-01-01T00:00:00.000Z",
  );
  const env = {
    DB: {
      prepare: (q) => ({
        bind: (...args) => ({ first: () => db.prepare(q).get(...args) }),
      }),
    },
    store: { image: async () => [new Uint8Array([1, 2, 3])] },
  };
  const pubRes = await media(env, pubImg, false);
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.headers.get("X-Robots-Tag"), null);
  assert.match(pubRes.headers.get("Cache-Control"), /^public, max-age=31536000, immutable$/);

  const privRes = await media(env, privImg, false);
  assert.equal(privRes.status, 404);

  const adminRes = await media(env, privImg, true);
  assert.equal(adminRes.status, 200);
  assert.equal(adminRes.headers.get("X-Robots-Tag"), "noindex");
  assert.equal(adminRes.headers.get("Cache-Control"), "private, no-store");
});
test("R2 backup snapshots posts/versions, deduplicates media, and preserves monthly snapshots on prune", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const imgA = "a".repeat(64) + ".webp";
  const imgB = "b".repeat(64) + ".png";
  db.prepare(
    "INSERT INTO posts(title,subtitle,series,body,cover,media,published,updated) VALUES('글1','','','<p>본문</p>','',?,?,?)",
  ).run(
    JSON.stringify(["/posts/media/" + imgA]),
    "2026-12-01T00:00:00.000Z",
    "2026-12-01T00:00:00.000Z",
  );
  db.prepare(
    "UPDATE posts SET title='글1 수정', revision=revision+1 WHERE id=1",
  ).run();
  db.prepare("INSERT INTO images VALUES(?,0,?)").run(
    imgA,
    new Uint8Array([1, 2, 3]),
  );
  db.prepare("INSERT INTO images VALUES(?,0,?)").run(
    imgB,
    new Uint8Array([4, 5]),
  );

  const objects = new Map([
    ["snapshots/2026-08-01/posts.json", "{}"],
    ["snapshots/2026-08-15/posts.json", "{}"],
  ]);
  const bucket = {
    async put(key, val) {
      objects.set(key, val);
    },
    async head(key) {
      return objects.has(key) ? { key } : null;
    },
    async list({ prefix }) {
      return {
        objects: [...objects.keys()]
          .filter((k) => k.startsWith(prefix))
          .map((key) => ({ key })),
        truncated: false,
      };
    },
    async delete(keys) {
      for (const k of keys) objects.delete(k);
    },
  };
  const env = {
    BACKUP_BUCKET: bucket,
    DB: {
      prepare: (q) => ({
        all: () => ({ results: db.prepare(q).all() }),
      }),
    },
    store: {
      image: async (name) => [
        db
          .prepare("SELECT data FROM images WHERE name=?")
          .get(name).data.buffer,
      ],
    },
  };

  const now = new Date("2026-12-17T12:00:00.000Z");
  const first = await backupToR2(env, { now });
  assert.equal(first.posts, 1);
  assert.equal(first.versions, 1);
  assert.equal(first.imagesTotal, 2);
  assert.equal(first.imagesUploaded, 2);
  assert.equal(first.snapshotsPruned, 1);
  assert.equal(objects.has("snapshots/2026-08-01/posts.json"), true);
  assert.equal(objects.has("snapshots/2026-08-15/posts.json"), false);
  assert.equal(objects.has("snapshots/2026-12-17/posts.json"), true);
  assert.equal(objects.has("snapshots/2026-12-17/versions.json"), true);
  assert.equal(objects.has("media/" + imgA), true);
  assert.equal(objects.has("media/" + imgB), true);

  const second = await backupToR2(env, { quick: true, now });
  assert.equal(second.imagesUploaded, 0);
});
test("ensureSchema migrates pre-P2 posts table non-destructively and records post hits/referrers", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE posts(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source INTEGER UNIQUE,
      title TEXT NOT NULL, subtitle TEXT NOT NULL, series TEXT NOT NULL,
      body TEXT NOT NULL, cover TEXT NOT NULL, media TEXT NOT NULL,
      published TEXT, updated TEXT NOT NULL, revision INTEGER DEFAULT 1
    );
    INSERT INTO posts(title,subtitle,series,body,cover,media,published,updated)
    VALUES('기존 글','','의료를 구조화하다','<p>원문</p>','','[]','2026-12-01T00:00:00.000Z','2026-12-01T00:00:00.000Z');
    INSERT INTO posts(title,subtitle,series,body,cover,media,published,updated)
    VALUES('예약 글','','','<p>비공개</p>','','[]','2999-01-01T00:00:00.000Z','2026-12-01T00:00:00.000Z');
  `);
  const sql = {
    exec(q, ...args) {
      if (!args.length && q.includes(";") && !/^\s*PRAGMA/i.test(q)) {
        db.exec(q);
        return { toArray: () => [], one: () => undefined };
      }
      const stmt = db.prepare(q);
      if (/^\s*(SELECT|PRAGMA|INSERT.*RETURNING)/i.test(q)) {
        const rows = stmt.all(...args);
        return { toArray: () => rows, one: () => rows[0] };
      }
      stmt.run(...args);
      return { toArray: () => [], one: () => undefined };
    },
  };
  ensureSchema(sql, readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const migrated = db.prepare("SELECT pinned, related, translations FROM posts WHERE id=1").get();
  assert.deepEqual(
    { ...migrated },
    { pinned: 0, related: "[]", translations: "{}" },
  );
  assert.equal(classifyReferrer("https://www.google.com/search?q=jisong"), "google");
  assert.equal(classifyReferrer("https://chatgpt.com/"), "ai-search");
  assert.equal(classifyReferrer(""), "direct");
  assert.equal(
    recordPostHit(sql, 1, "https://search.naver.com/search.naver", new Date("2026-12-18T00:00:00Z")),
    true,
  );
  assert.equal(
    recordPostHit(sql, 2, "https://google.com", new Date("2026-12-18T00:00:00Z")),
    false,
  );
  assert.equal(db.prepare("SELECT views FROM post_views WHERE id=1").get().views, 1);
  assert.equal(
    db.prepare("SELECT hits FROM referrers WHERE id=1 AND source='naver'").get().hits,
    1,
  );
});
test("in-app password change updates auth_config, rotates session, and yields when Worker secret changes", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const email = "owner@example.com";
  const initialKey = "a".repeat(64);
  const enc = new TextEncoder();
  async function macFor(keyStr, pw) {
    const k = await crypto.subtle.importKey(
      "raw",
      enc.encode(keyStr),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sig = new Uint8Array(
      await crypto.subtle.sign("HMAC", k, enc.encode(JSON.stringify([email, pw]))),
    );
    return btoa(String.fromCharCode(...sig));
  }
  const env = {
    AUTH_KEY: initialKey,
    OWNER_EMAIL: email,
    PASSWORD_MAC: await macFor(initialKey, "old-pass-123"),
    store: { attempt: async () => true },
    DB: {
      prepare(q) {
        const stmt = db.prepare(q);
        const run = (args) => ({
          first: async () => stmt.get(...args) ?? null,
          all: async () => {
            if (/^\s*SELECT/i.test(q)) return { results: stmt.all(...args) };
            stmt.run(...args);
            return { results: [] };
          },
        });
        return {
          bind: (...args) => run(args),
          all: () => run([]).all(),
          first: () => run([]).first(),
        };
      },
    },
  };
  const badRes = await changePassword(
    new Request("https://jisong.dev/admin/api/password", {
      method: "POST",
      body: JSON.stringify({ currentPassword: "wrong", newPassword: "new-pass-456" }),
    }),
    env,
  );
  assert.equal(badRes.status, 401);

  const okRes = await changePassword(
    new Request("https://jisong.dev/admin/api/password", {
      method: "POST",
      body: JSON.stringify({ currentPassword: "old-pass-123", newPassword: "new-pass-456" }),
    }),
    env,
  );
  assert.equal(okRes.status, 200);
  const cookie = okRes.headers.get("Set-Cookie").split(";")[0];
  assert.equal(
    await owner(
      new Request("https://jisong.dev/admin/", { headers: { Cookie: cookie } }),
      env,
    ),
    true,
  );

  // Rotating Worker secret externally supersedes in-DB override
  const cliKey = "b".repeat(64);
  env.AUTH_KEY = cliKey;
  env.PASSWORD_MAC = await macFor(cliKey, "cli-reset-789");
  assert.equal(
    await owner(
      new Request("https://jisong.dev/admin/", { headers: { Cookie: cookie } }),
      env,
    ),
    false,
  );
});
test("server draft sync saves, loads, and clears automatically on post save", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const env = {
    LOCAL_PREVIEW: "1",
    DB: {
      prepare(q) {
        const stmt = db.prepare(q);
        const exec = (args) => ({
          first: async () =>
            /RETURNING|^\s*SELECT/i.test(q) ? (stmt.get(...args) ?? null) : (stmt.run(...args), null),
          all: async () =>
            /RETURNING|^\s*SELECT/i.test(q) ? { results: stmt.all(...args) } : (stmt.run(...args), { results: [] }),
        });
        return {
          bind: (...args) => exec(args),
          all: () => exec([]).all(),
          first: () => exec([]).first(),
        };
      },
    },
  };
  const postReq = (path, body) =>
    new Request("http://127.0.0.1:8792/admin/" + path, {
      method: "POST",
      headers: {
        Origin: "http://127.0.0.1:8792",
        "X-Studio": "1",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  const saveDraft = await studio(
    postReq("api/draft", { key: "new", payload: { title: "초안", body: "<p>내용</p>" } }),
    env,
  );
  assert.equal(saveDraft.status, 200);
  const loaded = await (
    await studio(new Request("http://127.0.0.1:8792/admin/api/draft-new"), env)
  ).json();
  assert.equal(JSON.parse(loaded.draft.payload).title, "초안");

  const savedPost = await studio(
    postReq("api/save", {
      title: "발행 글",
      body: "<p>본문</p>",
      pinned: true,
      related: ["work/medicalframe/"],
      translations: { en: { title: "Published Post", subtitle: "Sub", body: "<p>Body</p>" } },
    }),
    env,
  );
  assert.equal(savedPost.status, 200);
  const afterSave = await (
    await studio(new Request("http://127.0.0.1:8792/admin/api/draft-new"), env)
  ).json();
  assert.equal(afterSave.draft, null);
});
test("replace-media swaps an image in body, cover, media and translations without touching updated", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const from = "/posts/media/" + "a".repeat(64) + ".png";
  const to = "/posts/media/" + "b".repeat(64) + ".webp";
  db.prepare(
    "INSERT INTO posts(title,subtitle,series,body,cover,media,published,updated,translations) VALUES(?,?,?,?,?,?,?,?,?)",
  ).run("글", "", "", `<p><img loading="lazy" src="${from}" alt=""></p>`, from, JSON.stringify([from]), "2026-01-01T00:00:00.000Z", "2026-01-02T00:00:00.000Z", JSON.stringify({ en: { title: "T", body: `<img src="${from}">` } }));
  db.prepare(
    "INSERT INTO posts(title,subtitle,series,body,cover,media,published,updated) VALUES(?,?,?,?,?,?,?,?)",
  ).run("무관", "", "", "<p>x</p>", "", "[]", null, "2026-01-02T00:00:00.000Z");
  const env = {
    LOCAL_PREVIEW: "1",
    store: { image: async (name) => (name === to.slice(13) ? [new ArrayBuffer(1)] : null) },
    DB: {
      prepare(q) {
        const stmt = db.prepare(q);
        const exec = (args) => ({
          all: async () => ({ results: stmt.all(...args) }),
          first: async () => stmt.get(...args) ?? null,
        });
        return { bind: (...args) => exec(args), all: () => exec([]).all(), first: () => exec([]).first() };
      },
    },
  };
  const call = (body) =>
    studio(
      new Request("http://127.0.0.1:8792/admin/api/replace-media", {
        method: "POST",
        headers: { Origin: "http://127.0.0.1:8792", "X-Studio": "1" },
        body: JSON.stringify(body),
      }),
      env,
    );
  assert.equal((await call({ from, to: "/posts/media/" + "c".repeat(64) + ".webp" })).status, 400);
  assert.equal((await call({ from: "/etc/passwd", to })).status, 400);
  const res = await call({ from, to });
  assert.deepEqual(await res.json(), { posts: 1 });
  const row = db.prepare("SELECT * FROM posts WHERE id=1").get();
  assert.ok(!JSON.stringify(row).includes(from));
  assert.equal(row.cover, to);
  assert.equal(row.updated, "2026-01-02T00:00:00.000Z");
  assert.equal(row.revision, 2);
  assert.equal((await call({ from, to })).status, 200);
  assert.equal(db.prepare("SELECT count(*) AS n FROM versions").get().n, 1);
  db.prepare("INSERT INTO posts(title,subtitle,series,body,cover,media,published,updated,source) VALUES('브런치','','',?,'',?,'2020-01-01T00:00:00.000Z','2026-12-01T00:00:00.000Z',7)").run(`<p><img loading="lazy" src="${to}" alt=""></p>`, JSON.stringify([to]));
  const next = "/posts/media/" + "d".repeat(64) + ".webp";
  env.store.image = async () => [new ArrayBuffer(1)];
  await call({ from: to, to: next });
  const imported = db.prepare("SELECT updated, revision FROM posts WHERE source=7").get();
  assert.equal(imported.updated, "2020-01-01T00:00:00.000Z");
  assert.equal(imported.revision, 2);
});
test("edge cache stores 200s, keeps browser headers, skips queries, and purge covers every language", async () => {
  const { cachedPublic, purgePublic } = await import("./edge.js");
  const store = new Map();
  const cache = {
    match: async (r) => store.get(r.url)?.clone(),
    put: async (r, res) => store.set(r.url, res),
    delete: async (r) => store.delete(r.url),
  };
  let renders = 0;
  const render = () => {
    renders++;
    return new Response("<p>글</p>", { headers: { "Cache-Control": "no-store", "Content-Type": "text/html" } });
  };
  const url = new URL("https://jisong.dev/posts/3/");
  const first = await cachedPublic(new Request(url), url, render, { cache });
  const second = await cachedPublic(new Request(url), url, render, { cache });
  assert.equal(renders, 1);
  assert.equal(first.headers.get("X-Edge-Cache"), "MISS");
  assert.equal(second.headers.get("X-Edge-Cache"), "HIT");
  assert.equal(second.headers.get("Cache-Control"), "no-store");
  assert.equal(await second.text(), "<p>글</p>");
  assert.match(store.get(url.href).headers.get("Cache-Control"), /max-age=120/);
  const q = new URL("https://jisong.dev/posts/3/?x=1");
  await cachedPublic(new Request(q), q, render, { cache });
  assert.equal(renders, 2);
  const missing = new URL("https://jisong.dev/posts/999/");
  await cachedPublic(new Request(missing), missing, () => new Response("no", { status: 404 }), { cache });
  assert.equal(store.has(missing.href), false);
  const env = { DB: { prepare: () => ({ all: async () => ({ results: [{ id: 3, series: "어느 공대생의 의전원 도전기" }] }) }) } };
  for (const p of ["/en/posts/3/", "/ja/posts/", "/rss.xml"]) store.set("https://jisong.dev" + p, new Response("x"));
  await purgePublic(env, "https://jisong.dev", cache);
  assert.equal(store.size, 0);
});

test("article headings start at h2, never skip a level, and drop empty ones", () => {
  assert.equal(outline("<h3>가</h3><p>글</p><h3>나</h3>"), '<h3 aria-level="2">가</h3><p>글</p><h3 aria-level="2">나</h3>');
  assert.equal(outline("<h2>가</h2><h3>나</h3><h2>다</h2>"), "<h2>가</h2><h3>나</h3><h2>다</h2>");
  assert.equal(outline("<h2>가</h2><h4>나</h4>"), '<h2>가</h2><h4 aria-level="3">나</h4>');
  assert.equal(outline("<h3><br></h3>"), "<p><br></p>");
});
