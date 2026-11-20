<script setup lang="ts">
import { ref, watch } from 'vue'
import { Plus, Download, Printer, Save, Type } from 'lucide-vue-next'

const props = defineProps<{
  isFromSoalAi: boolean
  isFormValid: boolean
  isSaving?: boolean
  saveButtonText: string
  selectedFont: 'regular' | 'arabic'
  isHeaderHidden: boolean
  hasQuestions: boolean
}>()

const emit = defineEmits<{
  (e: 'open-typography'): void
  (e: 'save'): void
  (e: 'print'): void
  (e: 'download'): void
}>()

const isFabOpen = ref<boolean>(false)

watch(() => props.isHeaderHidden, (hidden) => {
  if (!hidden && isFabOpen.value) {
    isFabOpen.value = false
  }
})

const toggleFab = (): void => {
  isFabOpen.value = !isFabOpen.value
}

const closeFab = (): void => {
  isFabOpen.value = false
}

const handleFabTypography = (): void => {
  closeFab()
  emit('open-typography')
}

const handleFabSave = (): void => {
  closeFab()
  emit('save')
}

const handleFabPrint = (): void => {
  closeFab()
  emit('print')
}

const handleFabDownload = (): void => {
  closeFab()
  emit('download')
}
</script>

<template>
  <div>
    <!-- Backdrop for click-away -->
    <div
      v-if="isFabOpen"
      class="fixed inset-0 z-30 bg-black/10 dark:bg-black/20 backdrop-blur-[1px] transition-opacity"
      @click="closeFab"
    ></div>

    <!-- Floating Action Button in Bottom-Right Corner -->
    <transition
      enter-active-class="transition-all duration-300 ease-out"
      enter-from-class="opacity-0 translate-y-8 scale-75"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition-all duration-200 ease-in"
      leave-from-class="opacity-100 translate-y-0 scale-100"
      leave-to-class="opacity-0 translate-y-8 scale-75"
    >
      <div
        v-if="hasQuestions && isHeaderHidden"
        class="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-3 print:hidden"
      >
        <!-- Speed Dial Actions -->
        <transition
          enter-active-class="transition-all duration-200 ease-out"
          enter-from-class="opacity-0 translate-y-4 scale-95"
          enter-to-class="opacity-100 translate-y-0 scale-100"
          leave-active-class="transition-all duration-150 ease-in"
          leave-from-class="opacity-100 translate-y-0 scale-100"
          leave-to-class="opacity-0 translate-y-3 scale-95"
        >
          <div v-if="isFabOpen" class="flex flex-col items-end gap-2.5">
            <!-- Tombol Format Teks -->
            <div class="flex items-center gap-2.5 group">
              <span class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-900/85 dark:bg-slate-800 text-white shadow-md backdrop-blur-xs select-none">
                Format Teks
              </span>
              <button
                type="button"
                @click="handleFabTypography"
                class="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-slate-700 hover:bg-slate-600 text-white shadow-lg hover:shadow-slate-600/30 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                title="Atur Format Teks & Ukuran Font"
                aria-label="Format Teks"
              >
                <Type :size="20" />
              </button>
            </div>

            <!-- Tombol Unduh (Manual mode) -->
            <div v-if="!isFromSoalAi" class="flex items-center gap-2.5 group">
              <span class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-900/85 dark:bg-slate-800 text-white shadow-md backdrop-blur-xs select-none">
                Unduh DOCX
              </span>
              <button
                type="button"
                @click="handleFabDownload"
                :disabled="!isFormValid"
                class="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white shadow-lg hover:shadow-indigo-500/30 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                title="Unduh File DOCX (.docx)"
                aria-label="Unduh DOCX"
              >
                <Download :size="20" />
              </button>
            </div>

            <!-- Tombol Cetak (Manual mode) -->
            <div v-if="!isFromSoalAi" class="flex items-center gap-2.5 group">
              <span class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-900/85 dark:bg-slate-800 text-white shadow-md backdrop-blur-xs select-none">
                Pratinjau Cetak
              </span>
              <button
                type="button"
                @click="handleFabPrint"
                :disabled="!isFormValid"
                class="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white shadow-lg hover:shadow-slate-700/30 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                title="Pratinjau Cetak Soal"
                aria-label="Pratinjau Cetak Soal"
              >
                <Printer :size="20" />
              </button>
            </div>

            <!-- Tombol Simpan -->
            <div class="flex items-center gap-2.5 group">
              <span class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-900/85 dark:bg-slate-800 text-white shadow-md backdrop-blur-xs select-none">
                {{ saveButtonText }}
              </span>
              <button
                type="button"
                @click="handleFabSave"
                :disabled="!isFormValid || isSaving"
                class="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white shadow-lg hover:shadow-emerald-500/30 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                :title="`${saveButtonText} Progres`"
                :aria-label="saveButtonText"
              >
                <Save :size="20" />
              </button>
            </div>
          </div>
        </transition>

        <!-- Main Action Button (FAB) -->
        <button
          type="button"
          @click="toggleFab"
          class="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-linear-to-br from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-xl hover:shadow-indigo-500/35 flex items-center justify-center transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer focus:outline-hidden ring-4 ring-white/20 dark:ring-white/10"
          :class="{ 'rotate-45 bg-slate-800! dark:bg-slate-700! ring-slate-800/20! shadow-slate-900/40': isFabOpen }"
          :title="isFabOpen ? 'Tutup menu aksi' : 'Menu aksi soal'"
          aria-label="Menu Aksi"
        >
          <Plus :size="24" class="transition-transform duration-300" />
        </button>
      </div>
    </transition>
  </div>
</template>
