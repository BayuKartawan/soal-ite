import { Hono } from 'hono'
import type { Env, KisiKisiRecord } from '../../types'
import { getCurrentUser } from '../../middleware/auth'
import { requireDb } from '../../middleware/db'
import { enrichWithCreatorInfo } from '../../utils/user'

export const kisiRoutes = new Hono<{ Bindings: Env }>()
kisiRoutes.use('*', requireDb)

// GET /api/db/kisi-kisi - List kisi-kisi (admin melihat semua, user biasa hanya miliknya)
kisiRoutes.get('/', async (c) => {
  try {
    const db = c.env.DB
    const currentUser = await getCurrentUser(c)
    const { quiz_id, user_id } = c.req.query()

    let query = `
      SELECT k.*
      FROM kisi_kisi k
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
      query += ' AND (k.quiz_id = ? OR k.id = ?)'
      params.push(quiz_id, quiz_id)
    }

    query += ' ORDER BY k.created_at DESC'

    const stmt = params.length ? db.prepare(query).bind(...params) : db.prepare(query)
    const { results } = await stmt.all<KisiKisiRecord>()

    const authDb = c.env.AUTH_DB || c.env.DB
    await enrichWithCreatorInfo(results, authDb)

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
kisiRoutes.post('/', async (c) => {
  try {
    const db = c.env.DB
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

    const quiz_id = String(body.quiz_id || body.quizId || id)
    let quizUserId: number | undefined = undefined
    if (quiz_id) {
      try {
        const quizRow = await db.prepare('SELECT user_id FROM quizzes WHERE id = ?').bind(quiz_id).first<{ user_id: number }>()
        if (quizRow?.user_id) quizUserId = quizRow.user_id
      } catch {}
    }

    const targetUserId = existing?.user_id ?? (body.user_id ? Number(body.user_id) : undefined) ?? quizUserId ?? currentUser.id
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

// DELETE /api/db/kisi-kisi/:id - Hapus kisi-kisi
kisiRoutes.delete('/:id', async (c) => {
  try {
    const db = c.env.DB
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

