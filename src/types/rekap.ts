export interface QuestionItem {
  no?: number
  tipe?: string
  pertanyaan?: string
  pilihan?: string[]
  opsi?: string[]
  kunci?: string
  jawaban?: string
  kunci_jawaban?: string
  [key: string]: any
}

export interface QuizHistoryItem {
  id: string | number
  subject?: string
  grade?: string
  curriculum?: string
  examName?: string
  examNameCustom?: string
  results?: QuestionItem[]
  count?: number
  date?: string
  model?: string
  [key: string]: any
}

export interface StudentInfo {
  nama: string
  nomor?: string
  mapel: string
  [key: string]: any
}

export interface ItemResult {
  no: number
  jawaban_siswa: string
  kunci: string | null
  status: 'benar' | 'salah' | 'unknown' | string
}

export interface SummaryResult {
  total_soal: number
  benar: number
  salah: number
  nilai_persentase: number
}

export interface ScanData {
  id?: number | string
  date?: string
  quizId?: string | number | null
  quizTitle?: string
  siswa: StudentInfo
  hasil: ItemResult[]
  ringkasan: SummaryResult
  [key: string]: any
}
