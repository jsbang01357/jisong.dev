import { bindings } from "./storage.js";
export { Journal } from "./storage.js";
import { backupToR2 } from "./backup.js";
import { studio, media } from "./studio.js";
import { publicPage } from "./public.js";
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
    if (path.startsWith("/admin/")) return studio(req, env, ctx);
    if (path.startsWith("/posts/media/"))
      return guard(media(env, path, false));
    if (
      /^\/(?:en\/|ja\/)?posts(?:\/|$)|^\/(?:rss\.xml|sitemap\.xml|search-(ko|en|ja)\.json)$/.test(
        path,
      )
    )
      return guard(publicPage(req, env, url));
    return guard(env.ASSETS.fetch(req));
  },
  async scheduled(_controller, raw, ctx) {
    const env = bindings(raw);
    ctx.waitUntil(backupToR2(env));
  },
};
