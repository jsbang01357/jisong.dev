// One-time edit of published posts whose links went stale when the apps moved
// to *.jisong.dev and some repositories became private. The applied marker keeps
// later edits in the admin from being rewritten. The history trigger keeps the
// previous body of every changed post, so each edit can be restored there.
const FIX = "2026-12-22-app-links";
const POSTS = [15, 16, 17, 22, 24, 26, 27];
const PRIVATE = {
  estroframe: "EstroFrame",
  clean_text: "CleanText",
  diaframe: "DiaFrame",
};

export function fixLinks(html) {
  return html
    .replace(
      /(?:https?:\/\/)?\b(androframe|estroframe|neuroframe|voicegrape)\.streamlit\.(?:app|cloud)(\/\?utm_medium=social)?/gi,
      (match, app, tracking) =>
        (/^http/i.test(match) ? "https://" : "") +
        app.toLowerCase() +
        ".jisong.dev" +
        (tracking ? "/" : ""),
    )
    .replace(
      /<a href="https?:\/\/github\.com\/jsbang01357\/(estroframe|clean_text|diaframe)\/?"[^>]*>(- )?[^<]*<\/a>/gi,
      (_, repo, dash = "") =>
        `${dash}${PRIVATE[repo.toLowerCase()]} (비공개 저장소)`,
    );
}

export function applyLinkFixes(sql, now = new Date()) {
  sql.exec(
    "CREATE TABLE IF NOT EXISTS applied_fixes(name TEXT PRIMARY KEY, at TEXT NOT NULL)",
  );
  if (
    sql.exec("SELECT 1 FROM applied_fixes WHERE name=?", FIX).toArray().length
  )
    return [];
  const changed = [];
  for (const id of POSTS) {
    const row = sql.exec("SELECT body FROM posts WHERE id=?", id).toArray()[0];
    if (!row) continue;
    const body = fixLinks(row.body);
    if (body === row.body) continue;
    // As in replace-media: maintenance does not move the public modified date.
    sql.exec(
      "UPDATE posts SET body=?, updated=CASE WHEN source IS NOT NULL AND revision=1 THEN COALESCE(published,updated) ELSE updated END, revision=revision+1 WHERE id=?",
      body,
      id,
    );
    changed.push(id);
  }
  sql.exec("INSERT INTO applied_fixes VALUES(?,?)", FIX, now.toISOString());
  return changed;
}
