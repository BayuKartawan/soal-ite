<script setup lang="ts">
import { 
  Printer, 
  SlidersHorizontal, 
  ZoomIn, 
  ZoomOut 
} from 'lucide-vue-next'
import Breadcrumb from '../Breadcrumb.vue'

defineProps<{
  activeSubject: string
  activeGrade: string
  showConfig: boolean
  isOverflown: boolean
  isFitScreen: boolean
  paperSize: string
}>()

const emit = defineEmits<{
  (e: 'update:showConfig', value: boolean): void
  (e: 'update:isFitScreen', value: boolean): void
  (e: 'update:paperSize', value: 'f4' | 'a4'): void
  (e: 'print'): void
}>()
</script>

<template>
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
        @click="emit('update:showConfig', !showConfig)"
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
        @click="emit('update:isFitScreen', !isFitScreen)"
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
          @click="emit('update:paperSize', 'f4')"
          :class="paperSize === 'f4' ? 'bg-white dark:bg-white/10 shadow-xs text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 hover:text-slate-700 dark:text-gray-400'"
          class="px-2 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer text-xs"
        >
          F4
        </button>
        <button
          type="button"
          @click="emit('update:paperSize', 'a4')"
          :class="paperSize === 'a4' ? 'bg-white dark:bg-white/10 shadow-xs text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 hover:text-slate-700 dark:text-gray-400'"
          class="px-2 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer text-xs"
        >
          A4
        </button>
      </div>

      <!-- Print Button -->
      <button
        type="button"
        @click="emit('print')"
        class="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-sm active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
      >
        <Printer :size="15" />
        <span>Cetak</span>
      </button>
    </div>
  </div>
</template>
