import { ref, computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { GoogleGenAI } from '@google/genai'
import { useCommonData, loadApiKeys, loadGeminiModels, currentGeminiModels } from './useCommonData'
import { useNotification } from './useNotification'
import { useAuth } from './useAuth'
import type { KisiResultItem } from '../types/kisiKisi'
import type { QuizHistoryItem } from '~/types/quiz'
import { d1Client } from '~/services/d1Client'

/**
 * Mengurai nomor-nomor butir soal dari string menjadi array angka integer.
 * Mampu membaca format: "1", "1, 2, 3", "1 - 3", "1 s/d 3", "1; 2", dsb.
 */
export function parseQuestionNumbers(val: string | number): number[] {
  if (typeof val === 'number') return [val]
  if (!val || typeof val !== 'string') return []

  const numbers: number[] = []
  const chunks = val.split(/[,;&]/)
  for (const chunk of chunks) {
    const trimmed = chunk.trim()
    const rangeMatch = trimmed.match(/^(\d+)\s*(?:-|–|s\/d|sampai)\s*(\d+)$/i)
    if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10)
      const end = parseInt(rangeMatch[2], 10)
      if (!isNaN(start) && !isNaN(end) && start <= end && (end - start) < 100) {
        for (let i = start; i <= end; i++) {
          numbers.push(i)
        }
        continue
      }
    }
    const singleMatch = trimmed.match(/\b\d+\b/g)
    if (singleMatch) {
      for (const s of singleMatch) {
        const n = parseInt(s, 10)
        if (!isNaN(n)) numbers.push(n)
      }
    }
  }
  return numbers
}

/**
 * Memformat kumpulan angka nomor soal menjadi string bersih dan terurut.
 * Contoh: [1, 2, 3] -> "1, 2, 3"
 */
export function formatQuestionNumbers(nums: number[]): string {
  if (nums.length === 0) return ''
  const sorted = [...new Set(nums)].sort((a, b) => a - b)
  return sorted.join(', ')
}

/**
 * Menggabungkan beberapa butir soal ke dalam 1 baris matriks jika materi pokok,
 * level kognitif, dan bentuk soalnya sama.
 */
export function consolidateKisiItems(items: KisiResultItem[]): KisiResultItem[] {
  if (!Array.isArray(items) || items.length === 0) return []

  const consolidated: KisiResultItem[] = []

  for (const rawItem of items) {
    const materi = (rawItem.materi || (rawItem as any).Materi || '').trim()
    let level = String(rawItem.level || (rawItem as any).LevelKognitif || 'L2').toUpperCase().trim()
    if (level.includes('3') || level.includes('HOTS')) level = 'L3'
    else if (level.includes('1') || level.includes('LOTS')) level = 'L1'
    else level = 'L2'

    const bentuk = (rawItem.bentuk || (rawItem as any).BentukSoal || 'PG').trim()
    const indikator = (rawItem.indikator || (rawItem as any).IndikatorSoal || '').trim()
    const rawNoSoal = rawItem.no_soal || (rawItem as any).NomorSoal || ''
    const parsedNums = parseQuestionNumbers(rawNoSoal)
    const jumlah = Number(rawItem.jumlah || (rawItem as any).JumlahSoal || (parsedNums.length > 0 ? parsedNums.length : 1))

    const matKey = materi.toLowerCase()
    const lvlKey = level
    const bentukKey = bentuk.toLowerCase()

    // Cari baris yang sudah ada dengan materi, level, dan bentuk yang sama
    const existingIndex = consolidated.findIndex(c =>
      (c.materi || '').trim().toLowerCase() === matKey &&
      String(c.level || '').toUpperCase().trim() === lvlKey &&
      (c.bentuk || '').trim().toLowerCase() === bentukKey
    )

    if (existingIndex !== -1) {
      const existing = consolidated[existingIndex]
      const existingNums = parseQuestionNumbers(existing.no_soal)
      const combinedNums = [...new Set([...existingNums, ...parsedNums])].sort((a, b) => a - b)

      if (combinedNums.length > 0) {
        existing.no_soal = formatQuestionNumbers(combinedNums)
        existing.jumlah = combinedNums.length
      } else {
        existing.jumlah = (Number(existing.jumlah) || 1) + jumlah
        if (rawNoSoal && !existing.no_soal.includes(String(rawNoSoal))) {
          existing.no_soal = `${existing.no_soal}, ${rawNoSoal}`
        }
      }

      // Gabungkan rumusan indikator jika ada konten/KKO baru yang berbeda
      if (indikator && existing.indikator !== indikator) {
        const lowerExist = existing.indikator.toLowerCase()
        const lowerNew = indikator.toLowerCase()
        if (!lowerExist.includes(lowerNew)) {
          // Bersihkan prefix umum seperti "Disajikan ..., peserta didik dapat " dari indikator tambahan
          const actionOnly = indikator.replace(/^disajikan\s+[^,]+,\s*(?:peserta\s+didik\s+dapat\s+)?/i, '').replace(/\.*$/, '').trim()
          if (actionOnly && !lowerExist.includes(actionOnly.toLowerCase())) {
            const baseIndikator = existing.indikator.replace(/\.*$/, '')
            existing.indikator = `${baseIndikator}, serta ${actionOnly}.`
          }
        }
      }
    } else {
      consolidated.push({
        ...rawItem,
        materi,
        level,
        bentuk,
        indikator,
        no_soal: parsedNums.length > 0 ? formatQuestionNumbers(parsedNums) : String(rawNoSoal || ''),
        jumlah: parsedNums.length > 0 ? parsedNums.length : jumlah
      })
    }
  }

  // Beri nomor urut baris berurutan (1, 2, 3...)
  return consolidated.map((item, idx) => ({
    ...item,
    no: idx + 1
  }))
}

export function useKisiKisi() {
  const route = useRoute()
  const { geminiModels } = useCommonData()
  const { notify } = useNotification()

  const isInitialLoading = ref<boolean>(true)
  const loading = ref<boolean>(false)
  const loadingQuizDetails = ref<boolean>(false)
  const loadingMessage = ref<string>('')
  const showApiKeyModal = ref<boolean>(false)
  const quizHistory = ref<QuizHistoryItem[]>([])
  const selectedQuizIndex = ref<number>(0)
  const results = ref<KisiResultItem[] | null>(null)

  const selectedQuiz = computed<QuizHistoryItem | null>(() => {
    if (selectedQuizIndex.value >= 0 && selectedQuizIndex.value < quizHistory.value.length) {
      return quizHistory.value[selectedQuizIndex.value]
    }
    return null
  })

  const displayExamName = computed<string>(() => {
    if (!selectedQuiz.value) return ''
    const name = selectedQuiz.value.examName
    const custom = selectedQuiz.value.examNameCustom
    if (name === 'Input Manual') {
      return custom || 'Input Manual'
    }
    return name || ''
  })

  /**
   * Memastikan data butir soal (results) pada dokumen quiz terisi penuh.
   * Prioritas:
   * 1. Objek di memori jika sudah punya results
   * 2. localStorage 'quiz_history'
   * 3. Cloudflare D1 via getQuizById(id)
   */
  const ensureQuizDetails = async (quiz: QuizHistoryItem): Promise<QuizHistoryItem> => {
    if (!quiz) return quiz

    // Ambil detail lengkap jika results belum ada ATAU nama guru pembuat (creator_name) belum ada
    const needsResults = !Array.isArray(quiz.results) || quiz.results.length === 0
    const needsCreator = !quiz.creator_name && !(quiz as any).creatorName

    if (!needsResults && !needsCreator) {
      return quiz
    }

    loadingQuizDetails.value = true
    try {
      const quizIdStr = quiz.id?.toString()

      // 1. Cek di localStorage (cepat & mempertahankan format pembuatan awal)
      if (typeof localStorage !== 'undefined') {
        try {
          const localQuizzes: QuizHistoryItem[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
          const match = localQuizzes.find(q => q.id?.toString() === quizIdStr)
          if (match) {
            if (needsResults && Array.isArray(match.results) && match.results.length > 0) {
              quiz.results = match.results
            }
            if (match.topics && (!quiz.topics || quiz.topics.length === 0)) quiz.topics = match.topics
            if (match.gradePercentages && !quiz.gradePercentages) quiz.gradePercentages = match.gradePercentages
            if ((match.creator_name || (match as any).creatorName) && !quiz.creator_name) {
              quiz.creator_name = match.creator_name || (match as any).creatorName
            }
            if ((match.creator_username || (match as any).creatorUsername) && !quiz.creator_username) {
              quiz.creator_username = match.creator_username || (match as any).creatorUsername
            }
            if ((match.user_id || (match as any).userId) && !quiz.user_id) {
              quiz.user_id = match.user_id || (match as any).userId
            }
            if (!needsResults && quiz.creator_name) return quiz
          }
        } catch (localErr) {
          console.warn('Gagal membaca quiz dari localStorage:', localErr)
        }
      }

      // 2. Ambil detail lengkap dari Cloudflare D1 (GET /api/db/quizzes/:id)
      try {
        const d1Quiz = await d1Client.getQuizById(quiz.id)
        if (d1Quiz) {
          if (Array.isArray(d1Quiz.results) && d1Quiz.results.length > 0) {
            quiz.results = d1Quiz.results
          }
          if (d1Quiz.topics && (!quiz.topics || quiz.topics.length === 0)) quiz.topics = d1Quiz.topics
          if (d1Quiz.grade_percentages || d1Quiz.gradePercentages) {
            quiz.gradePercentages = d1Quiz.grade_percentages || d1Quiz.gradePercentages
          }
          if (d1Quiz.creator_name) quiz.creator_name = d1Quiz.creator_name
          if (d1Quiz.creator_username) quiz.creator_username = d1Quiz.creator_username
          if (d1Quiz.user_id) quiz.user_id = d1Quiz.user_id
          return quiz
        }
      } catch (d1Err) {
        console.warn('Gagal membaca quiz lengkap dari D1:', d1Err)
      }
    } finally {
      loadingQuizDetails.value = false
    }

    return quiz
  }

  /**
   * Mencari data kisi-kisi tersimpan yang berelasi dengan quiz ini.
   */
  const findSavedKisi = (quiz: QuizHistoryItem): { results: KisiResultItem[], date?: string } | null => {
    if (!quiz) return null

    // 1. Cek langsung di objek quiz
    if (quiz.kisiKisi && Array.isArray(quiz.kisiKisi.results) && quiz.kisiKisi.results.length > 0) {
      if ((quiz.kisiKisi.creator_name || (quiz.kisiKisi as any).creatorName) && !quiz.creator_name) {
        quiz.creator_name = quiz.kisiKisi.creator_name || (quiz.kisiKisi as any).creatorName
      }
      return {
        results: consolidateKisiItems(quiz.kisiKisi.results),
        date: quiz.kisiKisi.date
      }
    }

    // 2. Cek di kisi_history (localStorage)
    try {
      if (typeof localStorage !== 'undefined') {
        const kisiHist: any[] = JSON.parse(localStorage.getItem('kisi_history') || '[]')
        const qId = quiz.id?.toString()
        const match = kisiHist.find(k =>
          (k.quizId && k.quizId.toString() === qId) ||
          (k.quiz_id && k.quiz_id.toString() === qId) ||
          (k.id && k.id.toString() === qId) ||
          (k.subject === quiz.subject && k.grade === quiz.grade && (k.examName === quiz.examName || !k.examName || quiz.examName === 'Input Manual'))
        )

        if (match && Array.isArray(match.results) && match.results.length > 0) {
          const consolidated = consolidateKisiItems(match.results)
          quiz.kisiKisi = {
            results: consolidated,
            date: match.date || match.created_at || new Date().toISOString(),
            totalSoal: match.total_soal ?? match.count ?? consolidated.reduce((acc, c) => acc + (Number(c.jumlah) || 1), 0),
            creator_name: match.creator_name || match.creatorName,
            creator_username: match.creator_username || match.creatorUsername,
            user_id: match.user_id || match.userId
          }

          if ((match.creator_name || match.creatorName) && !quiz.creator_name) {
            quiz.creator_name = match.creator_name || match.creatorName
          }
          if ((match.creator_username || match.creatorUsername) && !quiz.creator_username) {
            quiz.creator_username = match.creator_username || match.creatorUsername
          }
          if ((match.user_id || match.userId) && !quiz.user_id) {
            quiz.user_id = match.user_id || match.userId
          }

          // Sinkronkan ke quiz_history di localStorage
          const allQuizzes: QuizHistoryItem[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
          const qIdx = allQuizzes.findIndex(q => q.id.toString() === qId)
          if (qIdx !== -1) {
            allQuizzes[qIdx].kisiKisi = quiz.kisiKisi
            if (quiz.creator_name) allQuizzes[qIdx].creator_name = quiz.creator_name
            localStorage.setItem('quiz_history', JSON.stringify(allQuizzes))
          }
          return {
            results: consolidated,
            date: match.date || match.created_at
          }
        }
      }
    } catch (e) {
      console.error('Failed to find saved kisi from history:', e)
    }

    return null
  }

  const handleSelectQuiz = async (index: number): Promise<void> => {
    if (index < 0 || index >= quizHistory.value.length) return
    selectedQuizIndex.value = index
    const quiz = quizHistory.value[index]
    if (!quiz) return

    // 1. Cek apakah sudah ada kisi-kisi tersimpan
    const saved = findSavedKisi(quiz)
    if (saved) {
      results.value = consolidateKisiItems(saved.results)
    } else {
      results.value = null
      // Coba cari dari Cloudflare D1 jika belum ketemu
      try {
        const d1KisiList = await d1Client.getKisiKisi(quiz.id)
        if (Array.isArray(d1KisiList) && d1KisiList.length > 0 && Array.isArray(d1KisiList[0].results) && d1KisiList[0].results.length > 0) {
          const firstKisi = d1KisiList[0]
          const consolidated = consolidateKisiItems(firstKisi.results)
          quiz.kisiKisi = {
            results: consolidated,
            date: firstKisi.created_at || new Date().toISOString(),
            totalSoal: firstKisi.total_soal || consolidated.reduce((acc, c) => acc + (Number(c.jumlah) || 1), 0),
            creator_name: firstKisi.creator_name,
            creator_username: firstKisi.creator_username,
            user_id: firstKisi.user_id
          }
          if (firstKisi.creator_name && !quiz.creator_name) {
            quiz.creator_name = firstKisi.creator_name
          }
          if (firstKisi.creator_username && !quiz.creator_username) {
            quiz.creator_username = firstKisi.creator_username
          }
          if (firstKisi.user_id && !quiz.user_id) {
            quiz.user_id = firstKisi.user_id
          }
          results.value = consolidated
        }
      } catch (e) {
        console.warn('Gagal cek kisi-kisi dari D1:', e)
      }
    }

    // 2. Pastikan butir soal dan info creator terisi penuh di background
    await ensureQuizDetails(quiz)
  }

  const loadFromQuiz = async (quizId: string | number): Promise<void> => {
    const qIdStr = quizId?.toString()
    let qIdx = quizHistory.value.findIndex(q => q.id?.toString() === qIdStr)

    // Jika belum ada di quizHistory, cari di localStorage atau fetch langsung dari D1
    if (qIdx === -1) {
      let foundQuiz: any = null

      if (typeof localStorage !== 'undefined') {
        try {
          const localQuizzes: QuizHistoryItem[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
          foundQuiz = localQuizzes.find(q => q.id?.toString() === qIdStr)
        } catch {}
      }

      if (!foundQuiz) {
        try {
          const d1Quiz = await d1Client.getQuizById(quizId)
          if (d1Quiz) {
            foundQuiz = {
              ...d1Quiz,
              examName: d1Quiz.exam_name || d1Quiz.examName,
              examNameCustom: d1Quiz.exam_name_custom || d1Quiz.examNameCustom,
              examDate: d1Quiz.exam_date || d1Quiz.examDate,
              date: d1Quiz.created_at || d1Quiz.date || new Date().toISOString(),
              count: d1Quiz.total_count ?? d1Quiz.count ?? (d1Quiz.results ? d1Quiz.results.length : 0),
              results: d1Quiz.results || [],
              creator_name: d1Quiz.creator_name,
              creator_username: d1Quiz.creator_username,
              user_id: d1Quiz.user_id
            }
          }
        } catch (e) {
          console.warn('Gagal mengambil quiz dari D1 di loadFromQuiz:', e)
        }
      } else if (!foundQuiz.creator_name && !foundQuiz.creatorName) {
        // Jika ditemukan di local tapi belum ada creator_name, lengkapi dari D1
        try {
          const d1Quiz = await d1Client.getQuizById(quizId)
          if (d1Quiz?.creator_name) {
            foundQuiz.creator_name = d1Quiz.creator_name
            foundQuiz.creator_username = d1Quiz.creator_username
            foundQuiz.user_id = d1Quiz.user_id
          }
        } catch {}
      }

      if (foundQuiz) {
        quizHistory.value.unshift(foundQuiz)
        qIdx = 0
      }
    } else {
      // Jika sudah ada di history tapi creator_name belum terisi, coba ambil dari D1
      const existingQuiz = quizHistory.value[qIdx]
      if (existingQuiz && !existingQuiz.creator_name && !existingQuiz.creatorName) {
        try {
          const d1Quiz = await d1Client.getQuizById(quizId)
          if (d1Quiz?.creator_name) {
            existingQuiz.creator_name = d1Quiz.creator_name
            existingQuiz.creator_username = d1Quiz.creator_username
            existingQuiz.user_id = d1Quiz.user_id
          }
        } catch {}
      }
    }

    if (qIdx !== -1) {
      await handleSelectQuiz(qIdx)
    }
  }

  watch(() => [route.query.quizId, route.query.id, route.query.soalId], async ([newQuizId, newId, newSoalId]) => {
    const target = (newQuizId || newId || newSoalId) as string | undefined
    if (target && !isInitialLoading.value) {
      await loadFromQuiz(target)
    }
  })

  /**
   * Menyimpan hasil kisi-kisi ke memori, localStorage, dan Cloudflare D1.
   * PENTING: ID kisi-kisi disamakan persis dengan ID Soal (selectedQuiz.id)
   * agar URL kisi-kisi?id=XXX dan soal?id=XXX konsisten satu kesatuan.
   */
  const saveToHistory = (data: KisiResultItem[]): void => {
    if (!selectedQuiz.value) return
    try {
      const { user } = useAuth()
      const consolidatedData = consolidateKisiItems(data)
      const quizIdStr = selectedQuiz.value.id.toString()
      const totalSoal = consolidatedData.reduce((acc, item) => acc + (parseInt(String(item.jumlah || item.JumlahSoal || 1)) || 1), 0)
      const nowIso = new Date().toISOString()

      const creatorName = selectedQuiz.value.creator_name || (selectedQuiz.value as any).creatorName || (user.value?.role !== 'admin' ? (user.value?.display_name || user.value?.name || user.value?.username) : '') || ''
      const creatorUsername = selectedQuiz.value.creator_username || (selectedQuiz.value as any).creatorUsername || (user.value?.role !== 'admin' ? user.value?.username : '') || ''
      const userId = selectedQuiz.value.user_id || (selectedQuiz.value as any).userId || (user.value?.role !== 'admin' ? user.value?.id : undefined)

      // 1. Simpan ke quiz_history
      selectedQuiz.value.kisiKisi = {
        results: consolidatedData,
        date: nowIso,
        totalSoal,
        creator_name: creatorName,
        creator_username: creatorUsername,
        user_id: userId
      }

      if (creatorName && !selectedQuiz.value.creator_name) {
        selectedQuiz.value.creator_name = creatorName
      }

      const allQuizzes: QuizHistoryItem[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
      const qIdx = allQuizzes.findIndex(q => q.id.toString() === quizIdStr)
      if (qIdx !== -1) {
        allQuizzes[qIdx].kisiKisi = selectedQuiz.value.kisiKisi
        if (creatorName && !allQuizzes[qIdx].creator_name) allQuizzes[qIdx].creator_name = creatorName
        localStorage.setItem('quiz_history', JSON.stringify(allQuizzes))
      }

      // 2. Simpan ke kisi_history dengan ID yang SAMA PERSIS dengan ID Soal/Quiz
      const history: any[] = JSON.parse(localStorage.getItem('kisi_history') || '[]')
      const newEntry = {
        id: quizIdStr, // <=== ID KISI-KISI SAMA DENGAN ID SOAL!
        quizId: quizIdStr,
        quiz_id: quizIdStr,
        user_id: userId,
        userId: userId,
        creator_name: creatorName,
        creatorName: creatorName,
        creator_username: creatorUsername,
        creatorUsername: creatorUsername,
        date: nowIso,
        subject: selectedQuiz.value.subject,
        grade: selectedQuiz.value.grade,
        curriculum: selectedQuiz.value.curriculum || 'Kurikulum Merdeka',
        examName: selectedQuiz.value.examName,
        examNameCustom: selectedQuiz.value.examNameCustom,
        results: consolidatedData,
        count: totalSoal,
        total_soal: totalSoal,
        type: 'Kisi-kisi'
      }

      const updatedHistory = [
        newEntry,
        ...history.filter(h => h.id?.toString() !== quizIdStr && h.quizId?.toString() !== quizIdStr)
      ].slice(0, 30)
      localStorage.setItem('kisi_history', JSON.stringify(updatedHistory))

      // 3. Simpan langsung ke Cloudflare D1
      d1Client.saveKisiKisi(newEntry).catch((err) => {
        console.warn('Gagal menyimpan kisi-kisi ke Cloudflare D1:', err)
      })
    } catch (e) {
      console.error('Failed to save history:', e)
    }
  }

  const generateKisiKisi = async (): Promise<void> => {
    if (!selectedQuiz.value) {
      notify('Pilih data soal terlebih dahulu.', 'warning')
      return
    }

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

    loading.value = true
    loadingMessage.value = 'Mempersiapkan analisis butir soal...'
    results.value = null

    try {
      // Pastikan butir soal terisi penuh sebelum dianalisis oleh AI
      if (!selectedQuiz.value.results || selectedQuiz.value.results.length === 0) {
        await ensureQuizDetails(selectedQuiz.value)
      }

      if (!selectedQuiz.value.results || selectedQuiz.value.results.length === 0) {
        throw new Error('Dokumen soal ini belum memiliki butir soal yang dapat dianalisis.')
      }

      // Sanitasi data butir soal agar tidak membebani kuota token Gemini (Free Tier limit: 250k token/menit).
      // Sertakan level kognitif dan materi yang sudah dibuat saat generate soal-ai.
      const compactQuestions = selectedQuiz.value.results.map((q: any, idx: number) => {
        const text = q.pertanyaan || q.soal || q.question || ''
        let lvl = String(q.level || q.level_kognitif || q.levelKognitif || '').toUpperCase().trim()
        if (!lvl) {
          const ratio = (idx + 1) / selectedQuiz.value.results.length
          lvl = ratio <= 0.3 ? 'L1' : ratio <= 0.8 ? 'L2' : 'L3'
        } else if (lvl.includes('3') || lvl.includes('HOTS')) {
          lvl = 'L3'
        } else if (lvl.includes('1') || lvl.includes('LOTS')) {
          lvl = 'L1'
        } else {
          lvl = 'L2'
        }

        return {
          no: q.no ?? (idx + 1),
          tipe: q.tipe || (q.pilihan || q.opsi ? 'PG' : (q.jawaban_singkat ? 'Isian' : 'Uraian')),
          level: lvl, // Level kognitif baku yang sudah ditentukan di soal
          materi: (q.materi || q.topik || '').trim(),
          pertanyaan: typeof text === 'string'
            ? text.replace(/\[Sisipkan gambar:.*?\]/gi, '').replace(/\s+/g, ' ').trim()
            : String(text)
        }
      })

      const gradeRaw = String(selectedQuiz.value.grade || '').trim()
      const gradeNum = parseInt(gradeRaw, 10) || 4
      const faseLabel = gradeNum <= 2 ? 'Fase A' : gradeNum <= 4 ? 'Fase B' : 'Fase C'
      const curriculum = selectedQuiz.value.curriculum || 'Kurikulum Merdeka'

      // Ambil acuan topik/lingkup materi jika ada
      const topicsArr = Array.isArray(selectedQuiz.value.topics)
        ? selectedQuiz.value.topics.map((t: any) => typeof t === 'string' ? t : (t.text || '')).filter(Boolean)
        : (selectedQuiz.value.topics ? [String(selectedQuiz.value.topics)] : [])
      const topicsContext = topicsArr.length > 0 ? `\nLingkup Materi Pokok: ${topicsArr.join(', ')}` : ''

      const prompt = `Buatkan kisi-kisi (matriks spesifikasi asesmen) standar ${curriculum} yang TERSTRUKTUR, RAPI, DAN PROFESIONAL berdasarkan daftar butir soal berikut:
Mata Pelajaran: ${selectedQuiz.value.subject || '-'}
Jenjang: MI (Madrasah Ibtida'iyah) Kelas ${selectedQuiz.value.grade || '-'} (${faseLabel})
Kurikulum: ${curriculum}${topicsContext}
Daftar Butir Soal Nyata yang Dianalisis (${compactQuestions.length} butir):
${JSON.stringify(compactQuestions, null, 2)}

ATURAN WAJIB PENYUSUNAN MATRIKS KISI-KISI:
1. PENGELOMPOKAN & PENGGABUNGAN BARIS (MERGE) JIKA MATERI DAN LEVEL SAMA (MUTLAK WAJIB):
   - KELOMPOKKAN SEMUA BUTIR SOAL YANG BERASAL DARI 1 MATERI POKOK YANG SAMA SECARA KONTIGU.
   - PENTING: Semua butir soal yang memiliki Materi Pokok yang sama DAN Level Kognitif yang sama (misalnya sama-sama L1 atau sama-sama L2) pada bentuk soal yang sama WAJIB DIGABUNG KE DALAM 1 BARIS MATRIKS!
   - JANGAN MEMBUAT baris terpisah untuk butir-butir soal yang materi pokok dan level kognitifnya sama!
   - Contoh nyata:
     Jika pada butir soal di atas nomor 1, 2, dan 3 sama-sama menguji materi "Bagian Tubuh Tumbuhan" dengan level "L1" (PG), MAKA JADIKAN HANYA 1 BARIS MATRIKS:
     {
       "no": 1,
       "materi": "Bagian Tubuh Tumbuhan",
       "indikator": "Disajikan teks stimulus/wacana kontekstual, peserta didik dapat mengidentifikasi bagian-bagian tubuh tumbuhan serta menyebutkan fungsinya masing-masing",
       "level": "L1",
       "bentuk": "PG",
       "no_soal": "1, 2, 3",
       "jumlah": 3
     }
   - Rumuskan SATU kalimat indikator capaian terpadu yang representatif merangkum seluruh butir soal yang digabungkan tersebut.
   - Baris berikutnya HANYA dibuat ketika level kognitif berganti (misalnya beralih dari L1 ke L2 pada materi yang sama), atau ketika materi pokok berganti, atau ketika bentuk soal berganti (misalnya dari PG ke Isian).

2. PENETAPAN LEVEL KOGNITIF (IKUTI DATA BUTIR SOAL):
   - Setiap butir soal pada data di atas SUDAH memiliki nilai field "level" ("L1", "L2", atau "L3") yang dibuat saat penyusunan soal.
   - Anda TIDAK PERLU menentukan ulang level kognitif! WAJIB GUNAKAN nilai field "level" yang sudah ada pada masing-masing butir soal tersebut.
   - Jangan mengubah level kognitif yang sudah tertera pada butir soal!

3. PERUMUSAN INDIKATOR SOAL:
   - Gunakan rumusan indikator operasional baku: "Disajikan [stimulus/konteks], peserta didik dapat [kata kerja operasional KKO]..."
   - Sesuaikan KKO dengan tingkat level kognitifnya:
     * L1: Pengetahuan & Pemahaman (mengidentifikasi, menyebutkan, menjelaskan konsep dasar).
     * L2: Aplikasi & Penerapan (menentukan, menghitung, menerapkan konsep pada situasi nyata).
     * L3: Penalaran & Analisis / HOTS (menganalisis, membandingkan, memecahkan masalah kontekstual, menyimpulkan).

4. STRUKTUR SETIAP BARIS MATRIKS:
   - no: nomor urut baris (1, 2, 3, ...) secara berurutan
   - materi: nama materi pokok (terkelompok rapi per materi pokok)
   - indikator: rumusan indikator capaian asesmen
   - level: level kognitif ("L1", "L2", atau "L3" sesuai field level pada butir soal)
   - bentuk: bentuk soal ("PG", "Isian", atau "Uraian")
   - no_soal: daftar nomor butir soal (contoh: "1, 2, 3" atau "4, 5")
   - jumlah: total butir soal yang diwakili baris tersebut

Format output WAJIB HANYA berupa JSON Array objek tanpa markdown code block:
[
  { "no": 1, "materi": "...", "indikator": "Disajikan ..., peserta didik dapat ...", "level": "L1", "bentuk": "PG", "no_soal": "1, 2, 3", "jumlah": 3 }
]`

      let success = false
      let lastError: any = null

      // Rolling per API Key jika limit atau error
      for (let kIdx = 0; kIdx < keys.length; kIdx++) {
        if (success) break
        const currentKey = keys[kIdx]
        const keyIndicator = keys.length > 1 ? ` (Key #${kIdx + 1})` : ''
        const genAI = new GoogleGenAI({ apiKey: currentKey })

        for (const modelInfo of activeModels) {
          if (success) break

          try {
            console.log(`Mencoba model ${modelInfo.label} (${modelInfo.value})${keyIndicator}...`)
            loadingMessage.value = `Menganalisis butir soal dengan ${modelInfo.label}${keyIndicator}...`
            const response = await genAI.models.generateContent({
              model: modelInfo.value,
              contents: prompt,
              config: {
                responseMimeType: "application/json",
                maxOutputTokens: 8192,
                temperature: 0.2 // Nilai rendah untuk presisi analisis faktual
              }
            })
            const text = response.text || ''

            const jsonMatch = text.match(/\[[\s\S]*\]/)
            if (jsonMatch) {
              const rawParsed: KisiResultItem[] = JSON.parse(jsonMatch[0])
              
              // Rapikan, konsolidasi jika materi dan level sama, dan standarisasi field
              const consolidated = consolidateKisiItems(rawParsed)

              results.value = consolidated
              saveToHistory(consolidated)
              notify('Kisi-kisi berhasil disusun dari butir soal!', 'success')
              success = true
              break
            } else {
              throw new Error(`Gagal memproses format response AI dari ${modelInfo.label}.`)
            }
          } catch (error: any) {
            console.warn(`Gagal menggunakan model ${modelInfo.label}${keyIndicator}:`, error)
            lastError = error

            const errorMsg = error?.message || String(error)
            const isRateLimit = errorMsg.includes('429') || errorMsg.includes('RESOURCE_EXHAUSTED') || errorMsg.includes('quota')
            if (isRateLimit) {
              await new Promise(resolve => setTimeout(resolve, 1500))
            }
          }
        }
      }

      if (!success) {
        const errorMsg = lastError?.message || String(lastError)
        if (errorMsg.includes('429') || errorMsg.includes('RESOURCE_EXHAUSTED') || errorMsg.includes('quota')) {
          throw new Error('Batas kuota Gemini (Rate Limit 429) tercapai di semua API Key. Tambahkan API Key cadangan di Pengaturan atau tunggu sebentar.')
        }
        throw lastError || new Error('Semua model Gemini dan API Key gagal memproses permintaan. Silakan coba lagi nanti.')
      }
    } catch (error: any) {
      console.error(error)
      notify(error?.message || 'Error tidak diketahui', 'error')
    } finally {
      loading.value = false
    }
  }

  onMounted(async () => {
    isInitialLoading.value = true
    try {
      // 1. Ambil data dari D1
      const [d1Quizzes, kisiHist] = await Promise.all([
        d1Client.getQuizzes().catch(() => []),
        d1Client.getKisiKisi().catch(() => [])
      ])

      const parsedD1Quizzes: QuizHistoryItem[] = (d1Quizzes || []).map((q: any) => ({
        ...q,
        examName: q.exam_name || q.examName,
        examNameCustom: q.exam_name_custom || q.examNameCustom,
        examDate: q.exam_date || q.examDate,
        date: q.created_at || q.date || new Date().toISOString(),
        count: q.total_count ?? q.count ?? (q.results ? q.results.length : 0),
        results: q.results || [],
        creator_name: q.creator_name || q.creatorName,
        creator_username: q.creator_username || q.creatorUsername,
        user_id: q.user_id || q.userId
      }))

      // 2. Ambil quiz dari localStorage untuk melengkapi data butir soal dan item offline/baru
      let localQuizzes: QuizHistoryItem[] = []
      if (typeof localStorage !== 'undefined') {
        try {
          localQuizzes = JSON.parse(localStorage.getItem('quiz_history') || '[]')
        } catch {}
      }

      // Gabungkan map: D1 + localStorage (mempertahankan results lengkap dari local)
      const mergedMap = new Map<string, QuizHistoryItem>()

      localQuizzes.forEach(q => {
        if (q && q.id) mergedMap.set(q.id.toString(), q)
      })

      parsedD1Quizzes.forEach(q => {
        const idStr = q.id.toString()
        const existing = mergedMap.get(idStr)
        if (existing) {
          mergedMap.set(idStr, {
            ...existing,
            ...q,
            // Prioritaskan results yang sudah ada isi butir soalnya
            results: (existing.results && existing.results.length > 0) ? existing.results : (q.results || []),
            creator_name: q.creator_name || existing.creator_name || (existing as any).creatorName,
            creator_username: q.creator_username || existing.creator_username || (existing as any).creatorUsername,
            user_id: q.user_id || existing.user_id || (existing as any).userId
          })
        } else {
          mergedMap.set(idStr, q)
        }
      })

      quizHistory.value = Array.from(mergedMap.values())

      // 3. Hubungkan kisi-kisi dengan quiz
      if (Array.isArray(kisiHist)) {
        quizHistory.value.forEach(quiz => {
          const qIdStr = quiz.id?.toString()
          const match = kisiHist.find(k =>
            (k.quiz_id && k.quiz_id.toString() === qIdStr) ||
            (k.quizId && k.quizId.toString() === qIdStr) ||
            (k.id && k.id.toString() === qIdStr)
          )
          if (match && Array.isArray(match.results) && match.results.length > 0) {
            quiz.kisiKisi = {
              results: match.results,
              date: match.created_at || match.date || new Date().toISOString(),
              totalSoal: match.total_soal ?? match.count ?? match.results.length,
              creator_name: match.creator_name || (match as any).creatorName,
              creator_username: match.creator_username || (match as any).creatorUsername,
              user_id: match.user_id || (match as any).userId
            }
            if ((match.creator_name || (match as any).creatorName) && !quiz.creator_name) {
              quiz.creator_name = match.creator_name || (match as any).creatorName
            }
            if ((match.creator_username || (match as any).creatorUsername) && !quiz.creator_username) {
              quiz.creator_username = match.creator_username || (match as any).creatorUsername
            }
            if ((match.user_id || (match as any).userId) && !quiz.user_id) {
              quiz.user_id = match.user_id || (match as any).userId
            }
          }
        })
      }
    } catch (err) {
      console.warn('Gagal membaca data quiz di useKisiKisi:', err)
      if (typeof localStorage !== 'undefined') {
        try {
          quizHistory.value = JSON.parse(localStorage.getItem('quiz_history') || '[]')
        } catch {}
      }
    }

    // 4. Periksa parameter query URL (quizId, id, soalId)
    const targetId = (route.query.quizId || route.query.id || route.query.soalId) as string | undefined
    if (targetId) {
      await loadFromQuiz(targetId)
    }

    isInitialLoading.value = false
  })

  return {
    isInitialLoading,
    loading,
    loadingQuizDetails,
    loadingMessage,
    showApiKeyModal,
    quizHistory,
    selectedQuizIndex,
    selectedQuiz,
    displayExamName,
    results,
    handleSelectQuiz,
    loadFromQuiz,
    generateKisiKisi
  }
}
