import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { ManualConfig } from '../types/soalManual'
import type { QuestionItem, QuizHistoryItem } from '~/types/quiz'
import { d1Client } from '~/services/d1Client'
import { useAuth } from './useAuth'

export function useSoalManualData() {
  const route = useRoute()
  const router = useRouter()

  const config = ref<ManualConfig>({
    curriculum: '',
    examName: '',
    examNameCustom: '',
    subject: '',
    grade: '',
    examDate: '',
    examStartTime: '',
    examEndTime: ''
  })

  const questions = ref<QuestionItem[]>([])
  const currentHistoryId = ref<string | number | null>(null)
  const sourceModel = ref<string | null>(null)
  const showConfig = ref<boolean>(true)
  const isSaving = ref<boolean>(false)
  const isProcessingImage = ref<boolean>(false)

  const isFromSoalAi = computed<boolean>(() => {
    return route.query.from === 'soal-ai' || (!!sourceModel.value && sourceModel.value !== 'manual')
  })

  const pageTitle = computed<string>(() => {
    if (config.value.subject) {
      const sub = config.value.subject.trim()
      return sub.toLowerCase().startsWith('soal') ? sub : `Soal ${sub}`
    }
    return 'Soal Manual'
  })

  const saveButtonText = computed<string>(() => {
    if (currentHistoryId.value) {
      return 'Perbarui'
    }
    return 'Simpan'
  })

  const displayExamName = computed<string>(() => {
    const name = config.value.examName
    const custom = config.value.examNameCustom
    if (name === 'Input Manual') {
      return custom || 'Input Manual'
    }
    return name || ''
  })

  const isFormValid = computed<boolean>(() => {
    if (isFromSoalAi.value) {
      return questions.value.length > 0
    }
    return !!(
      config.value.curriculum &&
      config.value.examName &&
      config.value.subject &&
      config.value.grade &&
      questions.value.length > 0
    )
  })

  const normalizeQuestions = (data: any): QuestionItem[] => {
    if (!Array.isArray(data)) return []
    return data.map((q, i) => {
      let type = q.tipe || ''
      if (!type) {
        if (q.pilihan || q.opsi) type = 'pilgan'
        else if (q.jawaban_singkat) type = 'isian'
        else if (q.jawaban_referensi) type = 'uraian'
        else type = 'pilgan'
      }

      let jawabanSingkat = q.jawaban_singkat || ''
      let jawabanReferensi = q.jawaban_referensi || ''

      if (type === 'isian' && !jawabanSingkat) {
        jawabanSingkat = q.kunci || q.jawaban || q.kunci_jawaban || ''
      } else if (type === 'uraian' && !jawabanReferensi) {
        jawabanReferensi = q.jawaban_referensi || q.kunci || q.jawaban || q.jawaban_lengkap || q.kunci_jawaban || ''
      }

      return {
        id: q.id || (Date.now() + i),
        tipe: type,
        level: q.level || 'L2',
        materi: q.materi || '',
        pertanyaan: q.pertanyaan || '',
        pilihan: Array.isArray(q.pilihan) ? [...q.pilihan] : (Array.isArray(q.opsi) ? [...q.opsi] : ['', '', '', '']),
        kunci: q.kunci || q.jawaban || 'a',
        jawaban_singkat: jawabanSingkat,
        jawaban_referensi: jawabanReferensi,
        penjelasan: q.penjelasan || '',
        gambar: q.gambar || null,
        gambarName: q.gambarName || '',
        gambarWidth: q.gambarWidth || 324,
        gambarHeight: q.gambarHeight || 200
      }
    })
  }

  const loadHistoryToEditor = async (id: string | number): Promise<boolean> => {
    let historyItem: any = null

    // Ambil langsung dari Cloudflare D1
    try {
      const d1Quiz = await d1Client.getQuizById(id)
      if (d1Quiz) {
        historyItem = {
          ...d1Quiz,
          examName: d1Quiz.exam_name || d1Quiz.examName,
          examNameCustom: d1Quiz.exam_name_custom || d1Quiz.examNameCustom,
          examDate: d1Quiz.exam_date || d1Quiz.examDate,
          examStartTime: d1Quiz.exam_start_time || d1Quiz.examStartTime,
          examEndTime: d1Quiz.exam_end_time || d1Quiz.examEndTime,
          includeWacana: Boolean(d1Quiz.includeWacana === true || d1Quiz.include_wacana === 1 || d1Quiz.include_wacana === '1' || d1Quiz.include_wacana === true || d1Quiz.includeWacana === 1),
          includeGambar: Boolean(d1Quiz.includeGambar === true || d1Quiz.include_gambar === 1 || d1Quiz.include_gambar === '1' || d1Quiz.include_gambar === true || d1Quiz.includeGambar === 1),
          include_wacana: (d1Quiz.include_wacana === 1 || d1Quiz.includeWacana === true) ? 1 : 0,
          include_gambar: (d1Quiz.include_gambar === 1 || d1Quiz.includeGambar === true) ? 1 : 0,
          results: d1Quiz.results
        }
      }
    } catch (e) {
      console.warn('Gagal membaca dari D1, mencoba localStorage:', e)
    }

    if (!historyItem && typeof localStorage !== 'undefined') {
      const history: QuizHistoryItem[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
      historyItem = history.find(h => h.id.toString() === id.toString())
    }

    if (!historyItem) return false

    config.value = {
      curriculum: historyItem.curriculum || '',
      examName: historyItem.examName || '',
      examNameCustom: historyItem.examNameCustom || '',
      subject: historyItem.subject || '',
      grade: historyItem.grade || '',
      examDate: historyItem.examDate || '',
      examStartTime: historyItem.examStartTime || '',
      examEndTime: historyItem.examEndTime || ''
    }

    if (historyItem.results && Array.isArray(historyItem.results)) {
      questions.value = normalizeQuestions(historyItem.results)
    } else {
      questions.value = []
    }

    currentHistoryId.value = historyItem.id
    sourceModel.value = historyItem.model || 'manual'
    if (route.query.from === 'soal-ai' || (historyItem.model && historyItem.model !== 'manual')) {
      showConfig.value = false
    } else {
      showConfig.value = true
    }
    return true
  }

  const resetToNew = (): void => {
    config.value = {
      curriculum: '',
      examName: '',
      examNameCustom: '',
      subject: '',
      grade: '',
      examDate: '',
      examStartTime: '',
      examEndTime: ''
    }
    questions.value = []
    currentHistoryId.value = null
    sourceModel.value = null
    showConfig.value = true
    localStorage.removeItem('draft_inputmanual')
  }

  const addQuestion = (type: string): void => {
    const base = { id: Date.now(), tipe: type, pertanyaan: '', penjelasan: '', gambar: null, gambarName: '' }
    if (type === 'pilgan') {
      questions.value.push({ ...base, pilihan: ['', '', '', ''], kunci: 'a', jawaban_singkat: '', jawaban_referensi: '' })
    } else if (type === 'isian') {
      questions.value.push({ ...base, pilihan: [], kunci: '', jawaban_singkat: '', jawaban_referensi: '' })
    } else if (type === 'uraian') {
      questions.value.push({ ...base, pilihan: [], kunci: '', jawaban_singkat: '', jawaban_referensi: '' })
    }
  }

  const removeQuestionAt = (index: number): void => {
    questions.value.splice(index, 1)
  }

  const processImageFile = (file: File): Promise<{ dataUrl: string; width: number; height: number; name: string }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onerror = () => reject(new Error('Gagal membaca file gambar'))
      reader.onload = (e) => {
        const img = new Image()
        img.onerror = () => reject(new Error('Gagal memproses format gambar'))
        img.onload = () => {
          try {
            const MAX_WIDTH = 800
            const MAX_HEIGHT = 800
            let width = img.width
            let height = img.height

            // Skala proporsional jika melebihi batas resolusi wajar soal
            if (width > MAX_WIDTH || height > MAX_HEIGHT) {
              const ratio = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height)
              width = Math.round(width * ratio)
              height = Math.round(height * ratio)
            }

            const canvas = document.createElement('canvas')
            canvas.width = width
            canvas.height = height

            const ctx = canvas.getContext('2d')
            if (!ctx) {
              reject(new Error('Canvas context tidak tersedia'))
              return
            }

            ctx.imageSmoothingEnabled = true
            ctx.imageSmoothingQuality = 'high'
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(0, 0, width, height)
            ctx.drawImage(img, 0, 0, width, height)

            // Utamakan JPEG 0.82: sangat tajam untuk cetak/docx dan ukuran sangat hemat (~40KB - 80KB)
            let dataUrl = canvas.toDataURL('image/jpeg', 0.82)

            // Jika file asli PNG dan ukuran PNG kecil (< 150KB), pertahankan format PNG
            if (file.type === 'image/png') {
              const pngUrl = canvas.toDataURL('image/png')
              if (pngUrl.length < 150 * 1024) {
                dataUrl = pngUrl
              }
            }

            // Jika masih > 250KB, kompresi lebih lanjut ke 0.72 agar aman di D1 & localStorage
            if (dataUrl.length > 250 * 1024) {
              dataUrl = canvas.toDataURL('image/jpeg', 0.72)
            }

            resolve({
              dataUrl,
              width,
              height,
              name: file.name
            })
          } catch (err) {
            reject(err)
          }
        }
        img.src = e.target?.result as string
      }
      reader.readAsDataURL(file)
    })
  }

  const compressDataUrlIfNeeded = async (dataUrl: string, maxDim: number = 800): Promise<string> => {
    if (!dataUrl || !dataUrl.startsWith('data:image')) return dataUrl
    // Jika ukuran sudah kecil (< 150KB), tidak perlu dikompresi ulang
    if (dataUrl.length < 150 * 1024) return dataUrl

    return new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        try {
          let width = img.width
          let height = img.height
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height)
            width = Math.round(width * ratio)
            height = Math.round(height * ratio)
          }
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          if (!ctx) return resolve(dataUrl)

          ctx.imageSmoothingEnabled = true
          ctx.imageSmoothingQuality = 'high'
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, width, height)
          ctx.drawImage(img, 0, 0, width, height)

          const compressed = canvas.toDataURL('image/jpeg', 0.8)
          resolve(compressed.length < dataUrl.length ? compressed : dataUrl)
        } catch {
          resolve(dataUrl)
        }
      }
      img.onerror = () => resolve(dataUrl)
      img.src = dataUrl
    })
  }

  const handleImageUpload = async (event: Event, indexOrId: number | string): Promise<void> => {
    const target = event.target as HTMLInputElement
    const file = target.files?.[0]
    if (!file) return

    // Reset input value agar jika user upload file yang sama tetap memicu event change
    target.value = ''

    let targetIndex = -1
    if (typeof indexOrId === 'number' && indexOrId >= 0 && indexOrId < questions.value.length) {
      targetIndex = indexOrId
    } else {
      targetIndex = questions.value.findIndex(q => q.id === indexOrId)
    }

    if (targetIndex === -1 || !questions.value[targetIndex]) {
      console.error('Target question tidak ditemukan untuk upload gambar:', indexOrId)
      return
    }

    isProcessingImage.value = true
    try {
      const processed = await processImageFile(file)
      questions.value[targetIndex].gambar = processed.dataUrl
      questions.value[targetIndex].gambarName = processed.name
      questions.value[targetIndex].gambarWidth = processed.width
      questions.value[targetIndex].gambarHeight = processed.height
    } catch (err) {
      console.error('Gagal memproses gambar:', err)
    } finally {
      isProcessingImage.value = false
    }
  }

  const removeImageAt = (indexOrId: number | string): void => {
    let targetIndex = -1
    if (typeof indexOrId === 'number' && indexOrId >= 0 && indexOrId < questions.value.length) {
      targetIndex = indexOrId
    } else {
      targetIndex = questions.value.findIndex(q => q.id === indexOrId)
    }

    if (targetIndex !== -1 && questions.value[targetIndex]) {
      questions.value[targetIndex].gambar = null
      questions.value[targetIndex].gambarName = ''
      questions.value[targetIndex].gambarWidth = 324
      questions.value[targetIndex].gambarHeight = 200
    }
  }

  const handlePastePilgan = (e: ClipboardEvent, questionIndex: number): void => {
    const pasteData = (e.clipboardData || (window as any).clipboardData)?.getData('text') || ''
    const lines = pasteData.split(/\r?\n/).map(l => l.trim()).filter(l => l !== '')
    if (lines.length >= 4) {
      e.preventDefault()
      const q = questions.value[questionIndex]
      if (q && q.pilihan) {
        for (let i = 0; i < q.pilihan.length && i < lines.length; i++) {
          q.pilihan[i] = lines[i].replace(/^[a-z0-9][\.\)\-\s]+\s*/i, '')
        }
      }
    }
  }

  const saveData = async (showToast: (msg: string, type: 'success' | 'error' | 'info') => void): Promise<boolean> => {
    if (isProcessingImage.value) {
      showToast('Sedang memproses gambar, mohon tunggu sebentar...', 'info')
      return false
    }
    if (isSaving.value) return false
    if (!isFormValid.value) return false

    isSaving.value = true

    try {
      const history: any[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')

      let noPilgan = 1
      let noIsian = 1
      let noUraian = 1

      // Pastikan semua gambar dalam soal telah dikompresi agar tidak melebihi kuota D1 / localStorage
      const sortedForSave = await Promise.all(questions.value.map(async (q) => {
        let no = 1
        if (q.tipe === 'pilgan') no = noPilgan++
        if (q.tipe === 'isian') no = noIsian++
        if (q.tipe === 'uraian') no = noUraian++

        let gambar = q.gambar
        if (gambar && gambar.startsWith('data:image') && gambar.length > 150 * 1024) {
          gambar = await compressDataUrlIfNeeded(gambar)
        }

        return { ...q, no, gambar }
      }))

      // Update gambar di state lokal agar tetap sinkron dan hemat memori
      sortedForSave.forEach((sq, i) => {
        if (questions.value[i] && sq.gambar) {
          questions.value[i].gambar = sq.gambar
        }
      })

      const pilganCount = questions.value.filter(q => q.tipe === 'pilgan').length
      const isianCount = questions.value.filter(q => q.tipe === 'isian').length
      const uraianCount = questions.value.filter(q => q.tipe === 'uraian').length

      const existingEntry = currentHistoryId.value ? history.find(h => h.id.toString() === currentHistoryId.value!.toString()) : null
      const entryId = currentHistoryId.value || Date.now()
      const { user } = useAuth()
      const creatorName = existingEntry?.creator_name || existingEntry?.creatorName || (user.value?.role !== 'admin' ? (user.value?.display_name || user.value?.name || user.value?.username) : '') || ''
      const creatorUsername = existingEntry?.creator_username || existingEntry?.creatorUsername || (user.value?.role !== 'admin' ? user.value?.username : '') || ''
      const userId = existingEntry?.user_id || existingEntry?.userId || (user.value?.role !== 'admin' ? user.value?.id : undefined)

      const hasAnyGambar = sortedForSave.some(q => !!q.gambar) || existingEntry?.include_gambar === 1 || existingEntry?.includeGambar === true
      const hasAnyWacana = Boolean(existingEntry?.includeWacana ?? (existingEntry?.include_wacana === 1))

      const entry: any = {
        ...existingEntry,
        id: entryId,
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
        examDate: config.value.examDate,
        examStartTime: config.value.examStartTime,
        examEndTime: config.value.examEndTime,
        topics: existingEntry?.topics || [],
        pilganCount: pilganCount,
        pilganOptions: 4,
        isianCount: isianCount,
        uraianCount: uraianCount,
        model: existingEntry?.model || sourceModel.value || 'manual',
        includeWacana: hasAnyWacana,
        includeGambar: hasAnyGambar,
        include_wacana: hasAnyWacana ? 1 : 0,
        include_gambar: hasAnyGambar ? 1 : 0,
        results: sortedForSave,
        count: questions.value.length,
        kisiKisi: existingEntry?.kisiKisi
      }

      if (currentHistoryId.value) {
        const indexToUpdate = history.findIndex(h => h.id.toString() === currentHistoryId.value!.toString())
        if (indexToUpdate !== -1) {
          history[indexToUpdate] = entry
        } else {
          history.unshift(entry)
        }
      } else {
        currentHistoryId.value = entryId
        history.unshift(entry)
      }

      if (route.query.id?.toString() !== currentHistoryId.value?.toString()) {
        router.replace({ query: { ...route.query, id: currentHistoryId.value } })
      }

      const updatedHistory = history.slice(0, 30)
      const isUpdate = !!currentHistoryId.value

      // 1. Simpan ke LocalStorage secara aman dengan penanganan quota exceeded
      try {
        localStorage.setItem('quiz_history', JSON.stringify(updatedHistory))
      } catch (storageErr) {
        console.warn('localStorage penuh saat menyimpan riwayat kuis, membersihkan data gambar lama...', storageErr)
        // Bersihkan data base64 gambar dari riwayat selain kuis yang sedang aktif
        const cleanedHistory = updatedHistory.map((item, idx) => {
          if (item.id === entryId || idx === 0) return item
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
        try {
          localStorage.setItem('quiz_history', JSON.stringify(cleanedHistory))
        } catch {
          // Jika masih penuh, kurangi jumlah riwayat menjadi 10
          try {
            localStorage.setItem('quiz_history', JSON.stringify(cleanedHistory.slice(0, 10)))
          } catch {
            console.warn('Ruang penyimpanan browser (localStorage) penuh, data utama tetap disimpan ke Cloudflare D1.')
          }
        }
      }
      localStorage.removeItem('draft_inputmanual')

      // 2. Simpan ke Cloudflare D1 secara asynchronous
      let d1Success = false
      let d1Error: any = null
      try {
        await d1Client.saveQuiz(entry)
        d1Success = true
      } catch (err: any) {
        d1Error = err
        console.warn('Gagal menyimpan ke Cloudflare D1:', err?.message || err)
      }

      if (d1Success) {
        showToast(`Soal berhasil ${isUpdate ? 'diperbarui' : 'disimpan'} ke database Cloudflare D1!`, 'success')
        return true
      } else {
        showToast(`Soal tersimpan di browser lokal, namun sinkronisasi server gagal: ${d1Error?.message || 'Koneksi terputus'}`, 'info')
        return true
      }
    } catch (e: any) {
      console.error('Failed to save manual questions:', e)
      showToast(e?.message || 'Gagal menyimpan soal.', 'error')
      return false
    } finally {
      isSaving.value = false
    }
  }

  const getTypeNumber = (index: number): number => {
    const q = questions.value[index]
    if (!q) return 1
    let count = 0
    for (let i = 0; i <= index; i++) {
      if (questions.value[i]?.tipe === q.tipe) count++
    }
    return count
  }

  return {
    config,
    questions,
    currentHistoryId,
    sourceModel,
    showConfig,
    isFromSoalAi,
    pageTitle,
    saveButtonText,
    displayExamName,
    isFormValid,
    isSaving,
    isProcessingImage,
    normalizeQuestions,
    loadHistoryToEditor,
    resetToNew,
    addQuestion,
    removeQuestionAt,
    handleImageUpload,
    removeImageAt,
    handlePastePilgan,
    saveData,
    getTypeNumber
  }
}
