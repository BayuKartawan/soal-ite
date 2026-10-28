-- ══════════════════════════════════════════════════════════════
-- SOPOQTES / SOPOKDATE: Data Dummy / Seed Users untuk Mode Dev
-- Password semua akun: password123
-- ══════════════════════════════════════════════════════════════

-- ─── 1. Buat Tabel Jika Belum Ada ───
CREATE TABLE IF NOT EXISTS data_gtk (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nama TEXT NOT NULL,
  nip TEXT,
  jenis_ptk TEXT DEFAULT 'Guru Mapel',
  created_at TEXT DEFAULT (datetime('now'))
);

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

-- ─── 2. Data GTK (Guru & Tenaga Kependidikan) ───
INSERT OR IGNORE INTO data_gtk (id, nama, nip, jenis_ptk) VALUES
  (1, 'Administrator Sekolah', '198001012005011001', 'Tenaga Administrasi'),
  (2, 'Bayu Kartawan, S.Pd.', '199005122015031002', 'Guru Informatika'),
  (3, 'Budi Santoso, M.Pd.', '198503152008041008', 'Guru Matematika'),
  (4, 'Siti Nurhaliza, S.Pd.', '199104222016032005', 'Guru Bahasa Indonesia'),
  (5, 'Dewi Lestari, S.Si.', '198711082010022003', 'Guru IPA'),
  (6, 'Ahmad Fauzi, S.Pd.I.', '199301142019031007', 'Guru PAI'),
  (7, 'Rina Wijaya, S.Pd.', '199507302021122011', 'Guru Bahasa Inggris'),
  (8, 'Eko Prasetyo, S.Or.', '198909252014021004', 'Guru PJOK'),
  (9, 'Ratna Sari, S.Sn.', '199406182020012006', 'Guru Seni Budaya'),
  (10, 'Nur Hidayah, S.Pd.', '199608102022032009', 'Guru IPS'),
  (11, 'Guru Tamu Nonaktif', '199999999999999999', 'Guru Honorer');

-- ─── 3. Data Users (Akun Login) ───
-- Password default: password123 (Plain text, cocok untuk verifier multi-format)
INSERT OR REPLACE INTO users (id, username, password, role, display_name, gtk_id, is_active) VALUES
  (1, 'admin', 'password123', 'admin', 'Administrator Sekolah', 1, 1),
  (2, 'bayu', 'password123', 'guru', 'Bayu Kartawan, S.Pd.', 2, 1),
  (3, 'budi_santoso', 'password123', 'guru', 'Budi Santoso, M.Pd.', 3, 1),
  (4, 'siti_nurhaliza', 'password123', 'guru', 'Siti Nurhaliza, S.Pd.', 4, 1),
  (5, 'dewi_lestari', 'password123', 'guru', 'Dewi Lestari, S.Si.', 5, 1),
  (6, 'ahmad_fauzi', 'password123', 'guru', 'Ahmad Fauzi, S.Pd.I.', 6, 1),
  (7, 'rina_wijaya', 'password123', 'guru', 'Rina Wijaya, S.Pd.', 7, 1),
  (8, 'eko_prasetyo', 'password123', 'guru', 'Eko Prasetyo, S.Or.', 8, 1),
  (9, 'ratna_sari', 'password123', 'guru', 'Ratna Sari, S.Sn.', 9, 1),
  (10, 'nur_hidayah', 'password123', 'guru', 'Nur Hidayah, S.Pd.', 10, 1),
  (11, 'guru_nonaktif', 'password123', 'guru', 'Guru Tamu Nonaktif', 11, 0);
