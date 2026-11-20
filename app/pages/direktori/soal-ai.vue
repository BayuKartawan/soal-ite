<script setup lang="ts">
definePageMeta({
  name: 'Soal AI',
  alias: ['/soal-ai', '/direktori/buat-soal', '/buat-soal'],
  requiresApiKey: true,
  hideMobileNav: true,
  breadcrumbs: [
    { label: 'Direktori', to: '/direktori' },
    { label: 'Soal AI' }
  ]
})

import { ref, onMounted, onUnmounted, computed, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Sparkles,
  Download,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  PenLine,
  SlidersHorizontal,
  ChevronDown,
  ClipboardList,
  Plus
} from 'lucide-vue-next'

import ApiKeyModal from '../../components/ApiKeyModal.vue'
import PercentageModal from '../../components/PercentageModal.vue'
import AppButton from '../../components/AppButton.vue'
import SoalAiConfigForm from '../../components/soal-ai/SoalAiConfigForm.vue'
import SoalAiQuestionCard from '../../components/soal-ai/SoalAiQuestionCard.vue'
import SoalAiDownloadModal from '../../components/soal-ai/SoalAiDownloadModal.vue'
import SoalAiProgressModal from '../../components/soal-ai/SoalAiProgressModal.vue'
import SoalAiSkeleton from '../../components/soal-ai/SoalAiSkeleton.vue'

import { useSoalAiConfig } from '../../composables/useSoalAiConfig'
import { useSoalAiGenerator } from '../../composables/useSoalAiGenerator'
import { useSoalAiDocx } from '../../composables/useSoalAiDocx'
import { useNotification } from '../../composables/useNotification'
import { currentApiKey, loadApiKey } from '../../composables/useCommonData'
import type { QuestionItem } from '~/types/quiz'

const route = useRoute()
const router = useRouter()
const showConfig = ref<boolean>(!route.query.id)
const showPercentageModal = ref<boolean>(false)
const isLoadingQuiz = ref<boolean>(!!route.query.id)
const { notify } = useNotification()

// 1. Config Composable
const {
  curricula,
  subjects,
  grades,
  examTypes,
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
} = useSoalAiConfig()

// 2. Generator Composable
const {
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
  loadQuizFromHistory,
  generateQuestions,
  saveToHistory,
  editInSoalManual,
  goToKisiKisi
} = useSoalAiGenerator(config, isUjianMadrasah, activeGrades, hasValidQuestionCount, totalQuestions)

// 3. Docx Composable
const {
  showDownloadModal,
  downloadConfig,
  isDownloading: isDownloadingDocx,
  downloadAsDocx
} = useSoalAiDocx()

// Pagination
const currentPage = ref<number>(1)
const itemsPerPage: number = 20

const paginatedResults = computed<QuestionItem[]>(() => {
  if (!results.value) return []
  const start = (currentPage.value - 1) * itemsPerPage
  const end = start + itemsPerPage
  return results.value.slice(start, end)
})

const totalPages = computed<number>(() => {
  if (!results.value) return 0
  return Math.ceil(results.value.length / itemsPerPage)
})

const questionsTopRef = ref<HTMLElement | null>(null)

const goToPage = async (page: number): Promise<void> => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
    await nextTick()
    if (questionsTopRef.value) {
      questionsTopRef.value.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}

// Helper untuk memeriksa API Key Gemini dari D1
const checkApiKey = async (): Promise<boolean> => {
  const key = currentApiKey.value || await loadApiKey()
  return !!(key && key.trim())
}

const handleCloseApiKeyModal = async (): Promise<void> => {
  showApiKeyModal.value = false
  // Jika belum ada API Key, jangan izinkan mengakses halaman soal ai
  const hasKey = await checkApiKey()
  if (!hasKey) {
    router.replace('/direktori')
  }
}

// Helper untuk reset saat buat soal baru
const initNewQuiz = async (): Promise<void> => {
  resetConfig()
  currentHistoryId.value = null
  results.value = null
  currentPage.value = 1
  showConfig.value = true
  isLoadingQuiz.value = false

  const hasKey = await checkApiKey()
  if (!hasKey) {
    showApiKeyModal.value = true
  }
}

// Synchronize exam date & time between config and download modal
const syncDateToDownloadConfig = (): void => {
  if (config.value.examDate) downloadConfig.value.examDate = config.value.examDate
  if (config.value.examStartTime) downloadConfig.value.examStartTime = config.value.examStartTime
  if (config.value.examEndTime) downloadConfig.value.examEndTime = config.value.examEndTime
}

const syncDownloadConfigToConfig = (): void => {
  if (downloadConfig.value.examDate) config.value.examDate = downloadConfig.value.examDate
  if (downloadConfig.value.examStartTime) config.value.examStartTime = downloadConfig.value.examStartTime
  if (downloadConfig.value.examEndTime) config.value.examEndTime = downloadConfig.value.examEndTime
}

// Lifecycle & URL Watchers
onMounted(async () => {
  const historyId = route.query.id as string | undefined
  if (historyId) {
    isLoadingQuiz.value = true
    try {
      const loaded = await loadQuizFromHistory(historyId)
      if (!loaded) {
        await initNewQuiz()
      } else {
        currentPage.value = 1
        showConfig.value = false
        syncDateToDownloadConfig()
      }
    } catch (e) {
      console.error('Gagal memuat kuis:', e)
      await initNewQuiz()
    } finally {
      isLoadingQuiz.value = false
    }
  } else {
    await initNewQuiz()
  }

  const hasKey = await checkApiKey()
  if (!hasKey) {
    showApiKeyModal.value = true
  }

  // Scroll detection for FAB
  window.addEventListener('scroll', handleScroll, { capture: true, passive: true })
  handleScroll()
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll, true)
})

watch(() => route.query.id, async (newId) => {
  if (newId) {
    isLoadingQuiz.value = true
    try {
      const loaded = await loadQuizFromHistory(newId as string)
      if (!loaded) {
        await initNewQuiz()
      } else {
        currentPage.value = 1
        showConfig.value = false
        syncDateToDownloadConfig()
      }
    } catch (e) {
      console.error('Gagal memuat kuis:', e)
      await initNewQuiz()
    } finally {
      isLoadingQuiz.value = false
    }
  } else {
    isLoadingQuiz.value = false
    await initNewQuiz()
  }

  const hasKey = await checkApiKey()
  if (!hasKey) {
    showApiKeyModal.value = true
  }
})

// Handlers
const handleReset = (): void => {
  isLoadingQuiz.value = false
  initNewQuiz()
  if (route.query.id) {
    router.replace({ query: {} })
  }
  notify('Formulir pembuatan soal di-reset', 'info')
}

const handleGenerate = (): void => {
  generateQuestions(() => {
    currentPage.value = 1
  })
}

const handleDownload = async (): Promise<void> => {
  syncDownloadConfigToConfig()
  if (results.value && currentHistoryId.value) {
    saveToHistory(results.value, currentHistoryId.value)
  }
  await downloadAsDocx(results, config, displayExamName, totalQuestions)
}

const handleEditInSoalManual = (): void => {
  syncDownloadConfigToConfig()
  editInSoalManual()
}

// Floating Action Button (FAB) state & actions
const isFabOpen = ref<boolean>(false)
const headerWrapperRef = ref<HTMLElement | null>(null)
const isHeaderHidden = ref<boolean>(false)

const handleScroll = (): void => {
  if (headerWrapperRef.value) {
    const rect = headerWrapperRef.value.getBoundingClientRect()
    const mainEl = document.querySelector('main')
    const containerTop = mainEl ? mainEl.getBoundingClientRect().top : 0
    isHeaderHidden.value = rect.bottom <= containerTop
  } else {
    const mainEl = document.querySelector('main')
    const scrollY = Math.max(
      mainEl ? mainEl.scrollTop : 0,
      window.scrollY || document.documentElement.scrollTop || 0
    )
    isHeaderHidden.value = scrollY > 120
  }

  if (!isHeaderHidden.value && isFabOpen.value) {
    isFabOpen.value = false
  }
}

const toggleFab = (): void => {
  isFabOpen.value = !isFabOpen.value
}

const closeFab = (): void => {
  isFabOpen.value = false
}

const handleFabDownload = (): void => {
  closeFab()
  showDownloadModal.value = true
}

const handleFabEdit = (): void => {
  closeFab()
  handleEditInSoalManual()
}

const handleFabKisiKisi = (): void => {
  closeFab()
  goToKisiKisi()
}

// Section Header Helpers
const getSectionHeader = (index: number): string | null => {
  if (!results.value || index === 0) return null

  const currentType = results.value[index].tipe
  const prevType = results.value[index - 1].tipe

  if (currentType !== prevType) {
    if (currentType === 'isian') return 'B. ISIAN SINGKAT'
    if (currentType === 'uraian') return 'C. URAIAN'
  }
  return null
}

const getFirstSectionHeader = (): string | null => {
  if (!results.value || results.value.length === 0) return null
  const firstType = results.value[0].tipe
  if (firstType === 'pilgan') return 'A. PILIHAN GANDA'
  if (firstType === 'isian') return 'B. ISIAN SINGKAT'
  if (firstType === 'uraian') return 'C. URAIAN'
  return null
}
</script>

<template>
  <div class="space-y-4 sm:space-y-6 animate-in fade-in duration-500 pb-20">

    <!-- Header Section -->
    <div ref="headerWrapperRef">
      <PageHeader :title="config.subject ? ('Soal ' + config.subject) : 'Soal'" back-to="/direktori"
        back-label="Kembali">
        <template #title v-if="isLoadingQuiz">
          <div class="skeleton h-6 sm:h-7 w-48 sm:w-60 rounded-xl inline-block"></div>
        </template>
        <template #actions>
          <div v-if="isLoadingQuiz" class="grid grid-cols-2 sm:flex sm:items-center w-full sm:w-auto gap-1.5 sm:gap-2">
            <div class="skeleton h-8 w-28 sm:w-32 rounded-xl"></div>
            <div class="skeleton h-8 w-20 sm:w-24 rounded-xl"></div>
            <div class="skeleton h-8 w-24 sm:w-28 rounded-xl"></div>
            <div class="skeleton h-8 w-20 sm:w-24 rounded-xl"></div>
          </div>
          <div v-else class="grid grid-cols-2 sm:flex sm:items-center w-full sm:w-auto gap-1.5 sm:gap-2">
            <!-- Tombol Buka / Tutup Konfigurasi -->
            <AppButton variant="secondary" size="sm" :icon="SlidersHorizontal" :icon-right="ChevronDown"
              :icon-right-class="['hidden sm:inline transition-transform duration-200', { 'rotate-180': showConfig }]"
              :label="showConfig ? 'Tutup Konfigurasi' : 'Konfigurasi'"
              :title="showConfig ? 'Sembunyikan Konfigurasi' : 'Tampilkan Konfigurasi'"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              :class="{ 'text-indigo-600 dark:text-indigo-400 border-indigo-300 dark:border-indigo-500/30': showConfig }"
              @click="showConfig = !showConfig" />

            <!-- Tombol Edit dengan Soal Manual -->
            <AppButton v-if="currentHistoryId || results" variant="secondary" size="sm" :icon="PenLine" label="Edit"
              title="Edit dan kustomisasi butir soal ini di editor manual"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              @click="handleEditInSoalManual" />

            <!-- Tombol Kisi-kisi -->
            <AppButton v-if="currentHistoryId || results" variant="secondary" size="sm" :icon="ClipboardList"
              label="Kisi-kisi" title="Buka atau buat kisi-kisi untuk butir soal ini"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              @click="goToKisiKisi" />

            <!-- Tombol Unduh DOCX -->
            <AppButton v-if="results && results.length > 0" variant="primary" size="sm" :icon="Download"
              :label="isDownloadingDocx ? 'Mengunduh...' : 'Unduh'"
              :loading="isDownloadingDocx"
              :loading-text="'Mengunduh...'"
              :disabled="isDownloadingDocx"
              title="Unduh soal ke format dokumen Microsoft Word (.docx)"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              @click="showDownloadModal = true" />
          </div>
        </template>
      </PageHeader>
    </div>

    <!-- Skeleton Loading saat membuka ID soal yang sudah dibuat -->
    <SoalAiSkeleton v-if="isLoadingQuiz" :show-config="showConfig" />

    <div v-else class="flex flex-col gap-4 sm:gap-6">
      <!-- Config Panel Form (Component) -->
      <div v-show="showConfig" class="w-full space-y-4 sm:space-y-6">
        <SoalAiConfigForm :config="config" :loading="loading" :is-ujian-madrasah="isUjianMadrasah"
          :is-percentage-valid="isPercentageValid" :has-valid-question-count="hasValidQuestionCount"
          :is-config-valid="isConfigValid"
          :has-generated="!!(results && results.length > 0)"
          :total-questions="totalQuestions" :curricula="curricula" :subjects="subjects" :grades="grades"
          :exam-types="examTypes" :topic-textareas="topicTextareas" @generate="handleGenerate" @reset="handleReset"
          @add-topic="addTopic" @remove-topic="removeTopic" @topic-input="handleTopicInput"
          @sync-topic-height="syncTopicHeight" @open-percentage-modal="showPercentageModal = true" />
      </div>

      <!-- Result Panel -->
      <div class="w-full space-y-4 sm:space-y-6">
        <!-- Empty State -->
        <div v-if="!results && !loading"
          class="min-h-72 sm:min-h-96 rounded-2xl sm:rounded-3xl border border-dashed border-slate-300 dark:border-white/10 flex flex-col items-center justify-center p-6 sm:p-12 text-center bg-white/40 dark:bg-slate-900/20">
          <div
            class="w-14 h-14 sm:w-20 sm:h-20 bg-slate-200 dark:bg-white/5 rounded-full flex items-center justify-center mb-4 sm:mb-6">
            <Sparkles :size="24" class="text-slate-400 dark:text-gray-600 sm:w-8 sm:h-8" />
          </div>
          <h3 class="text-base sm:text-xl font-bold text-slate-900 dark:text-white mb-1.5 sm:mb-2">
            Belum ada soal dihasilkan
          </h3>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-gray-500 max-w-sm">
            Lengkapi data Kurikulum, Mapel, dan Materi di panel konfigurasi untuk mulai membuat soal.
          </p>
        </div>

        <!-- Loading State -->
        <div v-if="loading"
          class="min-h-72 sm:min-h-96 rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/10 flex flex-col items-center justify-center p-6 sm:p-12 text-center bg-white/40 dark:bg-slate-900/20 space-y-4">
          <div class="relative w-16 h-16 sm:w-20 sm:h-20">
            <div class="absolute inset-0 rounded-full border-4 border-indigo-500/20"></div>
            <div class="absolute inset-0 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin">
            </div>
            <div class="absolute inset-3 sm:inset-4 rounded-full bg-indigo-500/10 flex items-center justify-center">
              <BrainCircuit :size="22" class="text-indigo-400 sm:w-8 sm:h-8 animate-pulse" />
            </div>
          </div>
          <div class="space-y-1 max-w-md">
            <h3 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              AI sedang menyusun butir soal...
            </h3>
            <p class="text-xs sm:text-sm text-slate-500 dark:text-gray-400">{{ loadingMessage }}</p>
          </div>

          <div class="flex items-center gap-2 pt-1">
            <AppButton
              variant="secondary"
              size="sm"
              label="Lihat Log & Status"
              class="btn-xs sm:btn-sm"
              @click="showProgressModal = true"
            />
            <button
              type="button"
              @click="cancelGeneration"
              class="px-3.5 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 transition-colors cursor-pointer"
            >
              Batalkan
            </button>
          </div>
        </div>

        <!-- Results List -->
        <div v-if="results && !loading" class="space-y-4 sm:space-y-6">
          <!-- Top Row: Jumlah Soal sejajar dengan Pagination Atas -->
          <div ref="questionsTopRef"
            class="flex flex-wrap items-center justify-between gap-2.5 px-2 sm:px-4 py-2 border-b border-slate-200 dark:border-white/5 scroll-mt-4 sm:scroll-mt-6">
            <div class="flex items-center gap-2">
              <h2 class="text-xs sm:text-base font-bold text-slate-900 dark:text-white">Daftar Soal</h2>
              <span
                class="px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-500/20">
                {{ results.length }} butir
              </span>
              <span v-if="config.model"
                class="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-200/60 dark:border-purple-500/20">
                AI: {{ config.model }}
              </span>
            </div>

            <!-- Pagination Controls Top -->
            <div v-if="totalPages > 1" class="flex items-center gap-1 sm:gap-1.5">
              <AppButton variant="secondary" size="xs" :icon="ChevronLeft" :disabled="currentPage === 1"
                class="p-1 sm:p-1.5" title="Halaman sebelumnya" @click="goToPage(currentPage - 1)" />

              <div class="flex gap-0.5 sm:gap-1">
                <AppButton v-for="page in totalPages" :key="page"
                  :variant="currentPage === page ? 'primary' : 'secondary'" size="xs" :label="String(page)"
                  :title="'Buka halaman ' + page" class="w-6 h-6 sm:w-8 sm:h-8 p-0 text-[10px] sm:text-xs"
                  @click="goToPage(page)" />
              </div>

              <AppButton variant="secondary" size="xs" :icon="ChevronRight" :disabled="currentPage === totalPages"
                class="p-1 sm:p-1.5" title="Halaman berikutnya" @click="goToPage(currentPage + 1)" />
            </div>
          </div>

          <div class="space-y-3 sm:space-y-4">
            <!-- Section Header for First Item on Page -->
            <div v-if="currentPage === 1 && getFirstSectionHeader()" class="px-2 sm:px-4">
              <h3 class="text-sm sm:text-lg font-bold text-slate-900 dark:text-white mb-1.5 sm:mb-2">
                {{ getFirstSectionHeader() }}
              </h3>
              <div class="h-0.5 sm:h-1 w-12 sm:w-16 bg-indigo-600 rounded-full"></div>
            </div>

            <div v-for="(q, index) in paginatedResults" :key="'q-' + q.tipe + '-' + q.no">
              <!-- Section Headers saat berganti tipe soal -->
              <div v-if="getSectionHeader((currentPage - 1) * itemsPerPage + index)"
                class="px-2 sm:px-4 mt-6 sm:mt-8 mb-3 sm:mb-4">
                <h3 class="text-sm sm:text-lg font-bold text-slate-900 dark:text-white mb-1.5 sm:mb-2">
                  {{ getSectionHeader((currentPage - 1) * itemsPerPage + index) }}
                </h3>
                <div class="h-0.5 sm:h-1 w-12 sm:w-16 bg-indigo-600 rounded-full"></div>
              </div>

              <!-- Question Card Subcomponent -->
              <SoalAiQuestionCard :question="q" />
            </div>
          </div>

          <!-- Pagination Controls Bottom -->
          <div v-if="totalPages > 1"
            class="flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 pt-3 sm:pt-4">
            <AppButton variant="secondary" size="sm" :icon="ChevronLeft" :disabled="currentPage === 1"
              class="btn-xs sm:btn-sm p-1.5 sm:p-2" title="Halaman sebelumnya" @click="goToPage(currentPage - 1)" />

            <span class="text-[11px] sm:text-sm text-slate-600 dark:text-gray-400 font-semibold px-2 sm:px-4">
              Halaman {{ currentPage }} dari {{ totalPages }}
            </span>

            <AppButton variant="secondary" size="sm" :icon="ChevronRight" :disabled="currentPage === totalPages"
              class="btn-xs sm:btn-sm p-1.5 sm:p-2" title="Halaman berikutnya" @click="goToPage(currentPage + 1)" />
          </div>
        </div>
      </div>
    </div>

    <!-- Modals -->
    <ApiKeyModal :show="showApiKeyModal" @close="handleCloseApiKeyModal" />
    <PercentageModal :show="showPercentageModal" :activeGrades="activeGrades" v-model="config.gradePercentages"
      @update:show="val => showPercentageModal = val" />
    <SoalAiDownloadModal :show="showDownloadModal" :download-config="downloadConfig" :is-downloading="isDownloadingDocx" @close="showDownloadModal = false"
      @download="handleDownload" />
    <SoalAiProgressModal
      :is-open="showProgressModal"
      :loading="loading"
      :loading-message="loadingMessage"
      :logs="generationLogs"
      :elapsed-seconds="elapsedSeconds"
      :current-attempt="currentAttempt"
      :error="generationError"
      :subject-title="config.subject ? ('Soal ' + config.subject) : 'Soal Evaluasi'"
      :total-questions="totalQuestions"
      @cancel="cancelGeneration"
      @retry="handleGenerate"
      @close="closeProgressModal"
      @open-api-settings="router.push('/pengaturan/api-key')"
    />

    <!-- Backdrop for click-away -->
    <div
      v-if="isFabOpen"
      class="fixed inset-0 z-30 bg-black/10 dark:bg-black/20 backdrop-blur-[1px] transition-opacity"
      @click="closeFab"
    ></div>

    <!-- Floating Action Button (Speed Dial) in Bottom-Right Corner -->
    <transition
      enter-active-class="transition-all duration-300 ease-out"
      enter-from-class="opacity-0 translate-y-8 scale-75"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition-all duration-200 ease-in"
      leave-from-class="opacity-100 translate-y-0 scale-100"
      leave-to-class="opacity-0 translate-y-8 scale-75"
    >
      <div
        v-if="!isLoadingQuiz && results && results.length > 0 && isHeaderHidden"
        class="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-3 print:hidden"
      >
      <!-- Speed Dial Actions (Stack vertically above main button) -->
      <transition
        enter-active-class="transition-all duration-200 ease-out"
        enter-from-class="opacity-0 translate-y-4 scale-95"
        enter-to-class="opacity-100 translate-y-0 scale-100"
        leave-active-class="transition-all duration-150 ease-in"
        leave-from-class="opacity-100 translate-y-0 scale-100"
        leave-to-class="opacity-0 translate-y-3 scale-95"
      >
        <div v-if="isFabOpen" class="flex flex-col items-end gap-2.5">
          <!-- Tombol Unduh -->
          <div class="flex items-center gap-2.5 group">
            <span class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-900/85 dark:bg-slate-800 text-white shadow-md backdrop-blur-xs select-none">
              Unduh
            </span>
            <button
              type="button"
              @click="handleFabDownload"
              class="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg hover:shadow-indigo-500/30 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
              title="Unduh Soal (.docx)"
              aria-label="Unduh Soal"
            >
              <Download :size="20" />
            </button>
          </div>

          <!-- Tombol Edit -->
          <div class="flex items-center gap-2.5 group">
            <span class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-900/85 dark:bg-slate-800 text-white shadow-md backdrop-blur-xs select-none">
              Edit
            </span>
            <button
              type="button"
              @click="handleFabEdit"
              class="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg hover:shadow-emerald-500/30 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
              title="Edit di Soal Manual"
              aria-label="Edit di Soal Manual"
            >
              <PenLine :size="20" />
            </button>
          </div>

          <!-- Tombol Kisi-kisi -->
          <div class="flex items-center gap-2.5 group">
            <span class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-900/85 dark:bg-slate-800 text-white shadow-md backdrop-blur-xs select-none">
              Kisi-kisi
            </span>
            <button
              type="button"
              @click="handleFabKisiKisi"
              class="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-amber-500 hover:bg-amber-600 text-white shadow-lg hover:shadow-amber-500/30 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
              title="Kisi-kisi Ujian"
              aria-label="Kisi-kisi Ujian"
            >
              <ClipboardList :size="20" />
            </button>
          </div>
        </div>
      </transition>

      <!-- Main Action Button (FAB) -->
      <button
        type="button"
        @click="toggleFab"
        class="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-linear-to-br from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-xl hover:shadow-indigo-500/35 flex items-center justify-center transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer focus:outline-hidden ring-4 ring-white/20 dark:ring-white/10"
        :class="{ 'rotate-45 bg-slate-800! dark:bg-slate-700! ring-slate-800/20! shadow-slate-900/40': isFabOpen }"
        :title="isFabOpen ? 'Tutup menu aksi' : 'Menu aksi soal'"
        aria-label="Menu Aksi"
      >
        <Plus :size="24" class="transition-transform duration-300" />
      </button>
    </div>
    </transition>

  </div>
</template>