import { Hono } from 'hono'
import type { Env, ScanRecord } from '../../types'
import { getCurrentUser } from '../../middleware/auth'
import { requireDb } from '../../middleware/db'
import { enrichWithCreatorInfo } from '../../utils/user'

export const scanRoutes = new Hono<{ Bindings: Env }>()
scanRoutes.use('*', requireDb)

// GET /api/db/scans - List scan results (admin melihat semua, user biasa hanya miliknya)
scanRoutes.get('/', async (c) => {
  try {
    const db = c.env.DB
    const currentUser = await getCurrentUser(c)
    const { quiz_id, user_id } = c.req.query()

    let query = `
      SELECT s.*
      FROM scans s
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

    const authDb = c.env.AUTH_DB || c.env.DB
    await enrichWithCreatorInfo(results, authDb)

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
scanRoutes.post('/', async (c) => {
  try {
    const db = c.env.DB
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

// DELETE /api/db/scans/:id - Hapus hasil scan
scanRoutes.delete('/:id', async (c) => {
  try {
    const db = c.env.DB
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

