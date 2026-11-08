import { Hono } from 'hono'
import type { Env, QuizRecord } from '../../types'
import { getCurrentUser } from '../../middleware/auth'
import { requireDb } from '../../middleware/db'
import { enrichWithCreatorInfo, enrichSingleWithCreatorInfo } from '../../utils/user'

export const quizRoutes = new Hono<{ Bindings: Env }>()
quizRoutes.use('*', requireDb)

// GET /api/db/quizzes - List quiz (admin melihat semua, user biasa hanya miliknya)
quizRoutes.get('/', async (c) => {
  try {
    const db = c.env.DB
    const currentUser = await getCurrentUser(c)
    const { subject, grade, search, user_id, limit = '100', offset = '0' } = c.req.query()

    let query = `
      SELECT q.id, q.user_id, q.subject, q.grade, q.curriculum, q.exam_name, q.exam_name_custom,
             q.exam_date, q.exam_start_time, q.exam_end_time, q.model,
             q.pilgan_count, q.pilgan_options, q.isian_count, q.uraian_count, q.total_count,
             q.include_wacana, q.include_gambar, q.created_at, q.updated_at
      FROM quizzes q
      WHERE 1=1
    `
    const params: (string | number)[] = []

    // Filter kepemilikan user
    if (currentUser?.role === 'admin') {
      if (user_id) {
        query += ' AND q.user_id = ?'
        params.push(Number(user_id))
      }
    } else if (currentUser) {
      query += ' AND q.user_id = ?'
      params.push(currentUser.id)
    } else {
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

    const authDb = c.env.AUTH_DB || c.env.DB
    await enrichWithCreatorInfo(results, authDb)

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
quizRoutes.get('/:id', async (c) => {
  try {
    const db = c.env.DB
    const currentUser = await getCurrentUser(c)
    const id = c.req.param('id')

    const quiz = await db.prepare(`
      SELECT q.*
      FROM quizzes q
      WHERE q.id = ?
    `).bind(id).first<QuizRecord>()

    if (!quiz) {
      return c.json({ success: false, error: 'Quiz tidak ditemukan' }, 404)
    }

    const authDb = c.env.AUTH_DB || c.env.DB
    await enrichSingleWithCreatorInfo(quiz, authDb)

    // Proteksi data: User non-admin tidak boleh membuka quiz milik user lain
    if (currentUser?.role !== 'admin' && quiz.user_id && currentUser?.id && quiz.user_id !== currentUser.id) {
      return c.json({
        success: false,
        error: 'Akses ditolak: Anda tidak memiliki akses ke data soal ini'
      }, 403)
    }

    const parsedData = {
      ...quiz,
      include_wacana: quiz.include_wacana === 1 ? 1 : 0,
      include_gambar: quiz.include_gambar === 1 ? 1 : 0,
      includeWacana: quiz.include_wacana === 1,
      includeGambar: quiz.include_gambar === 1,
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
quizRoutes.post('/', async (c) => {
  try {
    const db = c.env.DB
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
    const include_wacana = (body.include_wacana === 1 || body.include_wacana === '1' || body.include_wacana === true || body.includeWacana === true || body.includeWacana === 1 || body.includeWacana === '1') ? 1 : 0
    const include_gambar = (body.include_gambar === 1 || body.include_gambar === '1' || body.include_gambar === true || body.includeGambar === true || body.includeGambar === 1 || body.includeGambar === '1') ? 1 : 0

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
quizRoutes.delete('/:id', async (c) => {
  try {
    const db = c.env.DB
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

