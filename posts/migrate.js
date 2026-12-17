const POST_COLUMNS = [
  ["pinned", "INTEGER NOT NULL DEFAULT 0"],
  ["related", "TEXT NOT NULL DEFAULT '[]'"],
  ["translations", "TEXT NOT NULL DEFAULT '{}'"],
];

export function ensureSchema(sql, baseSchema) {
  sql.exec(baseSchema);
  const cols = new Set(
    sql
      .exec("PRAGMA table_info(posts)")
      .toArray()
      .map((r) => r.name),
  );
  for (const [name, def] of POST_COLUMNS) {
    if (!cols.has(name)) {
      sql.exec(`ALTER TABLE posts ADD COLUMN ${name} ${def}`);
    }
  }
  sql.exec("DROP TRIGGER IF EXISTS history");
  sql.exec(
    "CREATE TRIGGER history BEFORE UPDATE ON posts BEGIN INSERT INTO versions VALUES(old.id,old.revision,json_object('id',old.id,'title',old.title,'subtitle',old.subtitle,'series',old.series,'body',old.body,'cover',old.cover,'published',old.published,'updated',old.updated,'source',old.source,'revision',old.revision,'pinned',old.pinned,'related',old.related,'translations',old.translations)); END",
  );
}

export function classifyReferrer(ref) {
  if (!ref || typeof ref !== "string") return "direct";
  let u;
  try {
    u = new URL(ref);
  } catch {
    return "direct";
  }
  const h = u.hostname.toLowerCase().replace(/^www\./, "");
  if (!h) return "direct";
  if (h === "jisong.dev" || h.endsWith(".jisong.dev")) return "jisong.dev";
  if (h.includes("google.")) return "google";
  if (h.includes("naver.")) return "naver";
  if (h.includes("bing.")) return "bing";
  if (h.includes("brunch.co.kr")) return "brunch.co.kr";
  if (h.includes("github.com")) return "github.com";
  if (h.includes("linkedin.com")) return "linkedin.com";
  if (h.includes("threads.net") || h.includes("threads.com")) return "threads";
  if (h.includes("instagram.com")) return "instagram";
  if (
    h.includes("chatgpt.com") ||
    h.includes("openai.com") ||
    h.includes("perplexity.ai") ||
    h.includes("claude.ai") ||
    h.includes("gemini.google.com")
  )
    return "ai-search";
  return h.slice(0, 64);
}

export function recordPostHit(sql, postId, referrer, now = new Date()) {
  const id = Number(postId);
  if (!Number.isSafeInteger(id) || id < 1) return false;
  const iso = now.toISOString();
  const pub = sql
    .exec("SELECT 1 FROM posts WHERE id=? AND published<=? LIMIT 1", id, iso)
    .toArray();
  if (!pub.length) return false;
  const day = new Date(now.getTime() + 9 * 3600 * 1000)
    .toISOString()
    .slice(0, 10);
  const source = classifyReferrer(referrer);
  sql.exec(
    "INSERT INTO post_views(id, views) VALUES(?, 1) ON CONFLICT(id) DO UPDATE SET views = views + 1",
    id,
  );
  sql.exec(
    "INSERT INTO daily_views(day, id, views) VALUES(?, ?, 1) ON CONFLICT(day, id) DO UPDATE SET views = views + 1",
    day,
    id,
  );
  sql.exec(
    "INSERT INTO referrers(id, source, hits) VALUES(?, ?, 1) ON CONFLICT(id, source) DO UPDATE SET hits = hits + 1",
    id,
    source,
  );
  return true;
}
