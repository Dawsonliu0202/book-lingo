CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  author TEXT,
  language TEXT NOT NULL DEFAULT 'en',
  cover_path TEXT,
  file_path TEXT NOT NULL UNIQUE,
  imported_at INTEGER NOT NULL,
  last_read_at INTEGER,
  last_position TEXT,
  last_href TEXT,
  total_chapters INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'unread'
);

CREATE INDEX IF NOT EXISTS idx_books_last_read ON books(last_read_at DESC);

CREATE TABLE IF NOT EXISTS chapters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  order_index INTEGER NOT NULL,
  href TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chapters_book ON chapters(book_id, order_index);

CREATE TABLE IF NOT EXISTS vocab_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  word TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  phonetic TEXT,
  definition TEXT NOT NULL,
  user_note TEXT,
  context_sentence TEXT,
  source_book_id INTEGER REFERENCES books(id) ON DELETE SET NULL,
  source_chapter_id INTEGER REFERENCES chapters(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  tags TEXT
);

CREATE INDEX IF NOT EXISTS idx_vocab_word ON vocab_entries(word);
CREATE INDEX IF NOT EXISTS idx_vocab_book ON vocab_entries(source_book_id);
CREATE INDEX IF NOT EXISTS idx_vocab_created ON vocab_entries(created_at DESC);

CREATE TABLE IF NOT EXISTS review_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vocab_id INTEGER NOT NULL UNIQUE REFERENCES vocab_entries(id) ON DELETE CASCADE,
  box_level INTEGER NOT NULL DEFAULT 1 CHECK(box_level BETWEEN 1 AND 5),
  next_review_at INTEGER NOT NULL,
  last_reviewed_at INTEGER,
  last_result TEXT,
  ease_factor REAL DEFAULT NULL
);

CREATE INDEX IF NOT EXISTS idx_review_due ON review_records(next_review_at);

CREATE TABLE IF NOT EXISTS dictionary_cache (
  word TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  phonetic TEXT,
  pos TEXT,
  definition_json TEXT,
  collins INTEGER,
  oxford INTEGER,
  bnc INTEGER,
  frq INTEGER,
  exchange TEXT,
  detail TEXT,
  tag TEXT,
  audio TEXT,
  source TEXT NOT NULL DEFAULT 'ecdict',
  PRIMARY KEY(word, language)
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
