import { dimensions } from "./dimensions.js";
import { DurableObject } from "cloudflare:workers";
import schema from "./schema.sql";

export class Journal extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(schema);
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
    const now = Date.now();
    this.sql.exec("DELETE FROM attempts WHERE until<=?", now);
    const { n } = this.sql.exec("SELECT count(*) n FROM attempts").one();
    if (n >= 60) return false;
    const result = this.sql
      .exec(
        "INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(ip) DO UPDATE SET tries=tries+1 RETURNING tries",
        ip,
        now + 600000,
      )
      .one();
    return result.tries <= 6;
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
