export interface GradeOption {
  value: string
  label: string
}

export interface GeminiModelOption {
  value: string
  label: string
}

export interface ApiKeyItem {
  key: string
  label?: string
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
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite' }
]

export const SUGGESTED_GEMINI_MODELS: GeminiModelOption[] = [
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite' },
  { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
  { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
  { value: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash' }
]

import { ref } from 'vue'
import { d1Client } from '~/services/d1Client'

// State reaktif
export const currentApiKey = ref<string>('')
export const currentApiKeys = ref<string[]>([])
export const currentGeminiModels = ref<GeminiModelOption[]>([...DEFAULT_GEMINI_MODELS])

/**
 * Bersihkan state API Key di memori saat logout atau ganti user
 */
export function resetApiKeysState(): void {
  currentApiKey.value = ''
  currentApiKeys.value = []
}

/**
 * Muat daftar API Key (mendukung backward compatible string tunggal maupun array)
 */
export async function loadApiKeys(): Promise<string[]> {
  try {
    const raw = await d1Client.getSetting<any>('gemini_api_key')
    if (raw) {
      if (Array.isArray(raw)) {
        const seen = new Set<string>()
        const cleaned: string[] = []
        for (const k of raw) {
          const val = (typeof k === 'string' ? k : k?.key || '').trim().replace(/^["']|["']$/g, '')
          if (val && !seen.has(val)) {
            seen.add(val)
            cleaned.push(val)
          }
        }
        currentApiKeys.value = cleaned
        currentApiKey.value = cleaned[0] || ''
        return cleaned
      } else if (typeof raw === 'string' && raw.trim()) {
        const val = raw.trim().replace(/^["']|["']$/g, '')
        currentApiKeys.value = [val]
        currentApiKey.value = val
        return [val]
      }
    }
    // Jika tidak ada key di database (baik personal maupun global), kosongkan cache di memori
    resetApiKeysState()
    return []
  } catch (error) {
    console.error('Error reading gemini_api_key from Cloudflare D1:', error)
    resetApiKeysState()
    return []
  }
}

/**
 * Backward compatible: memuat API Key aktif pertama
 */
export async function loadApiKey(): Promise<string> {
  if (currentApiKey.value) return currentApiKey.value
  const keys = await loadApiKeys()
  return keys[0] || ''
}

/**
 * Simpan daftar API Key ke Cloudflare D1 (otomatis deduplikasi agar tidak ada key ganda)
 */
export async function saveApiKeysToD1(keys: string[], isGlobal: boolean = false): Promise<void> {
  const seen = new Set<string>()
  const cleaned: string[] = []
  for (const k of keys) {
    const val = (k || '').trim().replace(/^["']|["']$/g, '')
    if (val && !seen.has(val)) {
      seen.add(val)
      cleaned.push(val)
    }
  }
  currentApiKeys.value = cleaned
  currentApiKey.value = cleaned[0] || ''
  await d1Client.saveSetting('gemini_api_key', cleaned, isGlobal)
}

/**
 * Backward compatible: simpan single API key (ditransformasikan menjadi array 1 item)
 */
export async function saveApiKeyToD1(key: string, isGlobal: boolean = false): Promise<void> {
  const list = key.trim() ? [key.trim()] : []
  await saveApiKeysToD1(list, isGlobal)
}

/**
 * Dapatkan semua API key yang tersimpan di state saat ini
 */
export function getStoredApiKeys(): string[] {
  if (currentApiKeys.value.length > 0) return currentApiKeys.value
  if (currentApiKey.value) return [currentApiKey.value]
  return []
}

export async function loadGeminiModels(): Promise<GeminiModelOption[]> {
  try {
    const models = await d1Client.getSetting<GeminiModelOption[]>('gemini_models')
    if (models && Array.isArray(models) && models.length > 0) {
      const validModels = models.filter(m => m && typeof m.value === 'string' && typeof m.label === 'string' && m.value.trim() !== '')
      if (validModels.length > 0) {
        currentGeminiModels.value = validModels
        return validModels
      }
    }
  } catch (error) {
    console.error('Error reading gemini_models from Cloudflare D1:', error)
  }
  currentGeminiModels.value = [...DEFAULT_GEMINI_MODELS]
  return currentGeminiModels.value
}

export async function saveGeminiModelsToD1(models: GeminiModelOption[], isGlobal: boolean = false): Promise<void> {
  currentGeminiModels.value = models
  await d1Client.saveSetting('gemini_models', models, isGlobal)
}

export function getStoredGeminiModels(): GeminiModelOption[] {
  return currentGeminiModels.value.length > 0 ? currentGeminiModels.value : [...DEFAULT_GEMINI_MODELS]
}

export function saveStoredGeminiModels(models: GeminiModelOption[], isGlobal: boolean = false): void {
  currentGeminiModels.value = models
  d1Client.saveSetting('gemini_models', models, isGlobal).catch(console.warn)
}

export function resetStoredGeminiModels(isGlobal: boolean = false): GeminiModelOption[] {
  currentGeminiModels.value = [...DEFAULT_GEMINI_MODELS]
  d1Client.saveSetting('gemini_models', DEFAULT_GEMINI_MODELS, isGlobal).catch(console.warn)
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
