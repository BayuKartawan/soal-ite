<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { 
  Printer, 
  SlidersHorizontal, 
  RotateCcw, 
  FileText, 
  Check, 
  ZoomIn, 
  ZoomOut, 
  Eye 
} from 'lucide-vue-next'
import QrcodeVue from 'qrcode.vue'
import SearchableSelect from '../../components/SearchableSelect.vue'
import { useCommonData } from '../../composables/useCommonData'

interface CustomKop {
  logo: string
  name: string
  nsm: string
  npsn: string
  akreditasi: string
  address: string
}

interface SheetConfig {
  mcCount: number
  isianCount: number
  showUraian: boolean
  optionsPerQuestion: number
  paperSize: 'f4' | 'a4' | string
}

interface MadrasahInfo {
  name: string
  examName: string
  examNameCustom: string
  semester: string
}

interface QuizHistoryItem {
  id: string | number
  subject?: string
  grade?: string
  examName?: string
  examNameCustom?: string
  pilganCount?: number
  isianCount?: number
  uraianCount?: number
  pilganOptions?: number
  results?: any[]
  [key: string]: any
}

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

onMounted(() => {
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

  quizHistory.value = JSON.parse(localStorage.getItem('quiz_history') || '[]')
  
  const savedKop = localStorage.getItem('custom_kop_config')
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
    width: 'auto',
    height: 'auto',
    display: 'flex',
    justifyContent: 'center'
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
    <!-- Sticky Toolbar (Flush to top with rounded bottom corners, hidden during print) -->
    <div class="sticky top-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-white/10 rounded-b-2xl sm:rounded-b-3xl px-3 sm:px-6 py-2.5 sm:py-3.5 flex flex-col sm:flex-row justify-between items-center gap-2.5 sm:gap-3 print:hidden shadow-xs">
      <!-- Row 1 on Mobile: Breadcrumbs & Badge -->
      <div class="flex items-center justify-between w-full sm:w-auto gap-2">
        <Breadcrumb class="flex items-center" />
        <!-- Subject Badge on mobile if available -->
        <div v-if="activeSubject" class="md:hidden flex items-center gap-1 px-2 py-0.5 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 rounded-lg text-[10px] font-bold border border-indigo-200 dark:border-indigo-500/20 truncate max-w-32.5">
          <span class="truncate">{{ activeSubject }}</span>
        </div>
      </div>

      <!-- Row 2 on Mobile: Compact Horizontal Action Bar -->
      <div class="flex items-center gap-1.5 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end">
        <!-- Subject Badge on desktop -->
        <div v-if="activeSubject" class="hidden md:flex items-center gap-1.5 px-3 py-1 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-bold border border-indigo-200 dark:border-indigo-500/20 truncate max-w-xs">
          <span>{{ activeSubject }}</span>
          <span v-if="activeGrade" class="text-indigo-400 dark:text-indigo-500">• Kelas {{ activeGrade }}</span>
        </div>

        <!-- Toggle Configuration Button -->
        <button
          type="button"
          @click="showConfig = !showConfig"
          :class="showConfig ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300 border-slate-200 dark:border-white/10'"
          class="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer shrink-0"
        >
          <SlidersHorizontal :size="13" />
          <span class="hidden sm:inline">{{ showConfig ? 'Tutup Atur' : 'Konfigurasi LJK' }}</span>
          <span class="sm:hidden">{{ showConfig ? 'Tutup' : 'Atur' }}</span>
        </button>

        <!-- Responsive Scale / Zoom Toggle -->
        <button
          v-if="isOverflown"
          type="button"
          @click="isFitScreen = !isFitScreen"
          class="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300 border border-slate-200 dark:border-white/10 shrink-0 cursor-pointer"
          :title="isFitScreen ? 'Tampilan 100%' : 'Pas Layar'"
        >
          <ZoomIn v-if="isFitScreen" :size="13" />
          <ZoomOut v-else :size="13" />
          <span>{{ isFitScreen ? '100%' : 'Pas' }}</span>
        </button>

        <!-- Paper Size Switcher -->
        <div class="flex items-center p-0.5 sm:p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-white/10 text-xs shrink-0">
          <button
            type="button"
            @click="config.paperSize = 'f4'"
            :class="config.paperSize === 'f4' ? 'bg-white dark:bg-white/10 shadow-xs text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 hover:text-slate-700 dark:text-gray-400'"
            class="px-2 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer text-xs"
          >
            F4
          </button>
          <button
            type="button"
            @click="config.paperSize = 'a4'"
            :class="config.paperSize === 'a4' ? 'bg-white dark:bg-white/10 shadow-xs text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 hover:text-slate-700 dark:text-gray-400'"
            class="px-2 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer text-xs"
          >
            A4
          </button>
        </div>

        <!-- Print Button -->
        <button
          type="button"
          @click="printAnswerSheet"
          class="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-sm active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Printer :size="15" />
          <span>Cetak</span>
        </button>
      </div>
    </div>

    <!-- Main Workspace (Side-by-Side on desktop, stacked on mobile with bottom navbar clearance pb-28) -->
    <div class="flex-1 w-full flex flex-col lg:flex-row p-2.5 sm:p-6 lg:p-8 gap-4 sm:gap-6 pb-28 lg:pb-8 print:p-0 print:bg-white print:block">
      <!-- Configuration Panel (Shown when showConfig is true) -->
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0 -translate-x-4 scale-95"
        enter-to-class="opacity-100 translate-x-0 scale-100"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100 translate-x-0 scale-100"
        leave-to-class="opacity-0 -translate-x-4 scale-95"
      >
        <div
          v-if="showConfig"
          class="w-full lg:w-96 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4 shadow-sm print:hidden self-start lg:sticky lg:top-20"
        >
          <div class="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-3">
            <div class="flex items-center gap-2">
              <div class="p-2 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl">
                <SlidersHorizontal :size="16" />
              </div>
              <div>
                <h3 class="text-sm font-bold text-slate-900 dark:text-white">Konfigurasi LJK</h3>
                <p class="text-[10px] text-slate-500 dark:text-gray-400">Atur format lembar jawaban</p>
              </div>
            </div>
            <button
              v-if="!isFromQuiz"
              @click="resetManualConfig"
              title="Reset ke default"
              class="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-gray-200 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              <RotateCcw :size="14" />
            </button>
          </div>

          <div class="space-y-3.5 text-xs">
            <!-- Nama Ujian -->
            <div class="space-y-1">
              <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Nama Ujian</label>
              <SearchableSelect
                v-model="madrasahInfo.examName"
                :options="examTypes"
                placeholder="Pilih nama ujian..."
              />
              <input
                v-if="madrasahInfo.examName === 'Input Manual'"
                v-model="madrasahInfo.examNameCustom"
                type="text"
                placeholder="Ketik nama ujian kustom..."
                class="w-full mt-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl py-2 px-3 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <!-- Mata Pelajaran -->
            <div class="space-y-1">
              <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Mata Pelajaran</label>
              <SearchableSelect
                v-if="!isFromQuiz"
                v-model="manualSubject"
                :options="subjects"
                placeholder="Pilih atau ketik mapel..."
              />
              <div v-else class="px-3 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl font-bold text-slate-800 dark:text-slate-200">
                {{ activeSubject }}
              </div>
            </div>

            <!-- Kelas -->
            <div class="space-y-1">
              <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Kelas</label>
              <SearchableSelect
                v-if="!isFromQuiz"
                v-model="manualGrade"
                :options="grades"
                placeholder="Pilih kelas..."
              />
              <div v-else class="px-3 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl font-bold text-slate-800 dark:text-slate-200">
                Kelas {{ activeGrade }}
              </div>
            </div>

            <!-- Jumlah Soal Pilihan Ganda -->
            <div class="space-y-1.5 pt-2 border-t border-slate-100 dark:border-white/5">
              <div class="flex justify-between items-center">
                <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Soal Pilihan Ganda (PG)</label>
                <span class="font-bold text-indigo-600 dark:text-indigo-400">{{ config.mcCount }} butir</span>
              </div>
              <input
                v-model.number="config.mcCount"
                type="range"
                min="0"
                max="50"
                step="5"
                class="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
              <div class="flex justify-between text-[10px] text-slate-400">
                <span>0</span>
                <span>25</span>
                <span>50</span>
              </div>
            </div>

            <!-- Opsi Jawaban (3 atau 4) -->
            <div class="space-y-1">
              <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Jumlah Opsi Per Soal</label>
              <div class="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  @click="config.optionsPerQuestion = 3"
                  :class="config.optionsPerQuestion === 3 ? 'bg-indigo-600 text-white font-bold' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300'"
                  class="py-2 px-3 rounded-xl transition-all text-xs cursor-pointer text-center"
                >
                  3 Opsi (A - C)
                </button>
                <button
                  type="button"
                  @click="config.optionsPerQuestion = 4"
                  :class="config.optionsPerQuestion === 4 ? 'bg-indigo-600 text-white font-bold' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300'"
                  class="py-2 px-3 rounded-xl transition-all text-xs cursor-pointer text-center"
                >
                  4 Opsi (A - D)
                </button>
              </div>
            </div>

            <!-- Jumlah Soal Isian Singkat -->
            <div class="space-y-1.5 pt-2 border-t border-slate-100 dark:border-white/5">
              <div class="flex justify-between items-center">
                <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Soal Isian Singkat</label>
                <span class="font-bold text-indigo-600 dark:text-indigo-400">{{ config.isianCount }} baris</span>
              </div>
              <input
                v-model.number="config.isianCount"
                type="range"
                min="0"
                max="10"
                step="5"
                class="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />
              <div class="flex justify-between text-[10px] text-slate-400">
                <span>0</span>
                <span>5</span>
                <span>10</span>
              </div>
            </div>

            <!-- Tampilkan Lembar Uraian -->
            <div class="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/5">
              <div>
                <div class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Kolom Uraian</div>
                <div class="text-[10px] text-slate-400">Garis jawaban uraian di bawah</div>
              </div>
              <button
                type="button"
                @click="config.showUraian = !config.showUraian"
                :class="config.showUraian ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-gray-400'"
                class="px-3 py-1.5 rounded-xl font-bold transition-all text-xs cursor-pointer"
              >
                {{ config.showUraian ? 'Aktif' : 'Nonaktif' }}
              </button>
            </div>

            <!-- Mobile Quick Preview Scroll Button -->
            <button
              type="button"
              @click="scrollToPreview"
              class="lg:hidden w-full flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300 py-2.5 rounded-xl font-bold border border-slate-200 dark:border-white/10 active:scale-98 transition-all cursor-pointer text-xs"
            >
              <Eye :size="14" />
              <span>Lihat Pratinjau Lembar LJK ↓</span>
            </button>

            <!-- Cetak Button in panel -->
            <div class="pt-2">
              <button
                type="button"
                @click="printAnswerSheet"
                class="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white py-2.5 rounded-xl font-bold shadow-md shadow-indigo-600/20 active:scale-98 transition-all cursor-pointer"
              >
                <Printer :size="16" />
                <span>Cetak Lembar Jawaban</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>

      <!-- Paper Canvas Preview Container -->
      <div 
        ref="previewContainerRef"
        class="flex-1 min-w-0 w-full flex flex-col items-center justify-start overflow-x-auto touch-pan-x print:overflow-visible print:block"
      >
        <!-- Pan Hint when scale is 100% and content overflows -->
        <div 
          v-if="!isFitScreen && isOverflown" 
          class="w-full text-center text-[10px] text-slate-400 dark:text-gray-500 mb-2 font-medium print:hidden"
        >
          👉 Geser horizontal untuk melihat seluruh lembar LJK
        </div>

        <div
          class="canvas-wrapper flex justify-center items-start print:block print:w-auto"
          :class="isScaled ? 'w-full overflow-hidden' : 'min-w-full w-max'"
        >
          <div
            class="canvas-scaled-box relative transition-all duration-200"
            :style="scaledBoxStyle"
          >
            <div
              id="f4-canvas"
              :class="[paperSizeClass, isScaled ? 'origin-top-left' : 'mx-auto']"
              class="bg-white rounded-3xl text-black p-[8mm] lg:p-[10mm] shadow-lg print:shadow-none shrink-0 transition-all border border-slate-200/80 print:border-none"
              :style="canvasElementStyle"
            >
            <!-- Kop Surat -->
            <div class="border-b-[3px] border-black pb-3 mb-4 flex items-center gap-4">
              <div class="w-20 h-20 flex items-center justify-center bg-white shrink-0">
                <img
                  :src="customKop.logo || '/logoMadrasah.webp'"
                  alt="Logo Madrasah"
                  class="max-w-full max-h-full object-contain"
                />
              </div>

              <div class="flex-1 text-center px-2">
                <h2 class="text-lg font-bold uppercase leading-tight">{{ customKop.name }}</h2>
                <p class="text-[9px] font-medium leading-tight mt-0.5">
                  NSM: {{ customKop.nsm }} | NPSN: {{ customKop.npsn }} | Akreditasi: {{ customKop.akreditasi }}
                </p>
                <p v-if="customKop.address" class="text-[8px] font-medium leading-tight opacity-80">
                  {{ customKop.address }}
                </p>
                <div class="mt-1 text-base font-bold border-t-2 border-black pt-1 uppercase">
                  {{ displayExamName }}
                </div>
              </div>

              <div class="w-20 h-20 flex items-center justify-center bg-white shrink-0">
                <qrcode-vue :value="qrDataText" :size="72" level="M" render-as="svg" />
              </div>
            </div>

            <!-- Student & Exam Information Header -->
            <div class="grid grid-cols-2 gap-x-10 gap-y-1 mb-4">
              <div class="space-y-0.5">
                <div class="flex items-center gap-2">
                  <span class="w-24 text-[11px] font-bold uppercase">Nama Lengkap</span>
                  <span>:</span>
                  <div class="flex-1 border-b border-black h-4"></div>
                </div>
                <div class="flex items-center gap-2">
                  <span class="w-24 text-[11px] font-bold uppercase">No. Peserta</span>
                  <span>:</span>
                  <div class="flex-1 border-b border-black h-4"></div>
                </div>
                <div class="flex items-center gap-2">
                  <span class="w-24 text-[11px] font-bold uppercase">Mapel</span>
                  <span>:</span>
                  <div class="flex-1 border-b border-black h-4 text-[11px] font-bold px-1 uppercase leading-tight">
                    {{ activeSubject }}
                  </div>
                </div>
              </div>
              <div class="space-y-0.5">
                <div class="flex items-center gap-2">
                  <span class="w-24 text-[11px] font-bold uppercase">Kelas</span>
                  <span>:</span>
                  <div class="flex-1 border-b border-black h-4 text-[11px] font-bold px-1 uppercase leading-tight">
                    {{ activeGrade ? 'Kelas ' + activeGrade : '' }}
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <span class="w-24 text-[11px] font-bold uppercase">Hari / Tanggal</span>
                  <span>:</span>
                  <div class="flex-1 border-b border-black h-4"></div>
                </div>
                <div class="flex items-center gap-2">
                  <span class="w-24 text-[11px] font-bold uppercase">Tanda Tangan</span>
                  <span>:</span>
                  <div class="flex-1 border-b border-black h-4"></div>
                </div>
              </div>
            </div>

            <!-- Section I: Pilihan Ganda -->
            <div v-if="config.mcCount > 0" class="mb-4">
              <div class="border-y-2 border-black py-1 mb-3">
                <div class="flex justify-between items-center">
                  <h3 class="text-[11px] font-bold uppercase italic">I. Pilihan Ganda</h3>
                  <div class="flex items-center gap-3">
                    <span class="text-[9px] font-medium italic">
                      *(Hitamkan/Silang pada kotak jawaban yang dianggap benar)
                    </span>
                    <div class="flex items-center gap-2">
                      <span class="text-[8px] font-medium">Contoh:</span>
                      <div class="flex gap-1">
                        <div class="w-4 h-4 border border-black flex items-center justify-center">
                          <svg class="w-3 h-3" viewBox="0 0 12 12">
                            <line x1="2" y1="2" x2="10" y2="10" stroke="black" stroke-width="1.5" />
                            <line x1="10" y1="2" x2="2" y2="10" stroke="black" stroke-width="1.5" />
                          </svg>
                        </div>
                        <span class="text-[8px] self-center">atau</span>
                        <div
                          class="w-4 h-4 border border-black bg-black"
                          style="-webkit-print-color-adjust: exact; print-color-adjust: exact;"
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-4 gap-x-4 gap-y-3">
                <div v-for="(group, groupIdx) in mcLayout" :key="groupIdx" class="border border-black p-1">
                  <div v-for="n in group" :key="n" class="flex items-center gap-1 py-0.5">
                    <span class="w-5 text-[10px] font-bold text-right">{{ n }}.</span>
                    <div class="flex gap-1.5">
                      <div
                        v-for="opt in options.slice(0, config.optionsPerQuestion)"
                        :key="opt"
                        class="w-5 h-5 border border-black flex items-center justify-center text-[11px] font-bold uppercase"
                      >
                        {{ opt }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Section II: Isian Singkat -->
            <div v-if="config.isianCount > 0" class="mb-4">
              <div class="border-y-2 border-black py-1 mb-3 flex justify-between items-center">
                <h3 class="text-[11px] font-bold uppercase italic">II. Isian Singkat</h3>
                <span class="text-[9px] font-medium italic">*(Jawablah dengan singkat dan tepat pada baris yang tersedia)</span>
              </div>
              <div class="grid" :class="config.isianCount > 5 ? 'grid-cols-2 gap-x-8' : 'grid-cols-1'">
                <div v-for="(group, gIdx) in isianLayout" :key="gIdx" class="space-y-1">
                  <div v-for="n in group" :key="n" class="flex items-start gap-2">
                    <div class="text-[11px] font-bold min-w-5 h-6 flex items-center">{{ n }}.</div>
                    <div class="flex-1">
                      <div class="w-full border-b border-black h-6"></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Section III: Uraian -->
            <div v-if="config.showUraian" class="flex-1 flex flex-col mt-4 min-h-0">
              <div class="border-y-2 border-black py-1 mb-3 flex justify-between items-center shrink-0">
                <h3 class="text-[11px] font-bold uppercase italic">III. Uraian</h3>
                <span class="text-[9px] font-medium italic">*(Jawablah dengan jelas dan rinci pada baris yang tersedia)</span>
              </div>
              <div
                class="flex-1 border-t border-black mt-4 min-h-35"
                style="background-image: linear-gradient(transparent 27px, #000 27px); background-size: 100% 28px; -webkit-print-color-adjust: exact; print-color-adjust: exact;"
              ></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  </div>
</template>

<style scoped>
.f4-page {
  /* F4 size: 215.9mm x 330mm */
  width: 215.9mm;
  min-height: 330mm;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  page: f4;
}

.a4-page {
  /* A4 size: 210mm x 297mm */
  width: 210mm;
  min-height: 297mm;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  page: a4;
}

/* Adjust layout for A4 - smaller spacing */
.a4-page .border-b-\[3px\] {
  padding-bottom: 8px !important;
  margin-bottom: 12px !important;
}

.a4-page .mb-4 {
  margin-bottom: 12px !important;
}

.a4-page .gap-y-3 {
  row-gap: 8px !important;
}

.a4-page .h-6 {
  height: 20px !important;
}

@media print {
  @page {
    margin: 0;
  }

  @page f4 {
    size: 215.9mm 330mm;
  }

  @page a4 {
    size: A4;
  }

  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  html,
  body {
    margin: 0 !important;
    padding: 0 !important;
    background: white !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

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

  #f4-canvas {
    position: absolute !important;
    left: 0 !important;
    top: 0 !important;
    margin: 0 !important;
    padding: 8mm !important;
    box-shadow: none !important;
    border: none !important;
    transform: none !important;
    background: white !important;
    display: flex !important;
  }

  #f4-canvas.f4-page {
    width: 215.9mm !important;
    height: 330mm !important;
  }

  #f4-canvas.a4-page {
    width: 210mm !important;
    height: 297mm !important;
    padding: 6mm !important;
  }
}
</style>