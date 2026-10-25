// Type definitions for the Cloudflare Worker environment bindings

export interface Env {
  // Cloudflare R2 Bucket binding (untuk file gambar & binary)
  SOPOQTES_BUCKET: R2Bucket

  // Cloudflare D1 Database binding (untuk data teks, JSON, relasional)
  DB: D1Database

  // Environment variables
  CORS_ORIGIN: string
  API_SECRET?: string
}

// ─── D1 Entity Models ───

export interface QuizRecord {
  id: string
  subject: string
  grade: string
  curriculum?: string
  exam_name?: string
  exam_name_custom?: string
  exam_date?: string
  exam_start_time?: string
  exam_end_time?: string
  model?: string
  pilgan_count?: number
  pilgan_options?: number
  isian_count?: number
  uraian_count?: number
  total_count?: number
  include_wacana?: number // 0 or 1
  include_gambar?: number // 0 or 1
  grade_percentages?: string // JSON string
  topics?: string // JSON string
  results?: string // JSON string (array butir soal)
  created_at?: string
  updated_at?: string
}

export interface KisiKisiRecord {
  id: string
  quiz_id: string
  subject?: string
  grade?: string
  curriculum?: string
  exam_name?: string
  exam_name_custom?: string
  results: string // JSON string
  total_soal?: number
  created_at?: string
}

export interface ScanRecord {
  id: string
  quiz_id?: string
  quiz_title?: string
  student_name?: string
  student_number?: string
  student_mapel?: string
  results: string // JSON string
  total_soal?: number
  benar?: number
  salah?: number
  nilai_persentase?: number
  created_at?: string
}

export interface SettingRecord {
  key: string
  value: string
  updated_at?: string
}

export interface ImageRecord {
  id: string
  quiz_id?: string
  scan_id?: string
  r2_key: string
  filename?: string
  content_type?: string
  size_bytes?: number
  width?: number
  height?: number
  category?: 'soal' | 'ljk' | 'export' | 'general'
  created_at?: string
}

// ─── R2 Storage Types ───

export interface R2FileMetadata {
  key: string
  size: number
  uploaded: string
  httpEtag?: string
  contentType?: string
  customMetadata?: Record<string, string>
}

export interface R2ListResponse {
  objects: R2FileMetadata[]
  truncated: boolean
  cursor?: string
  delimitedPrefixes?: string[]
}

export interface R2UploadResponse {
  success: boolean
  key: string
  size: number
  uploaded: string
  url?: string
}

export interface R2DeleteResponse {
  success: boolean
  key: string
}

// ─── API Response Types ───

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
  count?: number
}

export interface ApiErrorResponse {
  success: false
  error: string
  status: number
}
