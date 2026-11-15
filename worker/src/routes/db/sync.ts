import { Hono } from 'hono'
import type { Env } from '../../types'
import { getCurrentUser } from '../../middleware/auth'
import { requireDb } from '../../middleware/db'

export const syncRoutes = new Hono<{ Bindings: Env }>()
syncRoutes.use('*', requireDb)

// POST /api/db/sync - Batch import data teks dari local storage (dimiliki oleh currentUser)
syncRoutes.post('/', async (c) => {
  try {
    const db = c.env.DB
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
        // Jangan sinkronkan setting yang bersifat global sistem ke tabel user_settings
        if (k === 'gemini_models' || k === 'docx_templates') continue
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

