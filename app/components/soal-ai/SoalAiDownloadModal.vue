<script setup lang="ts">
import { X, Download } from 'lucide-vue-next'
import AppButton from '../AppButton.vue'
import type { DownloadConfig } from '../../types/soalAi'

interface Props {
  show: boolean
  downloadConfig: DownloadConfig
  isDownloading?: boolean
}

withDefaults(defineProps<Props>(), {
  isDownloading: false
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'download'): void
}>()

const formatExamTime = (start?: string, end?: string): string => {
  if (!start || !end) return ''
  const [h1, m1] = start.split(':').map(Number)
  const [h2, m2] = end.split(':').map(Number)

  let totalMinutes = (h2 * 60 + m2) - (h1 * 60 + m1)
  if (totalMinutes < 0) totalMinutes += 24 * 60

  return `${start} - ${end} ( ${totalMinutes} Menit )`
}
</script>

<template>
  <div v-if="show" class="fixed inset-0 z-100 flex items-center justify-center p-3 sm:p-4">
    <div class="absolute inset-0 bg-slate-900/60 animate-in fade-in duration-300" @click="!isDownloading && emit('close')">
    </div>
    <div
      class="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl sm:rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden animate-in zoom-in-95 duration-300">
      <div class="p-4 sm:p-8 space-y-4 sm:space-y-6">
        <div class="flex items-center justify-between">
          <div class="space-y-0.5 sm:space-y-1">
            <h3 class="text-base sm:text-xl font-bold text-slate-900 dark:text-white">Konfigurasi Ujian</h3>
            <p class="text-[11px] sm:text-xs text-slate-500 dark:text-gray-400">Lengkapi data untuk header soal di Word</p>
          </div>
          <button :disabled="isDownloading" @click="!isDownloading && emit('close')"
            class="p-1.5 sm:p-2 hover:bg-slate-100 dark:hover:bg-white/5 rounded-full transition-colors disabled:opacity-40 cursor-pointer">
            <X :size="18" class="text-slate-400" />
          </button>
        </div>

        <div class="space-y-3 sm:space-y-4">
          <div class="space-y-1 sm:space-y-2">
            <label
              class="text-[9px] sm:text-[10px] font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Hari / Tanggal</label>
            <input v-model="downloadConfig.examDate" type="date"
              class="w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-white/5 rounded-xl sm:rounded-2xl py-2 sm:py-3 px-3 sm:px-4 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
          </div>

          <div class="space-y-1 sm:space-y-2">
            <label
              class="text-[9px] sm:text-[10px] font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Waktu Ujian</label>
            <div class="flex items-center gap-2">
              <input v-model="downloadConfig.examStartTime" type="time"
                class="flex-1 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-white/5 rounded-xl sm:rounded-2xl py-2 sm:py-3 px-3 sm:px-4 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
              <span class="text-slate-400 text-xs font-bold">s/d</span>
              <input v-model="downloadConfig.examEndTime" type="time"
                class="flex-1 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-white/5 rounded-xl sm:rounded-2xl py-2 sm:py-3 px-3 sm:px-4 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
            </div>
            <div v-if="downloadConfig.examStartTime && downloadConfig.examEndTime"
              class="mt-1.5 sm:mt-2 p-2.5 sm:p-3 bg-indigo-500/5 rounded-xl border border-indigo-500/10">
              <div class="flex justify-between items-center text-[9px] sm:text-[10px]">
                <span class="text-slate-500 dark:text-gray-400 font-medium uppercase tracking-tighter">Durasi Terhitung:</span>
                <span class="text-indigo-600 dark:text-indigo-400 font-black">{{
                  formatExamTime(downloadConfig.examStartTime, downloadConfig.examEndTime).split('(')[1].replace(')', '') }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="pt-2 sm:pt-4 flex flex-col gap-2 sm:gap-3">
          <AppButton variant="primary" :icon="Download"
            :label="isDownloading ? 'Menyiapkan Dokumen...' : 'Unduh Sekarang'"
            :loading="isDownloading"
            :loading-text="'Menyiapkan Dokumen...'"
            title="Proses dan unduh naskah soal berformat DOCX" block
            class="py-2.5 sm:py-4 text-xs sm:text-base font-semibold"
            :disabled="isDownloading || !downloadConfig.examDate || !downloadConfig.examStartTime || !downloadConfig.examEndTime"
            @click="emit('download')" />
          <AppButton variant="ghost" size="sm" label="Batal"
            title="Batalkan proses unduh dan kembali ke tampilan soal" block
            class="btn-xs sm:btn-sm py-2 text-slate-400 hover:text-slate-600 dark:hover:text-gray-200 uppercase tracking-widest text-[10px] sm:text-xs"
            :disabled="isDownloading"
            @click="!isDownloading && emit('close')" />
        </div>
      </div>
    </div>
  </div>
</template>
