import { createMiddleware } from 'hono/factory'
import type { Env } from '../types'

let isSchemaMigrated = false

/**
 * Auto-Migration Helper
 * Memastikan tabel dan kolom relasional user_id tersedia di D1.
 * Dijalankan sekali saja per lifecycle instance worker.
 */
export async function ensureSchema(db: D1Database): Promise<void> {
  if (isSchemaMigrated) return

  try {
    // 1. Quizzes
    await db.prepare(`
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
        grade_percentages TEXT,
        topics TEXT,
        results TEXT,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      )
    `).run().catch(() => {})

    // 2. Kisi-kisi
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS kisi_kisi (
        id TEXT PRIMARY KEY,
        user_id INTEGER,
        quiz_id TEXT NOT NULL,
        subject TEXT,
        grade TEXT,
        curriculum TEXT,
        exam_name TEXT,
        exam_name_custom TEXT,
        results TEXT NOT NULL,
        total_soal INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now'))
      )
    `).run().catch(() => {})

    // 3. Scans
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS scans (
        id TEXT PRIMARY KEY,
        user_id INTEGER,
        quiz_id TEXT,
        quiz_title TEXT,
        student_name TEXT,
        student_number TEXT,
        student_mapel TEXT,
        results TEXT NOT NULL,
        total_soal INTEGER DEFAULT 0,
        benar INTEGER DEFAULT 0,
        salah INTEGER DEFAULT 0,
        nilai_persentase INTEGER DEFAULT 0,
        created_at TEXT DEFAULT (datetime('now'))
      )
    `).run().catch(() => {})

    // 4. Settings (Global)
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT (datetime('now'))
      )
    `).run().catch(() => {})

    // 5. User Settings (Pribadi)
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS user_settings (
        user_id INTEGER NOT NULL,
        key TEXT NOT NULL,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT (datetime('now')),
        PRIMARY KEY (user_id, key)
      )
    `).run().catch(() => {})

    // 6. Docx Templates (File Template di R2)
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS docx_templates (
        id TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        r2_key TEXT NOT NULL,
        fallback_url TEXT,
        description TEXT,
        size_bytes INTEGER DEFAULT 0,
        updated_at TEXT DEFAULT (datetime('now')),
        created_at TEXT DEFAULT (datetime('now'))
      )
    `).run().catch(() => {})

    // Bersihkan tabel deprecated docx_placeholders (tag kini disimpan statis/hardcoded di frontend)
    await db.prepare('DROP TABLE IF EXISTS docx_placeholders').run().catch(() => {})
    await db.prepare('DROP TABLE IF EXISTS docx_placeholders_new').run().catch(() => {})

    // 7. Seeding template jika tabel docx_templates masih kosong
    try {
      const tCount = await db.prepare('SELECT count(*) as cnt FROM docx_templates').first<{ cnt: number }>()
      if (!tCount || tCount.cnt === 0) {
        const defaultTemplates = [
          ['template1', 'Template Naskah Soal (Standar)', 'templates/template1.docx', '/template1.docx', 'Digunakan otomatis untuk unduh dokumen soal pada menu Soal (AI) dan Soal (Manual)'],
          ['template-um', 'Template Naskah Ujian Madrasah (UM)', 'templates/template-um.docx', '/template-um.docx', 'Digunakan otomatis saat memilih jenis asesmen Ujian Madrasah (UM) pada menu Soal'],
          ['template-kisi', 'Template Kisi-Kisi Asesmen', 'templates/template-kisi.docx', '/template-kisi.docx', 'Digunakan otomatis untuk unduh matriks spesifikasi dan sebaran materi pada menu Kisi-Kisi']
        ]
        for (const [id, label, key, fallback, desc] of defaultTemplates) {
          await db.prepare(`
            INSERT INTO docx_templates (id, label, r2_key, fallback_url, description)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              label = excluded.label,
              description = excluded.description
          `).bind(id, label, key, fallback, desc).run().catch(() => {})
        }
      }
    } catch {}

    // 8. Migrasi kolom user_id jika tabel sudah ada dari skema lama
    await db.prepare('ALTER TABLE quizzes ADD COLUMN user_id INTEGER').run().catch(() => {})
    await db.prepare('ALTER TABLE kisi_kisi ADD COLUMN user_id INTEGER').run().catch(() => {})
    await db.prepare('ALTER TABLE scans ADD COLUMN user_id INTEGER').run().catch(() => {})
    await db.prepare('ALTER TABLE images ADD COLUMN user_id INTEGER').run().catch(() => {})

    // 7. Indeks kepemilikan user
    await db.prepare('CREATE INDEX IF NOT EXISTS idx_quizzes_user ON quizzes(user_id)').run().catch(() => {})
    await db.prepare('CREATE INDEX IF NOT EXISTS idx_kisi_user ON kisi_kisi(user_id)').run().catch(() => {})
    await db.prepare('CREATE INDEX IF NOT EXISTS idx_scans_user ON scans(user_id)').run().catch(() => {})

    isSchemaMigrated = true
  } catch {
    // Ignore migration errors
  }
}

/**
 * Middleware: Memastikan koneksi database D1 aktif dan skema siap pakai.
 */
export const requireDb = createMiddleware<{ Bindings: Env }>(async (c, next) => {
  const db = c.env.DB
  if (!db) {
    return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
  }

  await ensureSchema(db)
  await next()
})

