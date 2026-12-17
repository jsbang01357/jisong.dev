CREATE TABLE IF NOT EXISTS posts(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 source INTEGER UNIQUE,
 title TEXT NOT NULL, subtitle TEXT NOT NULL, series TEXT NOT NULL,
 body TEXT NOT NULL, cover TEXT NOT NULL, media TEXT NOT NULL,
 published TEXT, updated TEXT NOT NULL, revision INTEGER DEFAULT 1
);
CREATE INDEX IF NOT EXISTS by_date ON posts(published);
CREATE TABLE IF NOT EXISTS versions(
 id INTEGER, revision INTEGER, snapshot TEXT NOT NULL, PRIMARY KEY(id,revision)
);
CREATE TRIGGER IF NOT EXISTS history BEFORE UPDATE ON posts BEGIN
 INSERT INTO versions VALUES(old.id,old.revision,json_object('id',old.id,'title',old.title,'subtitle',old.subtitle,'series',old.series,'body',old.body,'cover',old.cover,'published',old.published,'updated',old.updated,'source',old.source,'revision',old.revision));
END;
CREATE TABLE IF NOT EXISTS images(name TEXT, offset INTEGER, data BLOB NOT NULL, PRIMARY KEY(name,offset));
CREATE TABLE IF NOT EXISTS attempts(ip TEXT PRIMARY KEY,tries INTEGER,until INTEGER);
CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY,until INTEGER);
