import { Hono } from 'hono'
import type { Env, DocxTemplateRecord } from '../../types'
import { requireDb } from '../../middleware/db'

export const docxRoutes = new Hono<{ Bindings: Env }>()
docxRoutes.use('*', requireDb)

// ══════════════════════════════════════════════════
// TEMPLATES API (3 Template Tetap di R2 & D1)
// ══════════════════════════════════════════════════

// GET /api/db/docx/templates - Ambil daftar 3 template
docxRoutes.get('/templates', async (c) => {
  try {
    const db = c.env.DB
    const { results } = await db
      .prepare('SELECT * FROM docx_templates ORDER BY created_at ASC')
      .all<DocxTemplateRecord>()

    c.header('Cache-Control', 'no-cache, no-store, must-revalidate')
    c.header('Pragma', 'no-cache')
    c.header('Expires', '0')

    return c.json({
      success: true,
      data: results || [],
      count: results?.length || 0
    })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// POST /api/db/docx/templates - Simpan / update metadata template
docxRoutes.post('/templates', async (c) => {
  try {
    const db = c.env.DB
    const body = await c.req.json<any>()
    const id = (body.id || '').trim().toLowerCase()
    const label = (body.label || '').trim()
    const r2_key = (body.r2_key || body.r2Key || `templates/${id}.docx`).trim()
    const fallback_url = (body.fallback_url || body.fallbackUrl || `/${id}.docx`).trim()
    const description = (body.description || '').trim()
    const size_bytes = Number(body.size_bytes || body.sizeBytes || 0)

    if (!id || !label) {
      return c.json({ success: false, error: 'ID dan Label template wajib diisi' }, 400)
    }

    await db.prepare(`
      INSERT INTO docx_templates (id, label, r2_key, fallback_url, description, size_bytes, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET
        label = excluded.label,
        r2_key = excluded.r2_key,
        fallback_url = excluded.fallback_url,
        description = excluded.description,
        size_bytes = CASE WHEN excluded.size_bytes > 0 THEN excluded.size_bytes ELSE docx_templates.size_bytes END,
        updated_at = datetime('now')
    `).bind(id, label, r2_key, fallback_url, description, size_bytes).run()

    return c.json({ success: true, id, message: 'Template berhasil diperbarui di D1' })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// GET /api/db/docx/placeholders - (Deprecated, tag kini statis di frontend)
docxRoutes.get('/placeholders', (c) => {
  return c.json({ success: true, data: [], count: 0 })
})
