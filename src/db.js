const { DatabaseSync } = require('node:sqlite');

const SCHEMA = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS visitors (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    code_hash   TEXT    NOT NULL UNIQUE,   -- SHA-256 of the visitor code; the code itself is never stored
    name        TEXT    NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS photos (
    id            TEXT    PRIMARY KEY,     -- random UUID, also the file name on disk
    visitor_id    INTEGER NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
    width         INTEGER NOT NULL,
    height        INTEGER NOT NULL,
    consented_at  TEXT    NOT NULL,
    created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE INDEX IF NOT EXISTS idx_photos_visitor ON photos(visitor_id, created_at);
`;

function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);

  const stmts = {
    insertVisitor: db.prepare('INSERT INTO visitors (code_hash, name) VALUES (?, ?)'),
    visitorByCode: db.prepare('SELECT id, name FROM visitors WHERE code_hash = ?'),
    renameVisitor: db.prepare('UPDATE visitors SET name = ? WHERE id = ?'),
    deleteVisitor: db.prepare('DELETE FROM visitors WHERE id = ?'),
    insertPhoto: db.prepare(
      'INSERT INTO photos (id, visitor_id, width, height, consented_at) VALUES (?, ?, ?, ?, ?)'
    ),
    photoById: db.prepare('SELECT id, visitor_id FROM photos WHERE id = ?'),
    photosByVisitor: db.prepare(
      'SELECT id FROM photos WHERE visitor_id = ? ORDER BY created_at DESC, rowid DESC'
    ),
  };

  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  return {
    createVisitor(codeHash, name) {
      const { lastInsertRowid } = stmts.insertVisitor.run(codeHash, name);
      return { id: Number(lastInsertRowid), name };
    },
    findVisitorByCodeHash(codeHash) {
      return stmts.visitorByCode.get(codeHash) || null;
    },
    renameVisitor(id, name) {
      stmts.renameVisitor.run(name, id);
    },
    /** Photo ids for a visitor, newest first. */
    photoIdsForVisitor(visitorId) {
      return stmts.photosByVisitor.all(visitorId).map((r) => r.id);
    },
    getPhoto(id) {
      return stmts.photoById.get(id) || null;
    },
    /** Call inside transaction() together with createVisitor so a failed upload leaves nothing behind. */
    addPhotos(visitorId, photos, consentedAt) {
      for (const p of photos) stmts.insertPhoto.run(p.id, visitorId, p.width, p.height, consentedAt);
    },
    /** Deletes the visitor and (via cascade) their photo rows. Returns the deleted photo ids. */
    deleteVisitor(visitorId) {
      return transaction(() => {
        const ids = stmts.photosByVisitor.all(visitorId).map((r) => r.id);
        stmts.deleteVisitor.run(visitorId);
        return ids;
      });
    },
    transaction,
    close() {
      db.close();
    },
  };
}

module.exports = { openDb };
