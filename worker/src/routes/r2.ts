import { Hono } from 'hono'
import type { Env, ApiResponse, R2FileMetadata, R2ListResponse, R2UploadResponse, R2DeleteResponse } from '../types'
import { authMiddleware } from '../middleware/auth'

export const r2Routes = new Hono<{ Bindings: Env }>()

// Proteksi akses R2 dengan API key
r2Routes.use('*', authMiddleware)

// ─── Helper: Convert R2Object to metadata ───

function toFileMetadata(obj: R2Object): R2FileMetadata {
  return {
    key: obj.key,
    size: obj.size,
    uploaded: obj.uploaded.toISOString(),
    httpEtag: obj.httpEtag,
    contentType: obj.httpMetadata?.contentType,
    customMetadata: obj.customMetadata
  }
}

// ─────────────────────────────────────────────
// GET /api/r2/list — List semua file di bucket
// Query params: prefix, limit, cursor
// ─────────────────────────────────────────────
r2Routes.get('/list', async (c) => {
  try {
    const prefix = c.req.query('prefix') || ''
    const limit = parseInt(c.req.query('limit') || '100', 10)
    const cursor = c.req.query('cursor') || undefined
    const delimiter = c.req.query('delimiter') || undefined

    const listed = await c.env.SOPOQTES_BUCKET.list({
      prefix,
      limit: Math.min(limit, 1000),
      cursor,
      delimiter
    })

    const response: ApiResponse<R2ListResponse> = {
      success: true,
      data: {
        objects: listed.objects.map(toFileMetadata),
        truncated: listed.truncated,
        cursor: listed.truncated ? listed.cursor : undefined,
        delimitedPrefixes: listed.delimitedPrefixes
      }
    }

    return c.json(response)
  } catch (err: any) {
    return c.json<ApiResponse>({
      success: false,
      error: 'Gagal mengambil daftar file',
      message: err.message
    }, 500)
  }
})

// ─────────────────────────────────────────────
// GET /api/r2/get/:key+ — Download / ambil file dari R2
// ─────────────────────────────────────────────
r2Routes.get('/get/*', async (c) => {
  try {
    // Ambil key dari sisa URL path setelah /get/
    const key = c.req.path.replace('/get/', '')
    if (!key) {
      return c.json<ApiResponse>({
        success: false,
        error: 'Parameter "key" diperlukan'
      }, 400)
    }

    const object = await c.env.SOPOQTES_BUCKET.get(key)
    if (!object) {
      return c.json<ApiResponse>({
        success: false,
        error: `File "${key}" tidak ditemukan`
      }, 404)
    }

    const headers = new Headers()
    object.writeHttpMetadata(headers)
    headers.set('etag', object.httpEtag)

    // Untuk file template (.docx) di R2, jangan di-cache oleh browser/proxy agar pembaruan template langsung aktif
    if (key.includes('templates/') || key.endsWith('.docx')) {
      headers.set('cache-control', 'no-cache, no-store, must-revalidate')
      headers.set('pragma', 'no-cache')
      headers.set('expires', '0')
    } else {
      headers.set('cache-control', 'public, max-age=3600')
    }

    return new Response(object.body, { headers })
  } catch (err: any) {
    return c.json<ApiResponse>({
      success: false,
      error: 'Gagal mengambil file',
      message: err.message
    }, 500)
  }
})

// ─────────────────────────────────────────────
// GET /api/r2/metadata/:key+ — Ambil metadata file tanpa download body
// ─────────────────────────────────────────────
r2Routes.get('/metadata/*', async (c) => {
  try {
    const key = c.req.path.replace('/metadata/', '')
    if (!key) {
      return c.json<ApiResponse>({
        success: false,
        error: 'Parameter "key" diperlukan'
      }, 400)
    }

    const head = await c.env.SOPOQTES_BUCKET.head(key)
    if (!head) {
      return c.json<ApiResponse>({
        success: false,
        error: `File "${key}" tidak ditemukan`
      }, 404)
    }

    return c.json<ApiResponse<R2FileMetadata>>({
      success: true,
      data: toFileMetadata(head)
    })
  } catch (err: any) {
    return c.json<ApiResponse>({
      success: false,
      error: 'Gagal mengambil metadata',
      message: err.message
    }, 500)
  }
})

// ─────────────────────────────────────────────
// PUT /api/r2/upload/:key+ — Upload file ke R2
// Body: file binary, Content-Type header
// Custom metadata via X-Custom-Metadata header (JSON)
// ─────────────────────────────────────────────
r2Routes.put('/upload/*', async (c) => {
  try {
    const key = c.req.path.replace('/upload/', '')
    if (!key) {
      return c.json<ApiResponse>({
        success: false,
        error: 'Parameter "key" diperlukan'
      }, 400)
    }

    const contentType = c.req.header('content-type') || 'application/octet-stream'
    let customMetadata: Record<string, string> = {}

    // Parse custom metadata dari header jika ada
    const metadataHeader = c.req.header('x-custom-metadata')
    if (metadataHeader) {
      try {
        customMetadata = JSON.parse(metadataHeader)
      } catch {
        // Abaikan jika header metadata tidak valid
      }
    }

    const body = await c.req.arrayBuffer()

    const result = await c.env.SOPOQTES_BUCKET.put(key, body, {
      httpMetadata: {
        contentType
      },
      customMetadata
    })

    const response: ApiResponse<R2UploadResponse> = {
      success: true,
      data: {
        success: true,
        key: result.key,
        size: result.size,
        uploaded: result.uploaded.toISOString()
      },
      message: `File "${key}" berhasil diupload`
    }

    return c.json(response, 201)
  } catch (err: any) {
    return c.json<ApiResponse>({
      success: false,
      error: 'Gagal mengupload file',
      message: err.message
    }, 500)
  }
})

// ─────────────────────────────────────────────
// POST /api/r2/upload-json — Upload JSON data ke R2
// Body: { key: string, data: any, metadata?: Record<string, string> }
// ─────────────────────────────────────────────
r2Routes.post('/upload-json', async (c) => {
  try {
    const body = await c.req.json<{
      key: string
      data: unknown
      metadata?: Record<string, string>
    }>()

    if (!body.key) {
      return c.json<ApiResponse>({
        success: false,
        error: 'Field "key" diperlukan'
      }, 400)
    }

    const jsonString = JSON.stringify(body.data)

    const result = await c.env.SOPOQTES_BUCKET.put(body.key, jsonString, {
      httpMetadata: {
        contentType: 'application/json'
      },
      customMetadata: body.metadata || {}
    })

    const response: ApiResponse<R2UploadResponse> = {
      success: true,
      data: {
        success: true,
        key: result.key,
        size: result.size,
        uploaded: result.uploaded.toISOString()
      },
      message: `Data JSON "${body.key}" berhasil disimpan`
    }

    return c.json(response, 201)
  } catch (err: any) {
    return c.json<ApiResponse>({
      success: false,
      error: 'Gagal menyimpan data JSON',
      message: err.message
    }, 500)
  }
})

// ─────────────────────────────────────────────
// DELETE /api/r2/delete/:key+ — Hapus file dari R2
// ─────────────────────────────────────────────
r2Routes.delete('/delete/*', async (c) => {
  try {
    const key = c.req.path.replace('/delete/', '')
    if (!key) {
      return c.json<ApiResponse>({
        success: false,
        error: 'Parameter "key" diperlukan'
      }, 400)
    }

    await c.env.SOPOQTES_BUCKET.delete(key)

    const response: ApiResponse<R2DeleteResponse> = {
      success: true,
      data: {
        success: true,
        key
      },
      message: `File "${key}" berhasil dihapus`
    }

    return c.json(response)
  } catch (err: any) {
    return c.json<ApiResponse>({
      success: false,
      error: 'Gagal menghapus file',
      message: err.message
    }, 500)
  }
})

// ─────────────────────────────────────────────
// POST /api/r2/delete-batch — Hapus banyak file sekaligus
// Body: { keys: string[] }
// ─────────────────────────────────────────────
r2Routes.post('/delete-batch', async (c) => {
  try {
    const { keys } = await c.req.json<{ keys: string[] }>()

    if (!keys || !Array.isArray(keys) || keys.length === 0) {
      return c.json<ApiResponse>({
        success: false,
        error: 'Field "keys" (array of string) diperlukan'
      }, 400)
    }

    if (keys.length > 100) {
      return c.json<ApiResponse>({
        success: false,
        error: 'Maksimal 100 file per batch delete'
      }, 400)
    }

    await c.env.SOPOQTES_BUCKET.delete(keys)

    return c.json<ApiResponse>({
      success: true,
      message: `${keys.length} file berhasil dihapus`
    })
  } catch (err: any) {
    return c.json<ApiResponse>({
      success: false,
      error: 'Gagal menghapus file batch',
      message: err.message
    }, 500)
  }
})
