import { ref, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import { GoogleGenAI } from '@google/genai'
import { useCommonData, loadApiKeys, loadApiKey, loadGeminiModels, currentGeminiModels } from './useCommonData'
import { useNotification } from './useNotification'
import { useAuth } from './useAuth'
import type { BuatSoalConfig, TopicItem } from '../types/soalAi'
import type { QuestionItem } from '~/types/quiz'
import { d1Client } from '~/services/d1Client'

export interface GenerationLog {
  id: string
  time: string
  type: 'info' | 'success' | 'warning' | 'error'
  message: string
  details?: string
}

export interface GenerationAttempt {
  modelName: string
  modelId: string
  keyIndex: number
  totalKeys: number
  attemptNumber: number
  totalAttempts: number
}

export interface GenerationErrorData {
  title: string
  message: string
  failedAttempts: { model: string; keyIndex: number; error: string }[]
}

const ATTEMPT_TIMEOUT_MS = 50_000 // Batas waktu 50 detik per percobaan request AI

async function callWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  signal?: AbortSignal
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let timer: any = null

    const cleanup = () => {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
      if (signal) {
        signal.removeEventListener('abort', onAbort)
      }
    }

    const onAbort = () => {
      cleanup()
      reject(new Error('Proses pembuatan soal dibatalkan oleh pengguna.'))
    }

    if (signal?.aborted) {
      return onAbort()
    }

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true })
    }

    timer = setTimeout(() => {
      cleanup()
      reject(new Error(`Waktu tunggu terlampaui (${Math.round(timeoutMs / 1000)} detik). Server AI tidak merespons.`))
    }, timeoutMs)

    promise
      .then((res) => {
        cleanup()
        resolve(res)
      })
      .catch((err) => {
        cleanup()
        reject(err)
      })
  })
}

function parseGeminiError(error: any): { shortMessage: string; detail: string; isQuota: boolean; isAuth: boolean; isTimeout: boolean } {
  const rawMsg = error?.message || String(error)
  const lower = rawMsg.toLowerCase()
  const status = error?.status || (lower.includes('429') ? 429 : lower.includes('404') ? 404 : lower.includes('401') ? 401 : lower.includes('400') ? 400 : lower.includes('503') ? 503 : null)

  if (lower.includes('dibatalkan') || lower.includes('abort')) {
    return {
      shortMessage: 'Dibatalkan oleh pengguna',
      detail: rawMsg,
      isQuota: false,
      isAuth: false,
      isTimeout: false
    }
  }

  if (lower.includes('waktu tunggu') || lower.includes('timeout') || lower.includes('terlampaui')) {
    return {
      shortMessage: 'Waktu tunggu habis (Timeout 50s)',
      detail: 'Model membutuhkan waktu lebih dari 50 detik tanpa memberikan respons.',
      isQuota: false,
      isAuth: false,
      isTimeout: true
    }
  }

  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota') || lower.includes('rate limit')) {
    return {
      shortMessage: 'Batas kuota habis (429 Rate Limit)',
      detail: 'Permintaan per menit (RPM) atau kuota harian untuk API Key ini telah tercapai di Google AI Studio.',
      isQuota: true,
      isAuth: false,
      isTimeout: false
    }
  }

  if (status === 401 || lower.includes('api key not valid') || lower.includes('unauthenticated')) {
    return {
      shortMessage: 'API Key tidak valid (401)',
      detail: 'API Key Google Gemini salah atau sudah dinonaktifkan di Google AI Studio.',
      isQuota: false,
      isAuth: true,
      isTimeout: false
    }
  }

  if (status === 404 || lower.includes('not found')) {
    return {
      shortMessage: 'Model tidak ditemukan (404)',
      detail: 'Identifier model ini tidak tersedia untuk API Key Anda atau sudah dipensiunkan oleh Google.',
      isQuota: false,
      isAuth: false,
      isTimeout: false
    }
  }

  if (status === 503 || lower.includes('overloaded') || lower.includes('unavailable')) {
    return {
      shortMessage: 'Server Google sedang padat (503)',
      detail: 'Server Google AI sedang mengalami beban trafik tinggi. Silakan coba sesaat lagi.',
      isQuota: false,
      isAuth: false,
      isTimeout: false
    }
  }

  if (lower.includes('network') || lower.includes('fetch') || lower.includes('failed to fetch')) {
    return {
      shortMessage: 'Koneksi internet terputus',
      detail: 'Gagal menghubungi server Google Gemini. Periksa koneksi internet Anda.',
      isQuota: false,
      isAuth: false,
      isTimeout: false
    }
  }

  return {
    shortMessage: 'Gagal memproses butir soal',
    detail: rawMsg,
    isQuota: false,
    isAuth: false,
    isTimeout: false
  }
}

export function useSoalAiGenerator(
  config: Ref<BuatSoalConfig>,
  isUjianMadrasah: Ref<boolean>,
  activeGrades: Ref<string[]>,
  hasValidQuestionCount: Ref<boolean>,
  totalQuestions: Ref<number>
) {
  const router = useRouter()
  const { geminiModels } = useCommonData()
  const { notify } = useNotification()

  const loading = ref<boolean>(false)
  const loadingMessage = ref<string>('')
  const showApiKeyModal = ref<boolean>(false)
  const showProgressModal = ref<boolean>(false)
  const results = ref<QuestionItem[] | null>(null)
  const currentHistoryId = ref<string | number | null>(null)

  const generationLogs = ref<GenerationLog[]>([])
  const elapsedSeconds = ref<number>(0)
  const currentAttempt = ref<GenerationAttempt | null>(null)
  const generationError = ref<GenerationErrorData | null>(null)

  let timerInterval: any = null
  let currentAbortController: AbortController | null = null
  let isAborted = false

  const addLog = (type: 'info' | 'success' | 'warning' | 'error', message: string, details?: string) => {
    const now = new Date()
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`
    generationLogs.value.push({
      id: Math.random().toString(36).substring(2, 9),
      time: timeStr,
      type,
      message,
      details
    })
  }

  const cancelGeneration = (): void => {
    isAborted = true
    if (currentAbortController) {
      try {
        currentAbortController.abort()
      } catch {}
    }
    if (timerInterval) {
      clearInterval(timerInterval)
      timerInterval = null
    }
    addLog('warning', 'Pembuatan soal dibatalkan oleh pengguna.')
    loading.value = false
    showProgressModal.value = false
    generationError.value = null
    notify('Proses pembuatan soal dibatalkan', 'info')
  }

  const closeProgressModal = (): void => {
    showProgressModal.value = false
    if (loading.value) {
      cancelGeneration()
    }
    generationError.value = null
  }

  const normalizeQuestions = (data: any): QuestionItem[] => {
    if (!Array.isArray(data)) return []
    return data.map(q => {
      if (!q.tipe) {
        if (q.pilihan || q.opsi) q.tipe = 'pilgan'
        else if (q.jawaban_singkat) q.tipe = 'isian'
        else if (q.jawaban_referensi) q.tipe = 'uraian'
        else q.tipe = 'pilgan'
      }

      if (q.tipe === 'pilgan') {
        if (!q.pilihan && q.opsi) q.pilihan = q.opsi
        if (!Array.isArray(q.pilihan)) q.pilihan = []
        if (!q.kunci && q.jawaban) q.kunci = q.jawaban
      }

      if (q.tipe === 'isian') {
        if (!q.jawaban_singkat) {
          q.jawaban_singkat = q.kunci || q.jawaban || q.kunci_jawaban || ''
        }
      } else if (q.tipe === 'uraian') {
        if (!q.jawaban_referensi) {
          q.jawaban_referensi = q.jawaban_referensi || q.kunci || q.jawaban || q.jawaban_lengkap || q.kunci_jawaban || ''
        }
      }

      // Normalisasi level kognitif (L1, L2, L3)
      let rawLevel = String(q.level || q.level_kognitif || q.levelKognitif || '').toUpperCase().trim()
      if (rawLevel.includes('3') || rawLevel.includes('HOTS')) {
        q.level = 'L3'
      } else if (rawLevel.includes('1') || rawLevel.includes('LOTS')) {
        q.level = 'L1'
      } else {
        q.level = 'L2'
      }

      // Normalisasi materi pokok jika ada
      q.materi = (q.materi || q.topik || q.materi_pokok || '').trim()

      return q
    })
  }

  const saveToHistory = (data: QuestionItem[], customId?: string | number): void => {
    try {
      const history: any[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
      const idToUse = customId || currentHistoryId.value || Date.now()
      const existingEntry = history.find(h => h.id.toString() === idToUse.toString())
      const { user } = useAuth()
      const creatorName = existingEntry?.creator_name || existingEntry?.creatorName || (user.value?.role !== 'admin' ? (user.value?.display_name || user.value?.name || user.value?.username) : '') || ''
      const creatorUsername = existingEntry?.creator_username || existingEntry?.creatorUsername || (user.value?.role !== 'admin' ? user.value?.username : '') || ''
      const userId = existingEntry?.user_id || existingEntry?.userId || (user.value?.role !== 'admin' ? user.value?.id : undefined)

      const newEntry = {
        id: idToUse,
        user_id: userId,
        userId: userId,
        creator_name: creatorName,
        creatorName: creatorName,
        creator_username: creatorUsername,
        creatorUsername: creatorUsername,
        date: existingEntry?.date || new Date().toISOString(),
        lastModified: new Date().toISOString(),
        subject: config.value.subject,
        grade: config.value.grade,
        curriculum: config.value.curriculum,
        examName: config.value.examName,
        examNameCustom: config.value.examNameCustom,
        examDate: config.value.examDate || existingEntry?.examDate || '',
        examStartTime: config.value.examStartTime || existingEntry?.examStartTime || '',
        examEndTime: config.value.examEndTime || existingEntry?.examEndTime || '',
        topics: [...config.value.topics],
        pilganCount: config.value.pilganCount,
        pilganOptions: config.value.pilganOptions,
        isianCount: config.value.isianCount,
        uraianCount: config.value.uraianCount,
        model: config.value.model,
        includeWacana: Boolean(config.value.includeWacana),
        includeGambar: Boolean(config.value.includeGambar),
        include_wacana: config.value.includeWacana ? 1 : 0,
        include_gambar: config.value.includeGambar ? 1 : 0,
        gradePercentages: { ...config.value.gradePercentages },
        results: data,
        count: totalQuestions.value || data.length,
        kisiKisi: existingEntry?.kisiKisi
      }

      const existingIdx = history.findIndex(h => h.id.toString() === idToUse.toString())
      if (existingIdx !== -1) {
        history[existingIdx] = { ...existingEntry, ...newEntry }
      } else {
        history.unshift(newEntry)
      }

      const updatedHistory = history.slice(0, 30)
      try {
        localStorage.setItem('quiz_history', JSON.stringify(updatedHistory))
      } catch (storageErr) {
        console.warn('localStorage penuh saat menyimpan riwayat kuis, membersihkan data gambar lama...', storageErr)
        try {
          const cleanedHistory = updatedHistory.map((item, idx) => {
            if (item.id === idToUse || idx === 0) return item
            if (item.results && Array.isArray(item.results)) {
              return {
                ...item,
                results: item.results.map((rq: any) => {
                  if (rq.gambar && rq.gambar.length > 500) {
                    return { ...rq, gambar: null, gambarName: rq.gambarName || '' }
                  }
                  return rq
                })
              }
            }
            return item
          })
          localStorage.setItem('quiz_history', JSON.stringify(cleanedHistory))
        } catch {
          // Abaikan jika masih penuh agar tidak menghambat D1
        }
      }
      currentHistoryId.value = idToUse

      // Simpan ke Cloudflare D1
      d1Client.saveQuiz(newEntry).catch((err) => {
        console.warn('Gagal menyimpan otomatis ke Cloudflare D1:', err?.message || err)
      })
    } catch (e) {
      console.error('Failed to save history:', e)
    }
  }

  const handleParsedResults = (parsedResults: any, modelInfo: any): void => {
    const normalized = normalizeQuestions(parsedResults)

    const sorted = normalized.sort((a, b) => {
      const typeOrder: Record<string, number> = { pilgan: 1, isian: 2, uraian: 3 }
      const orderA = typeOrder[a.tipe] || 99
      const orderB = typeOrder[b.tipe] || 99
      if (orderA !== orderB) {
        return orderA - orderB
      }
      return (a.no || 0) - (b.no || 0)
    })

    results.value = sorted
    config.value.model = modelInfo.value
    saveToHistory(sorted)
    notify('Soal berhasil dibuat dengan AI!', 'success')
  }

  const loadQuizFromHistory = async (historyId: string | number): Promise<boolean> => {
    let item: any = null

    // Ambil langsung dari Cloudflare D1
    try {
      const d1Quiz = await d1Client.getQuizById(historyId)
      if (d1Quiz) {
        item = {
          ...d1Quiz,
          examName: d1Quiz.exam_name || d1Quiz.examName,
          examNameCustom: d1Quiz.exam_name_custom || d1Quiz.examNameCustom,
          examDate: d1Quiz.exam_date || d1Quiz.examDate,
          examStartTime: d1Quiz.exam_start_time || d1Quiz.examStartTime,
          examEndTime: d1Quiz.exam_end_time || d1Quiz.examEndTime,
          results: d1Quiz.results,
          topics: d1Quiz.topics,
          gradePercentages: d1Quiz.grade_percentages || d1Quiz.gradePercentages,
          pilganCount: d1Quiz.pilgan_count ?? d1Quiz.pilganCount,
          pilganOptions: d1Quiz.pilgan_options ?? d1Quiz.pilganOptions,
          isianCount: d1Quiz.isian_count ?? d1Quiz.isianCount,
          uraianCount: d1Quiz.uraian_count ?? d1Quiz.uraianCount,
          includeWacana: Boolean(d1Quiz.includeWacana === true || d1Quiz.include_wacana === 1 || d1Quiz.include_wacana === '1' || d1Quiz.include_wacana === true || d1Quiz.includeWacana === 1),
          includeGambar: Boolean(d1Quiz.includeGambar === true || d1Quiz.include_gambar === 1 || d1Quiz.include_gambar === '1' || d1Quiz.include_gambar === true || d1Quiz.includeGambar === 1)
        }
      }
    } catch (e) {
      console.warn('Gagal membaca quiz dari D1, mencoba localStorage:', e)
    }

    if (!item && typeof localStorage !== 'undefined') {
      const history: any[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
      item = history.find(h => h.id.toString() === historyId.toString())
    }

    if (!item) return false

    currentHistoryId.value = item.id

    let loadedTopics: TopicItem[] = []
    if (Array.isArray(item.topics) && item.topics.length > 0) {
      loadedTopics = item.topics.map((t: any) => typeof t === 'string' ? { text: t, grade: item.grade || '4' } : { text: t.text || '', grade: t.grade || item.grade || '4' })
    } else if (item.results && Array.isArray(item.results)) {
      const materiFromResults = [...new Set(item.results.map((r: any) => r.materi || r.Materi).filter(Boolean))]
      if (materiFromResults.length > 0) {
        loadedTopics = materiFromResults.map((t: any) => ({ text: t, grade: item.grade || '4' }))
      }
    }
    if (loadedTopics.length === 0) {
      loadedTopics = [{ text: item.subject || '', grade: item.grade || '4' }]
    }

    const normResults = normalizeQuestions(item.results || [])
    const countPg = item.pilganCount ?? normResults.filter(q => q.tipe === 'pilgan').length
    const countIsian = item.isianCount ?? normResults.filter(q => q.tipe === 'isian').length
    const countUraian = item.uraianCount ?? normResults.filter(q => q.tipe === 'uraian').length

    let isWacana = Boolean(
      item.includeWacana === true ||
      item.includeWacana === 1 ||
      item.includeWacana === '1' ||
      item.include_wacana === 1 ||
      item.include_wacana === '1' ||
      item.include_wacana === true
    )
    let isGambar = Boolean(
      item.includeGambar === true ||
      item.includeGambar === 1 ||
      item.includeGambar === '1' ||
      item.include_gambar === 1 ||
      item.include_gambar === '1' ||
      item.include_gambar === true
    )

    // Fallback cerdas: Jika record lama belum mencatat flag wacana/gambar, deteksi dari isi pertanyaan
    if (!isWacana && Array.isArray(normResults)) {
      isWacana = normResults.some((q: any) => /bacalah\s+teks/i.test(q.pertanyaan || ''))
    }
    if (!isGambar && Array.isArray(normResults)) {
      isGambar = normResults.some((q: any) => /\[(?:sisipkan\s+)?(?:gambar|ilustrasi)/i.test(q.pertanyaan || '') || !!q.gambar)
    }

    config.value = {
      curriculum: item.curriculum || '',
      subject: item.subject || '',
      grade: item.grade || '',
      examDate: item.examDate || '',
      examStartTime: item.examStartTime || '',
      examEndTime: item.examEndTime || '',
      topics: loadedTopics,
      pilganCount: countPg || null,
      pilganOptions: item.pilganOptions || 4,
      isianCount: countIsian || null,
      uraianCount: countUraian || null,
      model: item.model || currentGeminiModels.value[0]?.value || '',
      examName: item.examName || '',
      examNameCustom: item.examNameCustom || '',
      includeWacana: isWacana,
      includeGambar: isGambar,
      gradePercentages: item.gradePercentages || { '4': 20, '5': 30, '6': 50 }
    }
    results.value = normResults
    return true
  }

  const generateQuestions = async (onSuccessPageReset?: () => void) => {
    const keys = await loadApiKeys()
    if (!keys || keys.length === 0) {
      showApiKeyModal.value = true
      return
    }

    let activeModels = currentGeminiModels.value
    if (!activeModels || activeModels.length === 0) {
      activeModels = await loadGeminiModels()
    }
    if (!activeModels || activeModels.length === 0) {
      notify('Belum ada Model AI Gemini yang tersimpan di database. Silakan atur model di menu Pengaturan.', 'warning')
      return
    }

    if (!config.value.curriculum?.trim()) {
      notify('Harap pilih Kurikulum terlebih dahulu.', 'warning')
      return
    }

    if (!config.value.examName?.trim() || (config.value.examName === 'Input Manual' && !config.value.examNameCustom?.trim())) {
      notify('Harap tentukan Nama Ujian terlebih dahulu.', 'warning')
      return
    }

    if (!config.value.subject?.trim()) {
      notify('Harap pilih atau ketik Mata Pelajaran terlebih dahulu.', 'warning')
      return
    }

    if (!isUjianMadrasah.value && !config.value.grade?.trim()) {
      notify('Harap tentukan Kelas terlebih dahulu.', 'warning')
      return
    }

    const hasTopic = config.value.topics.some(t => t.text && t.text.trim() !== '')
    if (!hasTopic) {
      notify('Harap isi minimal 1 rincian Materi Pokok pembelajaran.', 'warning')
      return
    }

    if (!hasValidQuestionCount.value) {
      notify('Harap isi minimal 1 jenis soal (Pilihan Ganda, Isian, atau Uraian).', 'warning')
      return
    }

    if ((config.value.pilganCount ?? 0) > 0 && !config.value.pilganOptions) {
      notify('Harap pilih opsi jawaban untuk soal pilihan ganda (3 atau 4 opsi).', 'warning')
      return
    }

    if (isUjianMadrasah.value && !isPercentageValid.value) {
      notify('Harap sesuaikan persentase persebaran materi hingga total 100%.', 'warning')
      return
    }

    isAborted = false
    loading.value = true
    showProgressModal.value = true
    generationError.value = null
    generationLogs.value = []
    elapsedSeconds.value = 0
    currentAttempt.value = null
    currentAbortController = new AbortController()

    if (timerInterval) clearInterval(timerInterval)
    timerInterval = setInterval(() => {
      elapsedSeconds.value++
    }, 1000)

    addLog('info', `Memulai pembuatan ${totalQuestions.value} butir soal ${config.value.subject || ''}...`)
    loadingMessage.value = 'Mempersiapkan data materi & format...'
    if (onSuccessPageReset) {
      onSuccessPageReset()
    }

    try {
      const topicsString = config.value.topics
        .filter(t => t.text?.trim() !== '')
        .map(t => isUjianMadrasah.value ? `Kelas ${t.grade}: ${t.text.trim()}` : t.text.trim())
        .join(', ')

      const isWacanaActive = Boolean(config.value.includeWacana)
      const isGambarActive = Boolean(config.value.includeGambar)

      let sections: string[] = []
      let jsonStructureExamples: string[] = []

      if ((config.value.pilganCount ?? 0) > 0) {
        let pilganDesc = `
BAGIAN 1 - PILIHAN GANDA (${config.value.pilganCount} soal)
- Buat ${config.value.pilganCount} soal pilihan ganda dengan ${config.value.pilganOptions} opsi
- Setiap soal harus memiliki field "tipe": "pilgan"
- PENTING: Isi array "pilihan" HANYA dengan teks saja (TIDAK PERLU menyertakan label "a.", "b.", dsb.)`

        if (isWacanaActive) {
          pilganDesc += `\n- WAJIB WACANA: Karena opsi Soal Wacana AKTIF, soal nomor 1 WAJIB diawali teks wacana bacaan untuk menjawab soal nomor 1 sampai 3 (atau 1 sampai 2 jika jumlah soal sedikit). Tuliskan wacana lengkap HANYA di soal nomor 1, soal nomor 2 dan 3 adalah pertanyaan lanjutan tanpa mengulang wacana.`
        }
        if (isGambarActive) {
          pilganDesc += `\n- WAJIB GAMBAR: Karena opsi Soal Bergambar AKTIF, sertakan penanda [Sisipkan gambar: deskripsi objek visual yang spesifik] pada minimal 1-2 butir soal pilihan ganda di dalam teks "pertanyaan".`
        }

        sections.push(pilganDesc)

        if (isWacanaActive) {
          const wacanaExample = config.value.pilganOptions === 3
            ? '{ "tipe": "pilgan", "no": 1, "materi": "Materi Pokok", "level": "L1", "pertanyaan": "Bacalah teks berikut untuk menjawab soal nomor 1 sampai 3!\\n\\nDi taman madrasah yang hijau, pohon mangga tumbuh dengan subur. Akarnya yang kuat menyerap air dan hara dari dalam tanah, batangnya yang kokoh menopang dahan-dahan, dan daunnya yang hijau melakukan proses fotosintesis untuk menghasilkan makanan bagi tumbuhan.\\n\\nBerdasarkan teks di atas, bagian tanaman yang berfungsi menyerap air dan hara dari dalam tanah adalah...", "pilihan": ["Akar pohon mangga", "Batang yang kokoh", "Dahan tanaman"], "kunci": "a", "penjelasan": "Teks bacaan secara eksplisit menyebutkan bahwa akar berfungsi menyerap air dan hara dari dalam tanah." }'
            : '{ "tipe": "pilgan", "no": 1, "materi": "Materi Pokok", "level": "L1", "pertanyaan": "Bacalah teks berikut untuk menjawab soal nomor 1 sampai 3!\\n\\nDi taman madrasah yang hijau, pohon mangga tumbuh dengan subur. Akarnya yang kuat menyerap air dan hara dari dalam tanah, batangnya yang kokoh menopang dahan-dahan, dan daunnya yang hijau melakukan proses fotosintesis untuk menghasilkan makanan bagi tumbuhan.\\n\\nBerdasarkan teks di atas, bagian tanaman yang berfungsi menyerap air dan hara dari dalam tanah adalah...", "pilihan": ["Akar pohon mangga", "Batang yang kokoh", "Daun-daun hijau", "Dahan tanaman"], "kunci": "a", "penjelasan": "Teks bacaan secara eksplisit menyebutkan bahwa akar berfungsi menyerap air dan hara dari dalam tanah." }'
          jsonStructureExamples.push(wacanaExample)
          jsonStructureExamples.push('{ "tipe": "pilgan", "no": 2, "materi": "Materi Pokok", "level": "L2", "pertanyaan": "Berdasarkan wacana tersebut, proses fotosintesis yang menghasilkan makanan bagi tumbuhan terjadi pada bagian...", "pilihan": ["Akar", "Batang", "Daun", "Bunga"], "kunci": "c", "penjelasan": "Fotosintesis pada tumbuhan terjadi di organ daun." }')
        } else {
          const pilganExample = config.value.pilganOptions === 3
            ? '{ "tipe": "pilgan", "no": 1, "materi": "Materi Pokok", "level": "L1", "pertanyaan": "Pertanyaan soal...", "pilihan": ["Opsi 1", "Opsi 2", "Opsi 3"], "kunci": "a", "penjelasan": "..." }'
            : '{ "tipe": "pilgan", "no": 1, "materi": "Materi Pokok", "level": "L1", "pertanyaan": "Pertanyaan soal...", "pilihan": ["Opsi 1", "Opsi 2", "Opsi 3", "Opsi 4"], "kunci": "a", "penjelasan": "..." }'
          jsonStructureExamples.push(pilganExample)
        }

        if (isGambarActive) {
          const gambarExample = config.value.pilganOptions === 3
            ? '{ "tipe": "pilgan", "no": 4, "materi": "Materi Pokok", "level": "L2", "pertanyaan": "Perhatikan gambar berikut!\\n[Sisipkan gambar: sebuah pohon mangga rindang lengkap dengan akar, batang yang kokoh, dan daun lebat]\\nBagian pohon pada gambar yang berfungsi menopang seluruh dahan dan daun adalah...", "pilihan": ["Akar", "Batang", "Bunga"], "kunci": "b", "penjelasan": "Batang berfungsi sebagai penopang utama bagian atas pohon." }'
            : '{ "tipe": "pilgan", "no": 4, "materi": "Materi Pokok", "level": "L2", "pertanyaan": "Perhatikan gambar berikut!\\n[Sisipkan gambar: sebuah pohon mangga rindang lengkap dengan akar, batang yang kokoh, dan daun lebat]\\nBagian pohon pada gambar yang berfungsi menopang seluruh dahan dan daun adalah...", "pilihan": ["Akar", "Batang", "Daun", "Buah"], "kunci": "b", "penjelasan": "Batang berfungsi sebagai penopang utama bagian atas pohon." }'
          jsonStructureExamples.push(gambarExample)
        }
      }

      if ((config.value.isianCount ?? 0) > 0) {
        let isianDesc = `
BAGIAN 2 - ISIAN SINGKAT (${config.value.isianCount} soal)
- Buat ${config.value.isianCount} soal isian singkat (jawaban maksimal 2-3 kata atau satu kalimat pendek)
- Nomor urut: 1 sampai ${config.value.isianCount} (mulai dari 1 lagi)
- Setiap soal harus memiliki field "tipe": "isian"`
        if (isGambarActive && (config.value.pilganCount ?? 0) === 0) {
          isianDesc += `\n- WAJIB GAMBAR: Sertakan penanda [Sisipkan gambar: deskripsi objek visual] pada minimal 1 soal isian.`
        }
        sections.push(isianDesc)
        jsonStructureExamples.push('{ "tipe": "isian", "no": 1, "materi": "Materi Pokok", "level": "L2", "pertanyaan": "...", "jawaban_singkat": "...", "penjelasan": "..." }')
      }

      if ((config.value.uraianCount ?? 0) > 0) {
        let uraianDesc = `
BAGIAN 3 - URAIAN (${config.value.uraianCount} soal)
- Buat ${config.value.uraianCount} soal uraian (jawaban minimal 3-5 kalimat)
- Nomor urut: 1 sampai ${config.value.uraianCount} (mulai dari 1 lagi)
- Setiap soal harus memiliki field "tipe": "uraian"`
        if (isGambarActive && (config.value.pilganCount ?? 0) === 0 && (config.value.isianCount ?? 0) === 0) {
          uraianDesc += `\n- WAJIB GAMBAR: Sertakan penanda [Sisipkan gambar: deskripsi objek visual] pada minimal 1 soal uraian.`
        }
        sections.push(uraianDesc)
        jsonStructureExamples.push('{ "tipe": "uraian", "no": 1, "materi": "Materi Pokok", "level": "L3", "pertanyaan": "...", "jawaban_referensi": "...", "penjelasan": "..." }')
      }

      // Adaptasi otomatis karakteristik bahasa dan kognitif sesuai fase usia siswa MI
      const gradeNum = parseInt(String(config.value.grade || '4').trim(), 10) || 4
      let faseInstruction = ''
      if (gradeNum <= 2) {
        faseInstruction = `FASE A (KELAS 1 - 2 MI):
  - Gunakan Bahasa Indonesia yang sangat sederhana, konkret, dan kalimat pendek (maksimal 10-12 kata per pertanyaan).
  - Konteks soal harus sangat akrab dengan anak usia 6-8 tahun (keluarga, rumah, teman, madrasah, mainan, hewan peliharaan).
  - HINDARI kata-kata abstrak atau istilah teknis yang berbelit.
  - Soal bernalar (HOTS) untuk fase ini cukup berupa perbandingan sederhana dua hal konkret atau pemilahan perilaku terpuji/tercela.`
      } else if (gradeNum <= 4) {
        faseInstruction = `FASE B (KELAS 3 - 4 MI):
  - Gunakan kalimat yang jelas, terstruktur, dan mudah dipahami anak usia 8-10 tahun.
  - Sajikan soal berbasis narasi cerita pendek 1-2 paragraf sederhana atau teks petunjuk.
  - Hubungkan materi dengan pengalaman nyata/kegiatan sehari-hari siswa di lingkungan sekitar.`
      } else {
        faseInstruction = `FASE C (KELAS 5 - 6 MI):
  - Siswa telah mampu berpikir analitis dan logis (usia 10-12 tahun).
  - Sajikan wacana yang lebih kaya, studi kasus pemecahan masalah, atau data/tabel/ilustrasi kontekstual.
  - Soal analitis mencakup pemecahan masalah, hubungan sebab-akibat, perbandingan konsep, dan penarikan kesimpulan.`
      }

      let prompt = `Buatkan soal untuk jenjang MI (Madrasah Ibtida'iyah) Kelas ${config.value.grade} dengan Kurikulum ${config.value.curriculum} pada Mata Pelajaran ${config.value.subject}.

Materi yang harus dicakup: ${topicsString}
\n`

      prompt += `${sections.join('\n')}

${isUjianMadrasah.value && activeGrades.value.length > 0 ? `PENTING UNTUK UJIAN MADRASAH:
Komposisi persentase jumlah soal berdasarkan kelas harus SESUAI ATAU MENDEKATI persentase berikut: ${activeGrades.value.map(g => `Kelas ${g} (${config.value.gradePercentages[g] || 0}%)`).join(', ')}.
Distribusikan persentase tersebut secara proporsional pada Pilihan Ganda, Isian, dan Uraian sesuai jumlah yang diminta.` : ''}

STANDAR PEDAGOGIS & KAIDAH PENULISAN BUTIR SOAL (WAJIB DIPATUHI):
1. TINGKAT PERKEMBANGAN BAHASA SISWA:
${faseInstruction}

2. DISTRIBUSI LEVEL KOGNITIF & PENETAPAN FIELD LEVEL (WAJIB ADA DI SETIAP BUTIR SOAL):
- Setiap butir soal WAJIB menyertakan field "level" (berisi "L1", "L2", atau "L3") dan field "materi" (nama lingkup materi pokok butir soal).
- Proporsi sebaran level kognitif secara keseluruhan:
  * "L1" (Pengetahuan & Pemahaman / LOTS, C1-C2): ~30% dari total butir soal.
  * "L2" (Aplikasi & Penerapan / MOTS, C3): ~50% dari total butir soal.
  * "L3" (Penalaran & Analisis / HOTS, C4-C5): ~20% dari total butir soal.
- PENTING: Jangan membuat semua soal hanya berupa hafalan definisi teoritis (hindari pertanyaan kering seperti "Apa pengertian dari...", "Sebutkan...", "Siapakah..."). Prioritaskan soal kontekstual (studi kasus / situasi nyata sehari-hari khas Kurikulum Merdeka)!
- Nilai field "level" dan "materi" ini akan langsung digunakan secara otomatis dalam penyusunan matriks kisi-kisi asesmen, sehingga penetapan level pada butir soal harus valid dan dapat dipertanggungjawabkan.

3. KAIDAH BAKU PENULISAN SOAL PILIHAN GANDA (STANDAR PUSPENDIK):
- Pokok soal (pertanyaan) harus dirumuskan secara jelas, tegas, dan tidak menimbulkan penafsiran ganda.
- Setiap pilihan jawaban (opsi) harus homogen, logis, dan MEMILIKI PANJANG TEKS YANG RELATIF SEIMBANG. JANGAN membuat kunci jawaban jauh lebih panjang atau lebih lengkap daripada opsi pengecoh.
- HINDARI penggunaan kalimat negatif ganda (misalnya: "yang bukan merupakan hal yang tidak boleh"). Jika ada kata pengecualian, WAJIB ditulis dengan huruf kapital tebal: "KECUALI" atau "BUKAN".
- SEBARAN KUNCI JAWABAN HARUS MERATA DAN ACAK (jangan menumpuk di satu huruf, seimbangkan antara opsi yang tersedia).

4. KEBENARAN FAKTA ILMIAH & KOHERENSI WACANA (ANTI-HALUSINASI - SANGAT PENTING):
- Setiap teks narasi, wacana, stimulus cerita, dan butir soal WAJIB 100% MASUK AKAL, REALISTIS, DAN SESUAI KAIDAH SAINS DASAR.
- FOKUS SATU OBJEK UTUH PADA WACANA: Ketika menyusun teks wacana bacaan tentang suatu konsep (misalnya bagian tubuh tumbuhan atau daur hidup), FOKUSKAN wacana pada SATU subjek yang utuh dan nyata.
  * Contoh bagian tumbuhan: Deskripsikan SATU tanaman pohon buah secara lengkap (misalnya pohon mangga atau pohon apel), jelaskan dari akar yang menyerap air, batang yang kokoh mengalirkan nutrisi, daun yang melakukan fotosintesis, bunga yang mekar, hingga buah matang yang membungkus biji.
  * DILARANG KERAS MENCAMPURADUKKAN BERBAGAI TANAMAN/HEWAN secara sepotong-sepotong dalam satu paragraf hanya demi menempelkan fungsi organ secara acak (seperti menggabungkan mangga, mawar, dan bayam sekaligus lalu menyebut mawar berbuah). Cerita harus mengalir alami, wajar, dan logis untuk anak usia MI/SD!
- Kunci jawaban dan pembahasan/penjelasan harus benar secara ilmiah dan dapat dipertanggungjawabkan di hadapan guru dan pengawas.

5. KETENTUAN TEKNIS LAINNYA:
- Soal ditujukan untuk evaluasi semester, pastikan bobot soal sesuai dan mencakup materi secara merata.
- SETIAP TIPE SOAL MEMILIKI PENOMORAN SENDIRI yang dimulai dari 1 (Contoh: PG nomor 1-10, Isian nomor 1-5, Uraian nomor 1-5).
- Urutkan hasil dalam array: semua soal pilgan dulu, lalu isian, lalu uraian.
- Jika terdapat teks/istilah berbahasa Arab (khususnya untuk mapel agama seperti PAI, Bahasa Arab, Quran Hadis, Akidah Akhlak, Fiqih, SKI), WAJIB menyertakan harakat/syakal/baris yang lengkap, sesuai, dan benar.
${isWacanaActive ? `
6. INSTRUKSI MUTLAK: OPSI SOAL WACANA AKTIF (WAJIB DIBUAT)
- Anda WAJIB membuat stimulus teks wacana bacaan naratif/kontekstual yang bermutu, kaya informasi, dan mengalir alami.
- Wacana ini digunakan sebagai acuan bersama untuk menjawab soal nomor 1 sampai 3 (atau 1 sampai 2 jika jumlah pilgan sedikit).
- Tuliskan SELURUH teks wacana bacaan ke dalam string field "pertanyaan" HANYA PADA SOAL NOMOR 1.
- Format penulisan string "pertanyaan" soal nomor 1 WAJIB:
  "Bacalah teks berikut untuk menjawab soal nomor 1 sampai 3!\\n\\n[Isi teks wacana 1-2 paragraf yang koheren, kaya informasi, dan logis]\\n\\n[Kalimat pertanyaan untuk nomor 1]"
- Pada butir soal nomor 2 dan 3 yang mengacu ke wacana tersebut, buat pertanyaan langsung terkait wacana TANPA menuliskan kembali teks wacananya.
- PRINSIP KOHERENSI: Wacana harus memuat satu kesatuan tema cerita yang logis. Seluruh proses dan bagian yang diceritakan harus terhubung secara alami dan sesuai fakta sains dasar.` : ''}
${isGambarActive ? `
7. INSTRUKSI MUTLAK: OPSI SOAL BERGAMBAR AKTIF (WAJIB DIBUAT)
- Anda WAJIB menyertakan minimal 2 (dua) butir soal yang menggunakan stimulus gambar sebagai acuan utama pertanyaan (misalnya nomor 2 dan nomor 4, atau variasi di isian/uraian).
- Sisipkan tag gambar langsung di dalam teks string "pertanyaan" dengan format kurung siku PERSIS seperti ini:
  [Sisipkan gambar: deskripsi objek, diagram, bagan, atau ilustrasi yang spesifik dan detail]
- Contoh penulisan di dalam field "pertanyaan":
  "Perhatikan gambar berikut!\\n[Sisipkan gambar: sebuah pohon mangga rindang lengkap dengan akar, batang, dan daun]\\nBagian pohon pada gambar yang berfungsi menopang seluruh dahan adalah..."` : ''}

Format jawaban harus dalam JSON array dengan struktur:
[
 ${jsonStructureExamples.join(',\n ')}
]

PENTING: Berikan HANYA JSON array tanpa penjelasan tambahan, tanpa markdown code block, tanpa backtick.`

      let success = false
      let lastError: any = null
      const totalKeys = keys.length
      const totalModels = activeModels.length
      const totalPossibleAttempts = totalKeys * totalModels
      let attemptCount = 0
      const failedAttempts: { model: string; keyIndex: number; error: string }[] = []

      // Rolling per API Key jika limit atau error
      for (let kIdx = 0; kIdx < keys.length; kIdx++) {
        if (success || isAborted || currentAbortController?.signal.aborted) break
        const currentKey = keys[kIdx]
        const keyIndicator = totalKeys > 1 ? ` (Key #${kIdx + 1}/${totalKeys})` : ''
        const genAI = new GoogleGenAI({ apiKey: currentKey })

        for (const modelInfo of activeModels) {
          if (success || isAborted || currentAbortController?.signal.aborted) break
          attemptCount++

          currentAttempt.value = {
            modelName: modelInfo.label,
            modelId: modelInfo.value,
            keyIndex: kIdx + 1,
            totalKeys,
            attemptNumber: attemptCount,
            totalAttempts: totalPossibleAttempts
          }

          loadingMessage.value = `Menyusun soal menggunakan ${modelInfo.label}${keyIndicator}...`
          addLog('info', `Mencoba model ${modelInfo.label}${keyIndicator} (Percobaan ${attemptCount}/${totalPossibleAttempts})...`)

          try {
            const response = await callWithTimeout(
              genAI.models.generateContent({
                model: modelInfo.value,
                contents: prompt,
                config: {
                  responseMimeType: "application/json",
                  maxOutputTokens: 8192,
                  temperature: 0.2,
                }
              }),
              ATTEMPT_TIMEOUT_MS,
              currentAbortController?.signal
            )

            if (isAborted || currentAbortController?.signal.aborted) break

            const text = response.text || ''
            addLog('info', `Respons diterima dari ${modelInfo.label} (${text.length} karakter). Memvalidasi struktur JSON...`)

            const jsonMatch = text.match(/\[[\s\S]*\]/)
            const jsonToParse = jsonMatch ? jsonMatch[0] : text

            let parsedResults: any = null
            try {
              parsedResults = JSON.parse(jsonToParse)
            } catch (parseError) {
              addLog('warning', `Format JSON ${modelInfo.label} memerlukan sanitasi karakter...`)
              try {
                const sanitizedJson = jsonToParse.replace(/"((?:[^"\\]|\\.)*)"/g, (match, content) => {
                  const cleanedContent = content
                    .replace(/\n/g, '\\n')
                    .replace(/\r/g, '\\r')
                    .replace(/\t/g, '\\t')
                  return `"${cleanedContent}"`
                })

                parsedResults = JSON.parse(sanitizedJson)
              } catch (sanitizedError: any) {
                throw new Error(`Format JSON dari ${modelInfo.label} tidak valid: ${sanitizedError?.message || 'Error tidak diketahui'}`)
              }
            }

            handleParsedResults(parsedResults, modelInfo)
            addLog('success', `Berhasil! ${parsedResults.length} butir soal tersusun rapi menggunakan ${modelInfo.label}.`)
            loadingMessage.value = `Selesai! ${parsedResults.length} butir soal berhasil dibuat.`
            success = true

            // Beri jeda 800ms agar user melihat status sukses sebelum modal auto-close
            setTimeout(() => {
              if (showProgressModal.value && !generationError.value) {
                showProgressModal.value = false
              }
            }, 800)

            break
          } catch (error: any) {
            if (isAborted || currentAbortController?.signal.aborted) {
              addLog('warning', 'Pembuatan soal dihentikan oleh pengguna.')
              break
            }

            const parsed = parseGeminiError(error)
            const errorDesc = `${parsed.shortMessage}${parsed.detail ? `: ${parsed.detail}` : ''}`
            failedAttempts.push({
              model: modelInfo.label,
              keyIndex: kIdx + 1,
              error: errorDesc
            })

            addLog('warning', `⚠️ Model ${modelInfo.label}${keyIndicator} gagal: ${parsed.shortMessage}`)
            console.warn(`[Soal AI] Gagal pada ${modelInfo.label}${keyIndicator}:`, error)
            lastError = error

            if (parsed.isQuota) {
              addLog('info', `ℹ️ Kuota ${modelInfo.label} terbatas, beralih otomatis ke model/key cadangan...`)
            }
          }
        }
      }

      if (!success && !isAborted && !currentAbortController?.signal.aborted) {
        const isAllQuota = failedAttempts.length > 0 && failedAttempts.every(a => a.error.toLowerCase().includes('kuota') || a.error.includes('429'))
        const summaryTitle = isAllQuota
          ? 'Batas Kuota Google AI Studio Tercapai'
          : 'Semua Model AI & API Key Gagal Merespons'

        const summaryMessage = isAllQuota
          ? 'Semua model Gemini yang dicoba telah mencapai batas kuota (Rate Limit 429) pada API Key Anda. Silakan tambahkan API Key cadangan baru di menu Pengaturan atau coba lagi beberapa saat kemudian.'
          : (lastError?.message || 'Sistem telah mencoba seluruh model dan API Key yang tersedia namun tidak ada yang berhasil merespons dengan format yang valid.')

        generationError.value = {
          title: summaryTitle,
          message: summaryMessage,
          failedAttempts
        }

        addLog('error', `❌ ${summaryTitle}: ${summaryMessage}`)
        notify(summaryTitle, 'error')
      }
    } catch (error: any) {
      if (!isAborted && !currentAbortController?.signal.aborted) {
        console.error(error)
        addLog('error', `Error tak terduga: ${error?.message || error}`)
        notify('Terjadi kesalahan: ' + (error?.message || 'Error tidak diketahui'), 'error')
      }
    } finally {
      loading.value = false
      if (isAborted) {
        showProgressModal.value = false
        generationError.value = null
      }
      if (timerInterval) {
        clearInterval(timerInterval)
        timerInterval = null
      }
      currentAbortController = null
      if (results.value) {
        localStorage.removeItem('draft_buatsoal')
      }
    }
  }

  const editInSoalManual = (): void => {
    let targetId = currentHistoryId.value
    if (!targetId && results.value && results.value.length > 0) {
      targetId = Date.now()
    }
    if (targetId && results.value && results.value.length > 0) {
      saveToHistory(results.value, targetId)
    }
    if (targetId) {
      router.push({ path: '/direktori/soal-manual', query: { id: targetId, from: 'soal-ai' } })
    } else {
      localStorage.setItem('draft_inputmanual', JSON.stringify({
        config: {
          curriculum: config.value.curriculum,
          examName: config.value.examName,
          examNameCustom: config.value.examNameCustom,
          subject: config.value.subject,
          grade: config.value.grade,
          examDate: '',
          examStartTime: '',
          examEndTime: ''
        },
        questions: []
      }))
      router.push('/direktori/soal-manual')
    }
  }

  const goToKisiKisi = (): void => {
    let targetId = currentHistoryId.value
    if (!targetId && results.value && results.value.length > 0) {
      targetId = Date.now()
      saveToHistory(results.value, targetId)
    }
    if (targetId) {
      router.push({ path: '/direktori/kisi-kisi', query: { id: targetId } })
    } else {
      router.push('/direktori/kisi-kisi')
    }
  }

  return {
    loading,
    loadingMessage,
    showApiKeyModal,
    showProgressModal,
    generationLogs,
    elapsedSeconds,
    currentAttempt,
    generationError,
    results,
    currentHistoryId,
    cancelGeneration,
    closeProgressModal,
    normalizeQuestions,
    saveToHistory,
    loadQuizFromHistory,
    generateQuestions,
    editInSoalManual,
    goToKisiKisi
  }
}
