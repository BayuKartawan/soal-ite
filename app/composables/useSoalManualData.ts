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

  const handleImageUpload = (event: Event, index: number): void => {
    const target = event.target as HTMLInputElement
    const file = target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        let width = img.width
        let height = img.height

        const TARGET_WIDTH = 1012
        if (width > TARGET_WIDTH) {
          height = Math.round((height * TARGET_WIDTH) / width)
          width = TARGET_WIDTH
        }

        canvas.width = width
        canvas.height = height

        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.imageSmoothingEnabled = true
          ctx.imageSmoothingQuality = 'high'
          ctx.fillStyle = 'white'
          ctx.fillRect(0, 0, width, height)
          ctx.drawImage(img, 0, 0, width, height)
        }

        questions.value[index].gambar = canvas.toDataURL('image/png')
        questions.value[index].gambarName = file.name
        questions.value[index].gambarWidth = width
        questions.value[index].gambarHeight = height
      }
      img.src = e.target?.result as string
    }
    reader.readAsDataURL(file)
  }

  const removeImageAt = (index: number): void => {
    if (questions.value[index]) {
      questions.value[index].gambar = null
      questions.value[index].gambarName = ''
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

  const saveData = (showToast: (msg: string, type: 'success' | 'error' | 'info') => void): boolean => {
    if (!isFormValid.value) return false

    try {
      const history: any[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')

      let noPilgan = 1
      let noIsian = 1
      let noUraian = 1

      const sortedForSave = questions.value.map(q => {
        let no = 1
        if (q.tipe === 'pilgan') no = noPilgan++
        if (q.tipe === 'isian') no = noIsian++
        if (q.tipe === 'uraian') no = noUraian++
        return { ...q, no }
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
        includeWacana: Boolean(existingEntry?.includeWacana ?? (existingEntry?.include_wacana === 1)),
        includeGambar: Boolean(existingEntry?.includeGambar ?? (existingEntry?.include_gambar === 1)),
        include_wacana: (existingEntry?.include_wacana === 1 || existingEntry?.includeWacana === true) ? 1 : 0,
        include_gambar: (existingEntry?.include_gambar === 1 || existingEntry?.includeGambar === true) ? 1 : 0,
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

      localStorage.setItem('quiz_history', JSON.stringify(updatedHistory))
      localStorage.removeItem('draft_inputmanual')

      // Simpan ke Cloudflare D1
      d1Client.saveQuiz(entry).catch((err) => {
        console.warn('Gagal menyimpan otomatis ke Cloudflare D1:', err?.message || err)
      })

      showToast(`Soal berhasil ${isUpdate ? 'diperbarui' : 'disimpan'} ke database Cloudflare D1!`, 'success')
      return true
    } catch (e) {
      console.error('Failed to save manual questions:', e)
      showToast('Gagal menyimpan soal.', 'error')
      return false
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
