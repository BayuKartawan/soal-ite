import { Hono } from 'hono'
import type { Env, SettingRecord } from '../../types'
import { getCurrentUser } from '../../middleware/auth'
import { requireDb } from '../../middleware/db'

export const settingRoutes = new Hono<{ Bindings: Env }>()
settingRoutes.use('*', requireDb)

// GET /api/db/settings - Ambil semua settings milik user (di-merge dengan default global)
settingRoutes.get('/', async (c) => {
  try {
    const db = c.env.DB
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
settingRoutes.get('/:key', async (c) => {
  try {
    const db = c.env.DB
    const currentUser = await getCurrentUser(c)
    const key = c.req.param('key')

    let rawValue: string | null = null
    let isGlobal = false

    // 1. Coba baca dari user_settings jika user terotentikasi
    if (currentUser) {
      try {
        const userRow = await db.prepare('SELECT value FROM user_settings WHERE user_id = ? AND key = ?').bind(currentUser.id, key).first<{ value: string }>()
        if (userRow) {
          rawValue = userRow.value
          isGlobal = false
        }
      } catch {}
    }

    // 2. Jika belum ada di user_settings, fallback ke settings global
    if (rawValue === null) {
      const globalRow = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string }>()
      if (globalRow) {
        rawValue = globalRow.value
        isGlobal = true
      }
    }

    if (rawValue === null) {
      return c.json({ success: false, error: 'Setting tidak ditemukan' }, 404)
    }

    let parsed = rawValue
    try {
      parsed = JSON.parse(rawValue)
    } catch {}

    return c.json({ success: true, key, value: parsed, is_global: isGlobal })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// POST /api/db/settings - Simpan setting (user menyimpan ke user_settings, admin bisa simpan global)
settingRoutes.post('/', async (c) => {
  try {
    const db = c.env.DB
    const currentUser = await getCurrentUser(c)
    if (!currentUser) {
      return c.json({
        success: false,
        error: 'Unauthorized — Sesi login Anda tidak valid atau telah kadaluarsa. Silakan masuk kembali.'
      }, 401)
    }

    const body = await c.req.json()

    const key = body.key
    if (!key) {
      return c.json({ success: false, error: 'Key wajib diisi' }, 400)
    }

    const value = typeof body.value === 'object' ? JSON.stringify(body.value) : String(body.value ?? '')
    const isGlobal = body.is_global === true || body.isGlobal === true

    // Jika admin meminta simpan secara global
    if (currentUser.role === 'admin' && isGlobal) {
      await db.prepare(`
        INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
      `).bind(key, value).run()

      return c.json({ success: true, message: `Setting global ${key} berhasil disimpan`, scope: 'global' })
    }

    // Simpan ke user_settings milik user
    await db.prepare(`
      INSERT INTO user_settings (user_id, key, value, updated_at) VALUES (?, ?, ?, datetime('now'))
      ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
    `).bind(currentUser.id, key, value).run()

    // Proteksi keamanan: Jika admin menyimpan setting pribadi (isGlobal = false),
    // hapus setting lama di tabel global khusus untuk gemini_api_key agar tidak bocor ke user lain!
    if (currentUser.role === 'admin' && !isGlobal && key === 'gemini_api_key') {
      await db.prepare('DELETE FROM settings WHERE key = ?').bind(key).run()
    }

    return c.json({ success: true, message: `Setting ${key} untuk user berhasil disimpan`, scope: 'user' })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

// DELETE /api/db/settings/:key - Hapus setting
settingRoutes.delete('/:key', async (c) => {
  try {
    const db = c.env.DB
    const currentUser = await getCurrentUser(c)
    if (!currentUser) {
      return c.json({ success: false, error: 'Unauthorized' }, 401)
    }

    const key = c.req.param('key')
    const isGlobal = c.req.query('global') === 'true'

    if (currentUser.role === 'admin' && isGlobal) {
      await db.prepare('DELETE FROM settings WHERE key = ?').bind(key).run()
      return c.json({ success: true, message: `Setting global ${key} berhasil dihapus` })
    }

    await db.prepare('DELETE FROM user_settings WHERE user_id = ? AND key = ?').bind(currentUser.id, key).run()
    return c.json({ success: true, message: `Setting ${key} untuk user berhasil dihapus` })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

