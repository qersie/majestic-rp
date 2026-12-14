'use strict';

/**
 * Слой базы данных: SQLite через встроенный модуль node:sqlite (Node.js 22.13+).
 * Внешние пакеты не нужны. Файл БД и стартовые данные создаются автоматически.
 */
const fs = require('node:fs');
const path = require('node:path');

let DatabaseSync;
try {
  ({ DatabaseSync } = require('node:sqlite'));
} catch {
  console.error(`Нужен Node.js 22.13 или новее (встроенный SQLite). Сейчас: ${process.version}`);
  process.exit(1);
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS servers (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    name    TEXT    NOT NULL UNIQUE COLLATE NOCASE CHECK (length(name) BETWEEN 2 AND 32),
    online  INTEGER NOT NULL DEFAULT 0 CHECK (online >= 0),
    "max"   INTEGER NOT NULL CHECK ("max" > 0),
    CHECK (online <= "max")
  );

  CREATE TABLE IF NOT EXISTS subscribers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    email       TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    promo_code  TEXT    NOT NULL UNIQUE,
    server_id   INTEGER REFERENCES servers(id) ON DELETE SET NULL,
    created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
`;

function openDatabase(file, seedFile) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000');
  db.exec(SCHEMA);

  // Начальные данные: только если таблица пустая
  const { total } = db.prepare('SELECT COUNT(*) AS total FROM servers').get();
  db.exec('CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  const seeded = db.prepare("SELECT value FROM app_meta WHERE key='seeded'").get();
  if (!seeded && total === 0 && seedFile && fs.existsSync(seedFile)) {
    const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
    const insert = db.prepare('INSERT INTO servers (name, online, "max") VALUES (?, ?, ?)');
    db.exec('BEGIN');
    try {
      seed.servers.forEach((s) => insert.run(s.name, s.online, s.max));
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
  db.prepare("INSERT OR IGNORE INTO app_meta VALUES ('seeded','1')").run();
  return db;
}

module.exports = { openDatabase };
