import { Hono } from 'hono'
import type { Env, QuizRecord, KisiKisiRecord, ScanRecord, SettingRecord } from '../types'
import { authMiddleware, getCurrentUser } from '../middleware/auth'

export const d1Routes = new Hono<{ Bindings: Env }>()

// Auth middleware opsional
d1Routes.use('*', authMiddleware)

// ══════════════════════════════════════════════════════════════
// Auto-Migration Helper (Memastikan tabel & kolom user_id tersedia)
// ══════════════════════════════════════════════════════════════
let isSchemaMigrated = false
async function ensureSchema(db: D1Database) {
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

    // 4. Settings
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT (datetime('now'))
      )
    `).run().catch(() => {})

    // 5. User Settings
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS user_settings (
        user_id INTEGER NOT NULL,
        key TEXT NOT NULL,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT (datetime('now')),
        PRIMARY KEY (user_id, key)
      )
    `).run().catch(() => {})

    // 6. Migrasi kolom user_id jika tabel sudah ada dari schema lama
    await db.prepare('ALTER TABLE quizzes ADD COLUMN user_id INTEGER').run().catch(() => {})
    await db.prepare('ALTER TABLE kisi_kisi ADD COLUMN user_id INTEGER').run().catch(() => {})
    await db.prepare('ALTER TABLE scans ADD COLUMN user_id INTEGER').run().catch(() => {})
    await db.prepare('ALTER TABLE images ADD COLUMN user_id INTEGER').run().catch(() => {})

    // Index
    await db.prepare('CREATE INDEX IF NOT EXISTS idx_quizzes_user ON quizzes(user_id)').run().catch(() => {})
    await db.prepare('CREATE INDEX IF NOT EXISTS idx_kisi_user ON kisi_kisi(user_id)').run().catch(() => {})
    await db.prepare('CREATE INDEX IF NOT EXISTS idx_scans_user ON scans(user_id)').run().catch(() => {})

    isSchemaMigrated = true
  } catch {
    // Ignore migration errors
  }
}

// ══════════════════════════════════════════════════════════════
// 1. QUIZZES (Data Soal / Teks & Struktur)
// ══════════════════════════════════════════════════════════════

// GET /api/db/quizzes - List quiz (admin melihat semua, user biasa hanya miliknya)
d1Routes.get('/quizzes', async (c) => {
  try {
    const db = c.env.DB
    if (!db) {
      return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    }
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)
    const { subject, grade, search, user_id, limit = '100', offset = '0' } = c.req.query()

    let query = `
      SELECT q.id, q.user_id, q.subject, q.grade, q.curriculum, q.exam_name, q.exam_name_custom,
             q.exam_date, q.exam_start_time, q.exam_end_time, q.model,
             q.pilgan_count, q.pilgan_options, q.isian_count, q.uraian_count, q.total_count,
             q.include_wacana, q.include_gambar, q.created_at, q.updated_at,
             u.display_name AS creator_name, u.username AS creator_username
      FROM quizzes q
      LEFT JOIN users u ON q.user_id = u.id
      WHERE 1=1
    `
    const params: (string | number)[] = []

    // Filter kepemilikan user
    if (currentUser?.role === 'admin') {
      // Role Admin: bisa lihat semua data; atau filter berdasarkan user_id tertentu jika diminta
      if (user_id) {
        query += ' AND q.user_id = ?'
        params.push(Number(user_id))
      }
    } else if (currentUser) {
      // Role Guru / user biasa: HANYA melihat data miliknya sendiri
      query += ' AND q.user_id = ?'
      params.push(currentUser.id)
    } else {
      // Jika request tanpa otentikasi user sama sekali
      return c.json({ success: true, data: [], count: 0 })
    }

    if (subject) {
      query += ' AND q.subject = ?'
      params.push(subject)
    }
    if (grade) {
      query += ' AND q.grade = ?'
      params.push(grade)
    }
    if (search) {
      query += ' AND (q.subject LIKE ? OR q.exam_name LIKE ? OR q.exam_name_custom LIKE ?)'
      params.push(`%${search}%`, `%${search}%`, `%${search}%`)
    }

    query += ' ORDER BY q.created_at DESC LIMIT ? OFFSET ?'
    params.push(parseInt(limit, 10) || 100, parseInt(offset, 10) || 0)

    const stmt = db.prepare(query).bind(...params)
    const { results } = await stmt.all<QuizRecord>()

    return c.json({
      success: true,
      data: results,
      count: results.length
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// GET /api/db/quizzes/:id - Ambil detail lengkap quiz
d1Routes.get('/quizzes/:id', async (c) => {
  try {
    const db = c.env.DB
    if (!db) return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)
    const id = c.req.param('id')

    const quiz = await db.prepare(`
      SELECT q.*, u.display_name AS creator_name, u.username AS creator_username
      FROM quizzes q
      LEFT JOIN users u ON q.user_id = u.id
      WHERE q.id = ?
    `).bind(id).first<QuizRecord>()

    if (!quiz) {
      return c.json({ success: false, error: 'Quiz tidak ditemukan' }, 404)
    }

    // Proteksi data: User non-admin tidak boleh membuka quiz milik user lain
    if (currentUser?.role !== 'admin' && quiz.user_id && currentUser?.id && quiz.user_id !== currentUser.id) {
      return c.json({
        success: false,
        error: 'Akses ditolak: Anda tidak memiliki akses ke data soal ini'
      }, 403)
    }

    const parsedData = {
      ...quiz,
      grade_percentages: quiz.grade_percentages ? JSON.parse(quiz.grade_percentages) : null,
      topics: quiz.topics ? JSON.parse(quiz.topics) : [],
      results: quiz.results ? JSON.parse(quiz.results) : []
    }

    return c.json({
      success: true,
      data: parsedData
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// POST /api/db/quizzes - Simpan atau update quiz (Upsert dengan pencatatan user_id)
d1Routes.post('/quizzes', async (c) => {
  try {
    const db = c.env.DB
    if (!db) return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)
    if (!currentUser) {
      return c.json({
        success: false,
        error: 'Unauthorized — Silakan login terlebih dahulu untuk menyimpan data soal.'
      }, 401)
    }

    const body = await c.req.json()
    const id = String(body.id || Date.now())

    // Periksa apakah quiz sudah ada dan cek kepemilikan
    const existing = await db.prepare('SELECT id, user_id FROM quizzes WHERE id = ?').bind(id).first<{ id: string; user_id: number }>()
    if (existing && currentUser.role !== 'admin' && existing.user_id && existing.user_id !== currentUser.id) {
      return c.json({
        success: false,
        error: 'Akses ditolak: Anda tidak dapat mengubah data soal milik pengguna lain.'
      }, 403)
    }

    // Tetapkan user_id pemilik: jika record lama sudah punya owner, pertahankan (atau jika admin edit, tetap owner lama), jika baru pakai currentUser.id
    const targetUserId = existing?.user_id ?? currentUser.id

    const subject = body.subject || 'Umum'
    const grade = String(body.grade || '4')
    const curriculum = body.curriculum || 'Kurikulum Merdeka'
    const exam_name = body.exam_name || body.examName || ''
    const exam_name_custom = body.exam_name_custom || body.examNameCustom || ''
    const exam_date = body.exam_date || body.examDate || ''
    const exam_start_time = body.exam_start_time || body.examStartTime || ''
    const exam_end_time = body.exam_end_time || body.examEndTime || ''
    const model = body.model || 'manual'
    const pilgan_count = Number(body.pilgan_count ?? body.pilganCount ?? 0)
    const pilgan_options = Number(body.pilgan_options ?? body.pilganOptions ?? 4)
    const isian_count = Number(body.isian_count ?? body.isianCount ?? 0)
    const uraian_count = Number(body.uraian_count ?? body.uraianCount ?? 0)
    const total_count = Number(body.total_count ?? body.totalCount ?? (pilgan_count + isian_count + uraian_count))
    const include_wacana = body.include_wacana || body.includeWacana ? 1 : 0
    const include_gambar = body.include_gambar || body.includeGambar ? 1 : 0

    const grade_percentages = typeof body.grade_percentages === 'object' || typeof body.gradePercentages === 'object'
      ? JSON.stringify(body.grade_percentages || body.gradePercentages)
      : (body.grade_percentages || null)

    const topics = Array.isArray(body.topics)
      ? JSON.stringify(body.topics)
      : (typeof body.topics === 'string' ? body.topics : '[]')

    const results = Array.isArray(body.results)
      ? JSON.stringify(body.results)
      : (typeof body.results === 'string' ? body.results : '[]')

    const query = `
      INSERT INTO quizzes (
        id, user_id, subject, grade, curriculum, exam_name, exam_name_custom,
        exam_date, exam_start_time, exam_end_time, model,
        pilgan_count, pilgan_options, isian_count, uraian_count, total_count,
        include_wacana, include_gambar, grade_percentages, topics, results,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET
        user_id = COALESCE(quizzes.user_id, excluded.user_id),
        subject = excluded.subject,
        grade = excluded.grade,
        curriculum = excluded.curriculum,
        exam_name = excluded.exam_name,
        exam_name_custom = excluded.exam_name_custom,
        exam_date = excluded.exam_date,
        exam_start_time = excluded.exam_start_time,
        exam_end_time = excluded.exam_end_time,
        model = excluded.model,
        pilgan_count = excluded.pilgan_count,
        pilgan_options = excluded.pilgan_options,
        isian_count = excluded.isian_count,
        uraian_count = excluded.uraian_count,
        total_count = excluded.total_count,
        include_wacana = excluded.include_wacana,
        include_gambar = excluded.include_gambar,
        grade_percentages = excluded.grade_percentages,
        topics = excluded.topics,
        results = excluded.results,
        updated_at = datetime('now')
    `

    await db.prepare(query).bind(
      id, targetUserId, subject, grade, curriculum, exam_name, exam_name_custom,
      exam_date, exam_start_time, exam_end_time, model,
      pilgan_count, pilgan_options, isian_count, uraian_count, total_count,
      include_wacana, include_gambar, grade_percentages, topics, results
    ).run()

    return c.json({
      success: true,
      message: 'Quiz berhasil disimpan di Cloudflare D1',
      id,
      user_id: targetUserId
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// DELETE /api/db/quizzes/:id - Hapus quiz
d1Routes.delete('/quizzes/:id', async (c) => {
  try {
    const db = c.env.DB
    if (!db) return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)
    if (!currentUser) {
      return c.json({ success: false, error: 'Unauthorized' }, 401)
    }

    const id = c.req.param('id')
    const existing = await db.prepare('SELECT id, user_id FROM quizzes WHERE id = ?').bind(id).first<{ id: string; user_id: number }>()

    if (existing && currentUser.role !== 'admin' && existing.user_id && existing.user_id !== currentUser.id) {
      return c.json({
        success: false,
        error: 'Akses ditolak: Anda tidak dapat menghapus soal milik pengguna lain.'
      }, 403)
    }

    await db.prepare('DELETE FROM quizzes WHERE id = ?').bind(id).run()
    await db.prepare('DELETE FROM kisi_kisi WHERE quiz_id = ?').bind(id).run().catch(() => {})

    return c.json({
      success: true,
      message: `Quiz ${id} berhasil dihapus dari Cloudflare D1`
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// ══════════════════════════════════════════════════════════════
// 2. KISI-KISI (Data Kisi-Kisi Soal / Teks)
// ══════════════════════════════════════════════════════════════

// GET /api/db/kisi-kisi - List kisi-kisi (admin melihat semua, user biasa hanya miliknya)
d1Routes.get('/kisi-kisi', async (c) => {
  try {
    const db = c.env.DB
    if (!db) return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)
    const { quiz_id, user_id } = c.req.query()

    let query = `
      SELECT k.*, u.display_name AS creator_name, u.username AS creator_username
      FROM kisi_kisi k
      LEFT JOIN users u ON k.user_id = u.id
      WHERE 1=1
    `
    const params: (string | number)[] = []

    if (currentUser?.role === 'admin') {
      if (user_id) {
        query += ' AND k.user_id = ?'
        params.push(Number(user_id))
      }
    } else if (currentUser) {
      query += ' AND k.user_id = ?'
      params.push(currentUser.id)
    } else {
      return c.json({ success: true, data: [], count: 0 })
    }

    if (quiz_id) {
      query += ' AND k.quiz_id = ?'
      params.push(quiz_id)
    }

    query += ' ORDER BY k.created_at DESC'

    const stmt = params.length ? db.prepare(query).bind(...params) : db.prepare(query)
    const { results } = await stmt.all<KisiKisiRecord>()

    const parsed = results.map(k => ({
      ...k,
      results: k.results ? JSON.parse(k.results) : []
    }))

    return c.json({
      success: true,
      data: parsed,
      count: parsed.length
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// POST /api/db/kisi-kisi - Simpan / Upsert kisi-kisi
d1Routes.post('/kisi-kisi', async (c) => {
  try {
    const db = c.env.DB
    if (!db) return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)
    if (!currentUser) {
      return c.json({ success: false, error: 'Unauthorized — Silakan login terlebih dahulu' }, 401)
    }

    const body = await c.req.json()
    const id = String(body.id || Date.now())

    const existing = await db.prepare('SELECT id, user_id FROM kisi_kisi WHERE id = ?').bind(id).first<{ id: string; user_id: number }>()
    if (existing && currentUser.role !== 'admin' && existing.user_id && existing.user_id !== currentUser.id) {
      return c.json({
        success: false,
        error: 'Akses ditolak: Anda tidak dapat mengubah data kisi-kisi milik pengguna lain.'
      }, 403)
    }

    const targetUserId = existing?.user_id ?? currentUser.id
    const quiz_id = String(body.quiz_id || body.quizId || id)
    const subject = body.subject || ''
    const grade = String(body.grade || '')
    const curriculum = body.curriculum || 'Kurikulum Merdeka'
    const exam_name = body.exam_name || body.examName || ''
    const exam_name_custom = body.exam_name_custom || body.examNameCustom || ''
    const total_soal = Number(body.total_soal || body.totalSoal || 0)

    const results = Array.isArray(body.results)
      ? JSON.stringify(body.results)
      : (typeof body.results === 'string' ? body.results : '[]')

    const query = `
      INSERT INTO kisi_kisi (id, user_id, quiz_id, subject, grade, curriculum, exam_name, exam_name_custom, results, total_soal)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        user_id = COALESCE(kisi_kisi.user_id, excluded.user_id),
        quiz_id = excluded.quiz_id,
        subject = excluded.subject,
        grade = excluded.grade,
        curriculum = excluded.curriculum,
        exam_name = excluded.exam_name,
        exam_name_custom = excluded.exam_name_custom,
        results = excluded.results,
        total_soal = excluded.total_soal
    `

    await db.prepare(query).bind(
      id, targetUserId, quiz_id, subject, grade, curriculum, exam_name, exam_name_custom, results, total_soal
    ).run()

    return c.json({
      success: true,
      message: 'Kisi-kisi berhasil disimpan di Cloudflare D1',
      id,
      user_id: targetUserId
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// DELETE /api/db/kisi-kisi/:id
d1Routes.delete('/kisi-kisi/:id', async (c) => {
  try {
    const db = c.env.DB
    if (!db) return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)
    if (!currentUser) return c.json({ success: false, error: 'Unauthorized' }, 401)

    const id = c.req.param('id')
    const existing = await db.prepare('SELECT id, user_id FROM kisi_kisi WHERE id = ?').bind(id).first<{ id: string; user_id: number }>()

    if (existing && currentUser.role !== 'admin' && existing.user_id && existing.user_id !== currentUser.id) {
      return c.json({
        success: false,
        error: 'Akses ditolak: Anda tidak dapat menghapus kisi-kisi milik pengguna lain.'
      }, 403)
    }

    await db.prepare('DELETE FROM kisi_kisi WHERE id = ?').bind(id).run()
    return c.json({ success: true, message: `Kisi-kisi ${id} berhasil dihapus` })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// ══════════════════════════════════════════════════════════════
// 3. SCANS (Data Rekap / Analisis Lembar Jawaban Siswa)
// ══════════════════════════════════════════════════════════════

// GET /api/db/scans - List scan results (admin melihat semua, user biasa hanya miliknya)
d1Routes.get('/scans', async (c) => {
  try {
    const db = c.env.DB
    if (!db) return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)
    const { quiz_id, user_id } = c.req.query()

    let query = `
      SELECT s.*, u.display_name AS creator_name, u.username AS creator_username
      FROM scans s
      LEFT JOIN users u ON s.user_id = u.id
      WHERE 1=1
    `
    const params: (string | number)[] = []

    if (currentUser?.role === 'admin') {
      if (user_id) {
        query += ' AND s.user_id = ?'
        params.push(Number(user_id))
      }
    } else if (currentUser) {
      query += ' AND s.user_id = ?'
      params.push(currentUser.id)
    } else {
      return c.json({ success: true, data: [], count: 0 })
    }

    if (quiz_id) {
      query += ' AND s.quiz_id = ?'
      params.push(quiz_id)
    }

    query += ' ORDER BY s.created_at DESC'

    const stmt = params.length ? db.prepare(query).bind(...params) : db.prepare(query)
    const { results } = await stmt.all<ScanRecord>()

    const parsed = results.map(s => ({
      ...s,
      results: s.results ? JSON.parse(s.results) : []
    }))

    return c.json({
      success: true,
      data: parsed,
      count: parsed.length
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// POST /api/db/scans - Simpan hasil scan LJK siswa
d1Routes.post('/scans', async (c) => {
  try {
    const db = c.env.DB
    if (!db) return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)
    if (!currentUser) return c.json({ success: false, error: 'Unauthorized' }, 401)

    const body = await c.req.json()
    const id = String(body.id || Date.now())

    const existing = await db.prepare('SELECT id, user_id FROM scans WHERE id = ?').bind(id).first<{ id: string; user_id: number }>()
    if (existing && currentUser.role !== 'admin' && existing.user_id && existing.user_id !== currentUser.id) {
      return c.json({
        success: false,
        error: 'Akses ditolak: Anda tidak dapat mengubah data scan milik pengguna lain.'
      }, 403)
    }

    const targetUserId = existing?.user_id ?? currentUser.id
    const quiz_id = body.quiz_id || body.quizId || null
    const quiz_title = body.quiz_title || body.quizTitle || ''
    const student_name = body.student_name || body.studentName || ''
    const student_number = body.student_number || body.studentNumber || ''
    const student_mapel = body.student_mapel || body.studentMapel || ''
    const total_soal = Number(body.total_soal || body.totalSoal || 0)
    const benar = Number(body.benar || 0)
    const salah = Number(body.salah || 0)
    const nilai_persentase = Number(body.nilai_persentase || body.nilaiPersentase || 0)

    const results = Array.isArray(body.results)
      ? JSON.stringify(body.results)
      : (typeof body.results === 'string' ? body.results : '[]')

    const query = `
      INSERT INTO scans (
        id, user_id, quiz_id, quiz_title, student_name, student_number, student_mapel,
        results, total_soal, benar, salah, nilai_persentase
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        user_id = COALESCE(scans.user_id, excluded.user_id),
        quiz_id = excluded.quiz_id,
        quiz_title = excluded.quiz_title,
        student_name = excluded.student_name,
        student_number = excluded.student_number,
        student_mapel = excluded.student_mapel,
        results = excluded.results,
        total_soal = excluded.total_soal,
        benar = excluded.benar,
        salah = excluded.salah,
        nilai_persentase = excluded.nilai_persentase
    `

    await db.prepare(query).bind(
      id, targetUserId, quiz_id, quiz_title, student_name, student_number, student_mapel,
      results, total_soal, benar, salah, nilai_persentase
    ).run()

    return c.json({
      success: true,
      message: 'Data scan LJK berhasil disimpan di Cloudflare D1',
      id,
      user_id: targetUserId
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// DELETE /api/db/scans/:id
d1Routes.delete('/scans/:id', async (c) => {
  try {
    const db = c.env.DB
    if (!db) return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)
    if (!currentUser) return c.json({ success: false, error: 'Unauthorized' }, 401)

    const id = c.req.param('id')
    const existing = await db.prepare('SELECT id, user_id FROM scans WHERE id = ?').bind(id).first<{ id: string; user_id: number }>()

    if (existing && currentUser.role !== 'admin' && existing.user_id && existing.user_id !== currentUser.id) {
      return c.json({
        success: false,
        error: 'Akses ditolak: Anda tidak dapat menghapus scan milik pengguna lain.'
      }, 403)
    }

    await db.prepare('DELETE FROM scans WHERE id = ?').bind(id).run()
    return c.json({ success: true, message: `Scan ${id} berhasil dihapus` })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// ══════════════════════════════════════════════════════════════
// 4. SETTINGS (Pengaturan per User dengan Fallback Global)
// ══════════════════════════════════════════════════════════════

// GET /api/db/settings - Ambil semua settings milik user (di-merge dengan default global)
d1Routes.get('/settings', async (c) => {
  try {
    const db = c.env.DB
    if (!db) return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)

    // 1. Ambil pengaturan default global dari tabel settings
    const { results: globalSettings } = await db.prepare('SELECT key, value FROM settings').all<SettingRecord>()
    const mapped: Record<string, any> = {}
    for (const r of globalSettings) {
      try {
        mapped[r.key] = JSON.parse(r.value)
      } catch {
        mapped[r.key] = r.value
      }
    }

    // 2. Jika user login, timpa dengan pengaturan spesifik user dari user_settings
    if (currentUser) {
      try {
        const { results: userSettings } = await db.prepare('SELECT key, value FROM user_settings WHERE user_id = ?').bind(currentUser.id).all<{ key: string; value: string }>()
        for (const u of userSettings) {
          try {
            mapped[u.key] = JSON.parse(u.value)
          } catch {
            mapped[u.key] = u.value
          }
        }
      } catch {}
    }

    return c.json({ success: true, data: mapped })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// GET /api/db/settings/:key - Ambil single setting (prioritas user_settings, fallback ke settings global)
d1Routes.get('/settings/:key', async (c) => {
  try {
    const db = c.env.DB
    if (!db) return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)
    const key = c.req.param('key')

    let rawValue: string | null = null

    // 1. Coba baca dari user_settings jika user terotentikasi
    if (currentUser) {
      try {
        const userRow = await db.prepare('SELECT value FROM user_settings WHERE user_id = ? AND key = ?').bind(currentUser.id, key).first<{ value: string }>()
        if (userRow) {
          rawValue = userRow.value
        }
      } catch {}
    }

    // 2. Jika belum ada di user_settings, fallback ke settings global
    if (rawValue === null) {
      const globalRow = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string }>()
      if (globalRow) {
        rawValue = globalRow.value
      }
    }

    if (rawValue === null) {
      return c.json({ success: false, error: 'Setting tidak ditemukan' }, 404)
    }

    let parsed = rawValue
    try {
      parsed = JSON.parse(rawValue)
    } catch {}

    return c.json({ success: true, key, value: parsed })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// POST /api/db/settings - Simpan setting (user menyimpan ke user_settings, admin bisa simpan global)
d1Routes.post('/settings', async (c) => {
  try {
    const db = c.env.DB
    if (!db) return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)
    const body = await c.req.json()

    const key = body.key
    if (!key) {
      return c.json({ success: false, error: 'Key wajib diisi' }, 400)
    }

    const value = typeof body.value === 'object' ? JSON.stringify(body.value) : String(body.value ?? '')
    const isGlobal = body.is_global === true || body.isGlobal === true

    // Jika admin meminta simpan secara global
    if (currentUser?.role === 'admin' && isGlobal) {
      await db.prepare(`
        INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
      `).bind(key, value).run()

      return c.json({ success: true, message: `Setting global ${key} berhasil disimpan` })
    }

    // Jika user terotentikasi, simpan ke user_settings
    if (currentUser) {
      await db.prepare(`
        INSERT INTO user_settings (user_id, key, value, updated_at) VALUES (?, ?, ?, datetime('now'))
        ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
      `).bind(currentUser.id, key, value).run()

      return c.json({ success: true, message: `Setting ${key} untuk user berhasil disimpan` })
    }

    // Fallback unauthenticated (development global)
    await db.prepare(`
      INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
    `).bind(key, value).run()

    return c.json({ success: true, message: `Setting ${key} berhasil disimpan` })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// ══════════════════════════════════════════════════════════════
// 5. BULK SYNC & MIGRATION (Dari LocalStorage ke Cloudflare D1)
// ══════════════════════════════════════════════════════════════

// POST /api/db/sync - Batch import data teks dari local storage (dimiliki oleh currentUser)
d1Routes.post('/sync', async (c) => {
  try {
    const db = c.env.DB
    if (!db) return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    await ensureSchema(db)

    const currentUser = await getCurrentUser(c)
    if (!currentUser) {
      return c.json({ success: false, error: 'Unauthorized — Silakan login terlebih dahulu untuk sinkronisasi' }, 401)
    }

    const userId = currentUser.id
    const body = await c.req.json<{
      quizzes?: any[]
      kisi?: any[]
      scans?: any[]
      settings?: Record<string, any>
    }>()

    const statements: any[] = []

    // 1. Quizzes
    if (body.quizzes && Array.isArray(body.quizzes)) {
      for (const q of body.quizzes) {
        const id = String(q.id || Date.now() + Math.random())
        const subject = q.subject || 'Umum'
        const grade = String(q.grade || '4')
        const curriculum = q.curriculum || 'Kurikulum Merdeka'
        const exam_name = q.examName || q.exam_name || ''
        const exam_name_custom = q.examNameCustom || q.exam_name_custom || ''
        const exam_date = q.examDate || q.exam_date || ''
        const exam_start_time = q.examStartTime || q.exam_start_time || ''
        const exam_end_time = q.examEndTime || q.exam_end_time || ''
        const model = q.model || 'manual'
        const pilgan_count = Number(q.pilganCount ?? q.pilgan_count ?? 0)
        const pilgan_options = Number(q.pilganOptions ?? q.pilgan_options ?? 4)
        const isian_count = Number(q.isianCount ?? q.isian_count ?? 0)
        const uraian_count = Number(q.uraianCount ?? q.uraian_count ?? 0)
        const total_count = Number(q.totalCount ?? q.total_count ?? (pilgan_count + isian_count + uraian_count))
        const include_wacana = q.includeWacana || q.include_wacana ? 1 : 0
        const include_gambar = q.includeGambar || q.include_gambar ? 1 : 0

        const grade_percentages = typeof q.gradePercentages === 'object' ? JSON.stringify(q.gradePercentages) : null
        const topics = Array.isArray(q.topics) ? JSON.stringify(q.topics) : '[]'
        const results = Array.isArray(q.results) ? JSON.stringify(q.results) : '[]'

        statements.push(db.prepare(`
          INSERT INTO quizzes (
            id, user_id, subject, grade, curriculum, exam_name, exam_name_custom,
            exam_date, exam_start_time, exam_end_time, model,
            pilgan_count, pilgan_options, isian_count, uraian_count, total_count,
            include_wacana, include_gambar, grade_percentages, topics, results, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(id) DO UPDATE SET
            user_id = COALESCE(quizzes.user_id, excluded.user_id),
            subject = excluded.subject, grade = excluded.grade, curriculum = excluded.curriculum,
            exam_name = excluded.exam_name, exam_name_custom = excluded.exam_name_custom,
            exam_date = excluded.exam_date, exam_start_time = excluded.exam_start_time,
            exam_end_time = excluded.exam_end_time, model = excluded.model,
            pilgan_count = excluded.pilgan_count, pilgan_options = excluded.pilgan_options,
            isian_count = excluded.isian_count, uraian_count = excluded.uraian_count,
            total_count = excluded.total_count, include_wacana = excluded.include_wacana,
            include_gambar = excluded.include_gambar, grade_percentages = excluded.grade_percentages,
            topics = excluded.topics, results = excluded.results, updated_at = datetime('now')
        `).bind(
          id, userId, subject, grade, curriculum, exam_name, exam_name_custom,
          exam_date, exam_start_time, exam_end_time, model,
          pilgan_count, pilgan_options, isian_count, uraian_count, total_count,
          include_wacana, include_gambar, grade_percentages, topics, results
        ))
      }
    }

    // 2. Kisi-Kisi
    const kisiList = body.kisi || (body as any).kisiKisi
    if (kisiList && Array.isArray(kisiList)) {
      for (const k of kisiList) {
        const id = String(k.id || Date.now() + Math.random())
        const quiz_id = String(k.quizId || k.quiz_id || id)
        const subject = k.subject || ''
        const grade = String(k.grade || '')
        const curriculum = k.curriculum || 'Kurikulum Merdeka'
        const exam_name = k.examName || k.exam_name || ''
        const exam_name_custom = k.examNameCustom || k.exam_name_custom || ''
        const total_soal = Number(k.totalSoal || k.total_soal || 0)
        const results = Array.isArray(k.results) ? JSON.stringify(k.results) : '[]'

        statements.push(db.prepare(`
          INSERT INTO kisi_kisi (id, user_id, quiz_id, subject, grade, curriculum, exam_name, exam_name_custom, results, total_soal)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            user_id = COALESCE(kisi_kisi.user_id, excluded.user_id),
            quiz_id = excluded.quiz_id, subject = excluded.subject, grade = excluded.grade,
            curriculum = excluded.curriculum, exam_name = excluded.exam_name,
            exam_name_custom = excluded.exam_name_custom, results = excluded.results, total_soal = excluded.total_soal
        `).bind(id, userId, quiz_id, subject, grade, curriculum, exam_name, exam_name_custom, results, total_soal))
      }
    }

    // 3. Scans
    if (body.scans && Array.isArray(body.scans)) {
      for (const s of body.scans) {
        const id = String(s.id || Date.now() + Math.random())
        const quiz_id = s.quizId || s.quiz_id || null
        const quiz_title = s.quizTitle || s.quiz_title || ''
        const student_name = s.studentName || s.student_name || ''
        const student_number = s.studentNumber || s.student_number || ''
        const student_mapel = s.studentMapel || s.student_mapel || ''
        const total_soal = Number(s.totalSoal || s.total_soal || 0)
        const benar = Number(s.benar || 0)
        const salah = Number(s.salah || 0)
        const nilai_persentase = Number(s.nilaiPersentase || s.nilai_persentase || 0)
        const results = Array.isArray(s.results) ? JSON.stringify(s.results) : '[]'

        statements.push(db.prepare(`
          INSERT INTO scans (id, user_id, quiz_id, quiz_title, student_name, student_number, student_mapel, results, total_soal, benar, salah, nilai_persentase)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            user_id = COALESCE(scans.user_id, excluded.user_id),
            quiz_id = excluded.quiz_id, quiz_title = excluded.quiz_title, student_name = excluded.student_name,
            student_number = excluded.student_number, student_mapel = excluded.student_mapel, results = excluded.results,
            total_soal = excluded.total_soal, benar = excluded.benar, salah = excluded.salah, nilai_persentase = excluded.nilai_persentase
        `).bind(id, userId, quiz_id, quiz_title, student_name, student_number, student_mapel, results, total_soal, benar, salah, nilai_persentase))
      }
    }

    // 4. Settings
    if (body.settings && typeof body.settings === 'object') {
      for (const [k, v] of Object.entries(body.settings)) {
        const valStr = typeof v === 'object' ? JSON.stringify(v) : String(v)
        statements.push(db.prepare(`
          INSERT INTO user_settings (user_id, key, value, updated_at) VALUES (?, ?, ?, datetime('now'))
          ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
        `).bind(userId, k, valStr))
      }
    }

    if (statements.length > 0) {
      await db.batch(statements)
    }

    return c.json({
      success: true,
      message: `Berhasil menyinkronkan ${statements.length} data ke Cloudflare D1 untuk akun Anda`,
      totalSynced: statements.length
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})
