export interface CustomKop {
  logo: string
  name: string
  nsm: string
  npsn: string
  akreditasi: string
  address: string
}

export interface SheetConfig {
  mcCount: number
  isianCount: number
  showUraian: boolean
  optionsPerQuestion: number
  paperSize: 'f4' | 'a4' | string
}

export interface MadrasahInfo {
  name: string
  examName: string
  examNameCustom: string
  semester: string
}

export interface QuizHistoryItem {
  id: string | number
  subject?: string
  grade?: string
  examName?: string
  examNameCustom?: string
  pilganCount?: number
  isianCount?: number
  uraianCount?: number
  pilganOptions?: number
  results?: any[]
  [key: string]: any
}
