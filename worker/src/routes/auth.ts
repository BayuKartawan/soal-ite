import { Hono } from 'hono'
import bcrypt from 'bcryptjs'
import type { Env, UserRecord } from '../types'
import { createAuthToken, authMiddleware } from '../middleware/auth'

export const authRoutes = new Hono<{ Bindings: Env }>()

// Proteksi route autentikasi dengan API secret token
authRoutes.use('*', authMiddleware)

// Helper hash password dengan SHA-256 via Web Crypto API bawaan Cloudflare Worker
async function hashSha256(str: string): Promise<string> {
  const enc = new TextEncoder()
  const data = enc.encode(str)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Verifikasi kata sandi multi-format:
 * 1. Plain text (jika disimpan apa adanya)
 * 2. Bcrypt hash ($2a$, $2b$, $2y$)
 * 3. SHA-256 hash
 */
async function verifyPassword(inputPassword: string, storedHashOrPlain: string): Promise<boolean> {
  if (!inputPassword || !storedHashOrPlain) return false

  // 1. Cek kecocokan langsung (plain text)
  if (inputPassword === storedHashOrPlain) {
    return true
  }

  // 2. Cek Bcrypt hash ($2a$, $2b$, $2y$)
  if (storedHashOrPlain.startsWith('$2')) {
    try {
      if (bcrypt.compareSync(inputPassword, storedHashOrPlain)) {
        return true
      }
    } catch {
      // Abaikan jika bukan format bcrypt valid
    }
  }

  // 3. Cek SHA-256 hash
  try {
    const inputHashed = await hashSha256(inputPassword)
    if (inputHashed.toLowerCase() === storedHashOrPlain.toLowerCase()) {
      return true
    }
  } catch {
    // Abaikan error sha
  }

  return false
}

// Helper auto-ensure schema tabel users di database autentikasi
let isAuthSchemaEnsured = false
async function ensureAuthSchema(db: D1Database) {
  if (isAuthSchemaEnsured) return
  try {
    await db.prepare(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'guru',
        display_name TEXT,
        gtk_id INTEGER,
        is_active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
      )
    `).run().catch(() => {})

    await db.prepare(`
      INSERT OR IGNORE INTO users (id, username, password, role, display_name, is_active)
      VALUES 
        (1, 'admin', 'password123', 'admin', 'Administrator Sekolah', 1),
        (2, 'bayu', 'password123', 'guru', 'Bayu Kartawan, S.Pd.', 1)
    `).run().catch(() => {})

    isAuthSchemaEnsured = true
  } catch {}
}

// ─── POST /api/auth/login ───
authRoutes.post('/login', async (c) => {
  try {
    const body = await c.req.json<{
      username?: string
      identifier?: string
      password?: string
    }>()

    const rawUsername = (body.username || body.identifier || '').trim()
    const password = (body.password || '').trim()

    if (!rawUsername || !password) {
      return c.json({
        success: false,
        error: 'Username dan kata sandi wajib diisi.'
      }, 400)
    }

    // Ambil binding database akun user (AUTH_DB, fallback ke DB jika disatukan)
    const authDb = c.env.AUTH_DB || c.env.DB
    if (!authDb) {
      return c.json({
        success: false,
        error: 'Database autentikasi (AUTH_DB) belum dikonfigurasi di wrangler.toml.'
      }, 500)
    }

    // Pastikan skema tabel users tersedia
    await ensureAuthSchema(authDb)

    // Query tabel users berdasarkan username sesuai schema:
    // users (id, username, password, role, display_name, gtk_id, is_active, created_at, updated_at)
    let userRow: UserRecord | null = null
    try {
      userRow = await authDb
        .prepare(`
          SELECT id, username, password, role, display_name, gtk_id, is_active, created_at, updated_at 
          FROM users 
          WHERE LOWER(username) = LOWER(?) 
          LIMIT 1
        `)
        .bind(rawUsername)
        .first<UserRecord>()
    } catch (queryErr: any) {
      return c.json({
        success: false,
        error: `Gagal membaca tabel users pada D1: ${queryErr.message || 'Tabel users tidak ditemukan.'}`,
        hint: 'Pastikan tabel users dengan kolom username, password, display_name, dan is_active tersedia di D1.'
      }, 500)
    }

    if (!userRow) {
      return c.json({
        success: false,
        error: 'Username tidak ditemukan. Periksa kembali username Anda.'
      }, 401)
    }

    // Cek status aktif akun (is_active)
    if (userRow.is_active === 0) {
      return c.json({
        success: false,
        error: 'Akun Anda dinonaktifkan (is_active = 0). Silakan hubungi administrator.'
      }, 403)
    }

    // Verifikasi kata sandi
    const storedPassword = userRow.password || ''
    const isValid = await verifyPassword(password, storedPassword)
    if (!isValid) {
      return c.json({
        success: false,
        error: 'Kata sandi yang Anda masukkan salah.'
      }, 401)
    }

    // Format objek user aman (tanpa password)
    const safeUser = {
      id: userRow.id,
      username: userRow.username,
      name: userRow.display_name || userRow.username,
      display_name: userRow.display_name || userRow.username,
      role: userRow.role || 'guru',
      gtk_id: userRow.gtk_id ?? null,
      is_active: userRow.is_active ?? 1
    }

    // Token sesi JWT bertanda tangan (kadaluarsa 1 minggu = 604800 detik)
    const expiresInSeconds = Number(c.env.TOKEN_EXPIRY_SECONDS) || (7 * 24 * 60 * 60) // 1 minggu (7 hari)
    const sessionToken = await createAuthToken(safeUser, c.env.API_SECRET, expiresInSeconds)

    return c.json({
      success: true,
      message: 'Login berhasil.',
      user: safeUser,
      token: sessionToken,
      expires_in: expiresInSeconds,
      expires_at: Date.now() + (expiresInSeconds * 1000)
    })
  } catch (err: any) {
    return c.json({
      success: false,
      error: 'Terjadi kesalahan pada server saat proses masuk.',
      details: err.message
    }, 500)
  }
})

// ─── GET /api/auth/status ───
authRoutes.get('/status', async (c) => {
  const authDb = c.env.AUTH_DB
  const hasAuthDb = !!authDb
  let tableCount = 0
  let usersCount = 0
  let errorMsg: string | null = null

  if (authDb) {
    try {
      const countRes: any = await authDb.prepare(
        "SELECT COUNT(*) as count FROM sqlite_master WHERE type='table'"
      ).first()
      tableCount = countRes?.count || 0

      const userCountRes: any = await authDb.prepare(
        "SELECT COUNT(*) as count FROM users WHERE is_active = 1"
      ).first().catch(() => null)
      if (userCountRes) {
        usersCount = userCountRes.count
      }
    } catch (e: any) {
      errorMsg = e.message
    }
  }

  return c.json({
    success: true,
    authDbBound: hasAuthDb,
    tableCount,
    usersCount,
    error: errorMsg,
    message: hasAuthDb
      ? 'AUTH_DB binding terdeteksi dan aktif.'
      : 'AUTH_DB binding belum dikonfigurasi di wrangler.toml.'
  })
})
