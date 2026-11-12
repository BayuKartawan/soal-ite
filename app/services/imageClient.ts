/**
 * Image API Client — Kombinasi D1 (metadata) + R2 (file binary)
 *
 * Import:
 *   import { imageClient } from '~/services/imageClient'
 *
 * Penggunaan:
 *   // Upload gambar soal (otomatis simpan binary di R2 + metadata di D1)
 *   const result = await imageClient.upload(file, { quizId: '123', category: 'soal' })
 *   console.log(result.url) // URL gambar untuk ditampilkan di <img>
 *
 *   // List gambar yang berelasi dengan quiz tertentu dari D1
 *   const images = await imageClient.getImagesByQuiz('123')
 *
 *   // Hapus gambar (otomatis hapus file dari R2 dan metadata dari D1)
 *   await imageClient.deleteImage(imageId)
 */

import { cachedFetch, autoInvalidateOnMutation } from '~/utils/apiCache'

export interface ImageMetadata {
  id: string
  quiz_id?: string
  scan_id?: string
  r2_key: string
  filename?: string
  content_type?: string
  size_bytes?: number
  category?: string
  created_at?: string
  url?: string
}

const WORKER_BASE_URL = (import.meta as any).env?.VITE_USE_DIRECT_WORKER === 'true'
  ? ((import.meta as any).env?.VITE_WORKER_URL || 'http://localhost:8787')
  : ''
const API_KEY = (import.meta as any).env?.VITE_WORKER_API_KEY || ''

function getHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extra }
  if (API_KEY) {
    headers['X-Api-Key'] = API_KEY
  }
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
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

export const imageClient = {
  /**
   * Upload file gambar ke Cloudflare R2 dan catat metadata di D1
   */
  async upload(
    file: File | Blob,
    options?: {
      filename?: string
      quizId?: string | number
      scanId?: string | number
      category?: 'soal' | 'ljk' | 'export' | 'general'
    }
  ): Promise<ImageMetadata> {
    const formData = new FormData()
    formData.append('file', file, options?.filename || (file instanceof File ? file.name : 'image.png'))

    if (options?.quizId) formData.append('quiz_id', String(options.quizId))
    if (options?.scanId) formData.append('scan_id', String(options.scanId))
    if (options?.category) formData.append('category', options.category)

    const res = await fetch(`${WORKER_BASE_URL}/api/images/upload`, {
      method: 'POST',
      headers: getHeaders(),
      body: formData
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }))
      throw new Error((err as any).error || `Gagal upload gambar: HTTP ${res.status}`)
    }

    const json = await res.json()
    const data = json.data as ImageMetadata
    data.url = `${WORKER_BASE_URL}${data.url}`
    autoInvalidateOnMutation('/api/images')
    return data
  },

  /**
   * Ambil daftar gambar yang terhubung dengan suatu quiz (query via D1)
   */
  async getImagesByQuiz(quizId: string | number, forceRefresh: boolean = false): Promise<ImageMetadata[]> {
    const json = await cachedFetch<any>(`${WORKER_BASE_URL}/api/images?quiz_id=${quizId}`, {
      headers: getHeaders()
    }, { forceRefresh, ttl: 300_000 })
    const list: ImageMetadata[] = json?.data || []
    return list.map(img => ({
      ...img,
      url: `${WORKER_BASE_URL}/api/images/file/${img.r2_key}`
    }))
  },

  /**
   * Ambil daftar gambar scan LJK (query via D1)
   */
  async getImagesByScan(scanId: string | number, forceRefresh: boolean = false): Promise<ImageMetadata[]> {
    const json = await cachedFetch<any>(`${WORKER_BASE_URL}/api/images?scan_id=${scanId}`, {
      headers: getHeaders()
    }, { forceRefresh, ttl: 300_000 })
    const list: ImageMetadata[] = json?.data || []
    return list.map(img => ({
      ...img,
      url: `${WORKER_BASE_URL}/api/images/file/${img.r2_key}`
    }))
  },

  /**
   * Hapus gambar dari R2 dan metadata dari D1 sekaligus
   */
  async deleteImage(id: string): Promise<boolean> {
    const res = await fetch(`${WORKER_BASE_URL}/api/images/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    })
    const json = await res.json()
    if (json.success) {
      autoInvalidateOnMutation('/api/images')
    }
    return json.success
  },

  /**
   * Dapatkan URL publik untuk file gambar di R2
   */
  getImageUrl(r2Key: string): string {
    return `${WORKER_BASE_URL}/api/images/file/${r2Key}`
  }
}
