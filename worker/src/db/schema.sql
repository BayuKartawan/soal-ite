-- ══════════════════════════════════════════════════
-- SOPOQTES D1 Database Schema
-- D1 = data teks/JSON, R2 = gambar/file binary
-- ══════════════════════════════════════════════════

-- ─── Tabel: quizzes ───
-- Data utama soal/quiz (quiz_history di localStorage)
CREATE TABLE IF NOT EXISTS quizzes (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  grade TEXT NOT NULL,
  curriculum TEXT DEFAULT 'Kurikulum Merdeka',
  exam_name TEXT,
  exam_name_custom TEXT,
  exam_date TEXT,
  exam_start_time TEXT,
  exam_end_time TEXT,
  model TEXT DEFAULT 'manual',
  pilgan_count INTEGER DEFAULT 0,
  pilgan_options INTEGER DEFAULT 4,
  isian_count INTEGER DEFAULT 0,
  uraian_count INTEGER DEFAULT 0,
  total_count INTEGER DEFAULT 0,
  include_wacana INTEGER DEFAULT 0,
  include_gambar INTEGER DEFAULT 0,
  grade_percentages TEXT, -- JSON string: {"4":20,"5":30,"6":50}
  topics TEXT,            -- JSON string: [{"text":"...","grade":"4"}]
  results TEXT,           -- JSON string: array butir soal
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_quizzes_subject ON quizzes(subject);
CREATE INDEX IF NOT EXISTS idx_quizzes_grade ON quizzes(grade);
CREATE INDEX IF NOT EXISTS idx_quizzes_created ON quizzes(created_at);

-- ─── Tabel: kisi_kisi ───
-- Data kisi-kisi (kisi_history di localStorage)
CREATE TABLE IF NOT EXISTS kisi_kisi (
  id TEXT PRIMARY KEY,
  quiz_id TEXT NOT NULL,
  subject TEXT,
  grade TEXT,
  curriculum TEXT,
  exam_name TEXT,
  exam_name_custom TEXT,
  results TEXT NOT NULL,  -- JSON string: array kisi-kisi items
  total_soal INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_kisi_quiz ON kisi_kisi(quiz_id);

-- ─── Tabel: scans ───
-- Data scan/rekap lembar jawaban (scan_history di localStorage)
CREATE TABLE IF NOT EXISTS scans (
  id TEXT PRIMARY KEY,
  quiz_id TEXT,
  quiz_title TEXT,
  student_name TEXT,
  student_number TEXT,
  student_mapel TEXT,
  results TEXT NOT NULL,   -- JSON string: array {no, jawaban_siswa, kunci, status}
  total_soal INTEGER DEFAULT 0,
  benar INTEGER DEFAULT 0,
  salah INTEGER DEFAULT 0,
  nilai_persentase INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_scans_quiz ON scans(quiz_id);
CREATE INDEX IF NOT EXISTS idx_scans_student ON scans(student_name);

-- ─── Tabel: settings ───
-- Key-value store untuk pengaturan (gemini_api_key, gemini_models, dll)
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT DEFAULT (datetime('now'))
);

-- ─── Tabel: images ───
-- Metadata gambar yang disimpan di R2 (referensi saja, file asli di R2)
CREATE TABLE IF NOT EXISTS images (
  id TEXT PRIMARY KEY,
  quiz_id TEXT,
  scan_id TEXT,
  r2_key TEXT NOT NULL UNIQUE,   -- Path di R2: quiz/123/images/soal-1.png
  filename TEXT,
  content_type TEXT,
  size_bytes INTEGER DEFAULT 0,
  width INTEGER,
  height INTEGER,
  category TEXT DEFAULT 'soal',  -- 'soal', 'ljk', 'export'
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
  FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_images_quiz ON images(quiz_id);
CREATE INDEX IF NOT EXISTS idx_images_r2key ON images(r2_key);
