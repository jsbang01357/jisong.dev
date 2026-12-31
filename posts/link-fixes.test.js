import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { applyLinkFixes, fixBrunch, fixLinks } from "./link-fixes.js";
import { ensureSchema } from "./migrate.js";

test("fixLinks moves app addresses and unlinks private repositories only", () => {
  assert.equal(
    fixLinks(
      '<a href="http://estroframe.streamlit.app/">estroframe.streamlit.app</a> https://estroframe.streamlit.app/?utm_medium=social <a href="https://neuroframe.streamlit.cloud/">https://neuroframe.streamlit.cloud</a>',
    ),
    '<a href="https://estroframe.jisong.dev/">estroframe.jisong.dev</a> https://estroframe.jisong.dev/ <a href="https://neuroframe.jisong.dev/">https://neuroframe.jisong.dev</a>',
  );
  assert.equal(
    fixLinks(
      '<p><a href="https://github.com/jsbang01357/Estroframe">- github.com/jsbang01357/Estroframe  </a></p><p><a href="http://github.com/jsbang01357/DiaFrame">github.com/jsbang01357/DiaFrame</a></p>',
    ),
    "<p>- EstroFrame (비공개 저장소)</p><p>DiaFrame (비공개 저장소)</p>",
  );
  const kept =
    '<a href="http://github.com/jsbang01357/PharmaFrame">github.com/jsbang01357/PharmaFrame</a><p>Python, Streamlit</p>';
  assert.equal(fixLinks(kept), kept);
});

test("fixBrunch changes the old handle only", () => {
  assert.equal(
    fixBrunch("https://brunch.co.kr/@jsbang https://brunch.co.kr/@jsbang/16"),
    "https://brunch.co.kr/@jisongbang https://brunch.co.kr/@jisongbang/16",
  );
  const kept =
    "https://brunch.co.kr/@jsbang2 https://github.com/jsbang01357 https://brunch.co.kr/magazine/mdeet";
  assert.equal(fixBrunch(kept), kept);
});

test("applyLinkFixes runs once, keeps history and leaves other posts alone", () => {
  const db = new DatabaseSync(":memory:");
  const sql = {
    exec(q, ...args) {
      if (!args.length && !/^\s*(SELECT|PRAGMA)/i.test(q)) {
        db.exec(q);
        return { toArray: () => [] };
      }
      const rows = db.prepare(q).all(...args);
      return { toArray: () => rows };
    },
  };
  ensureSchema(
    sql,
    readFileSync(new URL("./schema.sql", import.meta.url), "utf8"),
  );
  const old = '<a href="https://voicegrape.streamlit.app/">앱</a>';
  const brunch = '<a href="http://brunch.co.kr/@jsbang/15">글</a>';
  const at = "2026-03-01T00:00:00.000Z";
  for (const [id, source, html] of [
    [15, 6, old],
    [99, null, old],
    [20, 20, brunch],
  ])
    db.prepare(
      "INSERT INTO posts(id,source,title,subtitle,series,body,cover,media,published,updated) VALUES(?,?,'글','','',?,'','[]',?,'2026-12-01T00:00:00.000Z')",
    ).run(id, source, html, at);
  const body = (id) =>
    db.prepare("SELECT body FROM posts WHERE id=?").get(id).body;

  assert.deepEqual(applyLinkFixes(sql), [15, 20]);
  assert.equal(body(20), brunch.replace("@jsbang", "@jisongbang"));
  assert.equal(body(15), old.replace("streamlit.app", "jisong.dev"));
  assert.equal(body(99), old);
  const row = db
    .prepare("SELECT updated, revision FROM posts WHERE id=15")
    .get();
  assert.deepEqual({ ...row }, { updated: at, revision: 2 });
  const saved = db.prepare("SELECT snapshot FROM versions WHERE id=15").get();
  assert.equal(JSON.parse(saved.snapshot).body, old);

  db.prepare("UPDATE posts SET body=?, revision=revision+1 WHERE id=15").run(
    old,
  );
  assert.deepEqual(applyLinkFixes(sql), []);
  assert.equal(body(15), old);
});
