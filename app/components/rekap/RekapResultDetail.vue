<script setup lang="ts">
import { 
  User, BookOpen, CheckCircle2, XCircle, ClipboardList, 
  RefreshCw, Download 
} from 'lucide-vue-next'
import type { ScanData } from '~/types/rekap'
import type { QuizHistoryItem } from '~/types/quiz'
import { formatExamTitle } from '~/utils/rekapExport'

interface Props {
  results: ScanData
  currentQuiz?: QuizHistoryItem | null
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'recalculate'): void
  (e: 'downloadExcel'): void
}>()
</script>

<template>
  <div class="space-y-6 animate-in slide-in-from-bottom duration-500">
    <!-- Summary Cards Grid -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <!-- Student Card -->
      <div class="p-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-xs">
        <div class="flex items-center gap-3 mb-3">
          <div class="p-2 bg-indigo-500/10 rounded-xl text-indigo-600 dark:text-indigo-400">
            <User :size="18" />
          </div>
          <span class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">
            Identitas Siswa
          </span>
        </div>
        <h4 class="text-base font-bold text-slate-900 dark:text-white truncate">
          {{ results.siswa.nama }}
        </h4>
        <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
          No / NIS: {{ results.siswa.nomor || '-' }}
        </p>
      </div>

      <!-- Subject Card -->
      <div class="p-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-xs">
        <div class="flex items-center gap-3 mb-3">
          <div class="p-2 bg-violet-500/10 rounded-xl text-violet-600 dark:text-violet-400">
            <BookOpen :size="18" />
          </div>
          <span class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">
            Mata Pelajaran
          </span>
        </div>
        <h4 class="text-base font-bold text-slate-900 dark:text-white truncate">
          {{ results.siswa.mapel }}
        </h4>
        <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
          {{ currentQuiz ? formatExamTitle(currentQuiz) : 'Paket Soal' }}
        </p>
      </div>

      <!-- Final Score Card -->
      <div class="p-6 rounded-3xl border border-emerald-500/30 bg-emerald-500/5 relative overflow-hidden shadow-xs">
        <div class="flex items-center gap-3 mb-2">
          <div class="p-2 bg-emerald-500/10 rounded-xl text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 :size="18" />
          </div>
          <span class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">
            Skor Akhir
          </span>
        </div>
        <h4 class="text-4xl font-black text-slate-900 dark:text-white">
          {{ results.ringkasan.nilai_persentase }}%
        </h4>
        <p class="text-xs text-emerald-600 dark:text-emerald-500 font-bold mt-1">
          {{ results.ringkasan.benar }} Benar • {{ results.ringkasan.salah }} Salah (dari {{ results.ringkasan.total_soal }} Soal)
        </p>
        <div class="absolute -right-4 -bottom-4 opacity-10 pointer-events-none">
          <CheckCircle2 :size="90" class="text-emerald-600" />
        </div>
      </div>
    </div>

    <!-- Detail Table -->
    <div class="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
      <div class="p-6 border-b border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 class="font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardList :size="18" class="text-emerald-600 dark:text-emerald-400" />
            <span>Detail Koreksi per Butir Soal</span>
          </h3>
          <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
            Kunci otomatis dicocokkan dengan paket soal. Anda dapat merevisi jawaban atau kunci jika diperlukan.
          </p>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <button 
            type="button"
            @click="emit('recalculate')"
            class="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-gray-300 rounded-xl transition-colors text-xs font-bold cursor-pointer"
            title="Hitung ulang nilai jika ada kunci yang diubah"
          >
            <RefreshCw :size="13" />
            <span>Hitung Ulang</span>
          </button>
          <button 
            type="button"
            @click="emit('downloadExcel')"
            class="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl transition-colors text-xs font-bold cursor-pointer shadow-xs"
          >
            <Download :size="13" />
            <span>Download Excel Siswa</span>
          </button>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-sm">
          <thead>
            <tr class="bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider">
              <th class="py-3 px-4 text-center w-16">No</th>
              <th class="py-3 px-5">Jawaban Siswa</th>
              <th class="py-3 px-5">Kunci Resmi (Soal)</th>
              <th class="py-3 px-5 text-center w-36">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-white/5">
            <tr 
              v-for="item in results.hasil" 
              :key="item.no" 
              class="hover:bg-slate-50/60 dark:hover:bg-white/5 transition-colors"
            >
              <td class="py-3 px-4 text-center text-xs font-bold text-slate-400 dark:text-gray-500">
                {{ item.no }}
              </td>
              <td class="py-3 px-5">
                <span 
                  class="inline-flex items-center justify-center w-8 h-8 rounded-xl font-bold text-xs uppercase"
                  :class="item.status === 'benar' 
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' 
                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'"
                >
                  {{ item.jawaban_siswa ? item.jawaban_siswa.toUpperCase() : '-' }}
                </span>
              </td>
              <td class="py-3 px-5">
                <input 
                  v-model="item.kunci"
                  type="text"
                  maxlength="1"
                  @input="item.kunci = item.kunci ? item.kunci.toLowerCase() : ''"
                  class="w-10 h-8 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl text-center text-xs font-bold text-slate-900 dark:text-white uppercase outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
              </td>
              <td class="py-3 px-5 text-center">
                <span 
                  v-if="item.status === 'benar'" 
                  class="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-bold bg-emerald-500/10 px-2.5 py-1 rounded-xl"
                >
                  <CheckCircle2 :size="13" /> BENAR
                </span>
                <span 
                  v-else-if="item.status === 'salah'" 
                  class="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400 text-xs font-bold bg-rose-500/10 px-2.5 py-1 rounded-xl"
                >
                  <XCircle :size="13" /> SALAH
                </span>
                <span v-else class="text-xs text-slate-400 font-bold">-</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
