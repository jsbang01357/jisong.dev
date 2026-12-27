const encode = (s) => new TextEncoder().encode(s);
const cookie = "__Host-jisong";
const token = (req) =>
  req.headers
    .get("Cookie")
    ?.match(/(?:^|; *)__Host-jisong=([a-f0-9-]{36})\b/)?.[1];
const headers = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  "Referrer-Policy": "same-origin",
};
export function isSameOriginPost(req, u) {
  const origin = req.headers.get("Origin");
  if (origin === u.origin) return true;
  return (
    (!origin || origin === "null") &&
    req.headers.get("Sec-Fetch-Site") === "same-origin"
  );
}
function page(status = 200, msg = "") {
  return new Response(
    `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>글 관리 로그인 · 방지송</title><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/posts.css"><main id="studio"><a href="/posts/">← 전체 글</a><form class="signin" action="/admin/login" method="post"><h1>글 관리</h1><label>이메일<input type="email" name="email" autocomplete="username" required></label><label>비밀번호<input type="password" name="password" autocomplete="current-password" required></label><button class="primary">로그인</button><p role="alert">${msg}</p></form></main></html>`,
    {
      status,
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
    },
  );
}
async function signWithKey(authKey, text) {
  const key = await crypto.subtle.importKey(
    "raw",
    encode(authKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encode(text)));
}
async function sha256Hex(text) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", encode(text))),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
async function secretTag(env) {
  return sha256Hex(`${env.AUTH_KEY || ""}:${env.PASSWORD_MAC || ""}`);
}
async function activeCredentials(env) {
  const fallback = { authKey: env.AUTH_KEY, passwordMac: env.PASSWORD_MAC };
  if (!env.DB) return fallback;
  try {
    const { results } = await env.DB.prepare(
      "SELECT k, v FROM auth_config",
    ).all();
    if (!results?.length) return fallback;
    const map = Object.fromEntries(results.map((r) => [r.k, r.v]));
    if (
      map.auth_key?.length >= 32 &&
      map.password_mac &&
      map.secret_tag === (await secretTag(env))
    ) {
      return { authKey: map.auth_key, passwordMac: map.password_mac };
    }
  } catch {}
  return fallback;
}
async function digestWithKey(authKey, id) {
  return btoa(
    String.fromCharCode(...(await signWithKey(authKey, "session:" + id))),
  );
}
function timingSafeEqualBytes(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  if (typeof crypto.subtle.timingSafeEqual === "function") {
    return crypto.subtle.timingSafeEqual(a, b);
  }
  let diff = 0;
  for (let i = 0; i < a.byteLength; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
async function checkPassword(creds, ownerEmail, email, password) {
  if (!creds.authKey || !creds.passwordMac || typeof password !== "string")
    return false;
  const mac = await signWithKey(creds.authKey, JSON.stringify([email, password]));
  let expected;
  try {
    expected = Uint8Array.from(atob(creds.passwordMac.trim()), (c) =>
      c.charCodeAt(0),
    );
  } catch {
    expected = new Uint8Array(0);
  }
  return timingSafeEqualBytes(mac, expected) && email === ownerEmail;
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
  const creds = await activeCredentials(env);
  return !!(await env.DB.prepare(
    "SELECT 1 FROM sessions WHERE digest=? AND until>?",
  )
    .bind(await digestWithKey(creds.authKey, id), Date.now())
    .first());
}
function sessionCookie(id = "") {
  return (
    cookie +
    "=" +
    id +
    "; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=" +
    (id ? 28800 : 0)
  );
}
function redirect(id = "") {
  return new Response(null, {
    status: 303,
    headers: {
      ...headers,
      Location: "/admin/",
      "Set-Cookie": sessionCookie(id),
    },
  });
}
export async function changePassword(req, env) {
  const u = new URL(req.url);
  if (local(u, env)) {
    return Response.json(
      "로컬 미리보기에서는 비밀번호를 변경하지 않습니다.",
      { status: 400, headers },
    );
  }
  if (!enabled(u, env))
    return Response.json("권한이 없습니다.", { status: 403, headers });
  const body = await req.json();
  const current = String(body?.currentPassword ?? "");
  const next = String(body?.newPassword ?? "");
  if (next.length < 8 || next.length > 128) {
    return Response.json("새 비밀번호는 8자 이상으로 입력해 주세요.", {
      status: 400,
      headers,
    });
  }
  const creds = await activeCredentials(env);
  const email = env.OWNER_EMAIL.trim().toLowerCase();
  if (!(await checkPassword(creds, email, email, current))) {
    return Response.json("현재 비밀번호가 일치하지 않습니다.", {
      status: 401,
      headers,
    });
  }
  const nextKey = Array.from(
    crypto.getRandomValues(new Uint8Array(32)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  const nextMac = btoa(
    String.fromCharCode(
      ...(await signWithKey(nextKey, JSON.stringify([email, next]))),
    ),
  );
  const tag = await secretTag(env);
  for (const [k, v] of [
    ["auth_key", nextKey],
    ["password_mac", nextMac],
    ["secret_tag", tag],
  ]) {
    await env.DB.prepare(
      "INSERT INTO auth_config(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v",
    )
      .bind(k, v)
      .all();
  }
  await env.DB.prepare("DELETE FROM sessions").bind().all();
  const newSessionId = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO sessions VALUES(?, ?)")
    .bind(await digestWithKey(nextKey, newSessionId), Date.now() + 28800000)
    .all();
  return Response.json(
    { ok: true },
    {
      status: 200,
      headers: { ...headers, "Set-Cookie": sessionCookie(newSessionId) },
    },
  );
}
export async function authenticate(req, env) {
  const u = new URL(req.url);
  const deny = () => new Response("Forbidden", { status: 403, headers });
  if (local(u, env)) return null;
  if (!enabled(u, env)) return deny();
  if (req.method === "POST" && !isSameOriginPost(req, u))
    return deny();
  if (req.method === "POST" && u.pathname === "/admin/logout") {
    if (token(req)) {
      const creds = await activeCredentials(env);
      await env.DB.prepare("DELETE FROM sessions WHERE digest=?")
        .bind(await digestWithKey(creds.authKey, token(req)))
        .all();
    }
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
    const creds = await activeCredentials(env);
    if (
      !(await checkPassword(
        creds,
        env.OWNER_EMAIL.trim().toLowerCase(),
        email,
        form.get("password") ?? "",
      ))
    )
      return page(401, "이메일과 비밀번호를 확인해 주세요.");
    const id = crypto.randomUUID();
    await env.DB.prepare("DELETE FROM attempts WHERE ip=?").bind(ip).all();
    await env.DB.prepare("DELETE FROM sessions WHERE until<=?")
      .bind(Date.now())
      .all();
    await env.DB.prepare("INSERT INTO sessions VALUES(?,?)")
      .bind(await digestWithKey(creds.authKey, id), Date.now() + 28800000)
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
