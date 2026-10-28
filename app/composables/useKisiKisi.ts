import { ref, computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { GoogleGenAI } from '@google/genai'
import { useCommonData, loadApiKeys, loadApiKey } from './useCommonData'
import { useNotification } from './useNotification'
import type { KisiResultItem } from '../types/kisiKisi'
import type { QuizHistoryItem } from '~/types/quiz'
import { d1Client } from '~/services/d1Client'

export function useKisiKisi() {
  const route = useRoute()
  const { geminiModels } = useCommonData()
  const { notify } = useNotification()

  const loading = ref<boolean>(false)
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

  const findSavedKisi = (quiz: QuizHistoryItem): { results: KisiResultItem[], date?: string } | null => {
    if (!quiz) return null

    // 1. Cek langsung di objek quiz
    if (quiz.kisiKisi && Array.isArray(quiz.kisiKisi.results) && quiz.kisiKisi.results.length > 0) {
      return {
        results: quiz.kisiKisi.results,
        date: quiz.kisiKisi.date
      }
    }

    // 2. Cek di kisi_history (fallback)
    try {
      const kisiHist: any[] = JSON.parse(localStorage.getItem('kisi_history') || '[]')
      const match = kisiHist.find(k =>
        (k.quizId && k.quizId.toString() === quiz.id.toString()) ||
        (k.id && k.id.toString() === quiz.id.toString()) ||
        (k.subject === quiz.subject && k.grade === quiz.grade && (k.examName === quiz.examName || !k.examName || quiz.examName === 'Input Manual'))
      )

      if (match && Array.isArray(match.results) && match.results.length > 0) {
        quiz.kisiKisi = {
          results: match.results,
          date: match.date || new Date().toISOString(),
          totalSoal: match.count || match.results.length
        }
        const allQuizzes: QuizHistoryItem[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
        const qIdx = allQuizzes.findIndex(q => q.id.toString() === quiz.id.toString())
        if (qIdx !== -1) {
          allQuizzes[qIdx].kisiKisi = quiz.kisiKisi
          localStorage.setItem('quiz_history', JSON.stringify(allQuizzes))
        }
        return {
          results: match.results,
          date: match.date
        }
      }
    } catch (e) {
      console.error('Failed to find saved kisi from history:', e)
    }

    return null
  }

  const handleSelectQuiz = (index: number): void => {
    if (index < 0 || index >= quizHistory.value.length) return
    selectedQuizIndex.value = index
    const quiz = quizHistory.value[index]
    if (quiz) {
      const saved = findSavedKisi(quiz)
      if (saved) {
        results.value = saved.results
      } else {
        results.value = null
      }
    }
  }

  const loadFromQuiz = (quizId: string | number): void => {
    const qIdx = quizHistory.value.findIndex(q => q.id.toString() === quizId.toString())
    if (qIdx !== -1) {
      handleSelectQuiz(qIdx)
    }
  }

  watch(() => [route.query.quizId, route.query.id, route.query.soalId], ([newQuizId, newId, newSoalId]) => {
    const target = (newQuizId || newId || newSoalId) as string | undefined
    if (target && quizHistory.value.length > 0) {
      loadFromQuiz(target)
    }
  })

  const saveToHistory = (data: KisiResultItem[]): void => {
    if (!selectedQuiz.value) return
    try {
      const totalSoal = data.reduce((acc, item) => acc + (parseInt(String(item.jumlah || item.JumlahSoal || 1)) || 1), 0)
      const nowIso = new Date().toISOString()

      // 1. Simpan ke quiz_history
      selectedQuiz.value.kisiKisi = {
        results: data,
        date: nowIso,
        totalSoal
      }

      const allQuizzes: QuizHistoryItem[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
      const qIdx = allQuizzes.findIndex(q => q.id.toString() === selectedQuiz.value!.id.toString())
      if (qIdx !== -1) {
        allQuizzes[qIdx].kisiKisi = selectedQuiz.value.kisiKisi
        localStorage.setItem('quiz_history', JSON.stringify(allQuizzes))
      }

      // 2. Simpan ke kisi_history
      const history: any[] = JSON.parse(localStorage.getItem('kisi_history') || '[]')
      const newEntry = {
        id: Date.now(),
        quizId: selectedQuiz.value.id,
        date: nowIso,
        subject: selectedQuiz.value.subject,
        grade: selectedQuiz.value.grade,
        curriculum: selectedQuiz.value.curriculum || 'Kurikulum Merdeka',
        examName: selectedQuiz.value.examName,
        examNameCustom: selectedQuiz.value.examNameCustom,
        results: data,
        count: totalSoal,
        type: 'Kisi-kisi'
      }

      const updatedHistory = [newEntry, ...history.filter(h => h.quizId?.toString() !== selectedQuiz.value!.id.toString())].slice(0, 15)
      localStorage.setItem('kisi_history', JSON.stringify(updatedHistory))

      // Simpan langsung ke Cloudflare D1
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

    loading.value = true
    loadingMessage.value = 'Mempersiapkan analisis soal...'
    results.value = null

    try {
      // Sanitasi data butir soal agar tidak membebani kuota token Gemini (Free Tier limit: 250k token/menit).
      // Hapus data Base64 gambar, opsi jawaban, penjelasan panjang, dan metadata yang tidak diperlukan.
      const compactQuestions = (selectedQuiz.value.results || []).map((q: any) => ({
        no: q.no,
        tipe: q.tipe || (q.pilihan ? 'PG' : (q.jawaban_singkat ? 'Isian' : 'Uraian')),
        pertanyaan: typeof q.pertanyaan === 'string'
          ? q.pertanyaan.replace(/\[Sisipkan gambar:.*?\]/gi, '').replace(/\s+/g, ' ').trim()
          : q.pertanyaan
      }))

      const prompt = `Buatkan kisi-kisi (specification grid) yang TERSTRUKTUR DAN UMUM berdasarkan daftar butir soal berikut:
Mata Pelajaran: ${selectedQuiz.value.subject || '-'}
Kelas: ${selectedQuiz.value.grade || '-'}
Daftar Soal:
${JSON.stringify(compactQuestions)}

PENTING:
1. JANGAN buat 1 baris per soal. 
2. Kelompokkan soal yang memiliki Materi Pokok, Indikator, dan Level Kognitif yang SAMA ke dalam satu baris.
3. Untuk setiap baris, tentukan:
  - no: nomor urut baris (1, 2, 3, ...)
  - materi: materi pokok bahasan
  - indikator: indikator pencapaian kompetensi yang diukur
  - level: level kognitif ("L1", "L2", atau "L3")
  - bentuk: bentuk soal ("PG", "Isian", atau "Uraian")
  - no_soal: daftar nomor soal dalam kelompok ini (contoh: "1, 2, 5" atau "10-12")
  - jumlah: total soal dalam kelompok tersebut
4. HANYA sertakan teks berbahasa Arab jika memang relevan dengan daftar soal yang diberikan (mapel PAI/Bahasa Arab). Jika ada teks Arab, WAJIB menyertakan harakat/syakal lengkap dan benar.

Format output WAJIB HANYA berupa JSON Array objek:
[
  { "no": 1, "materi": "...", "indikator": "...", "level": "L1", "bentuk": "PG", "no_soal": "1, 2", "jumlah": 2 }
]`

      let success = false
      let lastError: any = null

      // Rolling per API Key jika limit atau error
      for (let kIdx = 0; kIdx < keys.length; kIdx++) {
        if (success) break
        const currentKey = keys[kIdx]
        const keyIndicator = keys.length > 1 ? ` (Key #${kIdx + 1})` : ''
        const genAI = new GoogleGenAI({ apiKey: currentKey })

        for (const modelInfo of geminiModels) {
          if (success) break

          try {
            console.log(`Mencoba model ${modelInfo.label} (${modelInfo.value})${keyIndicator}...`)
            loadingMessage.value = `Menyusun kisi-kisi dengan ${modelInfo.label}${keyIndicator}...`
            const response = await genAI.models.generateContent({
              model: modelInfo.value,
              contents: prompt,
              config: {
                responseMimeType: "application/json",
                maxOutputTokens: 8192,
                temperature: 0.3
              }
            })
            const text = response.text || ''

            const jsonMatch = text.match(/\[[\s\S]*\]/)
            if (jsonMatch) {
              const parsedResults: KisiResultItem[] = JSON.parse(jsonMatch[0])
              results.value = parsedResults
              saveToHistory(parsedResults)
              notify('Kisi-kisi berhasil dibuat dengan AI!', 'success')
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
              // Beri jeda singkat sebelum mencoba fallback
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
    try {
      const [quizzes, kisiHist] = await Promise.all([
        d1Client.getQuizzes(),
        d1Client.getKisiKisi()
      ])

      const parsedQuizzes: QuizHistoryItem[] = (quizzes || []).map((q: any) => ({
        ...q,
        examName: q.exam_name || q.examName,
        examNameCustom: q.exam_name_custom || q.examNameCustom,
        examDate: q.exam_date || q.examDate,
        date: q.created_at || q.date || new Date().toISOString(),
        count: q.total_count ?? q.count ?? (q.results ? q.results.length : 0),
        results: q.results || []
      }))

      quizHistory.value = parsedQuizzes

      // Hubungkan kisi-kisi dengan quiz
      if (Array.isArray(kisiHist)) {
        quizHistory.value.forEach(quiz => {
          const match = kisiHist.find(k =>
            (k.quiz_id && k.quiz_id.toString() === quiz.id.toString()) ||
            (k.quizId && k.quizId.toString() === quiz.id.toString()) ||
            (k.id && k.id.toString() === quiz.id.toString())
          )
          if (match && Array.isArray(match.results) && match.results.length > 0) {
            quiz.kisiKisi = {
              results: match.results,
              date: match.created_at || match.date || new Date().toISOString(),
              totalSoal: match.total_soal ?? match.count ?? match.results.length
            }
          }
        })
      }
    } catch (err) {
      console.warn('Gagal membaca dari D1 di useKisiKisi:', err)
      if (typeof localStorage !== 'undefined') {
        quizHistory.value = JSON.parse(localStorage.getItem('quiz_history') || '[]')
      }
    }

    // Cek parameter query URL (quizId, id, soalId)
    const targetId = (route.query.quizId || route.query.id || route.query.soalId) as string | undefined
    if (targetId) {
      const qIdx = quizHistory.value.findIndex(q => q.id.toString() === targetId.toString())
      if (qIdx !== -1) {
        handleSelectQuiz(qIdx)
      } else {
        try {
          const kisi = await d1Client.getKisiKisi(targetId)
          if (kisi && kisi.length > 0) {
            results.value = kisi[0].results
          }
        } catch {}
      }
    } else if (quizHistory.value.length > 0) {
      handleSelectQuiz(0)
    }
  })

  return {
    loading,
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
