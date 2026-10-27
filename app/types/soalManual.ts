export interface QuestionItem {
  id: number | string
  tipe: 'pilgan' | 'isian' | 'uraian' | string
  pertanyaan: string
  pilihan: string[]
  kunci: string
  jawaban_singkat: string
  jawaban_referensi: string
  penjelasan: string
  gambar: string | null
  gambarName: string
  gambarWidth?: number
  gambarHeight?: number
  originalIndex?: number
  [key: string]: any
}

export interface ManualConfig {
  curriculum: string
  examName: string
  examNameCustom: string
  subject: string
  grade: string
  examDate: string
  examStartTime: string
  examEndTime: string
}

export interface ToastState {
  show: boolean
  message: string
  type: 'success' | 'error' | 'info'
}

export interface QuizHistoryItem {
  id: string | number
  subject?: string
  grade?: string
  curriculum?: string
  examName?: string
  examNameCustom?: string
  examDate?: string
  examStartTime?: string
  examEndTime?: string
  model?: string
  results?: any[]
  [key: string]: any
}
