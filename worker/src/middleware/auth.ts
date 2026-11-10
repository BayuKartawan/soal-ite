import type { Context, Next } from 'hono'
import { Jwt } from 'hono/utils/jwt'
import type { Env, AuthUserPayload } from '../types'

const DEFAULT_JWT_SECRET = 'sopoqtes-jwt-secret-key-2025'
export const DEFAULT_TOKEN_EXPIRY_SECONDS = 60 * 60 * 24 * 7 // 1 minggu = 604800 detik

/**
 * Buat JWT session token bertanda tangan untuk user yang berhasil login.
 * Token berlaku selama 1 minggu (7 hari = 604800 detik).
 */
export async function createAuthToken(user: AuthUserPayload, secret?: string, expirySeconds?: number): Promise<string> {
  const jwtSecret = secret || DEFAULT_JWT_SECRET
  const expSeconds = expirySeconds || DEFAULT_TOKEN_EXPIRY_SECONDS
  const payload = {
    id: user.id,
    username: user.username,
    role: user.role || 'guru',
    name: user.name || user.username,
    exp: Math.floor(Date.now() / 1000) + expSeconds // Kadaluarsa login 1 minggu (7 hari)
  }
  return await Jwt.sign(payload, jwtSecret)
}

/**
 * Ekstrak & verifikasi data user dari header request:
 * 1. Header `Authorization: Bearer <jwt>`
 * 2. Fallback header `X-User-Id`, `X-User-Role` (hanya jika tanpa token Authorization dan mode dev/demo)
 */
export async function getCurrentUser(c: Context<{ Bindings: Env }>): Promise<AuthUserPayload | null> {
  const jwtSecret = c.env.API_SECRET || DEFAULT_JWT_SECRET

  // 1. Cek Authorization Header (Bearer JWT)
  const authHeader = c.req.header('authorization') || c.req.header('Authorization')
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.substring(7).trim()
    if (token && token !== 'null' && token !== 'undefined') {
      try {
        const decoded = await Jwt.verify(token, jwtSecret, 'HS256') as any
        if (decoded && decoded.id) {
          return {
            id: Number(decoded.id),
            username: String(decoded.username || ''),
            role: String(decoded.role || 'guru'),
            name: decoded.name ? String(decoded.name) : undefined
          }
        }
      } catch (err: any) {
        // Token JWT tidak valid atau sudah kadaluarsa (1 minggu).
        // Jangan izinkan fallback ke header X-User-Id jika token gagal diverifikasi.
        console.warn('JWT verify failed (token kadaluarsa / invalid):', err?.message)
        return null
      }
    }
  }

  // 2. Fallback untuk header X-User-Id (hanya berlaku jika tanpa token dan API_SECRET belum diset / mode dev terbuka)
  const xUserId = c.req.header('x-user-id')
  if (xUserId && !c.env.API_SECRET) {
    const idNum = parseInt(xUserId, 10)
    if (!isNaN(idNum)) {
      return {
        id: idNum,
        username: c.req.header('x-user-username') || 'user',
        role: c.req.header('x-user-role') || 'guru',
        name: c.req.header('x-user-name')
      }
    }
  }

  return null
}

/**
 * Middleware: API Key Authentication (wajib cocok dengan API_SECRET di env / wrangler.toml)
 * Melindungi semua akses endpoint Worker (Auth & CRUD Database)
 */
export async function authMiddleware(c: Context<{ Bindings: Env }>, next: Next) {
  const apiSecret = c.env.API_SECRET

  // Jika tidak ada API_SECRET, skip autentikasi API secret
  if (!apiSecret) {
    return next()
  }

  const providedKey = c.req.header('x-api-key') || c.req.header('X-Api-Key')

  if (!providedKey || providedKey !== apiSecret) {
    // Detail teknis dicatat di log server worker (wrangler tail)
    console.warn(`[AUTH] Akses API ditolak: header X-Api-Key ${providedKey ? 'tidak cocok' : 'hilang/kosong'}`)

    return c.json({
      success: false,
      error: 'Unauthorized — Akses ke layanan tidak diizinkan.'
    }, 401)
  }

  return next()
}

/**
 * Middleware: Mewajibkan user terautentikasi (guru atau admin).
 */
export async function requireAuth(c: Context<{ Bindings: Env }>, next: Next) {
  const user = await getCurrentUser(c)
  if (!user) {
    return c.json({
      success: false,
      error: 'Unauthorized — Anda harus masuk (login) untuk mengakses fitur ini.'
    }, 401)
  }

  return next()
}

/**
 * Middleware: Rate limiting sederhana (per-request log)
 */
export async function requestLogger(c: Context<{ Bindings: Env }>, next: Next) {
  const start = Date.now()
  const method = c.req.method
  const path = c.req.path

  await next()

  const duration = Date.now() - start
  const status = c.res.status
  console.log(`[${method}] ${path} → ${status} (${duration}ms)`)
}

/**
 * Middleware: Validasi Content-Type untuk upload
 */
export async function validateUploadContentType(c: Context<{ Bindings: Env }>, next: Next) {
  const contentType = c.req.header('content-type')

  if (!contentType) {
    return c.json({
      success: false,
      error: 'Header Content-Type diperlukan untuk upload'
    }, 400)
  }

  return next()
}
