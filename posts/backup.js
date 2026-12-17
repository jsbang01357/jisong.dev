const RETENTION_DAYS = 90;

function dayKST(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

async function listKeys(bucket, prefix) {
  const keys = new Set();
  let cursor;
  do {
    const listed = await bucket.list(cursor ? { prefix, cursor } : { prefix });
    for (const obj of listed.objects) keys.add(obj.key);
    cursor = listed.truncated ? listed.cursor : undefined;
  } while (cursor);
  return keys;
}

export async function backupToR2(
  env,
  { quick = false, now = new Date() } = {},
) {
  const bucket = env.BACKUP_BUCKET;
  if (!bucket) return null;
  const iso = now.toISOString();
  const day = dayKST(now);

  const posts = (
    await env.DB.prepare("SELECT * FROM posts ORDER BY id ASC").all()
  ).results;
  const versions = (
    await env.DB.prepare(
      "SELECT id, revision, snapshot FROM versions ORDER BY id ASC, revision ASC",
    ).all()
  ).results.map((r) => JSON.parse(r.snapshot));

  await bucket.put(
    `snapshots/${day}/posts.json`,
    JSON.stringify({ backedUpAt: iso, count: posts.length, posts }, null, 2),
    { httpMetadata: { contentType: "application/json; charset=utf-8" } },
  );

  try {
    const drafts = (
      await env.DB.prepare("SELECT key, payload, updated FROM drafts").all()
    ).results;
    if (drafts?.length) {
      await bucket.put(
        `snapshots/${day}/drafts.json`,
        JSON.stringify({ backedUpAt: iso, drafts }, null, 2),
        { httpMetadata: { contentType: "application/json; charset=utf-8" } },
      );
    }
  } catch {}

  if (!quick || !(await bucket.head(`snapshots/${day}/versions.json`))) {
    await bucket.put(
      `snapshots/${day}/versions.json`,
      JSON.stringify(
        { backedUpAt: iso, count: versions.length, versions },
        null,
        2,
      ),
      { httpMetadata: { contentType: "application/json; charset=utf-8" } },
    );
  }

  const imageRows = (
    await env.DB.prepare(
      "SELECT DISTINCT name FROM images ORDER BY name ASC",
    ).all()
  ).results;
  const existing = await listKeys(bucket, "media/");
  const missing = imageRows
    .map((r) => r.name)
    .filter((name) => !existing.has("media/" + name));

  let uploaded = 0;
  for (let i = 0; i < missing.length; i += 4) {
    const batch = missing.slice(i, i + 4);
    await Promise.all(
      batch.map(async (name) => {
        const chunks = await env.store.image(name);
        if (!chunks?.length) return;
        const body =
          chunks.length === 1
            ? chunks[0]
            : await new Blob(chunks).arrayBuffer();
        const ext = name.split(".").pop();
        await bucket.put("media/" + name, body, {
          httpMetadata: { contentType: "image/" + ext },
        });
        uploaded++;
      }),
    );
  }

  let pruned = 0;
  if (!quick) {
    const cutoff = new Date(now.getTime() - RETENTION_DAYS * 86400 * 1000)
      .toISOString()
      .slice(0, 10);
    const snapshotKeys = await listKeys(bucket, "snapshots/");
    const toDelete = [];
    for (const key of snapshotKeys) {
      const m = key.match(/^snapshots\/(\d{4}-\d{2}-(\d{2}))\//);
      if (m && m[1] < cutoff && m[2] !== "01") toDelete.push(key);
    }
    for (let i = 0; i < toDelete.length; i += 100) {
      const slice = toDelete.slice(i, i + 100);
      await bucket.delete(slice);
      pruned += slice.length;
    }
  }

  const manifest = {
    backedUpAt: iso,
    day,
    mode: quick ? "quick" : "full",
    posts: posts.length,
    versions: versions.length,
    imagesTotal: imageRows.length,
    imagesUploaded: uploaded,
    snapshotsPruned: pruned,
  };
  await bucket.put("snapshots/latest.json", JSON.stringify(manifest, null, 2), {
    httpMetadata: { contentType: "application/json; charset=utf-8" },
  });
  console.log(JSON.stringify({ event: "r2_backup_complete", ...manifest }));
  return manifest;
}
