export interface GradeOption {
  value: string
  label: string
}

export interface GeminiModelOption {
  value: string
  label: string
}

export interface CommonData {
  curricula: string[]
  subjects: string[]
  grades: GradeOption[]
  geminiModels: GeminiModelOption[]
  examTypes: string[]
  getAcademicYear: () => string
}

export const DEFAULT_GEMINI_MODELS: GeminiModelOption[] = [
  { value: 'gemini-3-flash-preview', label: 'Gemini 3 Flash' },
  { value: 'gemini-3.1-flash-lite-preview', label: 'Gemini 3.1 Flash Lite' },
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite' }
]

export const SUGGESTED_GEMINI_MODELS: GeminiModelOption[] = [
  { value: 'gemini-3-flash-preview', label: 'Gemini 3 Flash' },
  { value: 'gemini-3.1-flash-lite-preview', label: 'Gemini 3.1 Flash Lite' },
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite' },
  { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
  { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
  { value: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash' },
  { value: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro' }
]

export function getStoredGeminiModels(): GeminiModelOption[] {
  try {
    const raw = localStorage.getItem('gemini_models')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
      }
    }
  } catch (error) {
    console.error('Error reading gemini_models from localStorage:', error)
  }
  return [...DEFAULT_GEMINI_MODELS]
}

export function saveStoredGeminiModels(models: GeminiModelOption[]): void {
  localStorage.setItem('gemini_models', JSON.stringify(models))
}

export function resetStoredGeminiModels(): GeminiModelOption[] {
  localStorage.setItem('gemini_models', JSON.stringify(DEFAULT_GEMINI_MODELS))
  return [...DEFAULT_GEMINI_MODELS]
}

export function useCommonData(): CommonData {
  const getAcademicYear = (): string => {
    const currentYear = new Date().getFullYear()
    const currentMonth = new Date().getMonth() + 1
    const startYear = currentMonth >= 7 ? currentYear : currentYear - 1
    return `${startYear}/${startYear + 1}`
  }

  const curricula: string[] = [
    'Kurikulum Merdeka'
  ]

  const subjects: string[] = [
    "Al-Qur'an Hadist",
    "Akidah Akhlak",
    "Fikih",
    "Sejarah Kebudayaan Islam (SKI)",
    "Bahasa Arab",
    "Pendidikan Pancasila",
    "Bahasa Indonesia",
    "Bahasa Inggris",
    "Matematika",
    "Ilmu Pengetahuan Alam dan Sosial (IPAS)",
    "Seni dan Budaya",
    "Pendidikan Jasmani Olahraga dan Kesehatan (PJOK)",
    "Bahasa Sasak"
  ]

  const grades: GradeOption[] = [
    { value: '1', label: 'Kelas 1' },
    { value: '2', label: 'Kelas 2' },
    { value: '3', label: 'Kelas 3' },
    { value: '4', label: 'Kelas 4' },
    { value: '5', label: 'Kelas 5' },
    { value: '6', label: 'Kelas 6' }
  ]

  const geminiModels: GeminiModelOption[] = getStoredGeminiModels()

  const examTypes: string[] = [
    'Ujian Madrasah',
    'Asesmen Sumatif Akhir Semester Ganjil',
    'Asesmen Sumatif Akhir Semester Genap',
    'Input Manual'
  ]

  return {
    curricula,
    subjects,
    grades,
    geminiModels,
    examTypes,
    getAcademicYear
  }
}

