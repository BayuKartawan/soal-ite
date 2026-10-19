<script setup lang="ts">
import { ref, onMounted, computed, watch, nextTick } from 'vue'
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
  ClipboardList
} from 'lucide-vue-next'

import ApiKeyModal from '../../components/ApiKeyModal.vue'
import PercentageModal from '../../components/PercentageModal.vue'
import AppButton from '../../components/AppButton.vue'
import SoalAiConfigForm from '../../components/soal-ai/SoalAiConfigForm.vue'
import SoalAiQuestionCard from '../../components/soal-ai/SoalAiQuestionCard.vue'
import SoalAiDownloadModal from '../../components/soal-ai/SoalAiDownloadModal.vue'

import { useSoalAiConfig } from '../../composables/useSoalAiConfig'
import { useSoalAiGenerator } from '../../composables/useSoalAiGenerator'
import { useSoalAiDocx } from '../../composables/useSoalAiDocx'
import type { QuestionItem } from '../../types/soalAi'

const route = useRoute()
const router = useRouter()
const showConfig = ref<boolean>(true)
const showPercentageModal = ref<boolean>(false)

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
  results,
  currentHistoryId,
  loadQuizFromHistory,
  generateQuestions,
  editInSoalManual,
  goToKisiKisi
} = useSoalAiGenerator(config, isUjianMadrasah, activeGrades, hasValidQuestionCount, totalQuestions)

// 3. Docx Composable
const {
  showDownloadModal,
  downloadConfig,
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

// Helper untuk memeriksa API Key Gemini
const checkApiKey = (): boolean => {
  const key = localStorage.getItem('gemini_api_key')
  return !!(key && key.trim())
}

const handleCloseApiKeyModal = (): void => {
  showApiKeyModal.value = false
  // Jika belum ada API Key, jangan izinkan mengakses halaman soal ai
  if (!checkApiKey()) {
    router.replace('/direktori')
  }
}

// Helper untuk reset saat buat soal baru
const initNewQuiz = (): void => {
  resetConfig()
  currentHistoryId.value = null
  results.value = null
  currentPage.value = 1
  showConfig.value = true

  if (!checkApiKey()) {
    showApiKeyModal.value = true
  }
}

// Lifecycle & URL Watchers
onMounted(() => {
  const historyId = route.query.id as string | undefined
  if (historyId) {
    const loaded = loadQuizFromHistory(historyId)
    if (!loaded) {
      initNewQuiz()
    } else {
      currentPage.value = 1
      showConfig.value = false
    }
  } else {
    initNewQuiz()
  }

  if (!checkApiKey()) {
    showApiKeyModal.value = true
  }
})

watch(() => route.query.id, (newId) => {
  if (newId) {
    const loaded = loadQuizFromHistory(newId as string)
    if (!loaded) {
      initNewQuiz()
    } else {
      currentPage.value = 1
      showConfig.value = false
    }
  } else {
    initNewQuiz()
  }

  if (!checkApiKey()) {
    showApiKeyModal.value = true
  }
})

// Handlers
const handleReset = (): void => {
  initNewQuiz()
  if (route.query.id) {
    router.replace({ query: {} })
  }
}

const handleGenerate = (): void => {
  generateQuestions(() => {
    currentPage.value = 1
  })
}

const handleDownload = (): void => {
  downloadAsDocx(results, config, displayExamName, totalQuestions)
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
    <PageHeader :title="config.subject ? ('Soal ' + config.subject) : 'Soal'" back-to="/direktori"
      back-label="Kembali ke Direktori">
      <template #actions>
        <div class="grid grid-cols-2 sm:flex sm:items-center w-full sm:w-auto gap-1.5 sm:gap-2">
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
            @click="editInSoalManual" />

          <!-- Tombol Kisi-kisi -->
          <AppButton v-if="currentHistoryId || results" variant="secondary" size="sm" :icon="ClipboardList"
            label="Kisi-kisi" title="Buka atau buat kisi-kisi untuk butir soal ini"
            class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
            @click="goToKisiKisi" />

          <!-- Tombol Unduh DOCX -->
          <AppButton v-if="results && results.length > 0" variant="primary" size="sm" :icon="Download" label="Unduh"
            title="Unduh soal ke format dokumen Microsoft Word (.docx)"
            class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
            @click="showDownloadModal = true" />
        </div>
      </template>
    </PageHeader>

    <div class="flex flex-col gap-4 sm:gap-6">
      <!-- Config Panel Form (Component) -->
      <div v-show="showConfig" class="w-full space-y-4 sm:space-y-6">
        <SoalAiConfigForm :config="config" :loading="loading" :is-ujian-madrasah="isUjianMadrasah"
          :is-percentage-valid="isPercentageValid" :has-valid-question-count="hasValidQuestionCount"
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
          class="min-h-72 sm:min-h-96 rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/10 flex flex-col items-center justify-center p-6 sm:p-12 text-center bg-white/40 dark:bg-slate-900/20">
          <div class="relative w-16 h-16 sm:w-24 sm:h-24 mb-4 sm:mb-8">
            <div class="absolute inset-0 rounded-full border-4 border-indigo-500/20"></div>
            <div class="absolute inset-0 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin">
            </div>
            <div class="absolute inset-3 sm:inset-4 rounded-full bg-indigo-500/10 flex items-center justify-center">
              <BrainCircuit :size="22" class="text-indigo-400 sm:w-8 sm:h-8" />
            </div>
          </div>
          <h3 class="text-base sm:text-xl font-bold text-slate-900 dark:text-white mb-1.5 sm:mb-2">
            AI sedang memproses...
          </h3>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-gray-500">{{ loadingMessage }}</p>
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
    <SoalAiDownloadModal :show="showDownloadModal" :download-config="downloadConfig" @close="showDownloadModal = false"
      @download="handleDownload" />

  </div>
</template>