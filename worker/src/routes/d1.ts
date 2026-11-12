import { Hono } from 'hono'
import type { Env } from '../types'
import { authMiddleware } from '../middleware/auth'
import { quizRoutes } from './db/quizzes'
import { kisiRoutes } from './db/kisi-kisi'
import { scanRoutes } from './db/scans'
import { settingRoutes } from './db/settings'
import { syncRoutes } from './db/sync'
import { docxRoutes } from './db/docx'

export const d1Routes = new Hono<{ Bindings: Env }>()

// Auth middleware untuk semua sub-route /api/db/*
d1Routes.use('*', authMiddleware)

// ─── Modular Sub-Routers ───
// 1. Quizzes (Bank Soal Teks & Struktur)
d1Routes.route('/quizzes', quizRoutes)

// 2. Kisi-Kisi (Data Kisi-Kisi Soal)
d1Routes.route('/kisi-kisi', kisiRoutes)

// 3. Scans (Rekap LJK & Analisis Nilai Siswa)
d1Routes.route('/scans', scanRoutes)

// 4. Settings (Pengaturan User & Default Global)
d1Routes.route('/settings', settingRoutes)

// 5. Bulk Sync (Migrasi dari LocalStorage ke D1)
d1Routes.route('/sync', syncRoutes)

// 6. Docx (Template DOCX & Tag Placeholder CRUD)
d1Routes.route('/docx', docxRoutes)

// Re-export ensureSchema helper untuk kompatibilitas
export { ensureSchema } from '../middleware/db'
