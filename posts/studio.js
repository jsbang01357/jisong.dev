import { authenticate } from "./auth.js";
import { backupToR2 } from "./backup.js";
import { asset, clean } from "./content.js";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};
const publicMediaHeaders = {
  "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};
const reply = (data, status = 200) => Response.json(data, { status, headers });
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
    if (path === "api/list")
      return reply(
        (
          await db
            .prepare(
              "SELECT id,title,published,updated,revision FROM posts ORDER BY COALESCE(published,updated) DESC,id DESC",
            )
            .all()
        ).results,
      );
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
      });
    return reply("없음", 404);
  }
  if (
    req.method !== "POST" ||
    req.headers.get("Origin") !== url.origin ||
    req.headers.get("X-Studio") !== "1"
  )
    return reply("요청 거부", 403);
  if (+req.headers.get("Content-Length") > 10 * 1024 * 1024)
    return reply("최대 10 MB", 413);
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
  let body;
  try {
    body = clean(p.body);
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
      ].filter(Boolean),
    ),
  ]);
  const values = [
    p.title,
    p.subtitle || "",
    p.series || "",
    body,
    p.cover || "",
    mediaList,
    p.published ? new Date(p.published).toISOString() : null,
    new Date().toISOString(),
  ];
  if (new TextEncoder().encode(body).length > 400000)
    return reply("본문이 너무 깁니다.", 413);
  if (path === "api/import") {
    if (!Number.isSafeInteger(p.source) || p.source < 1)
      return reply("원문 번호 오류", 400);
    const result = await db
      .prepare(
        "INSERT INTO posts(title,subtitle,series,body,cover,media,published,updated,source) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(source) DO NOTHING RETURNING id",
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
          "UPDATE posts SET title=?,subtitle=?,series=?,body=?,cover=?,media=?,published=?,updated=?,revision=revision+1 WHERE id=? AND revision=? RETURNING id,revision",
        )
        .bind(...values, p.id, p.revision)
        .first()
    : await db
        .prepare(
          "INSERT INTO posts(title,subtitle,series,body,cover,media,published,updated) VALUES(?,?,?,?,?,?,?,?) RETURNING id,revision",
        )
        .bind(...values)
        .first();
  if (result && env.BACKUP_BUCKET && ctx?.waitUntil)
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
  return result
    ? reply(result)
    : reply("다른 창의 수정 사항이 있습니다. 백업 후 다시 열어 주세요.", 409);
}
