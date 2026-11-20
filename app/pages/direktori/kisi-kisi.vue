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

import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import {
  Sparkles,
  Download,
  BrainCircuit,
  ClipboardList,
  FileSpreadsheet,
  RotateCcw,
  Plus,
  FolderOpen,
  BookOpen,
  Layers,
  Target,
  BarChart3,
  Info,
  Loader2,
  User
} from 'lucide-vue-next'
import ApiKeyModal from '../../components/ApiKeyModal.vue'
import KisiTable from '../../components/kisi-kisi/KisiTable.vue'
import KisiKisiSkeleton from '../../components/kisi-kisi/KisiKisiSkeleton.vue'
import { useKisiKisi } from '../../composables/useKisiKisi'
import { useKisiKisiDocx } from '../../composables/useKisiKisiDocx'

const router = useRouter()
const route = useRoute()

const {
  isInitialLoading,
  loading,
  loadingQuizDetails,
  loadingMessage,
  showApiKeyModal,
  quizHistory,
  selectedQuiz,
  displayExamName,
  results,
  loadFromQuiz,
  generateKisiKisi
} = useKisiKisi()

const { isDownloading: isDownloadingDocx, downloadDocx } = useKisiKisiDocx()

const handleDownloadDocx = async (): Promise<void> => {
  await downloadDocx(selectedQuiz.value, results.value, displayExamName.value)
}

// Fase Kurikulum Merdeka (Fase A: Kelas 1-2, Fase B: Kelas 3-4, Fase C: Kelas 5-6)
const faseLabel = computed<string>(() => {
  if (!selectedQuiz.value?.grade) return ''
  const g = parseInt(String(selectedQuiz.value.grade), 10)
  if (g <= 2) return 'Fase A'
  if (g <= 4) return 'Fase B'
  return 'Fase C'
})

// Analisis Distribusi Level Kognitif Baku Asesmen (L1, L2, L3)
const levelStats = computed(() => {
  if (!results.value || results.value.length === 0) {
    return { l1: 0, l2: 0, l3: 0, total: 0, l1Pct: 0, l2Pct: 0, l3Pct: 0 }
  }
  let l1 = 0
  let l2 = 0
  let l3 = 0
  for (const item of results.value) {
    const lvl = String(item.level || item.LevelKognitif || '').toUpperCase()
    const jml = Number(item.jumlah || item.JumlahSoal || 1)
    if (lvl.includes('L1') || lvl.includes('1')) {
      l1 += jml
    } else if (lvl.includes('L3') || lvl.includes('3')) {
      l3 += jml
    } else {
      l2 += jml
    }
  }
  const total = l1 + l2 + l3 || 1
  return {
    l1,
    l2,
    l3,
    total: l1 + l2 + l3,
    l1Pct: Math.round((l1 / total) * 100),
    l2Pct: Math.round((l2 / total) * 100),
    l3Pct: Math.round((l3 / total) * 100)
  }
})
</script>

<template>
  <div class="space-y-6 animate-in fade-in duration-500 pb-20">

    <!-- Header Section -->
    <PageHeader
      :title="selectedQuiz ? `Kisi-kisi ${selectedQuiz.subject} Kelas ${selectedQuiz.grade}${faseLabel ? ' (' + faseLabel + ')' : ''}` : 'Kisi-kisi Ujian (AI)'"
      description="Penyusunan matriks kisi-kisi dan capaian indikator soal secara otomatis dari data soal"
      :icon="ClipboardList"
      icon-gradient="amber"
      back-to="/direktori"
      back-label="Kembali"
      badge="Matriks Soal"
    >
      <template #title v-if="isInitialLoading">
        <div class="skeleton h-6 sm:h-7 w-52 sm:w-72 rounded-xl inline-block"></div>
      </template>
      <template #actions>
        <div v-if="isInitialLoading" class="flex items-center gap-2">
          <div class="skeleton h-8 w-28 rounded-xl"></div>
          <div class="skeleton h-8 w-20 rounded-xl"></div>
        </div>
        <div v-else-if="results && !loading" class="grid grid-cols-2 sm:flex sm:items-center w-full sm:w-auto gap-2">
          <AppButton
            variant="secondary"
            size="sm"
            :icon="RotateCcw"
            label="Buat Ulang (AI)"
            title="Generate ulang kisi-kisi dengan AI"
            class="justify-center text-xs sm:text-sm font-semibold"
            :disabled="loading || loadingQuizDetails"
            @click="generateKisiKisi"
          />
          <AppButton
            variant="primary"
            size="sm"
            :icon="Download"
            :label="isDownloadingDocx ? 'Menyiapkan...' : 'Unduh'"
            :loading="isDownloadingDocx"
            :loading-text="'Menyiapkan...'"
            title="Unduh kisi-kisi ke format Word (.docx)"
            class="justify-center text-xs sm:text-sm font-semibold"
            :disabled="isDownloadingDocx || loading || loadingQuizDetails"
            @click="handleDownloadDocx"
          />
        </div>
      </template>
    </PageHeader>

    <!-- State Awal: Loading Skeleton saat Fetch Data Soal dari D1 / LocalStorage -->
    <KisiKisiSkeleton v-if="isInitialLoading" />

    <!-- State 0: Belum Ada Soal di Direktori -->
    <div v-else-if="quizHistory.length === 0"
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

    <!-- State: Soal Terhubung Tidak Ditemukan -->
    <div v-else-if="!selectedQuiz && !loading"
      class="p-10 sm:p-14 rounded-3xl border border-dashed border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/40 text-center space-y-4 shadow-xs">
      <div class="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
        <FileSpreadsheet :size="32" />
      </div>
      <div class="space-y-1.5 max-w-md mx-auto">
        <h3 class="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">Soal Terhubung Tidak Ditemukan</h3>
        <p class="text-sm sm:text-base text-slate-500 dark:text-gray-400 leading-relaxed">
          Halaman kisi-kisi hanya menampilkan data dari dokumen soal yang terhubung. Silakan buka kisi-kisi melalui menu opsi dokumen di Direktori.
        </p>
      </div>
      <router-link
        to="/direktori"
        class="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold rounded-xl transition-all shadow-sm cursor-pointer"
      >
        <FolderOpen :size="16" />
        Buka Direktori
      </router-link>
    </div>

    <!-- Main Content when Connected Quiz Exists -->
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
            AI akan menganalisis {{ selectedQuiz.results?.length || selectedQuiz.count || 0 }} butir soal pada mata pelajaran <strong>{{ selectedQuiz.subject }}</strong> dan mengelompokkannya ke dalam matriks indikator capaian secara otomatis.
          </p>
        </div>
        <AppButton
          variant="primary"
          size="md"
          :icon="loadingQuizDetails ? Loader2 : Sparkles"
          :label="loadingQuizDetails ? 'Menyiapkan Butir Soal...' : 'Buat Kisi-kisi (AI)'"
          :disabled="loading || loadingQuizDetails"
          class="px-6 py-3.5! bg-linear-to-r! from-amber-500! to-amber-600! hover:from-amber-600! hover:to-amber-700! text-white! font-bold! rounded-2xl! shadow-lg! shadow-amber-500/20! hover:shadow-amber-500/35! text-sm sm:text-base!"
          :class="{ 'opacity-80 cursor-wait': loadingQuizDetails }"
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

      <!-- State 3: Ringkasan Analitik & Matriks Kisi-kisi -->
      <div v-if="results && !loading && selectedQuiz" class="space-y-6">
        <!-- Dokumen Meta & Info Fase Kurikulum Merdeka -->
        <div class="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-white/10 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2">
            <!-- Kurikulum -->
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/40">
              <BookOpen :size="13" />
              <span>{{ selectedQuiz.curriculum || 'Kurikulum Merdeka' }}</span>
            </span>

            <!-- Fase & Kelas -->
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40">
              <Layers :size="13" />
              <span>Kelas {{ selectedQuiz.grade }} <template v-if="faseLabel">({{ faseLabel }})</template></span>
            </span>

            <!-- Nama Ujian -->
            <span v-if="displayExamName" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300">
              <span>{{ displayExamName }}</span>
            </span>

            <!-- Guru Pembuat / Penyusun -->
            <span v-if="selectedQuiz.creator_name || (selectedQuiz as any).creatorName" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40" title="Guru Pembuat Soal">
              <User :size="13" />
              <span>Guru: {{ selectedQuiz.creator_name || (selectedQuiz as any).creatorName }}</span>
            </span>
          </div>

          <!-- Total Butir Soal -->
          <div class="text-xs font-semibold text-slate-500 dark:text-gray-400 flex items-center gap-1.5">
            <Target :size="14" class="text-indigo-500" />
            <span>Total: <strong class="text-slate-800 dark:text-white font-bold">{{ levelStats.total }} Butir Soal</strong></span>
          </div>
        </div>

        <!-- Kartu Distribusi Level Kognitif Baku Asesmen -->
        <div class="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-linear-to-br from-slate-50 to-indigo-50/30 dark:from-slate-900/80 dark:to-indigo-950/20 border border-slate-200 dark:border-white/10 shadow-xs space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/10 pb-3">
            <div class="flex items-center gap-2">
              <BarChart3 :size="18" class="text-indigo-600 dark:text-indigo-400 shrink-0" />
              <h4 class="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Distribusi Level Kognitif Asesmen
              </h4>
            </div>
            <div class="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-gray-400">
              <Info :size="13" class="text-indigo-500 shrink-0" />
              <span>Standar Puspendik Kemendikbudristek & Kemenag</span>
            </div>
          </div>

          <!-- Multi-Color Distribution Bar -->
          <div class="space-y-1.5">
            <div class="h-2.5 sm:h-3 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden flex shadow-inner">
              <div
                class="bg-blue-500 transition-all duration-500"
                :style="{ width: `${levelStats.l1Pct}%` }"
                :title="`Level 1: ${levelStats.l1} soal (${levelStats.l1Pct}%)`"
              ></div>
              <div
                class="bg-emerald-500 transition-all duration-500"
                :style="{ width: `${levelStats.l2Pct}%` }"
                :title="`Level 2: ${levelStats.l2} soal (${levelStats.l2Pct}%)`"
              ></div>
              <div
                class="bg-rose-500 transition-all duration-500"
                :style="{ width: `${levelStats.l3Pct}%` }"
                :title="`Level 3: ${levelStats.l3} soal (${levelStats.l3Pct}%)`"
              ></div>
            </div>
          </div>

          <!-- 3 Level Indicators -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <!-- Level 1 (Pengetahuan & Pemahaman) -->
            <div class="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-slate-900/80 border border-blue-200/80 dark:border-blue-900/40 space-y-1 shadow-2xs">
              <div class="flex items-center justify-between">
                <span class="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider">
                  <span class="w-2 h-2 rounded-full bg-blue-500 shrink-0"></span>
                  Level 1 (L1)
                </span>
                <span class="text-[10px] font-semibold text-slate-400 dark:text-gray-500">Target ~30%</span>
              </div>
              <div class="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                {{ levelStats.l1 }} <span class="text-xs font-semibold text-slate-500 dark:text-gray-400">soal</span>
                <span class="ml-1 text-xs font-bold text-blue-600 dark:text-blue-400">({{ levelStats.l1Pct }}%)</span>
              </div>
              <p class="text-[10px] sm:text-[11px] text-slate-500 dark:text-gray-400 leading-tight">
                Pengetahuan & Pemahaman (C1 - C2)
              </p>
            </div>

            <!-- Level 2 (Aplikasi & Penerapan) -->
            <div class="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-slate-900/80 border border-emerald-200/80 dark:border-emerald-900/40 space-y-1 shadow-2xs">
              <div class="flex items-center justify-between">
                <span class="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                  <span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                  Level 2 (L2)
                </span>
                <span class="text-[10px] font-semibold text-slate-400 dark:text-gray-500">Target ~50%</span>
              </div>
              <div class="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                {{ levelStats.l2 }} <span class="text-xs font-semibold text-slate-500 dark:text-gray-400">soal</span>
                <span class="ml-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">({{ levelStats.l2Pct }}%)</span>
              </div>
              <p class="text-[10px] sm:text-[11px] text-slate-500 dark:text-gray-400 leading-tight">
                Aplikasi & Penerapan Nyata (C3)
              </p>
            </div>

            <!-- Level 3 (Penalaran & Analisis / HOTS) -->
            <div class="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-slate-900/80 border border-rose-200/80 dark:border-rose-900/40 space-y-1 shadow-2xs">
              <div class="flex items-center justify-between">
                <span class="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider">
                  <span class="w-2 h-2 rounded-full bg-rose-500 shrink-0"></span>
                  Level 3 (L3 / HOTS)
                </span>
                <span class="text-[10px] font-semibold text-slate-400 dark:text-gray-500">Target ~20%</span>
              </div>
              <div class="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                {{ levelStats.l3 }} <span class="text-xs font-semibold text-slate-500 dark:text-gray-400">soal</span>
                <span class="ml-1 text-xs font-bold text-rose-600 dark:text-rose-400">({{ levelStats.l3Pct }}%)</span>
              </div>
              <p class="text-[10px] sm:text-[11px] text-slate-500 dark:text-gray-400 leading-tight">
                Penalaran & Analisis Kritis (C4 - C6)
              </p>
            </div>
          </div>
        </div>

        <!-- Tabel Kisi-kisi -->
        <KisiTable :results="results" />
      </div>

    </div>

    <!-- API Key Modal -->
    <ApiKeyModal :show="showApiKeyModal" @close="showApiKeyModal = false" />
  </div>
</template>
