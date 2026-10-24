<script setup lang="ts">
import { ClipboardList, FileSpreadsheet, Trash2 } from 'lucide-vue-next'
import type { ScanData } from '../../../types/rekap'

interface Props {
  historyList: ScanData[]
  filterCurrentQuiz: boolean
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'toggleFilter'): void
  (e: 'exportExcel'): void
  (e: 'deleteAll'): void
  (e: 'selectItem', item: ScanData): void
  (e: 'deleteItem', id: number | string): void
}>()
</script>

<template>
  <div class="p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-xs space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ClipboardList :size="18" class="text-indigo-600 dark:text-indigo-400" />
          <span>Riwayat Hasil Rekap</span>
        </h3>
        <p class="text-[11px] sm:text-xs text-slate-500 dark:text-gray-400 mt-0.5">
          Daftar rekap lembar jawaban siswa yang tersimpan di perangkat Anda
        </p>
      </div>

      <div class="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          @click="emit('toggleFilter')"
          class="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all border cursor-pointer"
          :class="filterCurrentQuiz 
            ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' 
            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-gray-300 border-slate-200 dark:border-white/10'"
        >
          {{ filterCurrentQuiz ? 'Soal Ini Saja' : 'Semua Soal' }}
        </button>
        <button 
          type="button"
          @click="emit('exportExcel')"
          class="flex items-center gap-1.5 px-3 py-1 sm:py-1.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 rounded-xl transition-colors text-[11px] sm:text-xs font-bold cursor-pointer"
        >
          <FileSpreadsheet :size="13" />
          <span>Export Rekap Excel</span>
        </button>
        <button 
          type="button"
          @click="emit('deleteAll')"
          class="flex items-center gap-1.5 px-3 py-1 sm:py-1.5 bg-rose-50 dark:bg-rose-500/10 text-rose-500 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 rounded-xl transition-colors text-[11px] sm:text-xs font-bold cursor-pointer"
        >
          <Trash2 :size="13" />
          <span>Hapus</span>
        </button>
      </div>
    </div>

    <!-- History Grid -->
    <div v-if="historyList.length > 0" class="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3 pt-1">
      <div
        v-for="h in historyList"
        :key="h.id"
        @click="emit('selectItem', h)"
        class="p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-white/10 hover:border-emerald-500/50 bg-slate-50/50 dark:bg-slate-800/30 transition-all flex items-center justify-between cursor-pointer group shadow-2xs"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-11 h-11 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-base sm:text-lg shrink-0 group-hover:scale-105 transition-transform">
            {{ h.ringkasan.nilai_persentase }}%
          </div>
          <div class="min-w-0">
            <p class="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
              {{ h.siswa.nama }}
            </p>
            <p class="text-[11px] sm:text-xs text-slate-500 dark:text-gray-400 truncate">
              {{ h.siswa.mapel }} • {{ h.ringkasan.benar }}/{{ h.ringkasan.total_soal }} Benar
            </p>
            <p class="text-[10px] text-slate-400 dark:text-gray-500 mt-0.5">
              {{ h.date ? new Date(h.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-' }}
            </p>
          </div>
        </div>

        <button
          type="button"
          @click.stop="emit('deleteItem', h.id!)"
          class="p-1.5 sm:p-2 text-slate-400 hover:text-rose-500 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
          title="Hapus data ini"
        >
          <Trash2 :size="15" />
        </button>
      </div>
    </div>

    <div v-else class="text-center py-8 text-xs text-slate-400 dark:text-gray-500 italic">
      Belum ada riwayat rekap untuk soal ini.
    </div>
  </div>
</template>
