import { Hono } from 'hono'
import type { Env } from '../types'

export const healthRoutes = new Hono<{ Bindings: Env }>()

// GET /api/health — Status check endpoint
healthRoutes.get('/', (c) => {
  return c.json({
    success: true,
    data: {
      status: 'ok',
      service: 'sopoqtes-worker',
      timestamp: new Date().toISOString(),
      version: '1.0.0'
    }
  })
})

// GET /api/health/r2 — R2 bucket connectivity check
healthRoutes.get('/r2', async (c) => {
  try {
    const bucket = c.env.SOPOQTES_BUCKET
    const list = await bucket.list({ limit: 1 })

    return c.json({
      success: true,
      data: {
        status: 'connected',
        bucket: 'SOPOQTES_BUCKET',
        objectCount: list.objects.length,
        truncated: list.truncated
      }
    })
  } catch (err: any) {
    return c.json({
      success: false,
      error: 'R2 bucket tidak dapat diakses',
      message: err.message
    }, 503)
  }
})

// GET /api/health/d1 — D1 database connectivity check
healthRoutes.get('/d1', async (c) => {
  try {
    const db = c.env.DB
    if (!db) {
      return c.json({ success: false, error: 'Binding DB belum ada' }, 503)
    }

    const result = await db.prepare("SELECT datetime('now') as now").first<{ now: string }>()

    return c.json({
      success: true,
      data: {
        status: 'connected',
        database: 'sopoqtes',
        serverTime: result?.now
      }
    })
  } catch (err: any) {
    return c.json({
      success: false,
      error: 'D1 database tidak dapat diakses',
      message: err.message
    }, 503)
  }
})

// GET /api/health/all — Full system health check (Worker + D1 + R2)
healthRoutes.get('/all', async (c) => {
  let d1Status = 'disconnected'
  let r2Status = 'disconnected'
  let d1Error: string | undefined
  let r2Error: string | undefined

  try {
    if (c.env.DB) {
      await c.env.DB.prepare('SELECT 1').first()
      d1Status = 'connected'
    }
  } catch (err: any) {
    d1Error = err.message
  }

  try {
    if (c.env.SOPOQTES_BUCKET) {
      await c.env.SOPOQTES_BUCKET.list({ limit: 1 })
      r2Status = 'connected'
    }
  } catch (err: any) {
    r2Error = err.message
  }

  const allHealthy = d1Status === 'connected' && r2Status === 'connected'

  return c.json({
    success: allHealthy,
    data: {
      worker: 'ok',
      d1: { status: d1Status, error: d1Error },
      r2: { status: r2Status, error: r2Error },
      timestamp: new Date().toISOString()
    }
  }, allHealthy ? 200 : 207)
})
