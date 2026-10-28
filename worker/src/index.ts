import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import type { Env } from './types'
import { r2Routes } from './routes/r2'
import { d1Routes } from './routes/d1'
import { imageRoutes } from './routes/images'
import { healthRoutes } from './routes/health'
import { authRoutes } from './routes/auth'

const app = new Hono<{ Bindings: Env }>()

// ─── Global Middleware ───

// Logger untuk development debugging
app.use('*', logger())

// CORS — izinkan frontend mengakses worker
app.use('*', cors({
  origin: (origin, c) => {
    const allowedOrigin = c.env.CORS_ORIGIN || '*'
    if (allowedOrigin === '*' || !origin) return '*'
    // Support multiple origins dipisah koma
    const origins = allowedOrigin.split(',').map((o: string) => o.trim())
    return origins.includes(origin) ? origin : origins[0]
  },
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: [
    'Content-Type',
    'Authorization',
    'X-Api-Key',
    'X-User-Id',
    'X-User-Role',
    'X-User-Username',
    'X-Filename',
    'X-Quiz-Id',
    'X-Scan-Id',
    'X-Category'
  ],
  exposeHeaders: ['Content-Length', 'Content-Type', 'ETag'],
  maxAge: 86400,
}))

// ─── Routes ───

// Health checks (Worker, D1, R2)
app.route('/api/health', healthRoutes)

// Cloudflare D1: Data Teks, JSON, Quiz, Kisi-Kisi, Scan LJK, Settings
app.route('/api/db', d1Routes)

// Cloudflare R2: Direct Object Storage
app.route('/api/r2', r2Routes)

// Kombinasi D1 + R2: Upload Gambar ke R2 + Simpan Metadata ke D1
app.route('/api/images', imageRoutes)

// Autentikasi User (D1 Akun User kedua)
app.route('/api/auth', authRoutes)

// ─── Fallback 404 ───

app.notFound((c) => {
  return c.json({
    success: false,
    error: 'Route tidak ditemukan',
    status: 404
  }, 404)
})

// ─── Global Error Handler ───

app.onError((err, c) => {
  console.error('Unhandled error:', err)
  return c.json({
    success: false,
    error: 'Internal Server Error',
    message: err.message
  }, 500)
})

export default app
