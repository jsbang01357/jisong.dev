CREATE TABLE IF NOT EXISTS posts(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 source INTEGER UNIQUE,
 title TEXT NOT NULL, subtitle TEXT NOT NULL, series TEXT NOT NULL,
 body TEXT NOT NULL, cover TEXT NOT NULL, media TEXT NOT NULL,
 published TEXT, updated TEXT NOT NULL, revision INTEGER DEFAULT 1,
 pinned INTEGER NOT NULL DEFAULT 0,
 related TEXT NOT NULL DEFAULT '[]',
 translations TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS by_date ON posts(published);
CREATE TABLE IF NOT EXISTS versions(
 id INTEGER, revision INTEGER, snapshot TEXT NOT NULL, PRIMARY KEY(id,revision)
);
CREATE TRIGGER IF NOT EXISTS history BEFORE UPDATE ON posts BEGIN
 INSERT INTO versions VALUES(old.id,old.revision,json_object('id',old.id,'title',old.title,'subtitle',old.subtitle,'series',old.series,'body',old.body,'cover',old.cover,'published',old.published,'updated',old.updated,'source',old.source,'revision',old.revision,'pinned',old.pinned,'related',old.related,'translations',old.translations));
END;
CREATE TABLE IF NOT EXISTS images(name TEXT, offset INTEGER, data BLOB NOT NULL, PRIMARY KEY(name,offset));
CREATE TABLE IF NOT EXISTS attempts(ip TEXT PRIMARY KEY,tries INTEGER,until INTEGER);
CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY,until INTEGER);
CREATE TABLE IF NOT EXISTS drafts(key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS post_views(id INTEGER PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS daily_views(day TEXT NOT NULL, id INTEGER NOT NULL, views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day, id));
CREATE TABLE IF NOT EXISTS referrers(id INTEGER NOT NULL, source TEXT NOT NULL, hits INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(id, source));
CREATE TABLE IF NOT EXISTS auth_config(k TEXT PRIMARY KEY, v TEXT NOT NULL);
