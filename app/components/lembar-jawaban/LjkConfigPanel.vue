<script setup lang="ts">
import { computed } from 'vue'
import { 
  SlidersHorizontal, 
  RotateCcw, 
  Printer, 
  Eye,
  FileText
} from 'lucide-vue-next'
import SearchableSelect from '../SearchableSelect.vue'
import type { SheetConfig, MadrasahInfo } from './types'
import type { GradeOption } from '../../composables/useCommonData'

const props = defineProps<{
  config: SheetConfig
  madrasahInfo: MadrasahInfo
  manualSubject: string
  manualGrade: string
  manualExamDate?: string
  isFromQuiz: boolean
  activeSubject: string
  activeGrade: string
  activeExamDate?: string
  examTypes: string[]
  subjects: string[]
  grades: GradeOption[]
  quizHistory?: any[]
  currentQuizId?: string | number | null
}>()

const emit = defineEmits<{
  (e: 'update:manualSubject', value: string): void
  (e: 'update:manualGrade', value: string): void
  (e: 'update:manualExamDate', value: string): void
  (e: 'selectQuizId', value: string | number): void
  (e: 'reset'): void
  (e: 'scrollToPreview'): void
  (e: 'print'): void
}>()

const quizOptions = computed(() => {
  const list = (props.quizHistory || []).map((q: any) => {
    const sub = q.subject || 'Tanpa Mapel'
    const gr = q.grade ? `Kelas ${q.grade}` : ''
    const ex = q.exam_name || q.examName || ''
    const label = [sub, gr, ex].filter(Boolean).join(' - ')
    return {
      value: String(q.id),
      label: label
    }
  })
  return [
    { value: '', label: '-- Input Bebas (Tanpa Dokumen) --' },
    ...list
  ]
})
</script>

<template>
  <div class="w-full lg:w-96 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4 shadow-sm print:hidden self-start lg:sticky lg:top-20">
    <div class="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-3">
      <div class="flex items-center gap-2">
        <div class="p-2 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl">
          <SlidersHorizontal :size="16" />
        </div>
        <div>
          <h3 class="text-sm font-bold text-slate-900 dark:text-white">Konfigurasi LJK</h3>
          <p class="text-[10px] text-slate-500 dark:text-gray-400">Atur format lembar jawaban</p>
        </div>
      </div>
      <button
        @click="emit('reset')"
        title="Reset ke default"
        class="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-gray-200 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
      >
        <RotateCcw :size="14" />
      </button>
    </div>

    <div class="space-y-3.5 text-xs">
      <!-- Dokumen Soal Acuan -->
      <div v-if="quizHistory && quizHistory.length > 0" class="space-y-1 pb-3 border-b border-slate-100 dark:border-white/5">
        <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300 flex items-center justify-between">
          <span class="flex items-center gap-1.5">
            <FileText :size="13" class="text-indigo-500" />
            Dokumen Soal Acuan
          </span>
          <span v-if="currentQuizId" class="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/40">
            Terhubung
          </span>
        </label>
        <SearchableSelect
          :model-value="currentQuizId ? String(currentQuizId) : ''"
          :options="quizOptions"
          placeholder="Pilih dokumen soal..."
          @update:model-value="emit('selectQuizId', $event)"
        />
        <p v-if="currentQuizId" class="text-[10px] text-slate-400 leading-tight pt-0.5">
          Format LJK otomatis tersinkronisasi dengan konfigurasi butir soal dari dokumen ini.
        </p>
      </div>

      <!-- Nama Ujian -->
      <div class="space-y-1">
        <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Nama Ujian</label>
        <SearchableSelect
          v-model="madrasahInfo.examName"
          :options="examTypes"
          placeholder="Pilih nama ujian..."
        />
        <input
          v-if="madrasahInfo.examName === 'Input Manual'"
          v-model="madrasahInfo.examNameCustom"
          type="text"
          placeholder="Ketik nama ujian kustom..."
          class="w-full mt-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl py-2 px-3 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      <!-- Mata Pelajaran -->
      <div class="space-y-1">
        <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Mata Pelajaran</label>
        <SearchableSelect
          :model-value="manualSubject"
          @update:model-value="emit('update:manualSubject', $event)"
          :options="subjects"
          placeholder="Pilih atau ketik mapel..."
        />
      </div>

      <!-- Kelas -->
      <div class="space-y-1">
        <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Kelas</label>
        <SearchableSelect
          :model-value="manualGrade"
          @update:model-value="emit('update:manualGrade', $event)"
          :options="grades"
          placeholder="Pilih kelas..."
        />
      </div>

      <!-- Hari / Tanggal Ujian -->
      <div class="space-y-1">
        <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300 flex items-center justify-between">
          <span>Hari / Tanggal Ujian</span>
          <span v-if="activeExamDate" class="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold truncate max-w-44">
            {{ activeExamDate }}
          </span>
        </label>
        <input
          :value="manualExamDate"
          @input="emit('update:manualExamDate', ($event.target as HTMLInputElement).value)"
          type="date"
          class="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl py-2 px-3 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      <!-- Jumlah Soal Pilihan Ganda -->
      <div class="space-y-1.5 pt-2 border-t border-slate-100 dark:border-white/5">
        <div class="flex justify-between items-center">
          <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Soal Pilihan Ganda (PG)</label>
          <span class="font-bold text-indigo-600 dark:text-indigo-400">{{ config.mcCount }} butir</span>
        </div>
        <input
          v-model.number="config.mcCount"
          type="range"
          min="0"
          max="50"
          step="5"
          class="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
        />
        <div class="flex justify-between text-[10px] text-slate-400">
          <span>0</span>
          <span>25</span>
          <span>50</span>
        </div>
      </div>

      <!-- Opsi Jawaban (3 atau 4) -->
      <div class="space-y-1">
        <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Jumlah Opsi Per Soal</label>
        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            @click="config.optionsPerQuestion = 3"
            :class="config.optionsPerQuestion === 3 ? 'bg-indigo-600 text-white font-bold' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300'"
            class="py-2 px-3 rounded-xl transition-all text-xs cursor-pointer text-center"
          >
            3 Opsi (A - C)
          </button>
          <button
            type="button"
            @click="config.optionsPerQuestion = 4"
            :class="config.optionsPerQuestion === 4 ? 'bg-indigo-600 text-white font-bold' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300'"
            class="py-2 px-3 rounded-xl transition-all text-xs cursor-pointer text-center"
          >
            4 Opsi (A - D)
          </button>
        </div>
      </div>

      <!-- Jumlah Soal Isian Singkat -->
      <div class="space-y-1.5 pt-2 border-t border-slate-100 dark:border-white/5">
        <div class="flex justify-between items-center">
          <label class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Soal Isian Singkat</label>
          <span class="font-bold text-indigo-600 dark:text-indigo-400">{{ config.isianCount }} baris</span>
        </div>
        <input
          v-model.number="config.isianCount"
          type="range"
          min="0"
          max="10"
          step="5"
          class="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
        />
        <div class="flex justify-between text-[10px] text-slate-400">
          <span>0</span>
          <span>5</span>
          <span>10</span>
        </div>
      </div>

      <!-- Tampilkan Lembar Uraian -->
      <div class="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/5">
        <div>
          <div class="text-[11px] font-bold text-slate-700 dark:text-gray-300">Kolom Uraian</div>
          <div class="text-[10px] text-slate-400">Garis jawaban uraian di bawah</div>
        </div>
        <button
          type="button"
          @click="config.showUraian = !config.showUraian"
          :class="config.showUraian ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-gray-400'"
          class="px-3 py-1.5 rounded-xl font-bold transition-all text-xs cursor-pointer"
        >
          {{ config.showUraian ? 'Aktif' : 'Nonaktif' }}
        </button>
      </div>

      <!-- Mobile Quick Preview Scroll Button -->
      <button
        type="button"
        @click="emit('scrollToPreview')"
        class="lg:hidden w-full flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300 py-2.5 rounded-xl font-bold border border-slate-200 dark:border-white/10 active:scale-98 transition-all cursor-pointer text-xs"
      >
        <Eye :size="14" />
        <span>Lihat Pratinjau Lembar LJK ↓</span>
      </button>

      <!-- Cetak Button in panel -->
      <div class="pt-2">
        <button
          type="button"
          @click="emit('print')"
          class="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white py-2.5 rounded-xl font-bold shadow-md shadow-indigo-600/20 active:scale-98 transition-all cursor-pointer"
        >
          <Printer :size="16" />
          <span>Cetak Lembar Jawaban</span>
        </button>
      </div>
    </div>
  </div>
</template>
