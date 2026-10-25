import type { Context, Next } from 'hono'
import type { Env } from '../types'

/**
 * Middleware: API Key Authentication (optional)
 * 
 * Jika environment variable API_SECRET di-set, maka semua request
 * harus menyertakan header `X-Api-Key` yang cocok.
 * 
 * Jika API_SECRET tidak di-set, middleware ini dilewati (no-op).
 */
export async function authMiddleware(c: Context<{ Bindings: Env }>, next: Next) {
  const apiSecret = c.env.API_SECRET

  // Jika tidak ada API_SECRET, skip autentikasi
  if (!apiSecret) {
    return next()
  }

  const providedKey = c.req.header('x-api-key')

  if (!providedKey || providedKey !== apiSecret) {
    return c.json({
      success: false,
      error: 'Unauthorized — API key tidak valid atau tidak diberikan'
    }, 401)
  }

  return next()
}

/**
 * Middleware: Rate limiting sederhana (per-request log)
 * 
 * Cloudflare Workers memiliki built-in rate limiting via `wrangler.toml`.
 * Middleware ini hanya untuk logging / monitoring basic.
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
