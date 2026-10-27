<script setup lang="ts">
import { Check } from 'lucide-vue-next'

interface KeyItem {
  no: number
  key: string
}

interface Props {
  keys: KeyItem[]
  manualOverrides: Record<number, string>
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'update:override', no: number, value: string): void
}>()

const onInput = (no: number, event: Event) => {
  const target = event.target as HTMLInputElement
  emit('update:override', no, target.value.toLowerCase())
}
</script>

<template>
  <div class="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-xs space-y-3">
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 flex-wrap">
        <span class="text-xs font-bold text-slate-800 dark:text-gray-200 uppercase tracking-wider">
          Kunci Jawaban Soal
        </span>
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          <Check :size="11" /> {{ keys.length }} Soal PG
        </span>
      </div>
      <span class="text-[10px] text-slate-400 dark:text-gray-500 italic hidden sm:inline">
        Klik huruf untuk edit manual
      </span>
    </div>

    <!-- Kunci Jawaban Grid -->
    <div
      v-if="keys.length > 0"
      class="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 xl:grid-cols-12 gap-1.5 sm:gap-2 max-h-52 overflow-y-auto p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-white/5 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
    >
      <div
        v-for="item in keys"
        :key="item.no"
        class="flex items-center justify-between p-1 sm:p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-xs"
      >
        <span class="text-[10px] sm:text-[11px] font-bold text-slate-400 dark:text-gray-500 pl-0.5 sm:pl-1">
          {{ item.no }}.
        </span>
        <input
          :value="manualOverrides[item.no] !== undefined ? manualOverrides[item.no] : ''"
          :placeholder="item.key ? item.key.toUpperCase() : '-'"
          maxlength="1"
          @input="onInput(item.no, $event)"
          class="w-6 h-6 sm:w-6.5 sm:h-6.5 rounded-md text-center text-xs font-black uppercase bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 focus:ring-2 focus:ring-emerald-500/50 outline-none"
        />
      </div>
    </div>

    <div v-else class="text-xs text-amber-600 dark:text-amber-400 italic p-2.5 bg-amber-500/5 rounded-xl border border-amber-500/20">
      Tidak ditemukan butir soal pilihan ganda atau kunci jawaban pada paket soal ini.
    </div>
  </div>
</template>
