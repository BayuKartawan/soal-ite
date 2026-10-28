/**
 * Cloudflare D1 API Client — Modul frontend untuk data teks, JSON, dan relasional
 *
 * Import:
 *   import { d1Client } from '@/api/d1Client'
 *
 * Penggunaan:
 *   // Quizzes
 *   const quizzes = await d1Client.getQuizzes({ subject: 'Matematika' })
 *   const quiz = await d1Client.getQuizById('123')
 *   await d1Client.saveQuiz(quizData)
 *   await d1Client.deleteQuiz('123')
 *
 *   // Kisi-Kisi
 *   const kisi = await d1Client.getKisiKisi('quiz_123')
 *   await d1Client.saveKisiKisi(kisiData)
 *
 *   // Scans / Rekap LJK
 *   const scans = await d1Client.getScans('quiz_123')
 *   await d1Client.saveScan(scanData)
 *
 *   // Settings
 *   const apiKey = await d1Client.getSetting('gemini_api_key')
 *   await d1Client.saveSetting('gemini_api_key', 'AIzaSy...')
 *
 *   // Sinkronisasi bulk dari localStorage
 *   await d1Client.syncFromLocalStorage()
 */

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
  count?: number
}

const WORKER_BASE_URL = import.meta.env.VITE_USE_DIRECT_WORKER === 'true'
  ? (import.meta.env.VITE_WORKER_URL || 'http://localhost:8787')
  : ''
const API_KEY = import.meta.env.VITE_WORKER_API_KEY || ''

function getHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extra
  }
  if (API_KEY) {
    headers['X-Api-Key'] = API_KEY
  }
  return headers
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${WORKER_BASE_URL}${path}`, {
    ...options,
    headers: getHeaders(options.headers as Record<string, string>)
  })

  if (!res.ok) {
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
  async getQuizzes(params?: { subject?: string; grade?: string; search?: string; limit?: number; offset?: number }) {
    const sp = new URLSearchParams()
    if (params?.subject) sp.set('subject', params.subject)
    if (params?.grade) sp.set('grade', params.grade)
    if (params?.search) sp.set('search', params.search)
    if (params?.limit) sp.set('limit', String(params.limit))
    if (params?.offset) sp.set('offset', String(params.offset))

    return request<any[]>(`/api/db/quizzes?${sp.toString()}`)
  },

  async getQuizById(id: string | number) {
    return request<any>(`/api/db/quizzes/${id}`)
  },

  async saveQuiz(quizData: any) {
    return request<{ success: boolean; id: string }>('/api/db/quizzes', {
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
  async getKisiKisi(quizId?: string | number) {
    const path = quizId ? `/api/db/kisi-kisi?quiz_id=${quizId}` : '/api/db/kisi-kisi'
    return request<any[]>(path)
  },

  async saveKisiKisi(kisiData: any) {
    return request<{ success: boolean; id: string }>('/api/db/kisi-kisi', {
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
  async getScans(quizId?: string | number) {
    const path = quizId ? `/api/db/scans?quiz_id=${quizId}` : '/api/db/scans'
    return request<any[]>(path)
  },

  async saveScan(scanData: any) {
    return request<{ success: boolean; id: string }>('/api/db/scans', {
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
      const res = await request<{ key: string; value: T }>(`/api/db/settings/${key}`)
      return res.value
    } catch {
      return null
    }
  },

  async saveSetting(key: string, value: any) {
    return request<{ success: boolean }>('/api/db/settings', {
      method: 'POST',
      body: JSON.stringify({ key, value })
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
