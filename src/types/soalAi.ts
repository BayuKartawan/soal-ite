export interface TopicItem {
  text: string
  grade: string
}

export interface BuatSoalConfig {
  curriculum: string
  examName: string
  examNameCustom: string
  subject: string
  grade: string
  examDate?: string
  examStartTime?: string
  examEndTime?: string
  topics: TopicItem[]
  pilganCount: number | null
  pilganOptions: number
  isianCount: number | null
  uraianCount: number | null
  model: string
  includeWacana: boolean
  includeGambar?: boolean
  gradePercentages: Record<string, number>
}

export interface DownloadConfig {
  examDate: string
  examStartTime: string
  examEndTime: string
}

export interface QuestionItem {
  id?: number | string
  no?: number
  tipe: 'pilgan' | 'isian' | 'uraian' | string
  pertanyaan: string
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
  [key: string]: any
}
