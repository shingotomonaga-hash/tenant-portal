-- Migration number: 0001 	 init
-- MVP で使う表を作る。設計の説明は docs/db.md
-- buildings・manual_pages・faqs の表と列は、見本のデータ（scripts/seed.mts）が使うので、名前を変えない

-- ビル（ログインのコードは SHA-256 のハッシュで保存する）
CREATE TABLE buildings (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  access_code_hash TEXT NOT NULL UNIQUE,
  center_phone TEXT
);

-- ログインしている状態（どのビルの人か）
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  building_id INTEGER NOT NULL REFERENCES buildings(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);
CREATE INDEX idx_sessions_building_id ON sessions(building_id);

-- マニュアルのページ
CREATE TABLE manual_pages (
  id INTEGER PRIMARY KEY,
  building_id INTEGER NOT NULL REFERENCES buildings(id),
  page INTEGER NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL
);
CREATE INDEX idx_manual_pages_building_id ON manual_pages(building_id);

-- よくある質問（MVP の画面では使わないが、見本のデータが入れる）
CREATE TABLE faqs (
  id INTEGER PRIMARY KEY,
  building_id INTEGER NOT NULL REFERENCES buildings(id),
  category TEXT NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_faqs_building_id ON faqs(building_id);

-- 質問と AI の回答の記録
CREATE TABLE inquiries (
  id INTEGER PRIMARY KEY,
  building_id INTEGER NOT NULL REFERENCES buildings(id),
  session_id TEXT REFERENCES sessions(id),
  question TEXT NOT NULL,
  answer TEXT,
  urgency TEXT CHECK (urgency IN ('high', 'medium', 'low')),
  category TEXT,
  source_page INTEGER,
  resolved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_inquiries_building_id ON inquiries(building_id);
CREATE INDEX idx_inquiries_session_id ON inquiries(session_id);
