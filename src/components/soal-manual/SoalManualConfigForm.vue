<script setup lang="ts">
import SearchableSelect from '../SearchableSelect.vue'
import { useCommonData } from '../../composables/useCommonData'
import type { ManualConfig } from '../../types/soalManual'

const props = defineProps<{
  modelValue: ManualConfig
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: ManualConfig): void
}>()

const { curricula, subjects, grades, examTypes } = useCommonData()

const formatDuration = (start?: string, end?: string): string => {
  if (!start || !end) return ''
  const [h1, m1] = start.split(':').map(Number)
  const [h2, m2] = end.split(':').map(Number)
  let totalMinutes = (h2 * 60 + m2) - (h1 * 60 + m1)
  if (totalMinutes < 0) totalMinutes += 24 * 60
  return `${totalMinutes} Menit`
}
</script>

<template>
  <div class="w-full space-y-6">
    <div class="p-6 rounded-3xl border border-slate-300 dark:border-white/10 space-y-6">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Kurikulum -->
        <div class="space-y-2">
          <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
            Kurikulum
          </label>
          <SearchableSelect
            v-model="modelValue.curriculum"
            :options="curricula"
            placeholder="Pilih kurikulum..."
          />
        </div>

        <!-- Nama Ujian -->
        <div class="space-y-2">
          <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
            Nama Ujian
          </label>
          <SearchableSelect
            v-model="modelValue.examName"
            :options="examTypes"
            placeholder="Pilih nama ujian..."
          />
          <div v-if="modelValue.examName === 'Input Manual'" class="mt-2">
            <input
              v-model="modelValue.examNameCustom"
              type="text"
              placeholder="Ketik nama ujian..."
              class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all"
            />
          </div>
        </div>

        <!-- Mata Pelajaran -->
        <div class="space-y-2">
          <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
            Mata Pelajaran
          </label>
          <SearchableSelect
            v-model="modelValue.subject"
            :options="subjects"
            placeholder="Cari atau pilih mata pelajaran..."
          />
        </div>

        <!-- Kelas -->
        <div class="space-y-2">
          <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
            Kelas (MI)
          </label>
          <SearchableSelect
            v-model="modelValue.grade"
            :options="grades"
            placeholder="Pilih kelas..."
          />
        </div>

        <!-- Hari / Tanggal -->
        <div class="space-y-2">
          <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
            Hari / Tanggal
          </label>
          <input
            v-model="modelValue.examDate"
            type="date"
            class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all"
          />
        </div>

        <!-- Waktu Ujian -->
        <div class="space-y-2">
          <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
            Waktu Ujian
          </label>
          <div class="flex items-center gap-2">
            <input
              v-model="modelValue.examStartTime"
              type="time"
              class="flex-1 bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all"
            />
            <span class="text-slate-400">s/d</span>
            <input
              v-model="modelValue.examEndTime"
              type="time"
              class="flex-1 bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all"
            />
          </div>
          <div
            v-if="modelValue.examStartTime && modelValue.examEndTime"
            class="mt-1 text-[10px] text-indigo-500 font-bold text-right italic"
          >
            Durasi: {{ formatDuration(modelValue.examStartTime, modelValue.examEndTime) }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
