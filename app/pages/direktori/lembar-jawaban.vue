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
import { useRoute } from 'vue-router'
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

const quizHistory = ref<QuizHistoryItem[]>([])
const selectedQuizIndex = ref<number>(-1)

const madrasahData = {
  name: 'MADRASAH IBTIDAIYAH NW PENYENGGIR',
  nsm: '111252030083',
  npsn: '60721906',
  akreditasi: 'B',
  website: 'https://minwpenyenggir.netlify.app',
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

const isFromQuiz = computed<boolean>(() => !!(route.query.id || route.query.quizId))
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
  if (selectedQuizIndex.value >= 0 && selectedQuizIndex.value < quizHistory.value.length) {
    return quizHistory.value[selectedQuizIndex.value]
  }
  return null
})

const selectQuiz = (index: number): void => {
  selectedQuizIndex.value = index
  const quiz = quizHistory.value[index]
  if (quiz) {
    madrasahInfo.value.examName = quiz.examName || 'Ujian Madrasah'
    madrasahInfo.value.examNameCustom = quiz.examNameCustom || ''
    
    const pilganResults = quiz.results ? quiz.results.filter((q: any) => q.tipe === 'pilgan').length : 0
    const isianResults = quiz.results ? quiz.results.filter((q: any) => q.tipe === 'isian').length : 0
    const uraianResults = quiz.results ? quiz.results.filter((q: any) => q.tipe === 'uraian').length : 0

    config.value.mcCount = quiz.pilganCount !== undefined ? quiz.pilganCount : (pilganResults || 40)
    config.value.isianCount = quiz.isianCount !== undefined ? quiz.isianCount : (isianResults || 5)
    config.value.showUraian = quiz.uraianCount !== undefined ? (quiz.uraianCount > 0) : (uraianResults > 0)
    config.value.optionsPerQuestion = quiz.pilganOptions || (quiz.grade && parseInt(quiz.grade) <= 3 ? 3 : 4)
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
    const idx = quizHistory.value.findIndex(q => q.id.toString() === queryId.toString())
    if (idx !== -1) {
      selectQuiz(idx)
    }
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
  return isFromQuiz.value ? (currentQuiz.value?.subject || '') : (manualSubject.value || '')
})

const activeGrade = computed<string>(() => {
  return isFromQuiz.value ? (currentQuiz.value?.grade || '') : (manualGrade.value || '')
})

const qrDataText = computed<string>(() => 
  `Ujian: ${displayExamName.value}\nTahun: ${automaticAcademicYear}\nMapel: ${activeSubject.value || '-'}\nWeb: ${madrasahData.website}`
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

const chunkArray = (total: number, chunkSize = 5): number[][] => Array.from({ length: Math.ceil(total / chunkSize) }, (_, i) => 
  Array.from({ length: Math.min(chunkSize, total - i * chunkSize) }, (_, j) => i * chunkSize + j + 1)
)

const mcLayout = computed<number[][]>(() => chunkArray(config.value.mcCount))
const isianLayout = computed<number[][]>(() => chunkArray(config.value.isianCount))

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
          :is-from-quiz="isFromQuiz"
          :active-subject="activeSubject"
          :active-grade="activeGrade"
          :exam-types="examTypes"
          :subjects="subjects"
          :grades="grades"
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
            <LjkSheetCanvas
              :config="config"
              :custom-kop="customKop"
              :display-exam-name="displayExamName"
              :qr-data-text="qrDataText"
              :active-subject="activeSubject"
              :active-grade="activeGrade"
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