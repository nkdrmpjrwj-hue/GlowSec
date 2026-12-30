-- SQLite storage for GlowSec. No user records or sample accounts.
PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=3000;
PRAGMA secure_delete=ON;
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  salt BLOB NOT NULL,
  verifier BLOB NOT NULL,
  kdf INTEGER NOT NULL DEFAULT 1 CHECK(kdf=1),
  last TEXT
) STRICT;
CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY,
  student INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  stamp TEXT NOT NULL,
  started INTEGER NOT NULL,
  touched INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS sessions_by_student ON sessions(student);
CREATE TABLE IF NOT EXISTS results (
  student INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  concept TEXT NOT NULL,
  correct INTEGER NOT NULL CHECK(correct IN (0,1)),
  PRIMARY KEY(student, concept)
) STRICT;
CREATE TABLE IF NOT EXISTS practice (
  student INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  concept TEXT NOT NULL,
  wrong INTEGER CHECK(wrong IN (2,3)),
  corrected INTEGER NOT NULL DEFAULT 0 CHECK(corrected IN (0,1)),
  probe INTEGER CHECK(probe IN (1,2)),
  rubric INTEGER CHECK(rubric BETWEEN 0 AND 7),
  first_try INTEGER CHECK(first_try IN (1,2,3)),
  transfer INTEGER CHECK(transfer IN (1,2,3)),
  updated INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(student,concept)
) STRICT;
CREATE TABLE IF NOT EXISTS photo_check (
  student INTEGER PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
  cell TEXT NOT NULL CHECK(cell IN ('plant','animal','tissue')),
  scene TEXT NOT NULL CHECK(scene IN ('strong','equal','weak')),
  mask INTEGER NOT NULL CHECK(mask BETWEEN 0 AND 7)
) STRICT;
CREATE TABLE IF NOT EXISTS photo_comparison (
  student INTEGER PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
  mask INTEGER NOT NULL CHECK(mask BETWEEN 0 AND 7)
) STRICT;
-- Earlier versions only know right/wrong. Never infer which option was chosen.
INSERT OR IGNORE INTO practice(student,concept)
  SELECT student,concept FROM results;
INSERT OR IGNORE INTO practice(student,concept)
  SELECT id,last FROM students WHERE last IS NOT NULL;
