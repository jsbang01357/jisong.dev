const fs = require("node:fs");
const config = JSON.parse(fs.readFileSync("wrangler.jsonc"));
const local = !process.argv.includes("--production");
Object.assign(config, {
  main: "posts/worker.js",
  durable_objects: { bindings: [{ name: "JOURNAL", class_name: "Journal" }] },
  migrations: [{ tag: "journal-v1", new_sqlite_classes: ["Journal"] }],
  rules: [{ type: "Text", globs: ["**/*.sql"], fallthrough: true }],
});
config.assets.binding = "ASSETS";
config.assets.run_worker_first = [
  "/posts/*",
  "/en/posts/*",
  "/ja/posts/*",
  "/admin/*",
  "/rss.xml",
  "/sitemap.xml",
  "/search-ko.json",
  "/search-en.json",
  "/search-ja.json",
];
if (local) {
  delete config.routes;
  config.vars = { LOCAL_PREVIEW: "1" };
}
fs.writeFileSync(
  local ? "wrangler.preview.json" : "wrangler.production.json",
  JSON.stringify(config, null, 2),
);
