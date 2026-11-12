import { ref, computed, watch, nextTick } from 'vue'
import { useCommonData } from './useCommonData'
import type { BuatSoalConfig, TopicItem } from '../types/soalAi'

export function useSoalAiConfig() {
  const { curricula, subjects, grades, geminiModels, examTypes, getAcademicYear } = useCommonData()

  const config = ref<BuatSoalConfig>({
    curriculum: '',
    examName: '',
    examNameCustom: '',
    subject: '',
    grade: '',
    examDate: '',
    examStartTime: '',
    examEndTime: '',
    topics: [{ text: '', grade: '4' }],
    pilganCount: null,
    pilganOptions: 4,
    isianCount: null,
    uraianCount: null,
    model: geminiModels[0]?.value || '',
    includeWacana: false,
    includeGambar: false,
    gradePercentages: { '4': 20, '5': 30, '6': 50 }
  })

  const topicTextareas = ref<HTMLTextAreaElement[]>([])

  const isUjianMadrasah = computed<boolean>(() => {
    const name = config.value.examName?.toLowerCase() || ''
    const custom = config.value.examNameCustom?.toLowerCase() || ''
    return name === 'ujian madrasah' || (config.value.examName === 'Input Manual' && custom === 'ujian madrasah')
  })

  const activeGrades = computed<string[]>(() => {
    if (!isUjianMadrasah.value) return ['4', '5', '6']
    const gr = config.value.topics
      .filter(t => t.text?.trim() !== '')
      .map(t => t.grade)
    return [...new Set(gr)].sort()
  })

  const isPercentageValid = computed<boolean>(() => {
    if (!isUjianMadrasah.value) return true
    if (activeGrades.value.length === 0) return false
    if (!config.value.gradePercentages) return false
    const total = activeGrades.value.reduce((acc, grade) => {
      return acc + (Number(config.value.gradePercentages[grade]) || 0)
    }, 0)
    return total === 100
  })

  const hasValidQuestionCount = computed<boolean>(() => {
    return (config.value.pilganCount ?? 0) > 0 || (config.value.isianCount ?? 0) > 0 || (config.value.uraianCount ?? 0) > 0
  })

  const isConfigValid = computed<boolean>(() => {
    // Kurikulum wajib
    if (!config.value.curriculum?.trim()) return false
    // Nama Ujian wajib
    if (!config.value.examName?.trim()) return false
    if (config.value.examName === 'Input Manual' && !config.value.examNameCustom?.trim()) return false
    // Mata Pelajaran wajib
    if (!config.value.subject?.trim()) return false
    // Kelas wajib jika bukan Ujian Madrasah
    if (!isUjianMadrasah.value && !config.value.grade?.trim()) return false
    // Materi pokok wajib (minimal 1 materi terisi)
    const hasTopic = config.value.topics.some(t => t.text && t.text.trim() !== '')
    if (!hasTopic) return false
    // Komposisi jumlah soal wajib > 0
    if (!hasValidQuestionCount.value) return false
    // Jika pilgan diisi > 0, opsi wajib dipilih
    if ((config.value.pilganCount ?? 0) > 0 && !config.value.pilganOptions) return false
    // Jika Ujian Madrasah, persentase wajib 100%
    if (isUjianMadrasah.value && !isPercentageValid.value) return false
    return true
  })

  const totalQuestions = computed<number>(() => {
    return (Number(config.value.pilganCount) || 0) +
      (Number(config.value.isianCount) || 0) +
      (Number(config.value.uraianCount) || 0)
  })

  const displayExamName = computed<string>(() => {
    const name = config.value.examName
    const custom = config.value.examNameCustom
    if (name === 'Input Manual') {
      return custom || 'Input Manual'
    }
    return name || ''
  })

  watch(isUjianMadrasah, (newVal) => {
    if (newVal) {
      config.value.grade = '6'
    }
  })

  const addTopic = async (): Promise<void> => {
    config.value.topics.push({ text: '', grade: '4' })
    await nextTick()
    const lastIndex = config.value.topics.length - 1
    if (topicTextareas.value[lastIndex]) {
      topicTextareas.value[lastIndex].focus()
      topicTextareas.value[lastIndex].scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

  const removeTopic = (index: number): void => {
    if (config.value.topics.length > 1) {
      config.value.topics.splice(index, 1)
    }
  }

  const handleTopicInput = (e: Event): void => {
    const target = e.target as HTMLTextAreaElement | null
    if (target) {
      target.style.height = 'auto'
      target.style.height = target.scrollHeight + 'px'
    }
  }

  const syncTopicHeight = (vnode: any): void => {
    if (vnode?.el) {
      vnode.el.style.height = 'auto'
      vnode.el.style.height = vnode.el.scrollHeight + 'px'
    }
  }

  const resetConfig = (): void => {
    config.value = {
      curriculum: '',
      examName: '',
      examNameCustom: '',
      subject: '',
      grade: '',
      examDate: '',
      examStartTime: '',
      examEndTime: '',
      topics: [{ text: '', grade: '4' }],
      pilganCount: null,
      pilganOptions: 4,
      isianCount: null,
      uraianCount: null,
      model: geminiModels[0]?.value || '',
      includeWacana: false,
      includeGambar: false,
      gradePercentages: { '4': 20, '5': 30, '6': 50 }
    }
    localStorage.removeItem('draft_buatsoal')
  }

  return {
    curricula,
    subjects,
    grades,
    geminiModels,
    examTypes,
    getAcademicYear,
    config,
    topicTextareas,
    isUjianMadrasah,
    activeGrades,
    isPercentageValid,
    hasValidQuestionCount,
    isConfigValid,
    totalQuestions,
    displayExamName,
    addTopic,
    removeTopic,
    handleTopicInput,
    syncTopicHeight,
    resetConfig
  }
}
