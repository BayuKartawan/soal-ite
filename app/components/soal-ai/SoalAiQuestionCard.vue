<script setup lang="ts">
import { computed } from 'vue'
import { ImagePlus, Image as ImageIcon } from 'lucide-vue-next'
import type { QuestionItem } from '~/types/quiz'

interface Props {
  question: QuestionItem
}

const props = defineProps<Props>()

const imageTagRegex = /\[(?:Sisipkan\s+)?(?:gambar\s+ilustrasi|gambar|ilustrasi|image|foto)(?::\s*([\s\S]*?))?\]|\[sisipgambar(?::\s*([\s\S]*?))?\]/i

const imageInstruction = computed<string | null>(() => {
  if (!props.question.pertanyaan) return null
  const match = props.question.pertanyaan.match(imageTagRegex)
  if (match) {
    return (match[1] || match[2] || 'Silakan sisipkan gambar yang relevan').trim()
  }
  return null
})

const questionParts = computed<{ before: string; after: string }>(() => {
  if (!props.question.pertanyaan) return { before: '', after: '' }
  const match = props.question.pertanyaan.match(imageTagRegex)
  if (match) {
    const parts = props.question.pertanyaan.split(match[0])
    return {
      before: parts[0]?.trim() || '',
      after: parts[1]?.trim() || ''
    }
  }
  return {
    before: props.question.pertanyaan.trim(),
    after: ''
  }
})

const isArabicText = (text?: string): boolean => {
  if (!text) return false
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text)
}

const getTypeBadge = (question: QuestionItem): { text: string; class: string } => {
  if (question.tipe === 'pilgan' || question.pilihan) {
    return { text: 'PG', class: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200/80 dark:border-indigo-800/40' }
  } else if (question.tipe === 'isian' || question.jawaban_singkat) {
    return { text: 'Isian', class: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300 border-slate-200 dark:border-white/10' }
  } else if (question.tipe === 'uraian' || question.jawaban_referensi) {
    return { text: 'Uraian', class: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300 border-slate-200 dark:border-white/10' }
  }
  return { text: '?', class: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/10' }
}

const getLevelBadge = (level?: string): { text: string; class: string; tooltip: string } => {
  const lvl = String(level || '').toUpperCase()
  if (lvl.includes('1')) {
    return {
      text: 'L1',
      class: 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200/80 dark:border-blue-800/40',
      tooltip: 'Level 1: Pengetahuan & Pemahaman (LOTS)'
    }
  } else if (lvl.includes('3')) {
    return {
      text: 'L3',
      class: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/40',
      tooltip: 'Level 3: Penalaran & Analisis (HOTS)'
    }
  }
  return {
    text: 'L2',
    class: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/40',
    tooltip: 'Level 2: Aplikasi & Penerapan (MOTS)'
  }
}
</script>

<template>
  <div
    class="p-3.5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/10 hover:border-indigo-500/50 dark:hover:border-white/20 transition-all bg-white dark:bg-slate-900/40 shadow-sm">
    <div class="flex flex-col sm:flex-row gap-3 sm:gap-4">
      <!-- Header Nomor & Tipe -->
      <div
        class="flex items-center justify-between sm:flex-col sm:items-center sm:justify-start gap-2 shrink-0 pb-2 sm:pb-0 border-b sm:border-b-0 border-slate-100 dark:border-white/5">
        <div class="flex items-center sm:flex-col gap-1.5 sm:gap-2">
          <span
            class="w-7 h-7 sm:w-10 sm:h-10 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-lg sm:rounded-xl flex items-center justify-center font-bold text-xs sm:text-base">
            {{ question.no }}
          </span>
          <span :class="getTypeBadge(question).class"
            class="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 sm:py-1 rounded sm:rounded-md uppercase border">
            {{ getTypeBadge(question).text }}
          </span>
          <span v-if="question.level"
            :class="getLevelBadge(question.level).class"
            :title="getLevelBadge(question.level).tooltip"
            class="text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 sm:py-1 rounded sm:rounded-md uppercase border cursor-help shadow-2xs">
            {{ getLevelBadge(question.level).text }}
          </span>
        </div>
        <span v-if="question.kunci"
          class="sm:hidden text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
          Kunci: {{ question.kunci.toUpperCase() }}
        </span>
      </div>

      <!-- Konten Pertanyaan & Jawaban -->
      <div class="space-y-2.5 sm:space-y-4 flex-1 min-w-0">
        <!-- Tag Materi Pokok (Jika Ada) -->
        <div v-if="question.materi" class="flex items-center gap-1.5 text-left">
          <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300 border border-slate-200/80 dark:border-white/10">
            Materi: {{ question.materi }}
          </span>
        </div>
        <!-- Teks Bagian Awal Pertanyaan -->
        <p v-if="questionParts.before"
          class="whitespace-pre-line text-slate-900 dark:text-white text-sm sm:text-base font-normal sm:font-medium leading-relaxed text-left"
          :class="isArabicText(questionParts.before) ? 'font-arabic-ui' : 'font-sans'">
          {{ questionParts.before }}
        </p>

        <!-- Blok Gambar yang Sudah Ditambahkan -->
        <div v-if="question.gambar" class="my-2.5 sm:my-3.5 space-y-1.5 text-left">
          <div class="inline-block max-w-full relative rounded-xl sm:rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden bg-slate-50 dark:bg-slate-900 shadow-xs">
            <img
              :src="question.gambar"
              :alt="question.gambarName || 'Gambar Soal'"
              class="max-h-52 sm:max-h-80 max-w-full w-auto object-contain rounded-xl sm:rounded-2xl"
            />
          </div>
          <div v-if="question.gambarName" class="text-[10px] sm:text-[11px] text-slate-400 dark:text-gray-500 flex items-center gap-1.5 min-w-0">
            <ImageIcon :size="12" class="shrink-0" />
            <span class="truncate">{{ question.gambarName }}</span>
          </div>
        </div>

        <!-- Blok Instruksi Gambar Jika Belum Ada Gambar -->
        <div v-else-if="imageInstruction"
          class="my-2.5 sm:my-3.5 p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border border-dashed border-amber-300 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/5 text-amber-800 dark:text-amber-300 flex items-start gap-2.5 sm:gap-3.5 text-left">
          <div class="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
            <ImagePlus :size="15" class="sm:hidden" />
            <ImagePlus :size="18" class="hidden sm:inline" />
          </div>
          <div class="space-y-1 min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span class="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Instruksi Gambar:</span>
              <span class="text-[8px] sm:text-[9px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300 shrink-0">Belum Disisipkan</span>
            </div>
            <p class="text-[11px] sm:text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed font-medium wrap-break-word">
              {{ imageInstruction }}
            </p>
            <p class="text-[9px] sm:text-[10px] text-slate-500 dark:text-gray-400 pt-0.5 leading-normal">
              💡 Gambar dapat ditambahkan melalui tombol <strong class="text-slate-700 dark:text-gray-300">Edit</strong> di atas.
            </p>
          </div>
        </div>

        <!-- Teks Bagian Lanjutan Pertanyaan (Setelah Tag Gambar) -->
        <p v-if="questionParts.after"
          class="whitespace-pre-line text-slate-900 dark:text-white text-sm sm:text-base font-normal sm:font-medium leading-relaxed text-left"
          :class="isArabicText(questionParts.after) ? 'font-arabic-ui' : 'font-sans'">
          {{ questionParts.after }}
        </p>

        <!-- Pilihan Ganda -->
        <div v-if="question.pilihan" class="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3">
          <div v-for="(opt, idx) in question.pilihan" :key="idx"
            :class="[
              String.fromCharCode(97 + idx) === question.kunci ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-semibold' : 'bg-slate-100 dark:bg-white/5 border-slate-300 dark:border-white/5 text-slate-600 dark:text-gray-400',
              isArabicText(String(opt)) ? 'font-arabic-ui' : 'font-sans'
            ]"
            class="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border text-xs sm:text-sm transition-colors text-left">
            <span class="font-bold mr-1.5 sm:mr-2">{{ String.fromCharCode(97 + idx) }}.</span>
            {{ typeof opt === 'string' ? opt.replace(/^[a-z]\.\s*/i, '') : opt }}
          </div>
        </div>

        <!-- Isian Singkat -->
        <div v-if="question.jawaban_singkat"
          class="p-2.5 sm:p-4 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-white/10 rounded-xl sm:rounded-2xl">
          <p class="text-[10px] sm:text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase mb-1 sm:mb-2">
            Jawaban Singkat:</p>
          <p class="text-xs sm:text-sm font-semibold text-slate-700 dark:text-gray-300 text-left"
            :class="isArabicText(question.jawaban_singkat) ? 'font-arabic-ui' : 'font-sans'">
            {{ question.jawaban_singkat }}
          </p>
        </div>

        <!-- Uraian -->
        <div v-if="question.jawaban_referensi"
          class="p-2.5 sm:p-4 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-white/10 rounded-xl sm:rounded-2xl">
          <p class="text-[10px] sm:text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase mb-1 sm:mb-2">
            Jawaban Referensi:</p>
          <p class="text-xs sm:text-sm text-slate-700 dark:text-gray-300 leading-relaxed text-left"
            :class="isArabicText(question.jawaban_referensi) ? 'font-arabic-ui' : 'font-sans'">
            {{ question.jawaban_referensi }}
          </p>
        </div>

        <div v-if="question.penjelasan"
          class="p-2.5 sm:p-4 bg-slate-100/70 dark:bg-slate-900/40 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-white/5">
          <p class="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-gray-500 uppercase mb-1 sm:mb-2">
            Penjelasan:</p>
          <p class="text-xs sm:text-sm text-slate-600 dark:text-gray-400 italic leading-relaxed text-left"
            :class="isArabicText(question.penjelasan) ? 'font-arabic-ui' : 'font-sans'">
            {{ question.penjelasan }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
