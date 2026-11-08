/**
 * Cloudflare D1 API Client — Modul frontend untuk data teks, JSON, dan relasional
 * Terintegrasi dengan otentikasi akun & isolasi data per user (role guru & admin).
 */

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
  count?: number
}

const WORKER_BASE_URL = (import.meta as any).env?.VITE_USE_DIRECT_WORKER === 'true'
  ? ((import.meta as any).env?.VITE_WORKER_URL || 'http://localhost:8787')
  : ''
const API_KEY = (import.meta as any).env?.VITE_WORKER_API_KEY || ''

function getHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extra
  }
  if (API_KEY) {
    headers['X-Api-Key'] = API_KEY
  }

  // Sisipkan kredensial user untuk memastikan otorisasi per-user di D1
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    // Validasi apakah batas waktu login (1 hari) sudah kadaluarsa
    const expiresAt = localStorage.getItem('auth_expires_at')
    if (expiresAt && Date.now() > Number(expiresAt)) {
      localStorage.removeItem('is_authenticated')
      localStorage.removeItem('auth_user')
      localStorage.removeItem('auth_token')
      localStorage.removeItem('auth_expires_at')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login?expired=1'
      }
      return headers
    }

    const token = localStorage.getItem('auth_token')
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
    try {
      const rawUser = localStorage.getItem('auth_user')
      if (rawUser) {
        const user = JSON.parse(rawUser)
        if (user?.id) headers['X-User-Id'] = String(user.id)
        if (user?.role) headers['X-User-Role'] = String(user.role)
        if (user?.username) headers['X-User-Username'] = String(user.username)
      }
    } catch {}
  }

  return headers
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${WORKER_BASE_URL}${path}`, {
    ...options,
    headers: getHeaders(options.headers as Record<string, string>)
  })

  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('is_authenticated')
      localStorage.removeItem('auth_user')
      localStorage.removeItem('auth_token')
      localStorage.removeItem('auth_expires_at')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login?expired=1'
      }
    }
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error((err as any).error || `HTTP ${res.status}: ${res.statusText}`)
  }

  const json: ApiResponse<T> = await res.json()
  return (json.data ?? json) as T
}

export const d1Client = {
  // ─── Health ───
  async health(): Promise<ApiResponse> {
    return request('/api/health/d1')
  },

  async healthAll(): Promise<ApiResponse> {
    return request('/api/health/all')
  },

  // ─── Quizzes (Soal Teks) ───
  async getQuizzes(params?: {
    subject?: string
    grade?: string
    search?: string
    userId?: string | number
    limit?: number
    offset?: number
  }) {
    const sp = new URLSearchParams()
    if (params?.subject) sp.set('subject', params.subject)
    if (params?.grade) sp.set('grade', params.grade)
    if (params?.search) sp.set('search', params.search)
    if (params?.userId) sp.set('user_id', String(params.userId))
    if (params?.limit) sp.set('limit', String(params.limit))
    if (params?.offset) sp.set('offset', String(params.offset))

    const qs = sp.toString() ? `?${sp.toString()}` : ''
    return request<any[]>(`/api/db/quizzes${qs}`)
  },

  async getQuizById(id: string | number) {
    return request<any>(`/api/db/quizzes/${id}`)
  },

  async saveQuiz(quizData: any) {
    return request<{ success: boolean; id: string; user_id?: number }>('/api/db/quizzes', {
      method: 'POST',
      body: JSON.stringify(quizData)
    })
  },

  async deleteQuiz(id: string | number) {
    return request<{ success: boolean }>(`/api/db/quizzes/${id}`, {
      method: 'DELETE'
    })
  },

  // ─── Kisi-Kisi ───
  async getKisiKisi(quizId?: string | number, userId?: string | number) {
    const sp = new URLSearchParams()
    if (quizId) sp.set('quiz_id', String(quizId))
    if (userId) sp.set('user_id', String(userId))
    const qs = sp.toString() ? `?${sp.toString()}` : ''
    return request<any[]>(`/api/db/kisi-kisi${qs}`)
  },

  async saveKisiKisi(kisiData: any) {
    return request<{ success: boolean; id: string; user_id?: number }>('/api/db/kisi-kisi', {
      method: 'POST',
      body: JSON.stringify(kisiData)
    })
  },

  async deleteKisiKisi(id: string | number) {
    return request<{ success: boolean }>(`/api/db/kisi-kisi/${id}`, {
      method: 'DELETE'
    })
  },

  // ─── Scans (Rekap Lembar Jawaban) ───
  async getScans(quizId?: string | number, userId?: string | number) {
    const sp = new URLSearchParams()
    if (quizId) sp.set('quiz_id', String(quizId))
    if (userId) sp.set('user_id', String(userId))
    const qs = sp.toString() ? `?${sp.toString()}` : ''
    return request<any[]>(`/api/db/scans${qs}`)
  },

  async saveScan(scanData: any) {
    return request<{ success: boolean; id: string; user_id?: number }>('/api/db/scans', {
      method: 'POST',
      body: JSON.stringify(scanData)
    })
  },

  async deleteScan(id: string | number) {
    return request<{ success: boolean }>(`/api/db/scans/${id}`, {
      method: 'DELETE'
    })
  },

  // ─── Settings (Key-Value) ───
  async getSettings(): Promise<Record<string, any>> {
    return request<Record<string, any>>('/api/db/settings')
  },

  async getSetting<T = any>(key: string): Promise<T | null> {
    try {
      const res = await request<{ key: string; value: T; is_global?: boolean }>(`/api/db/settings/${key}`)
      return res.value
    } catch {
      return null
    }
  },

  async getSettingDetails<T = any>(key: string): Promise<{ key: string; value: T; is_global: boolean } | null> {
    try {
      return await request<{ key: string; value: T; is_global: boolean }>(`/api/db/settings/${key}`)
    } catch {
      return null
    }
  },

  async saveSetting(key: string, value: any, isGlobal: boolean = false) {
    return request<{ success: boolean; scope?: string }>('/api/db/settings', {
      method: 'POST',
      body: JSON.stringify({ key, value, is_global: isGlobal })
    })
  },

  async checkDuplicateApiKey(key: string | string[], isGlobal: boolean = false): Promise<{ isDuplicate: boolean; message?: string; owner?: string }> {
    try {
      const res = await request<{ success: boolean; isDuplicate: boolean; message?: string; owner?: string }>('/api/db/settings/check-duplicate-key', {
        method: 'POST',
        body: JSON.stringify({ key, isGlobal })
      })
      if (res) {
        return {
          isDuplicate: !!res.isDuplicate,
          message: res.message,
          owner: res.owner
        }
      }
      return { isDuplicate: false }
    } catch {
      // Fallback toleran jika offline/unreachable
      return { isDuplicate: false }
    }
  },

  async deleteSetting(key: string, isGlobal: boolean = false) {
    return request<{ success: boolean }>(`/api/db/settings/${key}${isGlobal ? '?global=true' : ''}`, {
      method: 'DELETE'
    })
  },

  // ─── Bulk Sync dari LocalStorage ke D1 ───
  async syncFromLocalStorage(): Promise<{ success: boolean; totalSynced: number }> {
    const payload: {
      quizzes?: any[]
      kisi?: any[]
      scans?: any[]
      settings?: Record<string, any>
    } = {}

    // Ambil data quiz_history
    try {
      const rawQuizzes = localStorage.getItem('quiz_history')
      if (rawQuizzes) payload.quizzes = JSON.parse(rawQuizzes)
    } catch (e) {
      console.warn('Gagal membaca quiz_history dari localStorage', e)
    }

    // Ambil data kisi_history
    try {
      const rawKisi = localStorage.getItem('kisi_history')
      if (rawKisi) payload.kisi = JSON.parse(rawKisi)
    } catch (e) {
      console.warn('Gagal membaca kisi_history dari localStorage', e)
    }

    // Ambil data scan_history
    try {
      const rawScans = localStorage.getItem('scan_history')
      if (rawScans) payload.scans = JSON.parse(rawScans)
    } catch (e) {
      console.warn('Gagal membaca scan_history dari localStorage', e)
    }

    // Ambil settings penting
    const settings: Record<string, any> = {}
    const settingKeys = ['gemini_api_key', 'gemini_models', 'gemini_current_model', 'user_profile', 'app_settings']
    for (const k of settingKeys) {
      const val = localStorage.getItem(k)
      if (val !== null) {
        try {
          settings[k] = JSON.parse(val)
        } catch {
          settings[k] = val
        }
      }
    }
    if (Object.keys(settings).length > 0) {
      payload.settings = settings
    }

    return request<{ success: boolean; totalSynced: number; message?: string }>('/api/db/sync', {
      method: 'POST',
      body: JSON.stringify(payload)
    })
  }
}
