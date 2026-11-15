<script setup lang="ts">
definePageMeta({
  name: 'Lembar Jawaban',
  alias: ['/lembar-jawaban'],
  noPadding: true,
  breadcrumbs: [
    { label: 'Direktori', to: '/direktori' },
    { label: 'Lembar Jawaban' }
  ]
})

import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Loader2 } from 'lucide-vue-next'
import { useCommonData } from '../../composables/useCommonData'
import LjkToolbar from '../../components/lembar-jawaban/LjkToolbar.vue'
import LjkConfigPanel from '../../components/lembar-jawaban/LjkConfigPanel.vue'
import LjkSheetCanvas from '../../components/lembar-jawaban/LjkSheetCanvas.vue'
import type { 
  CustomKop, 
  SheetConfig, 
  MadrasahInfo, 
  QuizHistoryItem 
} from '../../components/lembar-jawaban/types'
import { d1Client } from '~/services/d1Client'

const route = useRoute()
const router = useRouter()

const quizHistory = ref<QuizHistoryItem[]>([])
const selectedQuizIndex = ref<number>(-1)
const currentQuizData = ref<QuizHistoryItem | null>(null)
const isLoadingQuiz = ref<boolean>(!!(route.query.id || route.query.quizId))

const madrasahData = {
  name: 'MADRASAH IBTIDAIYAH NW PENYENGGIR',
  nsm: '111252030083',
  npsn: '60721906',
  akreditasi: 'B',
  website: 'https://minwpenyenggir.vercel.app/',
  email: 'minwpenyenggir1985@gmail.com'
}

const customKop = ref<CustomKop>({
  logo: '',
  name: madrasahData.name,
  nsm: madrasahData.nsm,
  npsn: madrasahData.npsn,
  akreditasi: madrasahData.akreditasi,
  address: ''
})

const { examTypes, subjects, grades, getAcademicYear } = useCommonData()
const automaticAcademicYear = getAcademicYear()

const isFromQuiz = computed<boolean>(() => !!currentQuizData.value || !!(route.query.id || route.query.quizId))
const showConfig = ref<boolean>(!isFromQuiz.value)

// Responsive scaling & container measurement
const isFitScreen = ref<boolean>(true)
const previewContainerRef = ref<HTMLElement | null>(null)
const containerWidth = ref<number>(0)
const windowWidth = ref<number>(typeof window !== 'undefined' ? window.innerWidth : 1024)

let resizeObserver: ResizeObserver | null = null

const handleResize = () => {
  if (typeof window !== 'undefined') {
    windowWidth.value = window.innerWidth
    if (previewContainerRef.value) {
      containerWidth.value = previewContainerRef.value.clientWidth
    }
  }
}

// Manual inputs when not from quiz
const manualSubject = ref<string>('')
const manualGrade = ref<string>('6')
const manualExamDate = ref<string>('')

const formatExamDate = (dateStr?: string): string => {
  if (!dateStr) return ''
  if (dateStr.includes(',')) return dateStr
  try {
    const d = new Date(dateStr)
    if (!isNaN(d.getTime())) {
      const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
      const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
      return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`
    }
  } catch {}
  return dateStr
}

const activeExamDate = computed<string>(() => {
  const rawDate = manualExamDate.value || currentQuizData.value?.examDate || currentQuizData.value?.exam_date || ''
  return formatExamDate(rawDate)
})

const config = ref<SheetConfig>({
  mcCount: 40,
  isianCount: 5,
  showUraian: true,
  optionsPerQuestion: 4,
  paperSize: 'f4'
})

const madrasahInfo = ref<MadrasahInfo>({
  name: madrasahData.name,
  examName: 'Ujian Madrasah',
  examNameCustom: '',
  semester: 'GANJIL'
})

const options: string[] = ['a', 'b', 'c', 'd', 'e']

const currentQuiz = computed<QuizHistoryItem | null>(() => {
  return currentQuizData.value
})

const applyQuizToLjk = (quiz: any): void => {
  if (!quiz) return
  currentQuizData.value = quiz

  // 1. Nama Ujian
  madrasahInfo.value.examName = quiz.exam_name || quiz.examName || 'Ujian Madrasah'
  madrasahInfo.value.examNameCustom = quiz.exam_name_custom || quiz.examNameCustom || ''

  // 2. Mata Pelajaran & Kelas
  if (quiz.subject) manualSubject.value = quiz.subject
  if (quiz.grade) manualGrade.value = String(quiz.grade)

  // 3. Hitung jumlah soal dari hasil butir spesifik jika ada
  const results = Array.isArray(quiz.results) ? quiz.results : []
  const pilganResults = results.filter((q: any) => q.tipe === 'pilgan' || q.pilihan || q.opsi).length
  const isianResults = results.filter((q: any) => q.tipe === 'isian' || q.jawaban_singkat).length
  const uraianResults = results.filter((q: any) => q.tipe === 'uraian' || q.jawaban_referensi).length

  // Prioritaskan nilai eksplisit pilgan_count/pilganCount atau hasil butir
  const pilganCount = quiz.pilgan_count ?? quiz.pilganCount ?? (pilganResults > 0 ? pilganResults : 40)
  const isianCount = quiz.isian_count ?? quiz.isianCount ?? (isianResults > 0 ? isianResults : 0)
  const uraianCount = quiz.uraian_count ?? quiz.uraianCount ?? (uraianResults > 0 ? uraianResults : 0)

  // 4. Opsi jawaban (3 opsi jika kelas 1-3, 4 opsi jika kelas 4-6)
  let optionsCount = quiz.pilgan_options ?? quiz.pilganOptions
  if (!optionsCount) {
    const gNum = parseInt(String(quiz.grade || manualGrade.value || '6'), 10)
    optionsCount = (!isNaN(gNum) && gNum <= 3) ? 3 : 4
  }

  config.value.mcCount = Number(pilganCount)
  config.value.isianCount = Number(isianCount)
  config.value.showUraian = Boolean(uraianCount > 0)
  config.value.optionsPerQuestion = Number(optionsCount)

  // 5. Hari / Tanggal Ujian (jika guru sudah menyimpan)
  manualExamDate.value = quiz.exam_date || quiz.examDate || ''
}

const loadQuizById = async (id: string | number): Promise<void> => {
  isLoadingQuiz.value = true
  try {
    let quiz: any = null

    // 1. Ambil detail lengkap langsung dari D1
    try {
      const d1Quiz = await d1Client.getQuizById(id)
      if (d1Quiz) {
        quiz = {
          ...d1Quiz,
          examName: d1Quiz.exam_name || d1Quiz.examName,
          examNameCustom: d1Quiz.exam_name_custom || d1Quiz.examNameCustom,
          examDate: d1Quiz.exam_date || d1Quiz.examDate,
          pilganCount: d1Quiz.pilgan_count ?? d1Quiz.pilganCount,
          pilganOptions: d1Quiz.pilgan_options ?? d1Quiz.pilganOptions,
          isianCount: d1Quiz.isian_count ?? d1Quiz.isianCount,
          uraianCount: d1Quiz.uraian_count ?? d1Quiz.uraianCount,
          results: d1Quiz.results || []
        }
      }
    } catch (e) {
      console.warn('Gagal membaca detail quiz dari D1:', e)
    }

    // 2. Fallback ke localStorage
    if (!quiz && typeof localStorage !== 'undefined') {
      try {
        const history: any[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
        const match = history.find(h => h.id.toString() === id.toString())
        if (match) quiz = match
      } catch {}
    }

    if (quiz) {
      applyQuizToLjk(quiz)

      const existingIdx = quizHistory.value.findIndex(q => q.id.toString() === quiz.id.toString())
      if (existingIdx !== -1) {
        selectedQuizIndex.value = existingIdx
        quizHistory.value[existingIdx] = { ...quizHistory.value[existingIdx], ...quiz }
      } else {
        quizHistory.value.unshift(quiz)
        selectedQuizIndex.value = 0
      }
    }
  } finally {
    isLoadingQuiz.value = false
  }
}

const handleSelectQuizId = async (id: string | number): Promise<void> => {
  if (!id) {
    currentQuizData.value = null
    selectedQuizIndex.value = -1
    router.replace({ path: route.path, query: {} })
    resetManualConfig()
    return
  }

  router.replace({ path: route.path, query: { id: String(id) } })
  await loadQuizById(id)
}

const selectQuiz = (index: number): void => {
  selectedQuizIndex.value = index
  const quiz = quizHistory.value[index]
  if (quiz) {
    applyQuizToLjk(quiz)
  }
}

// Adjust default options when manualGrade changes
watch(manualGrade, (newGrade) => {
  if (!isFromQuiz.value && newGrade) {
    const gNum = parseInt(newGrade)
    if (!isNaN(gNum) && gNum <= 3) {
      config.value.optionsPerQuestion = 3
    } else {
      config.value.optionsPerQuestion = 4
    }
  }
})

const resetManualConfig = (): void => {
  madrasahInfo.value = {
    name: madrasahData.name,
    examName: 'Ujian Madrasah',
    examNameCustom: '',
    semester: 'GANJIL'
  }
  manualSubject.value = ''
  manualGrade.value = '6'
  manualExamDate.value = ''
  config.value = {
    mcCount: 40,
    isianCount: 5,
    showUraian: true,
    optionsPerQuestion: 4,
    paperSize: 'f4'
  }
}

onMounted(async () => {
  if (typeof window !== 'undefined') {
    windowWidth.value = window.innerWidth
    if (previewContainerRef.value) {
      containerWidth.value = previewContainerRef.value.clientWidth
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (entry.contentBoxSize) {
            containerWidth.value = entry.contentRect.width
          } else {
            containerWidth.value = entry.target.clientWidth
          }
        }
      })
      resizeObserver.observe(previewContainerRef.value)
    }
    window.addEventListener('resize', handleResize)
  }

  try {
    const quizzes = await d1Client.getQuizzes()
    if (Array.isArray(quizzes) && quizzes.length > 0) {
      quizHistory.value = quizzes.map((q: any) => ({
        ...q,
        examName: q.exam_name || q.examName,
        examNameCustom: q.exam_name_custom || q.examNameCustom,
        examDate: q.exam_date || q.examDate,
        pilganCount: q.pilgan_count ?? q.pilganCount,
        pilganOptions: q.pilgan_options ?? q.pilganOptions,
        isianCount: q.isian_count ?? q.isianCount,
        uraianCount: q.uraian_count ?? q.uraianCount,
        date: q.created_at || q.date || new Date().toISOString(),
        count: q.total_count ?? q.count ?? (q.results ? q.results.length : 0),
        results: q.results || []
      }))
    } else if (typeof localStorage !== 'undefined') {
      quizHistory.value = JSON.parse(localStorage.getItem('quiz_history') || '[]')
    }
  } catch {
    if (typeof localStorage !== 'undefined') {
      quizHistory.value = JSON.parse(localStorage.getItem('quiz_history') || '[]')
    }
  }

  const savedKop = typeof localStorage !== 'undefined' ? localStorage.getItem('custom_kop_config') : null
  if (savedKop) customKop.value = JSON.parse(savedKop)

  const queryId = (route.query.id || route.query.quizId) as string | undefined
  if (queryId) {
    await loadQuizById(queryId)
  }
})

watch(() => (route.query.id || route.query.quizId), async (newId) => {
  if (newId) {
    await loadQuizById(newId as string)
  } else if (!newId && currentQuizData.value) {
    currentQuizData.value = null
    selectedQuizIndex.value = -1
    resetManualConfig()
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', handleResize)
  }
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
})

const displayExamName = computed<string>(() => {
  if (madrasahInfo.value.examName === 'Input Manual') {
    return madrasahInfo.value.examNameCustom || 'Input Manual'
  }
  return madrasahInfo.value.examName
})

const activeSubject = computed<string>(() => {
  return manualSubject.value || currentQuizData.value?.subject || ''
})

const activeGrade = computed<string>(() => {
  return manualGrade.value || currentQuizData.value?.grade || ''
})

const qrDataText = computed<string>(() => 
  `Ujian: ${displayExamName.value}\nTahun: ${automaticAcademicYear}\nMapel: ${activeSubject.value || '-'}\nTgl: ${activeExamDate.value || '-'}\nWeb: ${madrasahData.website}`
)

const paperSizeClass = computed<string>(() => config.value.paperSize === 'a4' ? 'a4-page' : 'f4-page')

// Precision canvas dimensions and scaling for perfect centering
const basePaperWidth = computed(() => config.value.paperSize === 'a4' ? 794 : 816)
const basePaperHeight = computed(() => config.value.paperSize === 'a4' ? 1122 : 1247)

const isOverflown = computed<boolean>(() => {
  const w = containerWidth.value || (typeof window !== 'undefined' ? window.innerWidth : 1024)
  return w < basePaperWidth.value + 40
})

const currentScale = computed<number>(() => {
  if (!isFitScreen.value) return 1
  
  let availableWidth = containerWidth.value
  if (!availableWidth || availableWidth <= 0) {
    if (typeof window !== 'undefined') {
      const isMobile = windowWidth.value < 768
      availableWidth = windowWidth.value - (isMobile ? 24 : 64)
    } else {
      availableWidth = 1024
    }
  }

  const padding = availableWidth < 640 ? 16 : 32
  const targetWidth = Math.max(260, availableWidth - padding)

  if (targetWidth < basePaperWidth.value) {
    return Math.min(1, Math.max(0.25, targetWidth / basePaperWidth.value))
  }
  return 1
})

const isScaled = computed<boolean>(() => currentScale.value < 0.999)

const scaledDimensions = computed(() => ({
  width: Math.round(basePaperWidth.value * currentScale.value),
  height: Math.round(basePaperHeight.value * currentScale.value)
}))

const scaledBoxStyle = computed(() => {
  if (isScaled.value) {
    return {
      width: `${scaledDimensions.value.width}px`,
      height: `${scaledDimensions.value.height}px`,
      position: 'relative' as const,
      flexShrink: 0
    }
  }
  return {
    width: `${basePaperWidth.value}px`,
    minHeight: `${basePaperHeight.value}px`,
    position: 'relative' as const,
    flexShrink: 0
  }
})

const canvasElementStyle = computed(() => {
  if (isScaled.value) {
    return {
      width: `${basePaperWidth.value}px`,
      minHeight: `${basePaperHeight.value}px`,
      transform: `scale(${currentScale.value})`,
      position: 'absolute' as const,
      top: '0px',
      left: '0px'
    }
  }
  return {
    width: `${basePaperWidth.value}px`,
    minHeight: `${basePaperHeight.value}px`,
    transform: 'none',
    position: 'relative' as const
  }
})

const chunkArray = (total: number, chunkSize = 10): number[][] => Array.from({ length: Math.ceil(total / chunkSize) }, (_, i) => 
  Array.from({ length: Math.min(chunkSize, total - i * chunkSize) }, (_, j) => i * chunkSize + j + 1)
)

const mcLayout = computed<number[][]>(() => chunkArray(config.value.mcCount, 10))
const isianLayout = computed<number[][]>(() => chunkArray(config.value.isianCount, 5))

const printAnswerSheet = (): void => window.print()

const scrollToPreview = (): void => {
  const el = document.getElementById('f4-canvas')
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}
</script>

<template>
  <div class="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col print:bg-white print:p-0 print:min-h-0">
    <!-- Sticky Toolbar -->
    <LjkToolbar
      :active-subject="activeSubject"
      :active-grade="activeGrade"
      v-model:show-config="showConfig"
      v-model:is-fit-screen="isFitScreen"
      :is-overflown="isOverflown"
      :paper-size="config.paperSize"
      @update:paper-size="config.paperSize = $event"
      @print="printAnswerSheet"
    />

    <!-- Main Workspace -->
    <div class="flex-1 w-full flex flex-col lg:flex-row p-2.5 sm:p-6 lg:p-8 gap-4 sm:gap-6 pb-36 lg:pb-8 print:p-0 print:bg-white print:block">
      <!-- Configuration Panel -->
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0 -translate-x-4 scale-95"
        enter-to-class="opacity-100 translate-x-0 scale-100"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100 translate-x-0 scale-100"
        leave-to-class="opacity-0 -translate-x-4 scale-95"
      >
        <LjkConfigPanel
          v-if="showConfig"
          :config="config"
          :madrasah-info="madrasahInfo"
          v-model:manual-subject="manualSubject"
          v-model:manual-grade="manualGrade"
          v-model:manual-exam-date="manualExamDate"
          :is-from-quiz="isFromQuiz"
          :active-subject="activeSubject"
          :active-grade="activeGrade"
          :active-exam-date="activeExamDate"
          :exam-types="examTypes"
          :subjects="subjects"
          :grades="grades"
          :quiz-history="quizHistory"
          :current-quiz-id="currentQuizData?.id"
          @select-quiz-id="handleSelectQuizId"
          @reset="resetManualConfig"
          @scroll-to-preview="scrollToPreview"
          @print="printAnswerSheet"
        />
      </Transition>

      <!-- Paper Canvas Preview Container -->
      <div 
        ref="previewContainerRef"
        class="flex-1 min-w-0 w-full flex flex-col justify-start overflow-x-auto print:overflow-visible print:block"
        :class="[!isFitScreen && isOverflown ? 'items-start' : 'items-center']"
      >
        <!-- Pan Hint when scale is 100% and content overflows -->
        <div 
          v-if="!isFitScreen && isOverflown" 
          class="w-full text-center text-[11px] text-slate-500 dark:text-gray-400 mb-2 font-medium print:hidden px-2"
        >
          ↔️ Geser horizontal & vertikal untuk melihat seluruh lembar LJK
        </div>

        <div
          class="canvas-wrapper flex items-start print:block print:w-auto"
          :class="[
            isScaled 
              ? 'w-full overflow-hidden justify-center' 
              : (isOverflown ? 'min-w-full w-max justify-start px-2 sm:px-4 pb-12' : 'min-w-full w-max justify-center')
          ]"
        >
          <div
            class="canvas-scaled-box relative transition-all duration-200"
            :style="scaledBoxStyle"
          >
            <!-- Skeleton LJK saat memuat konfigurasi soal -->
            <div
              v-if="isLoadingQuiz"
              id="f4-canvas-skeleton"
              :class="[paperSizeClass, isScaled ? 'origin-top-left' : '']"
              class="bg-white rounded-3xl text-black p-[8mm] lg:p-[10mm] shadow-lg shrink-0 transition-all border border-slate-200/80 animate-pulse pointer-events-none select-none print:hidden"
              :style="canvasElementStyle"
            >
              <!-- Badge Info Status Loading -->
              <div class="mb-3 flex items-center justify-center">
                <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60 text-[11px] font-semibold shadow-2xs">
                  <Loader2 :size="13" class="animate-spin text-indigo-600 dark:text-indigo-400" />
                  <span>Menyesuaikan format LJK dengan butir soal...</span>
                </div>
              </div>

              <!-- Skeleton Kop Surat -->
              <div class="border-b-[3px] border-slate-200 pb-3 mb-4 flex items-center gap-4">
                <div class="w-16 h-16 sm:w-20 sm:h-20 bg-slate-200 rounded-2xl shrink-0"></div>
                <div class="flex-1 space-y-2 px-2 flex flex-col items-center">
                  <div class="h-4 bg-slate-200 rounded-md w-3/4"></div>
                  <div class="h-2.5 bg-slate-200 rounded-md w-1/2"></div>
                  <div class="h-3.5 bg-slate-300 rounded-md w-2/3 mt-1.5"></div>
                </div>
                <div class="w-16 h-16 sm:w-20 sm:h-20 bg-slate-200 rounded-2xl shrink-0"></div>
              </div>

              <!-- Skeleton Info Siswa & Ujian (Grid 2 Kolom) -->
              <div class="grid grid-cols-2 gap-x-10 gap-y-2 mb-5">
                <div class="space-y-2">
                  <div class="flex items-center gap-2">
                    <div class="w-20 h-3 bg-slate-200 rounded"></div>
                    <div class="flex-1 h-3 bg-slate-100 border-b border-slate-200"></div>
                  </div>
                  <div class="flex items-center gap-2">
                    <div class="w-20 h-3 bg-slate-200 rounded"></div>
                    <div class="flex-1 h-3 bg-slate-100 border-b border-slate-200"></div>
                  </div>
                  <div class="flex items-center gap-2">
                    <div class="w-20 h-3 bg-slate-200 rounded"></div>
                    <div class="flex-1 h-3 bg-slate-100 border-b border-slate-200"></div>
                  </div>
                </div>
                <div class="space-y-2">
                  <div class="flex items-center gap-2">
                    <div class="w-20 h-3 bg-slate-200 rounded"></div>
                    <div class="flex-1 h-3 bg-slate-100 border-b border-slate-200"></div>
                  </div>
                  <div class="flex items-center gap-2">
                    <div class="w-20 h-3 bg-slate-200 rounded"></div>
                    <div class="flex-1 h-3 bg-slate-100 border-b border-slate-200"></div>
                  </div>
                  <div class="flex items-center gap-2">
                    <div class="w-20 h-3 bg-slate-200 rounded"></div>
                    <div class="flex-1 h-3 bg-slate-100 border-b border-slate-200"></div>
                  </div>
                </div>
              </div>

              <!-- Skeleton Section I: Pilihan Ganda (Horizontal Row, 10 nomor per kolom) -->
              <div class="mb-5 space-y-2.5">
                <div class="h-6 bg-slate-200 rounded-md w-full"></div>
                <div class="grid grid-cols-4 gap-2.5 sm:gap-3">
                  <div v-for="col in 4" :key="col" class="border border-slate-200 rounded-lg p-1.5 space-y-1 bg-slate-50/50">
                    <div v-for="row in 10" :key="row" class="flex items-center gap-1 py-0.5">
                      <div class="w-4 h-2.5 bg-slate-200 rounded"></div>
                      <div class="flex gap-1">
                        <div v-for="opt in 4" :key="opt" class="w-3.5 h-3.5 rounded-md bg-slate-200"></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Skeleton Section II: Isian Singkat -->
              <div class="space-y-2">
                <div class="h-5 bg-slate-200 rounded-md w-full"></div>
                <div class="space-y-1.5 pt-1">
                  <div v-for="i in 3" :key="i" class="h-3 bg-slate-100 rounded border-b border-slate-200 w-full"></div>
                </div>
              </div>
            </div>

            <!-- Canvas Lembar Jawaban Real -->
            <LjkSheetCanvas
              v-show="!isLoadingQuiz"
              :config="config"
              :custom-kop="customKop"
              :display-exam-name="displayExamName"
              :qr-data-text="qrDataText"
              :active-subject="activeSubject"
              :active-grade="activeGrade"
              :active-exam-date="activeExamDate"
              :paper-size-class="paperSizeClass"
              :is-scaled="isScaled"
              :canvas-element-style="canvasElementStyle"
              :mc-layout="mcLayout"
              :isian-layout="isianLayout"
              :options="options"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@media print {
  .canvas-wrapper,
  .canvas-scaled-box {
    display: block !important;
    width: auto !important;
    height: auto !important;
    position: static !important;
    overflow: visible !important;
    transform: none !important;
    margin: 0 !important;
    padding: 0 !important;
  }
}
</style>