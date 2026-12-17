const encode = (s) => new TextEncoder().encode(s);
const cookie = "__Host-jisong";
const token = (req) =>
  req.headers
    .get("Cookie")
    ?.match(/(?:^|; *)__Host-jisong=([a-f0-9-]{36})\b/)?.[1];
const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  "Referrer-Policy": "no-referrer",
};
function page(status = 200, msg = "") {
  return new Response(
    `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>글 관리 로그인 · 방지송</title><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/posts.css"><main id="studio"><a href="/posts/">← 전체 글</a><form class="signin" action="/admin/login" method="post"><h1>글 관리</h1><label>이메일<input type="email" name="email" autocomplete="username" required></label><label>비밀번호<input type="password" name="password" autocomplete="current-password" required></label><button class="primary">로그인</button><p role="alert">${msg}</p></form></main></html>`,
    {
      status,
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
    },
  );
}
async function sign(env, text) {
  const key = await crypto.subtle.importKey(
    "raw",
    encode(env.AUTH_KEY),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encode(text)));
}
async function digest(env, id) {
  return btoa(String.fromCharCode(...(await sign(env, "session:" + id))));
}
const local = (u, env) =>
  env.LOCAL_PREVIEW === "1" &&
  u.hostname === "127.0.0.1" &&
  u.protocol === "http:";
function enabled(u, env) {
  return (
    u.origin === "https://jisong.dev" &&
    env.AUTH_KEY?.length >= 32 &&
    env.OWNER_EMAIL &&
    env.PASSWORD_MAC
  );
}
export async function owner(req, env) {
  const u = new URL(req.url);
  if (local(u, env)) return true;
  const id = token(req);
  if (!enabled(u, env) || !id) return false;
  return !!(await env.DB.prepare(
    "SELECT 1 FROM sessions WHERE digest=? AND until>?",
  )
    .bind(await digest(env, id), Date.now())
    .first());
}
function redirect(id = "") {
  return new Response(null, {
    status: 303,
    headers: {
      ...headers,
      Location: "/admin/",
      "Set-Cookie":
        cookie +
        "=" +
        id +
        "; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=" +
        (id ? 28800 : 0),
    },
  });
}
export async function authenticate(req, env) {
  const u = new URL(req.url);
  const deny = () => new Response("Forbidden", { status: 403, headers });
  if (local(u, env)) return null;
  if (!enabled(u, env)) return deny();
  if (req.method === "POST" && req.headers.get("Origin") !== u.origin)
    return deny();
  if (req.method === "POST" && u.pathname === "/admin/logout") {
    if (token(req))
      await env.DB.prepare("DELETE FROM sessions WHERE digest=?")
        .bind(await digest(env, token(req)))
        .all();
    return redirect();
  }
  if (req.method === "POST" && u.pathname === "/admin/login") {
    if (
      !req.headers
        .get("Content-Type")
        ?.startsWith("application/x-www-form-urlencoded") ||
      Number(req.headers.get("Content-Length")) > 4096
    )
      return deny();
    const ip = req.headers.get("CF-Connecting-IP") || "unknown";
    if (!(await env.store.attempt(ip)))
      return page(429, "잠시 후 다시 시도해 주세요.");
    const form = new URLSearchParams(await req.text());
    const email = (form.get("email") || "").trim().toLowerCase();
    const mac = await sign(env, JSON.stringify([email, form.get("password")]));
    let expected;
    try {
      expected = Uint8Array.from(atob(env.PASSWORD_MAC.trim()), (c) =>
        c.charCodeAt(0),
      );
    } catch {
      expected = new Uint8Array(0);
    }
    if (
      mac.byteLength !== expected.byteLength ||
      !crypto.subtle.timingSafeEqual(mac, expected) ||
      email !== env.OWNER_EMAIL
    )
      return page(401, "이메일과 비밀번호를 확인해 주세요.");
    const id = crypto.randomUUID();
    await env.DB.prepare("DELETE FROM attempts WHERE ip=?").bind(ip).all();
    await env.DB.prepare("DELETE FROM sessions WHERE until<=?")
      .bind(Date.now())
      .all();
    await env.DB.prepare("INSERT INTO sessions VALUES(?,?)")
      .bind(await digest(env, id), Date.now() + 28800000)
      .all();
    return redirect(id);
  }
  if (await owner(req, env)) return null;
  return req.method === "GET" && u.pathname === "/admin/" ? page() : deny();
}
export function recordAttempt(sql, ip, now = Date.now()) {
  sql.exec("DELETE FROM attempts WHERE until<=?", now);
  if (!sql.exec("SELECT 1 FROM attempts WHERE ip=?", ip).toArray().length) {
    const { n } = sql.exec("SELECT count(*) n FROM attempts").one();
    if (n >= 1024)
      sql.exec(
        "DELETE FROM attempts WHERE ip IN (SELECT ip FROM attempts ORDER BY until ASC LIMIT 256)",
      );
  }
  const result = sql
    .exec(
      "INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(ip) DO UPDATE SET tries=tries+1 RETURNING tries",
      ip,
      now + 600000,
    )
    .one();
  return result.tries <= 6;
}
