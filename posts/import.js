import fs from "node:fs";
import assert from "node:assert/strict";
import { parseArchive } from "./archive.js";
const [file, server] = process.argv.slice(2);
const { posts, images, count } = await parseArchive(
  fs.readFileSync(file, "utf8"),
);
console.log({
  articles: posts.length,
  count,
  unique: images.size,
  max: Math.max(...posts.map((p) => Buffer.byteLength(p.body))),
  due: posts.filter((p) => Date.parse(p.published) <= Date.now()).length,
});
if (server) {
  const url = new URL(server);
  if (url.hostname !== "127.0.0.1" && url.origin !== "https://jisong.dev")
    throw Error("Invalid origin");
  async function send(path, body) {
    const res = await fetch(url.origin + "/admin/api/" + path, {
      method: "POST",
      headers: {
        Origin: url.origin,
        "X-Studio": "1",
        Cookie: process.env.ACCESS_COOKIE || "",
      },
      body,
      redirect: "error",
    });
    if (!res.ok)
      throw Error(res.status + " " + (await res.text()).slice(0, 160));
    return res.json();
  }
  for (const [path, data] of images)
    assert.equal((await send("image", data)).url, path);
  let added = 0;
  for (const p of posts)
    if ((await send("import", JSON.stringify(p))).id) added++;
  console.log({ added, skipped: posts.length - added });
}
