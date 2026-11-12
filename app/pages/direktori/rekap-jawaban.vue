<script setup lang="ts">
definePageMeta({
  name: 'Rekap Jawaban',
  alias: ['/rekap-jawaban'],
  breadcrumbs: [
    { label: 'Direktori', to: '/direktori' },
    { label: 'Rekap Jawaban' }
  ]
})

import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import { 
  ListChecks, Eye, ChevronDown, ChevronUp, 
  FileQuestion, Sparkles 
} from 'lucide-vue-next'

import PageHeader from '../../components/PageHeader.vue'
import AppButton from '../../components/AppButton.vue'
import ApiKeyModal from '../../components/ApiKeyModal.vue'
import ConfirmModal from '../../components/ConfirmModal.vue'

import RekapKeyPreview from '~/components/rekap/RekapKeyPreview.vue'
import RekapPhotoUploader from '~/components/rekap/RekapPhotoUploader.vue'
import RekapResultDetail from '~/components/rekap/RekapResultDetail.vue'
import RekapHistoryList from '~/components/rekap/RekapHistoryList.vue'

import { useCommonData, currentApiKey, loadApiKey } from '../../composables/useCommonData'
import { useRekapAI } from '../../composables/useRekapAI'
import { useRekapHistory, cleanKeyLetter } from '../../composables/useRekapHistory'
import { useNotification } from '../../composables/useNotification'
import { compressImage } from '../../utils/imageCompressor'
import { d1Client } from '~/services/d1Client'
import { 
  downloadDetailExcel, 
  downloadAllHistoryExcel, 
  formatExamTitle 
} from '../../utils/rekapExport'
import type { ScanData } from '../../types/rekap'
import type { QuizHistoryItem } from '~/types/quiz'

const route = useRoute()
const router = useRouter()
const { geminiModels } = useCommonData()
const { notify } = useNotification()

const confirmModal = ref<any>(null)
const showApiKeyModal = ref<boolean>(false)

// History & Storage composable
const {
  scanHistory,
  filterCurrentQuizOnly,
  loadScanHistory,
  saveToHistory,
  recalculateScanData,
  deleteHistoryItem,
  clearAllHistory,
  getFilteredHistory
} = useRekapHistory()

// AI composable
const { loading, loadingMessage, analyzeStudentLJK } = useRekapAI(geminiModels)

// Quiz & Answer Key State
const quizHistory = ref<QuizHistoryItem[]>([])
const selectedQuizId = ref<string | number | ''>('')
const showKeyPreview = ref<boolean>(false)
const manualKeyOverrides = ref<Record<number, string>>({})
const results = ref<ScanData | null>(null)

// Image upload state
const imagePreviews = ref<string[]>([])
const selectedFiles = ref<File[]>([])
const activePreviewIndex = ref<number>(0)

const loadData = async (): Promise<void> => {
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

  await loadScanHistory()

  const targetId = (route.query.quizId || route.query.id)?.toString()
  if (targetId) {
    const found = quizHistory.value.find(q => q.id.toString() === targetId)
    if (found) {
      selectedQuizId.value = found.id
    } else if (quizHistory.value.length > 0) {
      selectedQuizId.value = quizHistory.value[0].id
    }
  } else if (quizHistory.value.length > 0 && !selectedQuizId.value) {
    selectedQuizId.value = quizHistory.value[0].id
  }
}

onMounted(() => {
  loadData()
  window.addEventListener('storage', loadData)
})

watch(() => route.query.quizId, (newId) => {
  if (newId) {
    const found = quizHistory.value.find(q => q.id.toString() === newId.toString())
    if (found) {
      selectedQuizId.value = found.id
    }
  }
})

const currentQuiz = computed<QuizHistoryItem | null>(() => {
  if (!selectedQuizId.value) return null
  return quizHistory.value.find(q => q.id.toString() === selectedQuizId.value.toString()) || null
})

const pageTitle = computed<string>(() => {
  if (currentQuiz.value?.subject) {
    return `Rekap Nilai - ${currentQuiz.value.subject.trim()}`
  }
  return 'Rekap & Koreksi Nilai'
})

const extractedAnswerKeys = computed<{
  list: { no: number; key: string }[]
  keyMap: Record<number, string>
  answerKeyString: string
  totalQuestions: number
}>(() => {
  if (!currentQuiz.value || !Array.isArray(currentQuiz.value.results)) {
    return { list: [], keyMap: {}, answerKeyString: '', totalQuestions: 0 }
  }

  const list: { no: number; key: string }[] = []
  const keyMap: Record<number, string> = {}
  const pairs: string[] = []

  let seq = 0
  currentQuiz.value.results.forEach((q) => {
    const isPilgan = q.tipe === 'pilgan' || 
                     (Array.isArray(q.pilihan) && q.pilihan.length > 0) || 
                     (Array.isArray(q.opsi) && q.opsi.length > 0) ||
                     (!q.tipe && (q.kunci || q.jawaban))

    if (isPilgan) {
      seq++
      const no = q.no !== undefined && q.no !== null ? Number(q.no) : seq
      let rawKey = q.kunci || q.jawaban || q.kunci_jawaban || ''
      let key = cleanKeyLetter(rawKey)

      if (manualKeyOverrides.value[no]) {
        key = manualKeyOverrides.value[no].toLowerCase()
      }

      keyMap[no] = key
      list.push({ no, key })
      if (key) {
        pairs.push(`${no}.${key}`)
      }
    }
  })

  return {
    list,
    keyMap,
    answerKeyString: pairs.join(', '),
    totalQuestions: list.length
  }
})

const filteredScanHistory = getFilteredHistory(selectedQuizId.value)

// Image Processing & Compression
const handleFilesSelected = async (files: File[]): Promise<void> => {
  const remainingSlots = 5 - selectedFiles.value.length
  if (remainingSlots <= 0) {
    notify('Maksimal 5 lembar jawaban siswa dalam sekali proses rekap.', 'warning')
    return
  }

  const filesToProcess = files.slice(0, remainingSlots)
  if (files.length > remainingSlots) {
    notify(`Hanya ${remainingSlots} foto yang ditambahkan karena batas maksimal adalah 5 lembar.`, 'info')
  }

  loading.value = true
  loadingMessage.value = 'Mengompres gambar lembar jawaban...'

  try {
    for (const file of filesToProcess) {
      if (file.type.startsWith('image/')) {
        const compressed = await compressImage(file)
        selectedFiles.value.push(compressed.file)
        imagePreviews.value.push(compressed.dataUrl)
      } else {
        selectedFiles.value.push(file)
        const reader = new FileReader()
        reader.onload = (e) => {
          imagePreviews.value.push(e.target?.result as string)
        }
        reader.readAsDataURL(file)
      }
    }
    activePreviewIndex.value = imagePreviews.value.length - 1
  } catch (err) {
    console.error('Error processing files:', err)
  } finally {
    loading.value = false
  }
}

const removeFile = (index: number): void => {
  selectedFiles.value.splice(index, 1)
  imagePreviews.value.splice(index, 1)
  if (activePreviewIndex.value >= imagePreviews.value.length) {
    activePreviewIndex.value = Math.max(0, imagePreviews.value.length - 1)
  }
}

const resetFiles = (): void => {
  selectedFiles.value = []
  imagePreviews.value = []
  activePreviewIndex.value = 0
  results.value = null
}

// Start AI Analysis
const startAnalysis = async (): Promise<void> => {
  const key = currentApiKey.value || await loadApiKey()
  if (!key) {
    showApiKeyModal.value = true
    return
  }

  if (selectedFiles.value.length === 0) {
    notify('Silakan pilih atau ambil gambar lembar jawaban terlebih dahulu.', 'warning')
    return
  }

  if (!currentQuiz.value) {
    notify('Silakan pilih data soal dari direktori terlebih dahulu.', 'warning')
    return
  }

  const { answerKeyString, keyMap, totalQuestions } = extractedAnswerKeys.value
  if (!answerKeyString) {
    const proceed = confirm('Kunci jawaban dari soal ini belum terdeteksi. Apakah ingin melanjutkan proses rekap?')
    if (!proceed) return
  }

  results.value = null

  try {
    const lastScan = await analyzeStudentLJK(
      selectedFiles.value,
      currentQuiz.value,
      answerKeyString,
      keyMap,
      totalQuestions,
      (item) => saveToHistory(item, currentQuiz.value)
    )
    results.value = lastScan
    notify(`Berhasil merekap ${selectedFiles.value.length} lembar jawaban siswa!`, 'success')
  } catch (error: any) {
    if (error?.message === 'API_KEY_MISSING') {
      showApiKeyModal.value = true
    } else if (error?.message === 'NO_AI_MODEL') {
      notify('Belum ada Model AI Gemini yang tersimpan di database. Silakan atur model di menu Pengaturan.', 'warning')
    } else {
      console.error(error)
      notify('Terjadi kesalahan: ' + (error?.message || 'Error tidak diketahui'), 'error')
    }
  }
}

// History & Actions Handlers
const handleRecalculate = (): void => {
  if (!results.value) return
  results.value = recalculateScanData(results.value)
  notify('Nilai dan koreksi berhasil dihitung ulang!', 'success')
}

const handleExportDetail = (): void => {
  if (!results.value) return
  downloadDetailExcel(results.value, currentQuiz.value)
}

const handleExportAllHistory = (): void => {
  downloadAllHistoryExcel(filteredScanHistory.value, currentQuiz.value?.subject || 'Siswa')
}

const handleDeleteSingleHistory = async (id: number | string): Promise<void> => {
  const answer = await confirmModal.value.show(
    'Hapus Riwayat',
    'Apakah Anda yakin ingin menghapus hasil rekap ini dari daftar?',
    'Ya, Hapus',
    'Batal'
  )
  if (answer) {
    deleteHistoryItem(id)
    if (results.value?.id === id) {
      results.value = null
    }
  }
}

const handleDeleteAllHistory = async (): Promise<void> => {
  const answer = await confirmModal.value.show(
    'Hapus Semua Riwayat',
    'Apakah Anda yakin ingin menghapus seluruh riwayat rekap? Tindakan ini tidak dapat dibatalkan.',
    'Ya, Hapus Semua',
    'Batal'
  )
  if (answer) {
    clearAllHistory(selectedQuizId.value)
    results.value = null
  }
}

const handleSelectHistoryItem = (item: ScanData): void => {
  results.value = item
  window.scrollTo({ top: 400, behavior: 'smooth' })
}

onBeforeRouteLeave(async (to, from, next) => {
  if (loading.value) {
    const answer = await confirmModal.value.show(
      'Proses Sedang Berjalan',
      'AI sedang menganalisis lembar jawaban. Yakin ingin keluar?',
      'Ya, Keluar',
      'Batal'
    )
    if (answer) next()
    else next(false)
  } else {
    next()
  }
})
</script>

<template>
  <div class="space-y-8 animate-in fade-in duration-500 pb-20">
    <!-- Header Section -->
    <PageHeader
      :title="pageTitle"
      description="Pindai lembar jawaban ujian siswa dan rekapitulasi penilaian otomatis terhubung dengan soal"
      :icon="ListChecks"
      icon-gradient="emerald"
      back-to="/direktori"
      back-label="Kembali"
      :badge="currentQuiz?.grade ? `Kelas ${currentQuiz.grade}` : 'Terhubung ke Soal'"
    >
      <template #actions v-if="currentQuiz">
        <AppButton
          variant="secondary"
          size="sm"
          :icon="Eye"
          :icon-right="showKeyPreview ? ChevronUp : ChevronDown"
          :label="showKeyPreview ? 'Tutup Kunci' : 'Kunci Jawaban'"
          :title="showKeyPreview ? 'Sembunyikan Kunci Jawaban' : 'Tampilkan Kunci Jawaban'"
          class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs"
          :class="{ 'text-emerald-600 dark:text-emerald-400 border-emerald-300 dark:border-emerald-500/30': showKeyPreview }"
          @click="showKeyPreview = !showKeyPreview"
        />
      </template>
    </PageHeader>

    <!-- Empty State if No Quizzes in Direktori -->
    <div v-if="quizHistory.length === 0" class="p-8 rounded-3xl border border-dashed border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-slate-900/40 text-center space-y-4">
      <div class="w-16 h-16 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto">
        <FileQuestion :size="32" />
      </div>
      <div>
        <h3 class="text-base font-bold text-slate-900 dark:text-white">Belum Ada Soal di Direktori</h3>
        <p class="text-xs text-slate-500 dark:text-gray-400 mt-1 max-w-md mx-auto">
          Rekap jawaban memerlukan data soal agar kunci jawaban terisi otomatis tanpa perlu upload manual. Buat soal terlebih dahulu di direktori.
        </p>
      </div>
      <div class="flex items-center justify-center gap-3 pt-2">
        <router-link
          to="/direktori/soal-ai"
          class="inline-flex items-center gap-2 px-4 py-2.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
        >
          <Sparkles :size="15" />
          <span>Soal (AI)</span>
        </router-link>
        <router-link
          to="/direktori/soal-manual"
          class="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
        >
          <span>Soal Manual</span>
        </router-link>
      </div>
    </div>

    <!-- Main Workspace -->
    <div v-else class="space-y-4 sm:space-y-6">
      <!-- 1. Kunci Jawaban Preview -->
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0 -translate-y-2"
        enter-to-class="opacity-100 translate-y-0"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100 translate-y-0"
        leave-to-class="opacity-0 -translate-y-2"
      >
        <RekapKeyPreview
          v-if="showKeyPreview"
          :keys="extractedAnswerKeys.list"
          :manual-overrides="manualKeyOverrides"
          @update:override="(no, val) => manualKeyOverrides[no] = val"
        />
      </Transition>

      <!-- 2. Photo Uploader (Camera & Gallery) -->
      <RekapPhotoUploader
        :image-previews="imagePreviews"
        :selected-files="selectedFiles"
        :active-preview-index="activePreviewIndex"
        :loading="loading"
        @files-selected="handleFilesSelected"
        @remove-file="removeFile"
        @reset-files="resetFiles"
        @update:active-preview-index="(idx) => activePreviewIndex = idx"
        @analyze="startAnalysis"
      />

      <!-- Loading State Overlay -->
      <div v-if="loading" class="min-h-80 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 flex flex-col items-center justify-center p-12 text-center shadow-xs">
        <div class="relative w-24 h-24 mb-6">
          <div class="absolute inset-0 rounded-full border-4 border-emerald-500/20"></div>
          <div class="absolute inset-0 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin"></div>
          <div class="absolute inset-4 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Sparkles :size="32" class="animate-pulse" />
          </div>
        </div>
        <h3 class="text-lg font-bold text-slate-900 dark:text-white mb-1">
          AI Vision Sedang Membaca Lembar Jawaban...
        </h3>
        <p class="text-xs text-slate-500 dark:text-gray-400 max-w-md">
          {{ loadingMessage }}
        </p>
      </div>

      <!-- 3. Hasil Koreksi Detail -->
      <RekapResultDetail
        v-if="results && !loading"
        :results="results"
        :current-quiz="currentQuiz"
        @recalculate="handleRecalculate"
        @download-excel="handleExportDetail"
      />

      <!-- 4. Riwayat Hasil Rekap -->
      <RekapHistoryList
        v-if="scanHistory.length > 0"
        :history-list="filteredScanHistory"
        :filter-current-quiz="filterCurrentQuizOnly"
        @toggle-filter="filterCurrentQuizOnly = !filterCurrentQuizOnly"
        @export-excel="handleExportAllHistory"
        @delete-all="handleDeleteAllHistory"
        @select-item="handleSelectHistoryItem"
        @delete-item="handleDeleteSingleHistory"
      />
    </div>

    <!-- Modals -->
    <ApiKeyModal :show="showApiKeyModal" @close="showApiKeyModal = false" />
    <ConfirmModal ref="confirmModal" />
  </div>
</template>
