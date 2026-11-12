-- ══════════════════════════════════════════════════
-- SOPOQTES D1 Database Schema
-- D1 = data teks/JSON, R2 = gambar/file binary
--
-- MODEL KEAMANAN & TOKEN AUTENTIKASI:
-- 1. Token Rahasia Worker (API_SECRET / VITE_WORKER_API_KEY):
--    Disamakan antara file .env frontend dan wrangler.toml server worker.
--    Dikirim via header 'X-Api-Key' untuk proteksi akses endpoint CRUD database & auth.
-- 2. Token Sesi User (JWT):
--    Dibuat saat login valid dari tabel users, ditandatangani menggunakan API_SECRET.
--    Masa berlaku (kadaluarsa): 1 minggu (7 hari = 604800 detik).
--    Dikirim via header 'Authorization: Bearer <token>'.
-- ══════════════════════════════════════════════════

-- ─── Tabel: data_gtk (Guru dan Tenaga Kependidikan) ───
CREATE TABLE IF NOT EXISTS data_gtk (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nama TEXT NOT NULL,
  nip TEXT,
  jenis_ptk TEXT DEFAULT 'Guru Mapel',
  created_at TEXT DEFAULT (datetime('now'))
);

-- ─── Tabel: users (Akun Pengguna / Login D1) ───
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'guru',
  display_name TEXT,
  gtk_id INTEGER,
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (gtk_id) REFERENCES data_gtk(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active);
CREATE INDEX IF NOT EXISTS idx_users_gtk ON users(gtk_id);

-- ─── Tabel: quizzes ───
-- Data utama soal/quiz (dimiliki per user_id, admin bisa akses semua)
CREATE TABLE IF NOT EXISTS quizzes (
  id TEXT PRIMARY KEY,
  user_id INTEGER,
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
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_quizzes_subject ON quizzes(subject);
CREATE INDEX IF NOT EXISTS idx_quizzes_grade ON quizzes(grade);
CREATE INDEX IF NOT EXISTS idx_quizzes_created ON quizzes(created_at);
CREATE INDEX IF NOT EXISTS idx_quizzes_user ON quizzes(user_id);

-- ─── Tabel: kisi_kisi ───
-- Data kisi-kisi (dimiliki per user_id, berelasi dengan quiz_id)
CREATE TABLE IF NOT EXISTS kisi_kisi (
  id TEXT PRIMARY KEY,
  user_id INTEGER,
  quiz_id TEXT NOT NULL,
  subject TEXT,
  grade TEXT,
  curriculum TEXT,
  exam_name TEXT,
  exam_name_custom TEXT,
  results TEXT NOT NULL,  -- JSON string: array kisi-kisi items
  total_soal INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_kisi_quiz ON kisi_kisi(quiz_id);
CREATE INDEX IF NOT EXISTS idx_kisi_user ON kisi_kisi(user_id);

-- ─── Tabel: scans ───
-- Data scan/rekap lembar jawaban (dimiliki per user_id)
CREATE TABLE IF NOT EXISTS scans (
  id TEXT PRIMARY KEY,
  user_id INTEGER,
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
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_scans_quiz ON scans(quiz_id);
CREATE INDEX IF NOT EXISTS idx_scans_student ON scans(student_name);
CREATE INDEX IF NOT EXISTS idx_scans_user ON scans(user_id);

-- ─── Tabel: settings ───
-- Key-value store untuk pengaturan global / default aplikasi
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT DEFAULT (datetime('now'))
);

-- ─── Tabel: user_settings ───
-- Pengaturan spesifik per user (gemini_api_key, gemini_models, preferensi per guru)
CREATE TABLE IF NOT EXISTS user_settings (
  user_id INTEGER NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_settings_user ON user_settings(user_id);

-- ─── Tabel: images ───
-- Metadata gambar yang disimpan di R2 (dimiliki per user_id)
CREATE TABLE IF NOT EXISTS images (
  id TEXT PRIMARY KEY,
  user_id INTEGER,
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
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
  FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_images_quiz ON images(quiz_id);
CREATE INDEX IF NOT EXISTS idx_images_r2key ON images(r2_key);
CREATE INDEX IF NOT EXISTS idx_images_user ON images(user_id);

-- ─── Tabel: docx_templates (File Template Word di Cloudflare R2) ───
CREATE TABLE IF NOT EXISTS docx_templates (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  fallback_url TEXT,
  description TEXT,
  size_bytes INTEGER DEFAULT 0,
  updated_at TEXT DEFAULT (datetime('now')),
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_docx_templates_r2 ON docx_templates(r2_key);
