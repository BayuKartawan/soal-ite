/**
 * R2 API Client — Modul frontend untuk berinteraksi dengan Cloudflare Worker + R2
 *
 * Import:
 *   import { r2Client } from '~/services/r2Client'
 *
 * Penggunaan:
 *   const files = await r2Client.list('quiz/')
 *   const data  = await r2Client.getJSON('quiz/123/data.json')
 *   await r2Client.uploadJSON('quiz/123/data.json', { ... })
 *   await r2Client.uploadFile('quiz/123/images/soal-1.png', file)
 *   await r2Client.delete('quiz/123/images/soal-1.png')
 */

export interface R2FileMetadata {
  key: string
  size: number
  uploaded: string
  httpEtag?: string
  contentType?: string
  customMetadata?: Record<string, string>
}

export interface R2ListResult {
  objects: R2FileMetadata[]
  truncated: boolean
  cursor?: string
  delimitedPrefixes?: string[]
}

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

// ─── Configuration ───

// Worker URL — bisa di-override via env variable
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
    } else {
      const token = localStorage.getItem('auth_token')
      if (token) {
        headers['Authorization'] = `Bearer ${token}`
      }
    }
  }
  return headers
}

async function handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ error: response.statusText }))
    throw new Error((errorBody as any).error || `HTTP ${response.status}: ${response.statusText}`)
  }
  return response.json()
}

// ─── Client Methods ───

export const r2Client = {
  /**
   * Health check — verifikasi koneksi worker
   */
  async health(): Promise<ApiResponse> {
    const res = await fetch(`${WORKER_BASE_URL}/api/health`, {
      headers: getHeaders()
    })
    return handleResponse(res)
  },

  /**
   * Health check R2 — verifikasi koneksi R2 bucket
   */
  async healthR2(): Promise<ApiResponse> {
    const res = await fetch(`${WORKER_BASE_URL}/api/health/r2`, {
      headers: getHeaders()
    })
    return handleResponse(res)
  },

  /**
   * List files di R2 bucket
   */
  async list(prefix: string = '', limit: number = 100, cursor?: string): Promise<R2ListResult> {
    const params = new URLSearchParams()
    if (prefix) params.set('prefix', prefix)
    if (limit) params.set('limit', limit.toString())
    if (cursor) params.set('cursor', cursor)

    const res = await fetch(`${WORKER_BASE_URL}/api/r2/list?${params.toString()}`, {
      headers: getHeaders()
    })
    const result = await handleResponse<R2ListResult>(res)
    return result.data!
  },

  /**
   * Download file dari R2 sebagai Response (raw)
   */
  async get(key: string): Promise<Response> {
    const res = await fetch(`${WORKER_BASE_URL}/api/r2/get/${key}`, {
      headers: getHeaders()
    })
    if (!res.ok) {
      throw new Error(`Gagal mengambil file: ${res.statusText}`)
    }
    return res
  },

  /**
   * Download file JSON dari R2 dan parse
   */
  async getJSON<T = unknown>(key: string): Promise<T> {
    const res = await this.get(key)
    return res.json()
  },

  /**
   * Download file dari R2 sebagai Blob
   */
  async getBlob(key: string): Promise<Blob> {
    const res = await this.get(key)
    return res.blob()
  },

  /**
   * Ambil metadata file tanpa download body
   */
  async metadata(key: string): Promise<R2FileMetadata> {
    const res = await fetch(`${WORKER_BASE_URL}/api/r2/metadata/${key}`, {
      headers: getHeaders()
    })
    const result = await handleResponse<R2FileMetadata>(res)
    return result.data!
  },

  /**
   * Upload file binary ke R2
   */
  async uploadFile(
    key: string,
    file: File | Blob | ArrayBuffer,
    contentType?: string,
    metadata?: Record<string, string>
  ): Promise<ApiResponse> {
    const headers: Record<string, string> = {
      'Content-Type': contentType || (file instanceof File ? file.type : 'application/octet-stream'),
      ...getHeaders()
    }
    if (metadata) {
      headers['X-Custom-Metadata'] = JSON.stringify(metadata)
    }

    const res = await fetch(`${WORKER_BASE_URL}/api/r2/upload/${key}`, {
      method: 'PUT',
      headers,
      body: file
    })
    return handleResponse(res)
  },

  /**
   * Upload data JSON ke R2
   */
  async uploadJSON(
    key: string,
    data: unknown,
    metadata?: Record<string, string>
  ): Promise<ApiResponse> {
    const res = await fetch(`${WORKER_BASE_URL}/api/r2/upload-json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getHeaders()
      },
      body: JSON.stringify({ key, data, metadata })
    })
    return handleResponse(res)
  },

  /**
   * Hapus file dari R2
   */
  async delete(key: string): Promise<ApiResponse> {
    const res = await fetch(`${WORKER_BASE_URL}/api/r2/delete/${key}`, {
      method: 'DELETE',
      headers: getHeaders()
    })
    return handleResponse(res)
  },

  /**
   * Hapus banyak file sekaligus
   */
  async deleteBatch(keys: string[]): Promise<ApiResponse> {
    const res = await fetch(`${WORKER_BASE_URL}/api/r2/delete-batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getHeaders()
      },
      body: JSON.stringify({ keys })
    })
    return handleResponse(res)
  },

  /**
   * Cek apakah file ada di R2 (tanpa download)
   */
  async exists(key: string): Promise<boolean> {
    try {
      await this.metadata(key)
      return true
    } catch {
      return false
    }
  },

  /**
   * Generate URL publik untuk file di R2 (via worker proxy)
   */
  getPublicUrl(key: string): string {
    return `${WORKER_BASE_URL}/api/r2/get/${key}`
  }
}
