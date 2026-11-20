<script setup lang="ts">
definePageMeta({
  name: 'Soal Manual',
  alias: ['/soal-manual', '/direktori/input-manual', '/input-manual'],
  hideMobileNav: true,
  breadcrumbs: [
    { label: 'Direktori', to: '/direktori' },
    { label: 'Soal Manual' }
  ]
})

import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Plus,
  Download,
  PenLine,
  Save,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  AlertCircle,
  Printer,
  SlidersHorizontal,
  ChevronDown,
  Type
} from 'lucide-vue-next'

import ConfirmModal from '../../components/ConfirmModal.vue'
import AppButton from '../../components/AppButton.vue'
import SoalManualConfigForm from '../../components/soal-manual/SoalManualConfigForm.vue'
import SoalManualCard from '../../components/soal-manual/SoalManualCard.vue'
import SoalManualFab from '../../components/soal-manual/SoalManualFab.vue'
import TypographyModal from '../../components/soal-manual/TypographyModal.vue'
import SoalManualSkeleton from '../../components/soal-manual/SoalManualSkeleton.vue'

import { useNotification } from '../../composables/useNotification'
import { useSoalManualData } from '../../composables/useSoalManualData'
import { useTypography } from '../../composables/useTypography'
import { useSoalManualDocx } from '../../composables/useSoalManualDocx'
import type { QuestionItem } from '~/types/quiz'

const route = useRoute()
const router = useRouter()
const confirmModal = ref<any>(null)
const isLoadingQuiz = ref<boolean>(!!route.query.id)

// 1. Data & State Composable
const {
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
  loadHistoryToEditor,
  resetToNew,
  addQuestion: addQuestionItem,
  removeQuestionAt,
  handleImageUpload,
  removeImageAt,
  handlePastePilgan,
  saveData: executeSaveData,
  getTypeNumber
} = useSoalManualData()

// 2. Typography & Resize Composable
const {
  selectedFont,
  fontSize,
  inputFontClass,
  inputFontStyle,
  setFontSize,
  increaseFontSize,
  decreaseFontSize,
  resetFontSize,
  setFont,
  toggleFont,
  triggerResizeAll
} = useTypography()

const showTypographyModal = ref<boolean>(false)

// 3. Docx Generator Composable
const { downloadAsDocx } = useSoalManualDocx()

// Notification System
const { showToast, notify } = useNotification()

const handleSetFont = (font: 'regular' | 'arabic'): void => {
  setFont(font, (newFont) => {
    showToast(`Font diubah ke: ${newFont === 'arabic' ? 'Font Arab (Uthman Taha)' : 'Font Reguler'}`, 'info')
  })
}

const handleToggleFont = (): void => {
  toggleFont((newFont) => {
    showToast(`Font diubah ke: ${newFont === 'arabic' ? 'Font Arab (Uthman Taha)' : 'Font Reguler'}`, 'info')
  })
}

// Pagination
const currentPage = ref<number>(1)
const itemsPerPage = ref<number>(20)
const questionsTopRef = ref<HTMLElement | null>(null)

const totalPages = computed<number>(() => {
  return Math.ceil(questions.value.length / itemsPerPage.value) || 1
})

const paginatedQuestions = computed<QuestionItem[]>(() => {
  const start = (currentPage.value - 1) * itemsPerPage.value
  return questions.value.slice(start, start + itemsPerPage.value).map((q, idx) => {
    q.originalIndex = start + idx
    return q
  })
})

const setPage = async (page: number): Promise<void> => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
    await nextTick()
    if (questionsTopRef.value) {
      questionsTopRef.value.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}

const addQuestion = (type: string): void => {
  addQuestionItem(type)
  setTimeout(() => {
    currentPage.value = totalPages.value
  }, 0)
}

const handleRemoveQuestion = async (index: number): Promise<void> => {
  const result = await confirmModal.value.show(
    'Hapus Soal',
    'Apakah Anda yakin ingin menghapus soal ini? Data yang dihapus tidak dapat dikembalikan.',
    'Ya, Hapus',
    'Batal'
  )
  if (!result) return

  removeQuestionAt(index)
  if (currentPage.value > totalPages.value) {
    currentPage.value = Math.max(1, totalPages.value)
  }
}

// Scroll detection for FAB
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
}

const printPreview = (): void => {
  if (!isFormValid.value) {
    showToast('Harap lengkapi konfigurasi soal terlebih dahulu.', 'error')
    return
  }

  const printData = {
    config: config.value,
    questions: questions.value
  }

  sessionStorage.setItem('print_soal_data', JSON.stringify(printData))
  router.push('/direktori/print-soal')
}

const onDownloadDocx = (): void => {
  if (!isFormValid.value) return
  downloadAsDocx(
    config.value,
    questions.value,
    displayExamName.value,
    showToast,
    () => {
      showConfig.value = true
    }
  )
}

const onSaveData = async (): Promise<void> => {
  await executeSaveData(showToast)
}

onMounted(async () => {
  const queryId = route.query.id as string | undefined
  if (queryId) {
    isLoadingQuiz.value = true
    try {
      const loaded = await loadHistoryToEditor(queryId)
      if (!loaded) {
        resetToNew()
      }
    } catch (e) {
      console.error('Gagal memuat kuis ke editor:', e)
      resetToNew()
    } finally {
      isLoadingQuiz.value = false
    }
  } else {
    resetToNew()
  }

  window.addEventListener('scroll', handleScroll, { capture: true, passive: true })
  handleScroll()
  triggerResizeAll()
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll, true)
})

watch(() => route.query.id, async (newId) => {
  if (newId) {
    isLoadingQuiz.value = true
    try {
      const loaded = await loadHistoryToEditor(newId as string)
      if (!loaded) {
        resetToNew()
      }
    } catch (e) {
      console.error('Gagal memuat kuis ke editor:', e)
      resetToNew()
    } finally {
      isLoadingQuiz.value = false
    }
  } else {
    isLoadingQuiz.value = false
    resetToNew()
  }
  triggerResizeAll()
})

watch([selectedFont, fontSize, currentPage], () => {
  triggerResizeAll()
})
</script>

<template>
  <div class="space-y-6 animate-in fade-in duration-500 pb-20">
    <!-- Header Section -->
    <div ref="headerWrapperRef">
      <PageHeader
        :title="pageTitle"
        description="Penyusunan dan pengeditan butir soal secara mandiri tanpa AI"
        :icon="PenLine"
        icon-gradient="emerald"
        back-to="/direktori"
        back-label="Kembali"
      >
        <template #title v-if="isLoadingQuiz">
          <div class="skeleton h-6 sm:h-7 w-48 sm:w-60 rounded-xl inline-block"></div>
        </template>

        <template #badge>
          <div v-if="isLoadingQuiz" class="skeleton h-6 w-36 rounded-full inline-block"></div>
          <div
            v-else-if="currentHistoryId"
            class="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 rounded-full text-xs font-bold"
          >
            <span class="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
            Mengedit: {{ config.subject || 'Soal' }} ({{ sourceModel === 'manual' ? 'Manual' : 'AI' }})
          </div>
        </template>

        <template #actions>
          <div v-if="isLoadingQuiz" class="grid grid-cols-2 sm:flex sm:items-center w-full sm:w-auto gap-1.5 sm:gap-2">
            <div class="skeleton h-8 w-24 sm:w-28 rounded-xl"></div>
            <div class="skeleton h-8 w-24 sm:w-28 rounded-xl"></div>
            <div class="skeleton h-8 w-20 sm:w-24 rounded-xl"></div>
            <div class="skeleton h-8 w-20 sm:w-24 rounded-xl"></div>
            <div class="skeleton h-8 w-20 sm:w-24 rounded-xl"></div>
          </div>
          <div v-else class="grid grid-cols-2 sm:flex sm:items-center w-full sm:w-auto gap-1.5 sm:gap-2">
            <!-- Tombol Buka / Tutup Konfigurasi -->
            <AppButton
              v-if="!isFromSoalAi"
              variant="secondary"
              size="sm"
              :icon="SlidersHorizontal"
              :icon-right="ChevronDown"
              :icon-right-class="['hidden sm:inline transition-transform duration-200', { 'rotate-180': showConfig }]"
              :label="showConfig ? 'Tutup Konfigurasi' : 'Konfigurasi'"
              :title="showConfig ? 'Sembunyikan Konfigurasi' : 'Tampilkan Konfigurasi'"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              :class="{ 'text-indigo-600 dark:text-indigo-400 border-indigo-300 dark:border-indigo-500/30': showConfig }"
              @click="showConfig = !showConfig"
            />

            <!-- Tombol Format Teks (Modal) -->
            <AppButton
              variant="secondary"
              size="sm"
              :icon="Type"
              label="Format Teks"
              :title="`Atur jenis font dan ukuran teks (saat ini: ${selectedFont === 'arabic' ? 'Arab' : 'Reguler'}, ${fontSize}px)`"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              @click="showTypographyModal = true"
            />

            <!-- Tombol Simpan Progres -->
            <AppButton
              :variant="isFromSoalAi ? 'primary' : 'secondary'"
              size="sm"
              :icon="Save"
              :label="isSaving ? 'Menyimpan...' : saveButtonText"
              :loading="isSaving"
              :loading-text="'Menyimpan...'"
              :title="`${saveButtonText} progres butir soal`"
              :disabled="!isFormValid || questions.length === 0 || isSaving || isProcessingImage"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              :class="{ 'bg-emerald-600! text-white! border-emerald-600! hover:bg-emerald-700!': isFromSoalAi }"
              @click="onSaveData"
            />

            <!-- Tombol Pratinjau Cetak -->
            <AppButton
              v-if="!isFromSoalAi"
              variant="secondary"
              size="sm"
              :icon="Printer"
              label="Cetak"
              title="Pratinjau Cetak Soal"
              :disabled="!isFormValid || questions.length === 0"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              @click="printPreview"
            />

            <!-- Tombol Unduh DOCX -->
            <AppButton
              v-if="!isFromSoalAi"
              variant="primary"
              size="sm"
              :icon="Download"
              label="Unduh"
              title="Unduh File DOCX (.docx)"
              :disabled="!isFormValid || questions.length === 0"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              @click="onDownloadDocx"
            />
          </div>
        </template>
      </PageHeader>
    </div>

    <!-- Skeleton Loading saat buka ID soal manual yang sudah dibuat -->
    <SoalManualSkeleton v-if="isLoadingQuiz" :is-from-soal-ai="isFromSoalAi" />

    <div v-else class="flex flex-col gap-8">
      <!-- Config Panel -->
      <SoalManualConfigForm
        v-if="!isFromSoalAi && showConfig"
        v-model="config"
      />

      <!-- Content Area -->
      <div ref="questionsTopRef" class="w-full space-y-6 scroll-mt-6 sm:scroll-mt-8">
          <!-- Pagination Top -->
          <div
            v-if="questions.length > itemsPerPage"
            class="flex items-center justify-between bg-white dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200 dark:border-white/5"
          >
            <div class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">
              Halaman {{ currentPage }} dari {{ totalPages }}
            </div>
            <div class="flex gap-2">
              <button
                type="button"
                @click="setPage(currentPage - 1)"
                :disabled="currentPage === 1"
                class="p-2 bg-slate-100 dark:bg-white/5 rounded-xl disabled:opacity-30 hover:bg-slate-200 dark:hover:bg-white/10 transition-all border border-slate-200 dark:border-white/10 cursor-pointer"
              >
                <ChevronLeft :size="18" />
              </button>
              <button
                type="button"
                @click="setPage(currentPage + 1)"
                :disabled="currentPage === totalPages"
                class="p-2 bg-slate-100 dark:bg-white/5 rounded-xl disabled:opacity-30 hover:bg-slate-200 dark:hover:bg-white/10 transition-all border border-slate-200 dark:border-white/10 cursor-pointer"
              >
                <ChevronRight :size="18" />
              </button>
            </div>
          </div>

          <!-- Question List -->
          <div class="space-y-6">
            <SoalManualCard
              v-for="q in paginatedQuestions"
              :key="q.id"
              :question="q"
              :type-number="getTypeNumber(q.originalIndex ?? 0)"
              :input-font-class="inputFontClass"
              :input-font-style="inputFontStyle"
              @remove="handleRemoveQuestion"
              @upload-image="handleImageUpload"
              @remove-image="removeImageAt"
              @paste-pilgan="handlePastePilgan"
            />
          </div>

          <!-- Add Buttons Container -->
          <div class="grid grid-cols-1 sm:flex sm:flex-wrap gap-3">
            <button
              type="button"
              @click="addQuestion('pilgan')"
              class="flex items-center justify-center gap-2 px-4 py-3 bg-purple-500/10 text-purple-600 dark:text-purple-400 hover:bg-purple-500/20 rounded-2xl transition-all font-bold text-sm border border-purple-500/20 sm:flex-1 cursor-pointer"
            >
              <Plus :size="18" /> <span class="whitespace-nowrap">Pilihan Ganda</span>
            </button>
            <button
              type="button"
              @click="addQuestion('isian')"
              class="flex items-center justify-center gap-2 px-4 py-3 bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 rounded-2xl transition-all font-bold text-sm border border-blue-500/20 sm:flex-1 cursor-pointer"
            >
              <Plus :size="18" /> <span class="whitespace-nowrap">Isian Singkat</span>
            </button>
            <button
              type="button"
              @click="addQuestion('uraian')"
              class="flex items-center justify-center gap-2 px-4 py-3 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20 rounded-2xl transition-all font-bold text-sm border border-indigo-500/20 sm:flex-1 cursor-pointer"
            >
              <Plus :size="18" /> <span class="whitespace-nowrap">Uraian</span>
            </button>
          </div>

          <!-- Pagination Bottom -->
          <div
            v-if="questions.length > itemsPerPage"
            class="flex items-center justify-between bg-white dark:bg-slate-900/50 p-4 mb-20 rounded-2xl border border-slate-200 dark:border-white/5"
          >
            <div class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">
              Halaman {{ currentPage }} dari {{ totalPages }}
            </div>
            <div class="flex gap-2">
              <button
                type="button"
                @click="setPage(currentPage - 1)"
                :disabled="currentPage === 1"
                class="p-2 bg-slate-100 dark:bg-white/5 rounded-xl disabled:opacity-30 hover:bg-slate-200 dark:hover:bg-white/10 transition-all border border-slate-200 dark:border-white/10 cursor-pointer"
              >
                <ChevronLeft :size="18" />
              </button>
              <button
                type="button"
                @click="setPage(currentPage + 1)"
                :disabled="currentPage === totalPages"
                class="p-2 bg-slate-100 dark:bg-white/5 rounded-xl disabled:opacity-30 hover:bg-slate-200 dark:hover:bg-white/10 transition-all border border-slate-200 dark:border-white/10 cursor-pointer"
              >
                <ChevronRight :size="18" />
              </button>
            </div>
          </div>
      </div>

      <!-- Floating Action Button in Bottom-Right Corner -->
      <SoalManualFab
        v-if="!isLoadingQuiz"
        :is-from-soal-ai="isFromSoalAi"
        :is-form-valid="isFormValid"
        :is-saving="isSaving"
        :save-button-text="saveButtonText"
        :selected-font="selectedFont"
        :is-header-hidden="isHeaderHidden"
        :has-questions="questions.length > 0"
        @open-typography="showTypographyModal = true"
        @save="onSaveData"
        @print="printPreview"
        @download="onDownloadDocx"
      />
    </div>

    <!-- Typography Modal -->
    <TypographyModal
      v-model:show="showTypographyModal"
      :selected-font="selectedFont"
      :font-size="fontSize"
      @set-font="handleSetFont"
      @set-size="setFontSize"
      @increase-size="increaseFontSize"
      @decrease-size="decreaseFontSize"
      @reset-size="resetFontSize"
    />

    <!-- Confirm Modal -->
    <ConfirmModal ref="confirmModal" />
  </div>
</template>
