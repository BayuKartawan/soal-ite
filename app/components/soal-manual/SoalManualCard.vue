<script setup lang="ts">
import { Trash2, ImagePlus, X } from 'lucide-vue-next'
import { vAutoresize } from '../../composables/useTypography'
import type { QuestionItem } from '~/types/quiz'

const props = defineProps<{
  question: QuestionItem
  typeNumber: number
  inputFontClass: string
  inputFontStyle: Record<string, string>
}>()

defineEmits<{
  (e: 'remove', index: number): void
  (e: 'upload-image', event: Event, index: number | string): void
  (e: 'remove-image', index: number | string): void
  (e: 'paste-pilgan', event: ClipboardEvent, index: number): void
}>()

const getLetter = (index: number): string => String.fromCharCode(97 + index)

const hasImageTag = (text?: string): boolean => {
  if (!text) return false
  return /\[Sisipkan gambar:.*?\]/i.test(text) || text.toLowerCase().includes('sisipgambar')
}
</script>

<template>
  <div class="p-6 rounded-2xl border border-slate-300 dark:border-white/10 relative">
    <div class="flex justify-between items-start mb-4 gap-4">
      <div class="flex items-center gap-3">
        <span
          class="flex items-center justify-center w-8 h-8 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold"
        >
          {{ typeNumber }}
        </span>
        <span
          class="px-2 py-1 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-gray-300 rounded text-xs font-bold uppercase tracking-wider"
        >
          {{ question.tipe === 'pilgan' ? 'Pilihan Ganda' : (question.tipe === 'isian' ? 'Isian Singkat' : 'Uraian') }}
        </span>
      </div>

      <div class="flex items-center gap-1.5">

        <button
          type="button"
          @click="$emit('remove', question.originalIndex ?? 0)"
          class="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-colors cursor-pointer"
          title="Hapus Soal"
        >
          <Trash2 :size="18" />
        </button>
      </div>
    </div>

    <!-- Pertanyaan -->
    <div class="space-y-2 mb-4">
      <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Pertanyaan</label>
      <textarea
        v-model="question.pertanyaan"
        v-autoresize
        rows="1"
        dir="auto"
        :class="['w-full bg-white dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-xl py-3 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-colors disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 resize-none auto-expand', inputFontClass]"
        :style="inputFontStyle"
        placeholder="Ketik pertanyaan..."
      ></textarea>
    </div>

    <!-- Gambar Soal (muncul jika ada tag sisipgambar atau sudah ada gambar) -->
    <div
      v-if="hasImageTag(question.pertanyaan) || question.gambar"
      class="space-y-2 mb-4 animate-in slide-in-from-top-2 duration-300"
    >
      <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase flex items-center gap-2">
        <ImagePlus :size="14" />
        Gambar Soal
        <span
          v-if="hasImageTag(question.pertanyaan) && !question.gambar"
          class="text-[10px] text-indigo-500 lowercase font-normal"
        >
          (Tag terdeteksi: silakan upload)
        </span>
      </label>
      <div v-if="question.gambar" class="relative inline-block">
        <img
          :src="question.gambar"
          :alt="question.gambarName"
          class="max-h-40 rounded-xl border border-slate-300 dark:border-white/10 object-contain bg-white dark:bg-slate-900"
        />
        <button
          type="button"
          @click="$emit('remove-image', question.originalIndex !== undefined ? question.originalIndex : (question.id ?? 0))"
          class="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full shadow-sm hover:bg-red-600 transition-colors"
        >
          <X :size="14" />
        </button>
        <p class="text-[10px] text-slate-400 mt-1 truncate max-w-50">{{ question.gambarName }}</p>
      </div>
      <label
        v-else
        class="flex items-center gap-3 px-4 py-3 bg-slate-100 dark:bg-slate-800/50 border-2 border-dashed border-slate-300 dark:border-white/10 rounded-xl cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-500/5 transition-all"
      >
        <ImagePlus :size="20" class="text-slate-400" />
        <span class="text-sm text-slate-500 dark:text-gray-400">Klik untuk upload gambar...</span>
        <input
          type="file"
          accept="image/*"
          class="hidden"
          @change="$emit('upload-image', $event, question.originalIndex !== undefined ? question.originalIndex : (question.id ?? 0))"
        />
      </label>
    </div>

    <!-- Pilgan -->
    <div v-if="question.tipe === 'pilgan'" class="space-y-3">
      <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase mb-2 block">
        Pilihan Jawaban (Bisa di-paste beberapa baris di input pertama)
      </label>
      <div v-for="(opt, optIdx) in question.pilihan" :key="'opt' + optIdx" class="flex items-start gap-3">
        <div
          class="w-8 h-8 flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded font-bold text-slate-600 dark:text-gray-400 text-sm shrink-0 mt-1"
        >
          {{ getLetter(optIdx) }}
        </div>
        <textarea
          v-model="question.pilihan[optIdx]"
          v-autoresize
          rows="1"
          dir="auto"
          @paste="optIdx === 0 ? $emit('paste-pilgan', $event, question.originalIndex ?? 0) : null"
          :class="['grow bg-white dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-lg py-2.5 px-3 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-colors disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 resize-none auto-expand', inputFontClass]"
          :style="inputFontStyle"
          placeholder="Isi opsi..."
        ></textarea>
      </div>

      <!-- Kunci Pilgan -->
      <div class="mt-4 pt-4 border-t border-slate-200 dark:border-white/5 inline-flex items-center gap-3">
        <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Kunci Jawaban</label>
        <select
          v-model="question.kunci"
          class="bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-lg py-1.5 px-3 text-sm font-bold text-indigo-600 dark:text-indigo-400 outline-none cursor-pointer disabled:opacity-70"
        >
          <option v-for="(_, optIdx) in question.pilihan" :key="optIdx" :value="getLetter(optIdx)">
            {{ getLetter(optIdx) }}
          </option>
        </select>
      </div>
    </div>

    <!-- Isian Singkat -->
    <div v-else-if="question.tipe === 'isian'" class="space-y-2">
      <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Kunci Jawaban</label>
      <textarea
        v-model="question.jawaban_singkat"
        v-autoresize
        rows="1"
        dir="auto"
        :class="['w-full bg-white dark:bg-slate-900/50 border border-green-300 dark:border-green-500/30 rounded-xl py-2.5 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-green-500/50 outline-none transition-colors disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 resize-none auto-expand', inputFontClass]"
        :style="inputFontStyle"
        placeholder="Kunci jawaban (opsional)..."
      ></textarea>
    </div>

    <!-- Uraian -->
    <div v-else-if="question.tipe === 'uraian'" class="space-y-2">
      <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">
        Kunci / Referensi Jawaban
      </label>
      <textarea
        v-model="question.jawaban_referensi"
        v-autoresize
        rows="1"
        dir="auto"
        :class="['w-full bg-white dark:bg-slate-900/50 border border-green-300 dark:border-green-500/30 rounded-xl py-2.5 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-green-500/50 outline-none transition-colors disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 resize-none auto-expand', inputFontClass]"
        :style="inputFontStyle"
        placeholder="Pedoman penskoran / kunci jawaban (opsional)..."
      ></textarea>
    </div>

    <!-- Penjelasan (opsional) -->
    <div class="space-y-2 mt-4 pt-4 border-t border-slate-200 dark:border-white/5">
      <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">
        Penjelasan Jawaban (Opsional)
      </label>
      <textarea
        v-model="question.penjelasan"
        v-autoresize
        rows="1"
        dir="auto"
        :class="['w-full bg-white dark:bg-slate-900/50 border border-indigo-200 dark:border-indigo-500/20 rounded-xl py-2.5 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-colors disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 resize-none auto-expand', inputFontClass]"
        :style="inputFontStyle"
        placeholder="Tambahkan penjelasan atau pembahasan soal..."
      ></textarea>
    </div>
  </div>
</template>
