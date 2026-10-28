import { Hono } from 'hono'
import type { Env, ImageRecord } from '../types'
import { authMiddleware, getCurrentUser } from '../middleware/auth'

export const imageRoutes = new Hono<{ Bindings: Env }>()

// Auth middleware opsional
imageRoutes.use('*', authMiddleware)

// ══════════════════════════════════════════════════════════════
// KOMBINASI D1 (Metadata Relasional) + R2 (Binary Gambar)
// ══════════════════════════════════════════════════════════════

// 1. GET /api/images - List metadata gambar dari D1 (filter per user_id, admin bisa akses semua)
imageRoutes.get('/', async (c) => {
  try {
    const db = c.env.DB
    if (!db) {
      return c.json({ success: false, error: 'Database D1 belum terkonfigurasi' }, 500)
    }

    const currentUser = await getCurrentUser(c)
    const { quiz_id, scan_id, category, user_id } = c.req.query()

    let query = 'SELECT * FROM images WHERE 1=1'
    const params: (string | number)[] = []

    // Filter kepemilikan user: admin dapat melihat semua atau memfilter user_id tertentu
    if (currentUser?.role === 'admin') {
      if (user_id) {
        query += ' AND user_id = ?'
        params.push(Number(user_id))
      }
    } else if (currentUser) {
      // Guru / user biasa hanya melihat gambar miliknya sendiri
      query += ' AND user_id = ?'
      params.push(currentUser.id)
    } else {
      // Belum login
      return c.json({ success: true, data: [], count: 0 })
    }

    if (quiz_id) {
      query += ' AND quiz_id = ?'
      params.push(quiz_id)
    }
    if (scan_id) {
      query += ' AND scan_id = ?'
      params.push(scan_id)
    }
    if (category) {
      query += ' AND category = ?'
      params.push(category)
    }

    query += ' ORDER BY created_at DESC'

    const stmt = params.length ? db.prepare(query).bind(...params) : db.prepare(query)
    const { results } = await stmt.all<ImageRecord>()

    return c.json({
      success: true,
      data: results,
      count: results.length
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// 2. POST /api/images/upload - Upload file gambar ke R2 & catat metadata di D1 (dengan user_id)
imageRoutes.post('/upload', async (c) => {
  try {
    const bucket = c.env.SOPOQTES_BUCKET
    const db = c.env.DB

    if (!bucket || !db) {
      return c.json({ success: false, error: 'Binding R2 atau D1 belum siap' }, 500)
    }

    const currentUser = await getCurrentUser(c)
    const contentType = c.req.header('Content-Type') || ''
    let fileBuffer: ArrayBuffer
    let filename = 'image.png'
    let mimeType = 'image/png'
    let quizId: string | null = null
    let scanId: string | null = null
    let category: string = 'soal'

    if (contentType.includes('multipart/form-data')) {
      const formData = await c.req.formData()
      const file = formData.get('file') as File | null
      if (!file) {
        return c.json({ success: false, error: 'Field "file" diperlukan pada multipart/form-data' }, 400)
      }
      fileBuffer = await file.arrayBuffer()
      filename = file.name || 'image.png'
      mimeType = file.type || 'image/png'
      quizId = (formData.get('quiz_id') as string) || null
      scanId = (formData.get('scan_id') as string) || null
      category = (formData.get('category') as string) || 'soal'
    } else {
      // Direct binary upload
      fileBuffer = await c.req.arrayBuffer()
      if (!fileBuffer || fileBuffer.byteLength === 0) {
        return c.json({ success: false, error: 'Body file binary tidak boleh kosong' }, 400)
      }
      filename = c.req.header('X-Filename') || `img_${Date.now()}.png`
      mimeType = contentType.split(';')[0].trim() || 'image/png'
      quizId = c.req.header('X-Quiz-Id') || null
      scanId = c.req.header('X-Scan-Id') || null
      category = c.req.header('X-Category') || 'soal'
    }

    // Buat unique key di R2
    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_')
    const userIdPrefix = currentUser ? `u_${currentUser.id}/` : ''
    const r2Key = quizId
      ? `${userIdPrefix}quizzes/${quizId}/images/${Date.now()}_${safeName}`
      : (scanId ? `${userIdPrefix}scans/${scanId}/images/${Date.now()}_${safeName}` : `${userIdPrefix}images/${category}/${Date.now()}_${safeName}`)

    // 1. Simpan file binary ke Cloudflare R2
    await bucket.put(r2Key, fileBuffer, {
      httpMetadata: {
        contentType: mimeType,
        cacheControl: 'public, max-age=31536000, immutable'
      },
      customMetadata: {
        filename,
        quizId: quizId || '',
        category,
        userId: currentUser ? String(currentUser.id) : ''
      }
    })

    // 2. Simpan metadata gambar ke Cloudflare D1
    const imageId = `img_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
    const ownerId = currentUser ? currentUser.id : null

    await db.prepare(`
      INSERT INTO images (
        id, user_id, quiz_id, scan_id, r2_key, filename, content_type, size_bytes, category, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `).bind(
      imageId, ownerId, quizId, scanId, r2Key, filename, mimeType, fileBuffer.byteLength, category
    ).run()

    return c.json({
      success: true,
      message: 'Gambar berhasil disimpan ke R2 dan metadata dicatat di D1',
      data: {
        id: imageId,
        user_id: ownerId,
        r2_key: r2Key,
        filename,
        content_type: mimeType,
        size_bytes: fileBuffer.byteLength,
        url: `/api/images/file/${r2Key}`
      }
    }, 201)
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// 3. GET /api/images/file/* - Streaming file gambar langsung dari R2
imageRoutes.get('/file/*', async (c) => {
  try {
    const bucket = c.env.SOPOQTES_BUCKET
    const key = c.req.path.replace(/^\/api\/images\/file\//, '')

    if (!key) {
      return c.json({ success: false, error: 'Key gambar diperlukan' }, 400)
    }

    const object = await bucket.get(key)
    if (!object) {
      return c.json({ success: false, error: 'Gambar tidak ditemukan di R2' }, 404)
    }

    const headers = new Headers()
    object.writeHttpMetadata(headers)
    headers.set('ETag', object.httpEtag)
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'image/png')
    }
    headers.set('Cache-Control', 'public, max-age=31536000, immutable')

    return new Response(object.body, { headers })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// 4. DELETE /api/images/:id - Hapus file gambar dari R2 sekaligus metadata dari D1
imageRoutes.delete('/:id', async (c) => {
  try {
    const bucket = c.env.SOPOQTES_BUCKET
    const db = c.env.DB
    const id = c.req.param('id')

    const currentUser = await getCurrentUser(c)

    // Cari metadata di D1 terlebih dahulu
    const record = await db.prepare('SELECT id, user_id, r2_key FROM images WHERE id = ?').bind(id).first<{ id: string; user_id: number; r2_key: string }>()

    if (!record) {
      return c.json({ success: false, error: 'Gambar tidak ditemukan' }, 404)
    }

    // Verifikasi hak akses: jika bukan admin dan bukan pemilik, tolak
    if (currentUser?.role !== 'admin' && record.user_id && record.user_id !== currentUser?.id) {
      return c.json({
        success: false,
        error: 'Akses ditolak: Anda tidak memiliki hak untuk menghapus gambar ini'
      }, 403)
    }

    if (record?.r2_key) {
      // Hapus dari R2
      await bucket.delete(record.r2_key)
    }

    // Hapus dari D1
    await db.prepare('DELETE FROM images WHERE id = ?').bind(id).run()

    return c.json({
      success: true,
      message: `Gambar ${id} berhasil dihapus dari D1 dan R2`
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})
