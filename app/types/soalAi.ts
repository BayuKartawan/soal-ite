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


