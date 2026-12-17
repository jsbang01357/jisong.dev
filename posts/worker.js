import { bindings } from "./storage.js";
export { Journal } from "./storage.js";
import { studio, media } from "./studio.js";
import { publicPage } from "./public.js";
export default {
  async fetch(req, raw) {
    const env = bindings(raw);
    const url = new URL(req.url),
      path = url.pathname;
    if (url.hostname === "www.jisong.dev") {
      url.hostname = "jisong.dev";
      return Response.redirect(url, 301);
    }
    if (path.startsWith("/admin/")) return studio(req, env);
    if (path.startsWith("/posts/media/")) return media(env, path, false);
    if (
      /^\/(?:en\/|ja\/)?posts(?:\/|$)|^\/(?:rss\.xml|sitemap\.xml|search-(ko|en|ja)\.json)$/.test(
        path,
      )
    )
      return publicPage(req, env, url);
    return env.ASSETS.fetch(req);
  },
};
