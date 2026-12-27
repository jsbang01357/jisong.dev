import { authenticate, changePassword, isSameOriginPost } from "./auth.js";
import { backupToR2 } from "./backup.js";
import { asset, clean } from "./content.js";
import { PORTFOLIO_WORKS } from "./series.js";
const headers = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};
const publicMediaHeaders = {
  "Cache-Control": "public, max-age=31536000, immutable",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};
const reply = (data, status = 200) => Response.json(data, { status, headers });

function sanitizeRelated(input) {
  if (!Array.isArray(input)) return "[]";
  const valid = [...new Set(input.filter((k) => PORTFOLIO_WORKS[k]))];
  return JSON.stringify(valid);
}

function sanitizeTranslations(input) {
  if (!input || typeof input !== "object") return { json: "{}", media: [] };
  const out = {};
  const extraMedia = [];
  for (const lang of ["en", "ja"]) {
    const item = input[lang];
    if (!item || typeof item !== "object") continue;
    const title = String(item.title ?? "").trim();
    const subtitle = String(item.subtitle ?? "").trim();
    const rawBody = String(item.body ?? "").trim();
    if (!title && !rawBody) continue;
    if (!title || title.length > 250 || !rawBody) {
      throw Error(
        (lang === "en" ? "영어" : "일본어") +
          " 번역은 제목과 본문을 모두 입력해 주세요.",
      );
    }
    const cleaned = clean(rawBody);
    if (new TextEncoder().encode(cleaned).length > 400000) {
      throw Error("번역 본문이 너무 깁니다.");
    }
    for (const m of cleaned.matchAll(/<img loading="lazy" src="([^"]+)"/g)) {
      extraMedia.push(m[1]);
    }
    out[lang] = { title, subtitle, body: cleaned };
  }
  return { json: JSON.stringify(out), media: extraMedia };
}

export async function media(env, path, admin) {
  if (!asset.test(path)) return new Response(null, { status: 404 });
  if (
    !admin &&
    !(await env.DB.prepare(
      "SELECT 1 FROM posts WHERE published<=? AND instr(media,?)>0 LIMIT 1",
    )
      .bind(new Date().toISOString(), JSON.stringify(path))
      .first())
  )
    return new Response(null, { status: 404 });
  const obj = await env.store.image(path.slice(13));
  if (!obj) return new Response(null, { status: 404 });
  return new Response(new Blob(obj), {
    headers: {
      ...(admin ? headers : publicMediaHeaders),
      "Content-Type": "image/" + path.split(".").pop(),
    },
  });
}

export async function studio(req, env, ctx) {
  const gate = await authenticate(req, env);
  if (gate) return gate;
  const url = new URL(req.url),
    path = url.pathname.slice(7),
    db = env.DB;
  if (req.method === "GET") {
    if (!path)
      return new Response(
        '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>글 관리 · 방지송</title><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/posts.css"><main id="studio"></main><script src="/studio.js"></script></html>',
        { headers: { ...headers, "Content-Type": "text/html;charset=utf-8" } },
      );
    if (path.startsWith("media/")) return media(env, "/posts/" + path, true);
    if (path === "api/list") {
      const posts = (
        await db
          .prepare(
            "SELECT p.id, p.title, p.series, p.published, p.updated, p.revision, p.pinned, p.translations, COALESCE(v.views, 0) AS views, EXISTS(SELECT 1 FROM drafts d WHERE d.key = CAST(p.id AS TEXT)) AS hasDraft FROM posts p LEFT JOIN post_views v ON v.id = p.id ORDER BY p.pinned DESC, COALESCE(p.published, p.updated) DESC, p.id DESC",
          )
          .all()
      ).results;
      return reply(posts);
    }
    if (path === "api/draft-new") {
      const draft = await db
        .prepare("SELECT payload, updated FROM drafts WHERE key='new'")
        .bind()
        .first();
      return reply({ draft });
    }
    if (path === "api/stats") {
      const dayNow = Date.now() + 9 * 3600 * 1000;
      const d7 = new Date(dayNow - 6 * 86400 * 1000).toISOString().slice(0, 10);
      const d30 = new Date(dayNow - 29 * 86400 * 1000)
        .toISOString()
        .slice(0, 10);
      const totalRow = await db
        .prepare("SELECT COALESCE(SUM(views), 0) AS total FROM post_views")
        .bind()
        .first();
      const weekRow = await db
        .prepare(
          "SELECT COALESCE(SUM(views), 0) AS total FROM daily_views WHERE day >= ?",
        )
        .bind(d7)
        .first();
      const monthRow = await db
        .prepare(
          "SELECT COALESCE(SUM(views), 0) AS total FROM daily_views WHERE day >= ?",
        )
        .bind(d30)
        .first();
      const topPosts = (
        await db
          .prepare(
            "SELECT p.id, p.title, p.series, v.views FROM post_views v JOIN posts p ON p.id = v.id WHERE v.views > 0 ORDER BY v.views DESC, p.id DESC LIMIT 15",
          )
          .all()
      ).results;
      const sources = (
        await db
          .prepare(
            "SELECT source, SUM(hits) AS hits FROM referrers GROUP BY source ORDER BY hits DESC LIMIT 12",
          )
          .all()
      ).results;
      return reply({
        totalViews: totalRow?.total ?? 0,
        last7Days: weekRow?.total ?? 0,
        last30Days: monthRow?.total ?? 0,
        topPosts,
        sources,
      });
    }
    if (path === "api/backup")
      return reply({
        posts: (await db.prepare("SELECT * FROM posts").all()).results,
        versions: (
          await db.prepare("SELECT snapshot FROM versions").all()
        ).results.map((r) => JSON.parse(r.snapshot)),
      });
    const m = path.match(/^api\/(\d+)$/);
    if (m)
      return reply({
        post: await db
          .prepare("SELECT * FROM posts WHERE id=?")
          .bind(m[1])
          .first(),
        history: (
          await db
            .prepare(
              "SELECT snapshot FROM versions WHERE id=? ORDER BY revision DESC",
            )
            .bind(m[1])
            .all()
        ).results.map((r) => JSON.parse(r.snapshot)),
        draft: await db
          .prepare("SELECT payload, updated FROM drafts WHERE key=?")
          .bind(m[1])
          .first(),
      });
    return reply("없음", 404);
  }
  if (
    req.method !== "POST" ||
    !isSameOriginPost(req, url) ||
    req.headers.get("X-Studio") !== "1"
  )
    return reply("요청 거부", 403);
  if (+req.headers.get("Content-Length") > 10 * 1024 * 1024)
    return reply("최대 10 MB", 413);
  if (path === "api/password") {
    return changePassword(req, env);
  }
  if (path === "api/draft") {
    const d = await req.json();
    const key = d?.key === "new" ? "new" : /^\d+$/.test(String(d?.key)) ? String(d.key) : null;
    if (!key || !d?.payload || typeof d.payload !== "object")
      return reply("임시 원고 형식 오류", 400);
    const raw = JSON.stringify(d.payload);
    if (new TextEncoder().encode(raw).length > 600000)
      return reply("임시 원고가 너무 깁니다.", 413);
    const updated = new Date().toISOString();
    await db
      .prepare(
        "INSERT INTO drafts(key, payload, updated) VALUES(?, ?, ?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload, updated=excluded.updated",
      )
      .bind(key, raw, updated)
      .all();
    return reply({ ok: true, updated });
  }
  if (path === "api/draft-clear") {
    const d = await req.json();
    const key = d?.key === "new" ? "new" : /^\d+$/.test(String(d?.key)) ? String(d.key) : null;
    if (!key) return reply("키 오류", 400);
    await db.prepare("DELETE FROM drafts WHERE key=?").bind(key).all();
    return reply({ ok: true });
  }
  if (path === "api/image") {
    const bytes = new Uint8Array(await req.arrayBuffer());
    const sig = String.fromCharCode(...bytes.slice(0, 12));
    const type = sig.startsWith("\x89PNG\r\n\x1a\n")
      ? "png"
      : sig.startsWith("\xff\xd8\xff")
        ? "jpeg"
        : sig.startsWith("GIF8")
          ? "gif"
          : sig.startsWith("RIFF") && sig.endsWith("WEBP")
            ? "webp"
            : null;
    if (!type || bytes.length > 10 * 1024 * 1024)
      return reply("PNG, JPEG, GIF, WebP만 지원합니다.", 400);
    const hash = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      (b) => b.toString(16).padStart(2, "0"),
    ).join("");
    const name = hash + "." + type;
    await env.store.saveImage(name, bytes);
    return reply({ url: "/posts/media/" + name });
  }
  if (path === "api/replace-media") {
    const d = await req.json();
    if (!asset.test(d?.from) || !asset.test(d?.to) || d.from === d.to)
      return reply("이미지 주소 오류", 400);
    if (!(await env.store.image(d.to.slice("/posts/media/".length))))
      return reply("새 이미지가 없습니다.", 400);
    // Re-encoding is not an editorial change: keep dateModified and sitemap
    // lastmod. An untouched Brunch import (revision 1) derives them from
    // `published`, so pin `updated` there before revision moves past 1.
    // Bumping revision keeps the history trigger's (id, revision) unique.
    const rows = (
      await db
        .prepare(
          "UPDATE posts SET body=replace(body,?1,?2), cover=CASE WHEN cover=?1 THEN ?2 ELSE cover END, media=replace(media,?1,?2), translations=replace(translations,?1,?2), updated=CASE WHEN source IS NOT NULL AND revision=1 THEN COALESCE(published,updated) ELSE updated END, revision=revision+1 WHERE instr(body,?1)>0 OR cover=?1 OR instr(translations,?1)>0 RETURNING id",
        )
        .bind(d.from, d.to)
        .all()
    ).results;
    return reply({ posts: rows.length });
  }
  if (path === "api/backup-r2") {
    if (!env.BACKUP_BUCKET)
      return reply("R2 백업 버킷이 연결되지 않았습니다.", 503);
    return reply(await backupToR2(env));
  }
  if (!["api/import", "api/save"].includes(path)) return reply("없음", 404);
  const p = await req.json();
  if (
    !p.title?.trim() ||
    p.title.length > 250 ||
    typeof p.body !== "string" ||
    (p.cover && !asset.test(p.cover))
  )
    return reply("제목 또는 표지를 확인해 주세요.", 400);
  let body, tr;
  try {
    body = clean(p.body);
    tr = sanitizeTranslations(p.translations);
  } catch (e) {
    return reply(e.message, 400);
  }
  const mediaList = JSON.stringify([
    ...new Set(
      [
        p.cover,
        ...Array.from(
          body.matchAll(/<img loading="lazy" src="([^"]+)"/g),
          (m) => m[1],
        ),
        ...tr.media,
      ].filter(Boolean),
    ),
  ]);
  const pinned = p.pinned ? 1 : 0;
  const related = sanitizeRelated(p.related);
  const values = [
    p.title,
    p.subtitle || "",
    p.series || "",
    body,
    p.cover || "",
    mediaList,
    p.published ? new Date(p.published).toISOString() : null,
    new Date().toISOString(),
    pinned,
    related,
    tr.json,
  ];
  if (new TextEncoder().encode(body).length > 400000)
    return reply("본문이 너무 깁니다.", 413);
  if (path === "api/import") {
    if (!Number.isSafeInteger(p.source) || p.source < 1)
      return reply("원문 번호 오류", 400);
    const result = await db
      .prepare(
        "INSERT INTO posts(title,subtitle,series,body,cover,media,published,updated,pinned,related,translations,source) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(source) DO NOTHING RETURNING id",
      )
      .bind(...values, p.source)
      .first();
    if (result?.id && env.BACKUP_BUCKET && ctx?.waitUntil)
      ctx.waitUntil(
        backupToR2(env, { quick: true }).catch((err) =>
          console.error(
            JSON.stringify({
              event: "r2_quick_backup_failed",
              error: String(err),
            }),
          ),
        ),
      );
    return reply(result || { skipped: true });
  }
  const result = p.id
    ? await db
        .prepare(
          "UPDATE posts SET title=?,subtitle=?,series=?,body=?,cover=?,media=?,published=?,updated=?,pinned=?,related=?,translations=?,revision=revision+1 WHERE id=? AND revision=? RETURNING id,revision",
        )
        .bind(...values, p.id, p.revision)
        .first()
    : await db
        .prepare(
          "INSERT INTO posts(title,subtitle,series,body,cover,media,published,updated,pinned,related,translations) VALUES(?,?,?,?,?,?,?,?,?,?,?) RETURNING id,revision",
        )
        .bind(...values)
        .first();
  if (result) {
    await db
      .prepare("DELETE FROM drafts WHERE key=?")
      .bind(p.id ? String(p.id) : "new")
      .all();
    if (env.BACKUP_BUCKET && ctx?.waitUntil)
      ctx.waitUntil(
        backupToR2(env, { quick: true }).catch((err) =>
          console.error(
            JSON.stringify({
              event: "r2_quick_backup_failed",
              error: String(err),
            }),
          ),
        ),
      );
  }
  return result
    ? reply(result)
    : reply("다른 창의 수정 사항이 있습니다. 백업 후 다시 열어 주세요.", 409);
}
