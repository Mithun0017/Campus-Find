import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const SERVER_ROOT = path.join(__dirname, '..');
export const DATA_DIR = path.join(SERVER_ROOT, 'data');
export const UPLOAD_DIR = path.join(SERVER_ROOT, 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const DB_FILE = process.env.DB_FILE || path.join(DATA_DIR, 'campusfind.db');

export const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  email         TEXT    NOT NULL UNIQUE,
  password_hash TEXT    NOT NULL,
  role          TEXT    NOT NULL DEFAULT 'student',
  department    TEXT,
  phone         TEXT,
  is_active     INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type          TEXT    NOT NULL CHECK (type IN ('lost','found')),
  title         TEXT    NOT NULL,
  description   TEXT    NOT NULL,
  category      TEXT    NOT NULL,
  color         TEXT,
  location      TEXT    NOT NULL,
  date_occurred TEXT    NOT NULL,
  image_url     TEXT,
  status        TEXT    NOT NULL DEFAULT 'open' CHECK (status IN ('open','claimed','resolved','closed')),
  contact       TEXT,
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS verification_questions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id     INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  question    TEXT    NOT NULL,
  answer_hash TEXT    NOT NULL,
  answer_text TEXT    NOT NULL,
  position    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS claims (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id            INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  claimant_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message            TEXT,
  answers            TEXT    NOT NULL DEFAULT '[]',
  verification_score INTEGER NOT NULL DEFAULT 0,
  questions_total    INTEGER NOT NULL DEFAULT 0,
  questions_correct  INTEGER NOT NULL DEFAULT 0,
  verification_passed INTEGER NOT NULL DEFAULT 0,
  status             TEXT    NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')),
  decision_note      TEXT,
  decided_at         TEXT,
  decided_by         INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at         TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT    NOT NULL DEFAULT 'info',
  title      TEXT    NOT NULL,
  body       TEXT,
  link       TEXT,
  is_read    INTEGER NOT NULL DEFAULT 0,
  created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_items_status   ON items(status);
CREATE INDEX IF NOT EXISTS idx_items_type     ON items(type);
CREATE INDEX IF NOT EXISTS idx_items_category ON items(category);
CREATE INDEX IF NOT EXISTS idx_items_user     ON items(user_id);
CREATE INDEX IF NOT EXISTS idx_claims_item    ON claims(item_id);
CREATE INDEX IF NOT EXISTS idx_claims_user    ON claims(claimant_id);
CREATE INDEX IF NOT EXISTS idx_notif_user     ON notifications(user_id, is_read);
`;

export function migrate() {
  db.exec(SCHEMA);
}

/** Run an INSERT and return the new row id as a number. */
export function insert(sql, ...params) {
  const info = db.prepare(sql).run(...params.map((p) => (p === undefined ? null : p)));
  return Number(info.lastInsertRowid);
}

/** Run an UPDATE/DELETE and return the number of affected rows. */
export function execute(sql, ...params) {
  const info = db.prepare(sql).run(...params.map((p) => (p === undefined ? null : p)));
  return Number(info.changes);
}

export const one = (sql, ...params) => db.prepare(sql).get(...params);
export const many = (sql, ...params) => db.prepare(sql).all(...params);
export const scalar = (sql, ...params) => {
  const row = db.prepare(sql).get(...params);
  if (!row) return undefined;
  return Object.values(row)[0];
};

export const nowIso = () => new Date().toISOString();
