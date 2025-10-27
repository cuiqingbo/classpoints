PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

CREATE TABLE IF NOT EXISTS term (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  is_active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS class (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  grade TEXT,
  teacher_id INTEGER,
  term_id INTEGER,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY(term_id) REFERENCES term(id)
);

CREATE TABLE IF NOT EXISTS student (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_no TEXT UNIQUE,
  name TEXT NOT NULL,
  gender TEXT,
  class_id INTEGER,
  contact_phone TEXT,
  parent_name TEXT,
  status TEXT DEFAULT 'active',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY(class_id) REFERENCES class(id)
);

CREATE TABLE IF NOT EXISTS point_rule (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  default_score INTEGER DEFAULT 1,
  category TEXT,
  is_active INTEGER DEFAULT 1,
  created_by TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS point_transaction (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  rule_id INTEGER,
  score_delta INTEGER NOT NULL,
  reason_text TEXT,
  occurred_at TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  term_id INTEGER,
  attachment_url TEXT,
  FOREIGN KEY(student_id) REFERENCES student(id),
  FOREIGN KEY(rule_id) REFERENCES point_rule(id),
  FOREIGN KEY(term_id) REFERENCES term(id)
);

CREATE INDEX IF NOT EXISTS idx_tx_student_time ON point_transaction(student_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_tx_term ON point_transaction(term_id);

CREATE TABLE IF NOT EXISTS point_balance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  term_id INTEGER,
  score_total INTEGER DEFAULT 0,
  updated_at TEXT DEFAULT (datetime('now')),
  UNIQUE(student_id, term_id),
  FOREIGN KEY(student_id) REFERENCES student(id),
  FOREIGN KEY(term_id) REFERENCES term(id)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  payload_snapshot TEXT,
  ip TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);


