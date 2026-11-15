/**
 * Shared Quiz Types
 */

export interface QuestionItem {
  id?: number | string
  no?: number
  tipe?: 'pilgan' | 'isian' | 'uraian' | string
  level?: 'L1' | 'L2' | 'L3' | string
  materi?: string
  pertanyaan?: string
  pilihan?: string[]
  opsi?: string[]
  kunci?: string
  jawaban?: string
  kunci_jawaban?: string
  jawaban_singkat?: string
  jawaban_referensi?: string
  jawaban_lengkap?: string
  penjelasan?: string
  gambar?: string | null
  gambarName?: string
  gambarWidth?: number
  gambarHeight?: number
  originalIndex?: number
  [key: string]: any
}

export interface QuizHistoryItem {
  id: string | number
  user_id?: number | null
  userId?: number | null
  creator_name?: string | null
  creatorName?: string | null
  creator_username?: string | null
  creatorUsername?: string | null
  nama_guru?: string | null
  guru?: string | null
  teacher_name?: string | null
  subject?: string
  grade?: string
  curriculum?: string
  examName?: string
  examNameCustom?: string
  examDate?: string
  examStartTime?: string
  examEndTime?: string
  model?: string
  date?: string
  count?: number
  results?: any[]
  kisiKisi?: {
    results: any[]
    date: string
    totalSoal?: number
    creator_name?: string | null
    creatorName?: string | null
    creator_username?: string | null
    user_id?: number | null
  }
  [key: string]: any
}
