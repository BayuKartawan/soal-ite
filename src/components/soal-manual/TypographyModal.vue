<script setup lang="ts">
import { X, Type, Check } from 'lucide-vue-next'

const props = defineProps<{
  show: boolean
  selectedFont: 'regular' | 'arabic'
  fontSize: number
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'set-font', font: 'regular' | 'arabic'): void
  (e: 'set-size', size: number): void
  (e: 'increase-size'): void
  (e: 'decrease-size'): void
  (e: 'reset-size'): void
}>()

const close = () => {
  emit('update:show', false)
}

const presets = [
  { label: 'S (Kecil)', size: 13 },
  { label: 'M (Standar)', size: 15 },
  { label: 'L (Besar)', size: 18 },
  { label: 'XL (Sangat Besar)', size: 22 }
]
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="show"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        @click.self="close"
      >
        <div
          class="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
        >
          <!-- Header -->
          <div class="flex items-center justify-between p-5 border-b border-slate-100 dark:border-white/5">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800/40">
                <Type :size="20" />
              </div>
              <div>
                <h3 class="text-base font-bold text-slate-900 dark:text-white">Format Teks & Font</h3>
                <p class="text-xs text-slate-500 dark:text-gray-400">Atur tampilan font untuk kartu soal</p>
              </div>
            </div>
            <button
              type="button"
              @click="close"
              class="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              <X :size="18" />
            </button>
          </div>

          <!-- Body Content -->
          <div class="p-5 space-y-5">
            <!-- Jenis Font Section -->
            <div class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider block">
                Jenis Font
              </label>
              <div class="grid grid-cols-2 gap-2.5">
                <!-- Reguler -->
                <button
                  type="button"
                  @click="$emit('set-font', 'regular')"
                  class="flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer"
                  :class="selectedFont === 'regular'
                    ? 'border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 bg-slate-50/50 dark:bg-slate-800/40 text-slate-700 dark:text-gray-300'"
                >
                  <div>
                    <div class="text-sm font-bold font-sans">Font Reguler</div>
                    <div class="text-[11px] text-slate-500 dark:text-gray-400">Standar latin</div>
                  </div>
                  <div
                    v-if="selectedFont === 'regular'"
                    class="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0"
                  >
                    <Check :size="12" />
                  </div>
                </button>

                <!-- Arab -->
                <button
                  type="button"
                  @click="$emit('set-font', 'arabic')"
                  class="flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer"
                  :class="selectedFont === 'arabic'
                    ? 'border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 bg-slate-50/50 dark:bg-slate-800/40 text-slate-700 dark:text-gray-300'"
                >
                  <div>
                    <div class="text-sm font-bold font-arabic-ui">Font Arab</div>
                    <div class="text-[11px] text-slate-500 dark:text-gray-400">Uthman Taha</div>
                  </div>
                  <div
                    v-if="selectedFont === 'arabic'"
                    class="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0"
                  >
                    <Check :size="12" />
                  </div>
                </button>
              </div>
            </div>

            <!-- Ukuran Font Section -->
            <div class="space-y-2.5">
              <div class="flex items-center justify-between">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider block">
                  Ukuran Teks
                </label>
                <button
                  type="button"
                  @click="$emit('reset-size')"
                  class="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  Reset Standar (15px)
                </button>
              </div>

              <!-- Stepper & Value -->
              <div class="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-white/5">
                <button
                  type="button"
                  @click="$emit('decrease-size')"
                  :disabled="fontSize <= 12"
                  class="w-9 h-9 flex items-center justify-center rounded-xl bg-white dark:bg-slate-700 text-slate-700 dark:text-white font-bold text-sm shadow-xs hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors disabled:opacity-40 cursor-pointer"
                  title="Perkecil Ukuran"
                >
                  A-
                </button>
                <div class="flex flex-col items-center">
                  <span class="text-base font-extrabold text-indigo-600 dark:text-indigo-400">
                    {{ fontSize }}px
                  </span>
                  <span class="text-[10px] text-slate-500 dark:text-gray-400">Kisaran: 12px – 26px</span>
                </div>
                <button
                  type="button"
                  @click="$emit('increase-size')"
                  :disabled="fontSize >= 26"
                  class="w-9 h-9 flex items-center justify-center rounded-xl bg-white dark:bg-slate-700 text-slate-700 dark:text-white font-bold text-sm shadow-xs hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors disabled:opacity-40 cursor-pointer"
                  title="Perbesar Ukuran"
                >
                  A+
                </button>
              </div>

              <!-- Presets -->
              <div class="grid grid-cols-4 gap-2">
                <button
                  v-for="p in presets"
                  :key="p.size"
                  type="button"
                  @click="$emit('set-size', p.size)"
                  class="py-1.5 px-2 text-xs font-semibold rounded-xl border text-center transition-all cursor-pointer"
                  :class="fontSize === p.size
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs font-bold'
                    : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 text-slate-600 dark:text-gray-300 bg-white dark:bg-slate-800/60'"
                >
                  {{ p.size }}px
                </button>
              </div>
            </div>

            <!-- Live Preview -->
            <div class="space-y-1.5 pt-1">
              <label class="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Pratinjau Tampilan
              </label>
              <div
                class="p-3.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/60 min-h-16 flex items-center"
              >
                <p
                  :class="selectedFont === 'arabic' ? 'font-arabic-ui' : 'font-sans'"
                  :style="{
                    fontSize: `${fontSize}px`,
                    lineHeight: selectedFont === 'arabic' ? '1.9' : '1.5'
                  }"
                  dir="auto"
                  class="text-slate-800 dark:text-slate-200 transition-all m-0"
                >
                  <template v-if="selectedFont === 'arabic'">
                    بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ - عَيِّنِ الإِجَابَةَ الصَّحِيحَةَ
                  </template>
                  <template v-else>
                    Manakah jawaban yang paling tepat untuk butir soal ini?
                  </template>
                </p>
              </div>
            </div>
          </div>

          <!-- Footer -->
          <div class="p-4 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-white/5 flex justify-end">
            <button
              type="button"
              @click="close"
              class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              Selesai
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
