import { Hono } from 'hono'
import type { Env, QuizRecord, KisiKisiRecord, ScanRecord, SettingRecord } from '../types'
import { authMiddleware } from '../middleware/auth'

export const d1Routes = new Hono<{ Bindings: Env }>()

// Auth middleware opsional
d1Routes.use('*', authMiddleware)

// ══════════════════════════════════════════════════════════════
// 1. QUIZZES (Data Soal / Teks & Struktur)
// ══════════════════════════════════════════════════════════════

// GET /api/db/quizzes - List semua quiz dengan filter opsional
d1Routes.get('/quizzes', async (c) => {
  try {
    const db = c.env.DB
    if (!db) {
      return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    }

    const { subject, grade, search, limit = '50', offset = '0' } = c.req.query()

    let query = 'SELECT id, subject, grade, curriculum, exam_name, exam_name_custom, exam_date, exam_start_time, exam_end_time, model, pilgan_count, pilgan_options, isian_count, uraian_count, total_count, include_wacana, include_gambar, created_at, updated_at FROM quizzes WHERE 1=1'
    const params: (string | number)[] = []

    if (subject) {
      query += ' AND subject = ?'
      params.push(subject)
    }
    if (grade) {
      query += ' AND grade = ?'
      params.push(grade)
    }
    if (search) {
      query += ' AND (subject LIKE ? OR exam_name LIKE ? OR exam_name_custom LIKE ?)'
      params.push(`%${search}%`, `%${search}%`, `%${search}%`)
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?'
    params.push(parseInt(limit, 10) || 50, parseInt(offset, 10) || 0)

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

// GET /api/db/quizzes/:id - Ambil detail lengkap quiz (termasuk butir soal JSON)
d1Routes.get('/quizzes/:id', async (c) => {
  try {
    const db = c.env.DB
    const id = c.req.param('id')

    const quiz = await db.prepare('SELECT * FROM quizzes WHERE id = ?').bind(id).first<QuizRecord>()

    if (!quiz) {
      return c.json({ success: false, error: 'Quiz tidak ditemukan' }, 404)
    }

    // Parse JSON fields agar langsung usable di frontend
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

// POST /api/db/quizzes - Simpan atau update quiz (Upsert)
d1Routes.post('/quizzes', async (c) => {
  try {
    const db = c.env.DB
    const body = await c.req.json()

    const id = String(body.id || Date.now())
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
        id, subject, grade, curriculum, exam_name, exam_name_custom,
        exam_date, exam_start_time, exam_end_time, model,
        pilgan_count, pilgan_options, isian_count, uraian_count, total_count,
        include_wacana, include_gambar, grade_percentages, topics, results,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET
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
      id, subject, grade, curriculum, exam_name, exam_name_custom,
      exam_date, exam_start_time, exam_end_time, model,
      pilgan_count, pilgan_options, isian_count, uraian_count, total_count,
      include_wacana, include_gambar, grade_percentages, topics, results
    ).run()

    return c.json({
      success: true,
      message: 'Quiz berhasil disimpan di Cloudflare D1',
      id
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// DELETE /api/db/quizzes/:id - Hapus quiz
d1Routes.delete('/quizzes/:id', async (c) => {
  try {
    const db = c.env.DB
    const id = c.req.param('id')

    await db.prepare('DELETE FROM quizzes WHERE id = ?').bind(id).run()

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

// GET /api/db/kisi-kisi - List kisi-kisi (opsional filter quiz_id)
d1Routes.get('/kisi-kisi', async (c) => {
  try {
    const db = c.env.DB
    const { quiz_id } = c.req.query()

    let query = 'SELECT * FROM kisi_kisi'
    const params: string[] = []

    if (quiz_id) {
      query += ' WHERE quiz_id = ?'
      params.push(quiz_id)
    }

    query += ' ORDER BY created_at DESC'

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
    const body = await c.req.json()

    const id = String(body.id || Date.now())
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
      INSERT INTO kisi_kisi (id, quiz_id, subject, grade, curriculum, exam_name, exam_name_custom, results, total_soal)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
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
      id, quiz_id, subject, grade, curriculum, exam_name, exam_name_custom, results, total_soal
    ).run()

    return c.json({
      success: true,
      message: 'Kisi-kisi berhasil disimpan di Cloudflare D1',
      id
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// DELETE /api/db/kisi-kisi/:id
d1Routes.delete('/kisi-kisi/:id', async (c) => {
  try {
    const db = c.env.DB
    const id = c.req.param('id')

    await db.prepare('DELETE FROM kisi_kisi WHERE id = ?').bind(id).run()

    return c.json({ success: true, message: `Kisi-kisi ${id} berhasil dihapus` })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// ══════════════════════════════════════════════════════════════
// 3. SCANS (Data Rekap / Analisis Lembar Jawaban Siswa)
// ══════════════════════════════════════════════════════════════

// GET /api/db/scans - List scan results
d1Routes.get('/scans', async (c) => {
  try {
    const db = c.env.DB
    const { quiz_id } = c.req.query()

    let query = 'SELECT * FROM scans'
    const params: string[] = []

    if (quiz_id) {
      query += ' WHERE quiz_id = ?'
      params.push(quiz_id)
    }

    query += ' ORDER BY created_at DESC'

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
    const body = await c.req.json()

    const id = String(body.id || Date.now())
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
        id, quiz_id, quiz_title, student_name, student_number, student_mapel,
        results, total_soal, benar, salah, nilai_persentase
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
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
      id, quiz_id, quiz_title, student_name, student_number, student_mapel,
      results, total_soal, benar, salah, nilai_persentase
    ).run()

    return c.json({
      success: true,
      message: 'Data scan LJK berhasil disimpan di Cloudflare D1',
      id
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// DELETE /api/db/scans/:id
d1Routes.delete('/scans/:id', async (c) => {
  try {
    const db = c.env.DB
    const id = c.req.param('id')

    await db.prepare('DELETE FROM scans WHERE id = ?').bind(id).run()

    return c.json({ success: true, message: `Scan ${id} berhasil dihapus` })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// ══════════════════════════════════════════════════════════════
// 4. SETTINGS (Key-Value Store Teks)
// ══════════════════════════════════════════════════════════════

// GET /api/db/settings - Ambil semua settings
d1Routes.get('/settings', async (c) => {
  try {
    const db = c.env.DB
    const { results } = await db.prepare('SELECT key, value, updated_at FROM settings').all<SettingRecord>()

    const mapped: Record<string, any> = {}
    for (const r of results) {
      try {
        mapped[r.key] = JSON.parse(r.value)
      } catch {
        mapped[r.key] = r.value
      }
    }

    return c.json({ success: true, data: mapped })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// GET /api/db/settings/:key - Ambil single setting
d1Routes.get('/settings/:key', async (c) => {
  try {
    const db = c.env.DB
    const key = c.req.param('key')

    const item = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string }>()

    if (!item) {
      return c.json({ success: false, error: 'Setting tidak ditemukan' }, 404)
    }

    let parsed = item.value
    try {
      parsed = JSON.parse(item.value)
    } catch {}

    return c.json({ success: true, key, value: parsed })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// POST /api/db/settings - Simpan setting (upsert)
d1Routes.post('/settings', async (c) => {
  try {
    const db = c.env.DB
    const body = await c.req.json()

    const key = body.key
    if (!key) {
      return c.json({ success: false, error: 'Key wajib diisi' }, 400)
    }

    const value = typeof body.value === 'object' ? JSON.stringify(body.value) : String(body.value ?? '')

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

// POST /api/db/sync - Batch import data teks dari local storage
d1Routes.post('/sync', async (c) => {
  try {
    const db = c.env.DB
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
            id, subject, grade, curriculum, exam_name, exam_name_custom,
            exam_date, exam_start_time, exam_end_time, model,
            pilgan_count, pilgan_options, isian_count, uraian_count, total_count,
            include_wacana, include_gambar, grade_percentages, topics, results, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(id) DO UPDATE SET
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
          id, subject, grade, curriculum, exam_name, exam_name_custom,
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
          INSERT INTO kisi_kisi (id, quiz_id, subject, grade, curriculum, exam_name, exam_name_custom, results, total_soal)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            quiz_id = excluded.quiz_id, subject = excluded.subject, grade = excluded.grade,
            curriculum = excluded.curriculum, exam_name = excluded.exam_name,
            exam_name_custom = excluded.exam_name_custom, results = excluded.results, total_soal = excluded.total_soal
        `).bind(id, quiz_id, subject, grade, curriculum, exam_name, exam_name_custom, results, total_soal))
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
          INSERT INTO scans (id, quiz_id, quiz_title, student_name, student_number, student_mapel, results, total_soal, benar, salah, nilai_persentase)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            quiz_id = excluded.quiz_id, quiz_title = excluded.quiz_title, student_name = excluded.student_name,
            student_number = excluded.student_number, student_mapel = excluded.student_mapel, results = excluded.results,
            total_soal = excluded.total_soal, benar = excluded.benar, salah = excluded.salah, nilai_persentase = excluded.nilai_persentase
        `).bind(id, quiz_id, quiz_title, student_name, student_number, student_mapel, results, total_soal, benar, salah, nilai_persentase))
      }
    }

    // 4. Settings
    if (body.settings && typeof body.settings === 'object') {
      for (const [k, v] of Object.entries(body.settings)) {
        const valStr = typeof v === 'object' ? JSON.stringify(v) : String(v)
        statements.push(db.prepare(`
          INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
          ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
        `).bind(k, valStr))
      }
    }

    if (statements.length > 0) {
      await db.batch(statements)
    }

    return c.json({
      success: true,
      message: `Berhasil menyinkronkan ${statements.length} data teks ke Cloudflare D1`,
      totalSynced: statements.length
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})
