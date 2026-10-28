import { ref, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import { GoogleGenAI } from '@google/genai'
import { useCommonData, loadApiKeys, loadApiKey } from './useCommonData'
import { useNotification } from './useNotification'
import type { BuatSoalConfig, TopicItem } from '../types/soalAi'
import type { QuestionItem } from '~/types/quiz'
import { d1Client } from '~/services/d1Client'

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
  const results = ref<QuestionItem[] | null>(null)
  const currentHistoryId = ref<string | number | null>(null)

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

      return q
    })
  }

  const saveToHistory = (data: QuestionItem[], customId?: string | number): void => {
    try {
      const history: any[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
      const idToUse = customId || currentHistoryId.value || Date.now()
      const existingEntry = history.find(h => h.id.toString() === idToUse.toString())
      const newEntry = {
        id: idToUse,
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
        includeWacana: config.value.includeWacana,
        includeGambar: config.value.includeGambar,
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
      localStorage.setItem('quiz_history', JSON.stringify(updatedHistory))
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
          includeWacana: d1Quiz.include_wacana ?? d1Quiz.includeWacana,
          includeGambar: d1Quiz.include_gambar ?? d1Quiz.includeGambar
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
      model: item.model || geminiModels[0].value,
      examName: item.examName || '',
      examNameCustom: item.examNameCustom || '',
      includeWacana: item.includeWacana || false,
      includeGambar: item.includeGambar || false,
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

    if (!hasValidQuestionCount.value) {
      notify('Harap isi minimal 1 jenis soal (Pilihan Ganda, Isian, atau Uraian).', 'warning')
      return
    }

    loading.value = true
    loadingMessage.value = 'Mempersiapkan data materi...'
    if (onSuccessPageReset) {
      onSuccessPageReset()
    }

    try {
      const topicsString = config.value.topics
        .filter(t => t.text?.trim() !== '')
        .map(t => isUjianMadrasah.value ? `Kelas ${t.grade}: ${t.text.trim()}` : t.text.trim())
        .join(', ')

      let sections: string[] = []
      let jsonStructureExamples: string[] = []

      if ((config.value.pilganCount ?? 0) > 0) {
        sections.push(`
BAGIAN 1 - PILIHAN GANDA (${config.value.pilganCount} soal)
- Buat ${config.value.pilganCount} soal pilihan ganda dengan ${config.value.pilganOptions} opsi
- Setiap soal harus memiliki field "tipe": "pilgan"
- PENTING: Isi array "pilihan" HANYA dengan teks saja (TIDAK PERLU menyertakan label "a.", "b.", dsb.)`)

        const pilganExample = config.value.pilganOptions === 3
          ? '{ "tipe": "pilgan", "no": 1, "pertanyaan": "...", "pilihan": ["Opsi 1", "Opsi 2", "Opsi 3"], "kunci": "a", "penjelasan": "..." }'
          : '{ "tipe": "pilgan", "no": 1, "pertanyaan": "...", "pilihan": ["Opsi 1", "Opsi 2", "Opsi 3", "Opsi 4"], "kunci": "a", "penjelasan": "..." }'
        jsonStructureExamples.push(pilganExample)
      }

      if ((config.value.isianCount ?? 0) > 0) {
        sections.push(`
BAGIAN 2 - ISIAN SINGKAT (${config.value.isianCount} soal)
- Buat ${config.value.isianCount} soal isian singkat (jawaban maksimal 2-3 kata atau satu kalimat pendek)
- Nomor urut: 1 sampai ${config.value.isianCount} (mulai dari 1 lagi)
- Setiap soal harus memiliki field "tipe": "isian"`)
        jsonStructureExamples.push('{ "tipe": "isian", "no": 1, "pertanyaan": "...", "jawaban_singkat": "...", "penjelasan": "..." }')
      }

      if ((config.value.uraianCount ?? 0) > 0) {
        sections.push(`
BAGIAN 3 - URAIAN (${config.value.uraianCount} soal)
- Buat ${config.value.uraianCount} soal uraian (jawaban minimal 3-5 kalimat)
- Nomor urut: 1 sampai ${config.value.uraianCount} (mulai dari 1 lagi)
- Setiap soal harus memiliki field "tipe": "uraian"`)
        jsonStructureExamples.push('{ "tipe": "uraian", "no": 1, "pertanyaan": "...", "jawaban_referensi": "...", "penjelasan": "..." }')
      }

      let prompt = `Buatkan soal untuk jenjang MI (Madrasah Ibtida'iyah) Kelas ${config.value.grade} dengan Kurikulum ${config.value.curriculum} pada Mata Pelajaran ${config.value.subject}.

Materi yang harus dicakup: ${topicsString}
\n`

      prompt += `${sections.join('\n')}

${isUjianMadrasah.value && activeGrades.value.length > 0 ? `PENTING UNTUK UJIAN MADRASAH:
Komposisi persentase jumlah soal berdasarkan kelas harus SESUAI ATAU MENDEKATI persentase berikut: ${activeGrades.value.map(g => `Kelas ${g} (${config.value.gradePercentages[g] || 0}%)`).join(', ')}.
Distribusikan persentase tersebut secara proporsional pada Pilihan Ganda, Isian, dan Uraian sesuai jumlah yang diminta.` : ''}

PENTING:
- Soal ditujukan untuk evaluasi semester, pastikan bobot soal sesuai dan mencakup materi secara merata
- SETIAP TIPE SOAL MEMILIKI PENOMORAN SENDIRI yang dimulai dari 1
- Contoh: PG nomor 1-10, Isian nomor 1-5, Uraian nomor 1-5
- Gunakan Bahasa Indonesia yang baik dan benar, sesuaikan untuk anak tingkat MI
- Urutkan hasil dalam array: semua soal pilgan dulu, lalu isian, lalu uraian
- Jika terdapat teks berbahasa Arab (khususnya untuk mapel agama), WAJIB menyertakan harakat/syakal/baris yang lengkap, sesuai, dan benar.
${config.value.includeWacana ? `
BAGIAN BACAAN PANJANG / WACANA:
KARENA OPSI WACANA DIAKTIFKAN, sesuaikan soal dengan menyertakan teks wacana bacaan panjang untuk menjawab beberapa soal sekaligus secara berurutan.
CARA MEMASUKKAN WACANA KEDALAM JSON:
1. JANGAN PERNAH membuat object JSON terpisah khusus untuk teks wacana.
2. Tuliskan teks wacana bacaan SELURUHNYA ke dalam string value "pertanyaan" HANYA PADA SOAL PERTAMA.
3. Berikan kalimat awalan: "Bacalah teks berikut untuk menjawab soal nomor [A] sampai [B]!" diikuti karakter enter literal string "\\n\\n" lalu teks wacananya keseluruhan, dan diikuti "\\n\\n" lagi, baru kemudian masukkan pertanyaan soal sebenarnya.
4. Pada soal-soal berikutnya yang mengacu pada wacana yang sama, Anda TIDAK PERLU lagi memasukkan wacananya.` : ''}
${config.value.includeGambar ? `
SOAL BERGAMBAR (ACUAN GAMBAR):
KARENA OPSI SOAL BERGAMBAR DIAKTIFKAN, buatlah beberapa soal yang membutuhkan gambar sebagai acuan utama pertanyaan.
CARA MEMASUKKAN GAMBAR:
1. Sisipkan penanda gambar langsung di dalam teks "pertanyaan" (jangan membuat field JSON baru).
2. Gunakan format kurung siku seperti ini: [Sisipkan gambar: deskripsi gambar selengkap mungkin]. 
3. Contoh: "Perhatikan gambar berikut! \\n[Sisipkan gambar: seekor burung elang sedang terbang]\\nApa fungsi dari bagian tubuh yang ditunjuk angka 1?"` : ''}

Format jawaban harus dalam JSON array dengan struktur:
[
 ${jsonStructureExamples.join(',\n ')}
]

PENTING: Berikan HANYA JSON array tanpa penjelasan tambahan, tanpa markdown code block, tanpa backtick.`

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
            loadingMessage.value = `Menyusun soal menggunakan ${modelInfo.label}${keyIndicator}...`
            const response = await genAI.models.generateContent({
              model: modelInfo.value,
              contents: prompt,
              config: {
                responseMimeType: "application/json",
                maxOutputTokens: 8192,
                temperature: 0.7,
              }
            })
            const text = response.text || ''

            const jsonMatch = text.match(/\[[\s\S]*\]/)
            const jsonToParse = jsonMatch ? jsonMatch[0] : text

            try {
              const parsedResults = JSON.parse(jsonToParse)
              handleParsedResults(parsedResults, modelInfo)
              success = true
              break
            } catch (parseError) {
              console.warn(`Gagal parse JSON langsung dari ${modelInfo.label}, mencoba sanitasi...`, parseError)

              try {
                const sanitizedJson = jsonToParse.replace(/"((?:[^"\\]|\\.)*)"/g, (match, content) => {
                  const cleanedContent = content
                    .replace(/\n/g, '\\n')
                    .replace(/\r/g, '\\r')
                    .replace(/\t/g, '\\t')
                  return `"${cleanedContent}"`
                })

                const parsedResults = JSON.parse(sanitizedJson)
                handleParsedResults(parsedResults, modelInfo)
                success = true
                break
              } catch (sanitizedError: any) {
                throw new Error(`Format JSON dari ${modelInfo.label} tetap tidak valid setelah sanitasi: ${sanitizedError?.message || 'Error tidak diketahui'}`)
              }
            }
          } catch (error) {
            console.warn(`Gagal menggunakan model ${modelInfo.label}${keyIndicator}:`, error)
            lastError = error
          }
        }
      }

      if (!success) {
        throw lastError || new Error('Semua model Gemini dan API Key yang tersedia gagal memproses permintaan. Silakan periksa kuota atau token API Anda.')
      }
    } catch (error: any) {
      console.error(error)
      notify('Terjadi kesalahan: ' + (error?.message || 'Error tidak diketahui'), 'error')
    } finally {
      loading.value = false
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
    results,
    currentHistoryId,
    normalizeQuestions,
    saveToHistory,
    loadQuizFromHistory,
    generateQuestions,
    editInSoalManual,
    goToKisiKisi
  }
}
