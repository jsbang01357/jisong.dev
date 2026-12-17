const fs = require("node:fs");
const config = JSON.parse(fs.readFileSync("wrangler.jsonc"));
const local = !process.argv.includes("--production");
if (
  config.main !== "posts/worker.js" ||
  !config.durable_objects?.bindings.some(
    (b) => b.name === "JOURNAL" && b.class_name === "Journal",
  ) ||
  config.vars?.LOCAL_PREVIEW
) {
  throw Error("Expected the production Journal Worker in wrangler.jsonc");
}
if (local) {
  delete config.routes;
  config.vars = { LOCAL_PREVIEW: "1" };
}
fs.writeFileSync(
  local ? "wrangler.preview.json" : "wrangler.production.json",
  JSON.stringify(config, null, 2),
);
