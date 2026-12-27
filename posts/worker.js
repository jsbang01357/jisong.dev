import { bindings } from "./storage.js";
export { Journal } from "./storage.js";
import { backupToR2 } from "./backup.js";
import { studio, media } from "./studio.js";
import { publicPage } from "./public.js";
import { cachedPublic, purgePublic } from "./edge.js";
import { githubActivityResponse } from "./activity.js";
const PURGE_ON = new Set(["save", "import", "replace-media"]);
let initialBackupChecked = false;
export default {
  async fetch(req, raw, ctx) {
    const env = bindings(raw);
    if (!initialBackupChecked && env.BACKUP_BUCKET && ctx?.waitUntil) {
      initialBackupChecked = true;
      ctx.waitUntil(
        (async () => {
          if (!(await env.BACKUP_BUCKET.head("snapshots/latest.json")))
            await backupToR2(env);
        })().catch((err) =>
          console.error(
            JSON.stringify({
              event: "r2_bootstrap_backup_failed",
              error: String(err),
            }),
          ),
        ),
      );
    }
    const url = new URL(req.url),
      path = url.pathname;
    if (
      url.hostname === "www.jisong.dev" ||
      (url.hostname === "jisong.dev" && url.protocol === "http:")
    ) {
      url.protocol = "https:";
      url.hostname = "jisong.dev";
      return Response.redirect(url, 301);
    }
    const preview =
      url.hostname !== "jisong.dev" &&
      url.hostname !== "127.0.0.1" &&
      url.hostname !== "localhost";
    const guard = async (resPromise) => {
      const res = await resPromise;
      if (!preview || res.headers.has("X-Robots-Tag")) return res;
      const headers = new Headers(res.headers);
      headers.set("X-Robots-Tag", "noindex");
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers,
      });
    };
    if (path === "/admin")
      return Response.redirect(url.origin + "/admin/", 301);
    const edge = {
      cache: !preview && typeof caches !== "undefined" ? caches.default : null,
      waitUntil: ctx?.waitUntil?.bind(ctx),
    };
    if (path.startsWith("/admin/")) {
      const res = await studio(req, env, ctx);
      const action = path.match(/^\/admin\/api\/([a-z-]+)$/)?.[1];
      if (req.method === "POST" && res.ok && PURGE_ON.has(action) && edge.cache) {
        const purge = purgePublic(env, "https://jisong.dev", edge.cache).catch(
          (err) =>
            console.error(
              JSON.stringify({ event: "edge_purge_failed", error: String(err) }),
            ),
        );
        if (edge.waitUntil) edge.waitUntil(purge);
        else await purge;
      }
      return res;
    }
    if (path === "/posts/hit" && req.method === "POST") {
      const allowedOrigin =
        req.headers.get("Origin") === "https://jisong.dev" ||
        (env.LOCAL_PREVIEW === "1" && url.hostname === "127.0.0.1");
      if (!allowedOrigin || Number(req.headers.get("Content-Length")) > 1024) {
        return new Response(null, { status: 403 });
      }
      try {
        const payload = await req.json();
        const work = env.store.hit(payload?.id, payload?.ref || "");
        if (ctx?.waitUntil) ctx.waitUntil(work);
        else await work;
      } catch {}
      return new Response(null, {
        status: 204,
        headers: { "Cache-Control": "no-store" },
      });
    }
    if (path === "/sns/github.json")
      return guard(githubActivityResponse(req, url, edge));
    if (path.startsWith("/posts/media/"))
      return guard(media(env, path, false));
    if (
      /^\/(?:en\/|ja\/)?posts(?:\/|$)|^\/(?:rss\.xml|sitemap\.xml|search-(ko|en|ja)\.json)$/.test(
        path,
      )
    )
      return guard(cachedPublic(req, url, () => publicPage(req, env, url), edge));
    return guard(env.ASSETS.fetch(req));
  },
  async scheduled(_controller, raw, ctx) {
    const env = bindings(raw);
    ctx.waitUntil(backupToR2(env));
  },
};
