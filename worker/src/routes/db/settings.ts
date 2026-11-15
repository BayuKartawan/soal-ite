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
          // Setting yang berstatus global sistem (gemini_models, docx_templates) tidak boleh ditimpa oleh user_settings
          if (u.key === 'gemini_models' || u.key === 'docx_templates') {
            continue
          }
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

    // Khusus setting yang berstatus global sistem (gemini_models, docx_templates):
    // Prioritaskan tabel settings global terlebih dahulu!
    const isSystemGlobalKey = key === 'gemini_models' || key === 'docx_templates'

    if (isSystemGlobalKey) {
      const globalRow = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string }>()
      if (globalRow) {
        rawValue = globalRow.value
        isGlobal = true
      }
    }

    // 1. Coba baca dari user_settings jika belum didapat dan user terotentikasi
    if (rawValue === null && currentUser) {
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

// POST /api/db/settings/check-duplicate-key - Cek apakah API Key sudah dipakai oleh user lain atau setting global
settingRoutes.post('/check-duplicate-key', async (c) => {
  try {
    const db = c.env.DB
    const currentUser = await getCurrentUser(c)
    if (!currentUser) {
      return c.json({ success: false, error: 'Unauthorized' }, 401)
    }

    const body = await c.req.json<{ key?: string | string[]; isGlobal?: boolean }>()
    const keyParam = body.key
    if (!keyParam) {
      return c.json({ success: true, isDuplicate: false })
    }

    const keysToCheck = (Array.isArray(keyParam) ? keyParam : [keyParam])
      .map(k => String(k).trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean)

    if (keysToCheck.length === 0) {
      return c.json({ success: true, isDuplicate: false })
    }

    const isGlobal = body.isGlobal === true

    // 1. Cek di tabel settings global jika user biasa
    const globalRow = await db.prepare("SELECT value FROM settings WHERE key = 'gemini_api_key'").first<{ value: string }>()
    if (globalRow && globalRow.value && !isGlobal) {
      let globalKeys: string[] = []
      try {
        const parsed = JSON.parse(globalRow.value)
        globalKeys = Array.isArray(parsed) ? parsed : [parsed]
      } catch {
        globalKeys = [globalRow.value]
      }
      globalKeys = globalKeys.map(k => String(k).trim().replace(/^["']|["']$/g, ''))

      for (const k of keysToCheck) {
        if (globalKeys.includes(k)) {
          return c.json({
            success: true,
            isDuplicate: true,
            duplicateWith: 'global',
            message: 'API Key ini sudah terdaftar sebagai konfigurasi default sekolah (Global). Anda tidak perlu menambahkannya lagi.'
          })
        }
      }
    }

    // 2. Cek di tabel user_settings milik user lain di database sopoqtes (tanpa JOIN lintas database)
    try {
      const query = isGlobal
        ? "SELECT user_id, value FROM user_settings WHERE key = 'gemini_api_key'"
        : "SELECT user_id, value FROM user_settings WHERE key = 'gemini_api_key' AND user_id != ?"

      const stmt = isGlobal
        ? db.prepare(query)
        : db.prepare(query).bind(currentUser.id)

      const { results: otherUserSettings } = await stmt.all<{ user_id: number; value: string }>()

      if (otherUserSettings && otherUserSettings.length > 0) {
        for (const row of otherUserSettings) {
          let otherKeys: string[] = []
          try {
            const parsed = JSON.parse(row.value)
            otherKeys = Array.isArray(parsed) ? parsed : [parsed]
          } catch {
            otherKeys = [row.value]
          }
          otherKeys = otherKeys.map(k => String(k).trim().replace(/^["']|["']$/g, ''))

          for (const k of keysToCheck) {
            if (otherKeys.includes(k)) {
              let ownerName = 'Akun Guru Lain'
              try {
                const authDb = c.env.AUTH_DB || c.env.DB
                if (authDb) {
                  const u = await authDb.prepare("SELECT username, display_name FROM users WHERE id = ?").bind(row.user_id).first<{ username: string; display_name: string | null }>()
                  if (u) {
                    ownerName = u.display_name || `@${u.username}`
                  }
                }
              } catch {}

              return c.json({
                success: true,
                isDuplicate: true,
                duplicateWith: 'user',
                owner: ownerName,
                message: `API Key ini sudah digunakan oleh akun lain (${ownerName}). Setiap guru wajib menggunakan API Key pribadi dari akun Google masing-masing agar kuota tidak bertabrakan.`
              })
            }
          }
        }
      }
    } catch (dbErr) {
      console.warn('Gagal memeriksa user_settings untuk duplikasi:', dbErr)
    }

    return c.json({ success: true, isDuplicate: false })
  } catch (err: any) {
    console.error('Error pada check-duplicate-key:', err)
    return c.json({ success: true, isDuplicate: false, error: err.message })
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

    // Proteksi duplikasi lintas pengguna untuk gemini_api_key (aman tanpa JOIN lintas database)
    if (key === 'gemini_api_key') {
      try {
        let candidateKeys: string[] = []
        try {
          const parsed = JSON.parse(value)
          candidateKeys = Array.isArray(parsed) ? parsed : [parsed]
        } catch {
          candidateKeys = [value]
        }
        candidateKeys = candidateKeys.map(k => String(k).trim().replace(/^["']|["']$/g, '')).filter(Boolean)

        const checkQuery = isGlobal
          ? "SELECT user_id, value FROM user_settings WHERE key = 'gemini_api_key'"
          : "SELECT user_id, value FROM user_settings WHERE key = 'gemini_api_key' AND user_id != ?"

        const checkStmt = isGlobal ? db.prepare(checkQuery) : db.prepare(checkQuery).bind(currentUser.id)
        const { results: others } = await checkStmt.all<{ user_id: number; value: string }>()

        if (others && others.length > 0) {
          for (const row of others) {
            let oKeys: string[] = []
            try {
              const p = JSON.parse(row.value)
              oKeys = Array.isArray(p) ? p : [p]
            } catch {
              oKeys = [row.value]
            }
            oKeys = oKeys.map(k => String(k).trim().replace(/^["']|["']$/g, ''))

            for (const ck of candidateKeys) {
              if (oKeys.includes(ck)) {
                let ownerName = 'Akun Guru Lain'
                try {
                  const authDb = c.env.AUTH_DB || c.env.DB
                  if (authDb) {
                    const u = await authDb.prepare("SELECT username, display_name FROM users WHERE id = ?").bind(row.user_id).first<{ username: string; display_name: string | null }>()
                    if (u) {
                      ownerName = u.display_name || `@${u.username}`
                    }
                  }
                } catch {}

                return c.json({
                  success: false,
                  error: `API Key ini sudah digunakan oleh akun lain (${ownerName}). Setiap guru wajib menggunakan API Key pribadi dari akun Google masing-masing.`
                }, 409)
              }
            }
          }
        }
      } catch (checkErr) {
        console.warn('Gagal memeriksa duplikasi sebelum menyimpan setting:', checkErr)
      }
    }

    const isAdmin = currentUser.role?.toLowerCase() === 'admin' || currentUser.username?.toLowerCase() === 'admin'
    const isSystemGlobalKey = key === 'gemini_models' || key === 'docx_templates'

    // Jika admin meminta simpan secara global atau jika key adalah global sistem
    if (isAdmin && (isGlobal || isSystemGlobalKey)) {
      await db.prepare(`
        INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
      `).bind(key, value).run()

      // Hapus override di user_settings agar tidak membayangi konfigurasi global baru
      if (isSystemGlobalKey) {
        await db.prepare('DELETE FROM user_settings WHERE key = ?').bind(key).run()
      } else {
        await db.prepare('DELETE FROM user_settings WHERE user_id = ? AND key = ?').bind(currentUser.id, key).run()
      }

      return c.json({ success: true, message: `Setting global ${key} berhasil disimpan`, scope: 'global' })
    }

    // Simpan ke user_settings milik user
    await db.prepare(`
      INSERT INTO user_settings (user_id, key, value, updated_at) VALUES (?, ?, ?, datetime('now'))
      ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
    `).bind(currentUser.id, key, value).run()

    // Proteksi keamanan: Jika admin menyimpan setting pribadi (isGlobal = false),
    // hapus setting lama di tabel global khusus untuk gemini_api_key agar tidak bocor ke user lain!
    if (isAdmin && !isGlobal && key === 'gemini_api_key') {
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
    const isAdmin = currentUser.role?.toLowerCase() === 'admin' || currentUser.username?.toLowerCase() === 'admin'
    const isSystemGlobalKey = key === 'gemini_models' || key === 'docx_templates'

    if (isAdmin && (isGlobal || isSystemGlobalKey)) {
      await db.prepare('DELETE FROM settings WHERE key = ?').bind(key).run()
      if (isSystemGlobalKey) {
        await db.prepare('DELETE FROM user_settings WHERE key = ?').bind(key).run()
      } else {
        await db.prepare('DELETE FROM user_settings WHERE user_id = ? AND key = ?').bind(currentUser.id, key).run()
      }
      return c.json({ success: true, message: `Setting global ${key} berhasil dihapus` })
    }

    await db.prepare('DELETE FROM user_settings WHERE user_id = ? AND key = ?').bind(currentUser.id, key).run()
    return c.json({ success: true, message: `Setting ${key} untuk user berhasil dihapus` })
  } catch (err: any) {
    return c.json({ success: false, error: err.message }, 500)
  }
})

