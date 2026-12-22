import { dimensions } from "./dimensions.js";
import { recordAttempt } from "./auth.js";
import { applyLinkFixes } from "./link-fixes.js";
import { ensureSchema, recordPostHit } from "./migrate.js";
import { DurableObject } from "cloudflare:workers";
import schema from "./schema.sql";

export class Journal extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    ensureSchema(this.sql, schema);
    // A failed text edit must not take the journal down; it retries next start.
    try {
      const posts = applyLinkFixes(this.sql);
      if (posts.length)
        console.log(JSON.stringify({ event: "link_fixes_applied", posts }));
    } catch (err) {
      console.error(
        JSON.stringify({ event: "link_fixes_failed", error: String(err) }),
      );
    }
  }
  query(sql, args) {
    return this.sql.exec(sql, ...args).toArray();
  }
  saveImage(name, bytes) {
    if (
      this.sql.exec("SELECT 1 FROM images WHERE name=? LIMIT 1", name).toArray()
        .length
    )
      return;
    this.ctx.storage.transactionSync(() => {
      const chunk = 1024 * 1024;
      for (let i = 0; i < bytes.length; i += chunk)
        this.sql.exec(
          "INSERT INTO images VALUES(?,?,?)",
          name,
          i,
          bytes.slice(i, i + chunk).buffer,
        );
    });
  }
  imageSizes(names) {
    const sizes = {};
    for (const name of names) {
      const row = this.sql
        .exec(
          "SELECT substr(data,1,16384) AS header FROM images WHERE name=? AND offset=0",
          name,
        )
        .toArray()[0];
      if (row) sizes[name] = dimensions(row.header);
    }
    return sizes;
  }
  image(name) {
    const parts = this.sql
      .exec("SELECT data FROM images WHERE name=? ORDER BY offset", name)
      .toArray();
    return parts.length ? parts.map((p) => p.data) : null;
  }
  attempt(ip) {
    return recordAttempt(this.sql, ip);
  }
  hit(id, referrer) {
    return recordPostHit(this.sql, id, referrer);
  }
}
export function bindings(env) {
  const store = env.JOURNAL.getByName("jisong-posts");
  function prepare(sql, args = []) {
    return {
      bind: (...params) => prepare(sql, params),
      all: async () => ({ results: await store.query(sql, args) }),
      first: async () => (await store.query(sql, args))[0] ?? null,
    };
  }
  return { ...env, store, DB: { prepare } };
}
