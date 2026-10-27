export interface KisiResultItem {
  no: number | string
  materi?: string
  Materi?: string
  indikator?: string
  IndikatorSoal?: string
  level?: string
  LevelKognitif?: string
  bentuk?: string
  BentukSoal?: string
  no_soal?: string
  NomorSoal?: string
  jumlah?: number | string
  JumlahSoal?: number | string
  [key: string]: any
}

export interface QuizHistoryItem {
  id: string | number
  subject: string
  grade: string
  curriculum: string
  examName?: string
  examNameCustom?: string
  results: any[]
  kisiKisi?: {
    results: KisiResultItem[]
    date: string
    totalSoal?: number
  }
  [key: string]: any
}
