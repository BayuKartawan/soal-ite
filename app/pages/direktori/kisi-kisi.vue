<script setup lang="ts">
definePageMeta({
  name: 'Kisi-kisi (AI)',
  alias: ['/kisi-kisi'],
  hideMobileNav: true,
  breadcrumbs: [
    { label: 'Direktori', to: '/direktori' },
    { label: 'Kisi-kisi (AI)' }
  ]
})

import {
  Sparkles,
  Download,
  BrainCircuit,
  ClipboardList,
  FileSpreadsheet,
  RotateCcw,
  Plus
} from 'lucide-vue-next'
import ApiKeyModal from '../../components/ApiKeyModal.vue'
import KisiTable from '../../components/kisi-kisi/KisiTable.vue'
import { useKisiKisi } from '../../composables/useKisiKisi'
import { useKisiKisiDocx } from '../../composables/useKisiKisiDocx'

const {
  loading,
  loadingMessage,
  showApiKeyModal,
  quizHistory,
  selectedQuiz,
  displayExamName,
  results,
  generateKisiKisi
} = useKisiKisi()

const { downloadDocx } = useKisiKisiDocx()

const handleDownloadDocx = (): void => {
  downloadDocx(selectedQuiz.value, results.value, displayExamName.value)
}
</script>

<template>
  <div class="space-y-6 animate-in fade-in duration-500 pb-20">

    <!-- Header Section -->
    <PageHeader
      :title="selectedQuiz ? `Kisi-kisi ${selectedQuiz.subject} Kelas ${selectedQuiz.grade}` : 'Kisi-kisi Ujian (AI)'"
      description="Penyusunan matriks kisi-kisi dan capaian indikator soal secara otomatis dari data soal"
      :icon="ClipboardList"
      icon-gradient="amber"
      back-to="/direktori"
      back-label="Kembali"
      badge="Matriks Soal"
    >
      <template #actions>
        <div v-if="results && !loading" class="grid grid-cols-2 sm:flex sm:items-center w-full sm:w-auto gap-2">
          <AppButton
            variant="secondary"
            size="sm"
            :icon="RotateCcw"
            label="Buat Ulang (AI)"
            title="Generate ulang kisi-kisi dengan AI"
            class="justify-center text-xs sm:text-sm font-semibold"
            :disabled="loading"
            @click="generateKisiKisi"
          />
          <AppButton
            variant="primary"
            size="sm"
            :icon="Download"
            label="Unduh"
            title="Unduh kisi-kisi ke format Word (.docx)"
            class="justify-center text-xs sm:text-sm font-semibold"
            @click="handleDownloadDocx"
          />
        </div>
      </template>
    </PageHeader>

    <!-- State 0: Belum Ada Soal di Direktori -->
    <div v-if="quizHistory.length === 0"
      class="p-10 sm:p-14 rounded-3xl border border-dashed border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/40 text-center space-y-4 shadow-xs">
      <div class="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
        <FileSpreadsheet :size="32" />
      </div>
      <div class="space-y-1.5 max-w-md mx-auto">
        <h3 class="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">Belum Ada Soal di Direktori</h3>
        <p class="text-sm sm:text-base text-slate-500 dark:text-gray-400 leading-relaxed">
          Kisi-kisi disusun secara otomatis dari butir soal yang sudah ada. Silakan buat dokumen soal terlebih dahulu.
        </p>
      </div>
      <router-link
        to="/direktori/soal-ai"
        class="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold rounded-xl transition-all shadow-sm"
      >
        <Plus :size="16" />
        Buat Soal Sekarang
      </router-link>
    </div>

    <!-- Main Content when Quizzes Exist -->
    <div v-else class="space-y-6">

      <!-- State 1: Kisi-kisi Belum Dibuat -->
      <div v-if="!results && !loading && selectedQuiz"
        class="p-8 sm:p-14 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/50 shadow-xs flex flex-col items-center justify-center text-center space-y-5">
        <div class="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-inner">
          <FileSpreadsheet :size="32" />
        </div>
        <div class="space-y-2 max-w-lg">
          <h3 class="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">Kisi-kisi Belum Dibuat</h3>
          <p class="text-sm sm:text-base text-slate-500 dark:text-gray-400 leading-relaxed">
            AI akan menganalisis {{ selectedQuiz.results?.length || 0 }} butir soal pada mata pelajaran <strong>{{ selectedQuiz.subject }}</strong> dan mengelompokkannya ke dalam matriks indikator capaian secara otomatis.
          </p>
        </div>
        <AppButton
          variant="primary"
          size="md"
          :icon="Sparkles"
          label="Buat Kisi-kisi (AI)"
          :disabled="loading"
          class="px-6 py-3.5! bg-linear-to-r! from-amber-500! to-amber-600! hover:from-amber-600! hover:to-amber-700! text-white! font-bold! rounded-2xl! shadow-lg! shadow-amber-500/20! hover:shadow-amber-500/35! text-sm sm:text-base!"
          @click="generateKisiKisi"
        />
      </div>

      <!-- State 2: AI Loading State -->
      <div v-if="loading"
        class="h-full min-h-100 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/40 flex flex-col items-center justify-center p-12 text-center shadow-xs">
        <div class="relative w-24 h-24 mb-8">
          <div class="absolute inset-0 rounded-full border-4 border-amber-500/20"></div>
          <div class="absolute inset-0 rounded-full border-4 border-amber-500 border-t-transparent animate-spin"></div>
          <div class="absolute inset-4 rounded-full bg-amber-500/10 flex items-center justify-center">
            <BrainCircuit :size="32" class="text-amber-500" />
          </div>
        </div>
        <h3 class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-2">AI sedang menyusun kisi-kisi...</h3>
        <p class="text-sm sm:text-base text-slate-500 dark:text-gray-400">{{ loadingMessage }}</p>
      </div>

      <!-- State 3: Matriks Kisi-kisi (Table) -->
      <KisiTable v-if="results && !loading" :results="results" />

    </div>

    <!-- API Key Modal -->
    <ApiKeyModal :show="showApiKeyModal" @close="showApiKeyModal = false" />
  </div>
</template>
