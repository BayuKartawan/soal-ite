<script setup lang="ts">
import { Sparkles, Plus, Trash2, RotateCcw, AlertCircle } from 'lucide-vue-next'
import SearchableSelect from '../SearchableSelect.vue'
import InputInfo from '../InputInfo.vue'
import AppButton from '../AppButton.vue'
import type { BuatSoalConfig } from '../../types/soalAi'

interface Props {
  config: BuatSoalConfig
  loading: boolean
  isUjianMadrasah: boolean
  isPercentageValid: boolean
  hasValidQuestionCount: boolean
  totalQuestions: number
  curricula: any[]
  subjects: any[]
  grades: any[]
  examTypes: any[]
  topicTextareas: HTMLTextAreaElement[]
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'generate'): void
  (e: 'reset'): void
  (e: 'add-topic'): void
  (e: 'remove-topic', index: number): void
  (e: 'topic-input', event: Event): void
  (e: 'sync-topic-height', vnode: any): void
  (e: 'open-percentage-modal'): void
}>()
</script>

<template>
  <div
    class="p-3.5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/10 space-y-4 sm:space-y-6 bg-white dark:bg-slate-900/40 shadow-sm">
    <!-- Configuration Form -->
    <div class="space-y-4 sm:space-y-6">

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <!-- drop down -->
        <div class="grid grid-cols-1 gap-3 sm:gap-5 self-start">
          <div class="space-y-1.5">
            <label
              class="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider flex items-center">
              Kurikulum
              <InputInfo title="Kurikulum"
                content="Pilih kurikulum yang digunakan di sekolah Anda (Merdeka atau K13) untuk menyesuaikan format soal." />
            </label>
            <SearchableSelect v-model="config.curriculum" :options="curricula" placeholder="Pilih kurikulum..." />
          </div>

          <div class="space-y-1.5">
            <label
              class="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider flex items-center">
              Nama Ujian
              <InputInfo title="Nama Ujian"
                content="Jenis asesmen atau ujian yang sedang dilaksanakan (misal: PAS, PAT, atau Sumatif Akhir)." />
            </label>
            <SearchableSelect v-model="config.examName" :options="examTypes" placeholder="Pilih nama ujian..." />
            <div v-if="config.examName === 'Input Manual'" class="mt-2">
              <input v-model="config.examNameCustom" type="text" placeholder="Ketik nama ujian..."
                class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-1.5 sm:py-2 px-3 sm:px-4 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
            </div>
          </div>

          <div class="space-y-1.5">
            <label
              class="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider flex items-center">
              Mata Pelajaran
              <InputInfo title="Mata Pelajaran"
                content="Pilih atau ketik mata pelajaran yang ingin dibuatkan soalnya." />
            </label>
            <SearchableSelect v-model="config.subject" :options="subjects"
              placeholder="Cari atau pilih mata pelajaran..." />
          </div>

          <div v-if="!isUjianMadrasah" class="space-y-1.5">
            <label
              class="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider flex items-center">
              Kelas (MI)
              <InputInfo title="Kelas"
                content="Tingkat kelas Madrasah Ibtida'iyah (1-6) untuk menyesuaikan tingkat kesulitan bahasa AI." />
            </label>
            <SearchableSelect v-model="config.grade" :options="grades" placeholder="Pilih kelas..." />
          </div>

          <div class="space-y-1.5">
            <label
              class="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider flex items-center">
              Hari / Tanggal
              <InputInfo title="Hari / Tanggal" content="Hari dan tanggal pelaksanaan ujian (opsional)." />
            </label>
            <input v-model="config.examDate" type="date"
              class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-1.5 sm:py-2 px-3 sm:px-4 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
          </div>

          <div class="space-y-1.5">
            <label
              class="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider flex items-center">
              Waktu Ujian
              <InputInfo title="Waktu Ujian" content="Waktu pelaksanaan ujian (opsional)." />
            </label>
            <div class="flex items-center gap-2">
              <input v-model="config.examStartTime" type="time"
                class="flex-1 bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-1.5 sm:py-2 px-3 sm:px-4 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
              <span class="text-slate-400 text-xs">s/d</span>
              <input v-model="config.examEndTime" type="time"
                class="flex-1 bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-1.5 sm:py-2 px-3 sm:px-4 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
            </div>
          </div>
        </div>

        <!-- Topics Dynamic Input -->
        <div
          class="lg:col-span-2 space-y-3 sm:space-y-4 p-3 sm:p-4 bg-slate-100 dark:bg-slate-900/50 rounded-xl sm:rounded-2xl border border-slate-300 dark:border-white/5">
          <div class="flex items-center justify-between mb-1">
            <label
              class="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider flex items-center">
              Daftar Materi Pokok
              <InputInfo title="Materi Semester"
                content="Masukkan poin-poin materi atau topik yang sudah diajarkan. Semakin spesifik materi, semakin akurat soal yang dihasilkan AI." />
            </label>
          </div>

          <div
            class="grid grid-cols-1 lg:grid-cols-2 gap-2.5 sm:gap-3 items-start lg:max-h-100 overflow-y-auto p-0.5 sm:p-1 custom-scrollbar">
            <div v-for="(topic, index) in config.topics" :key="index"
              class="flex flex-col gap-1.5 sm:gap-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 p-2.5 sm:p-4 rounded-xl focus-within:ring-2 focus-within:ring-indigo-500/50 transition-all shadow-sm min-w-0">
              <div
                class="flex justify-between items-center border-b border-slate-100 dark:border-white/5 pb-1.5 mb-0.5">
                <div class="flex items-center gap-1.5">
                  <span class="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider">Materi
                    {{ index + 1 }}</span>
                  <select v-if="isUjianMadrasah" v-model="config.topics[index].grade"
                    class="text-[9px] sm:text-[10px] bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-white/10 rounded-md px-1.5 py-0.5 text-slate-600 dark:text-gray-300 font-bold outline-none cursor-pointer">
                    <option value="4">Kelas 4</option>
                    <option value="5">Kelas 5</option>
                    <option value="6">Kelas 6</option>
                  </select>
                </div>
                <button v-if="config.topics.length > 1" @click="emit('remove-topic', index)"
                  class="text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition-colors shrink-0 p-0.5">
                  <Trash2 :size="13" />
                </button>
              </div>
              <textarea ref="topicTextareas" v-model="config.topics[index].text"
                placeholder="Tulis rincian materi di sini..."
                class="w-full bg-transparent border-none outline-none text-xs sm:text-sm text-slate-900 dark:text-white min-w-0 resize-none overflow-y-auto max-h-32 custom-scrollbar"
                rows="1" @input="emit('topic-input', $event)" @vue:mounted="emit('sync-topic-height', $event)"
                @vue:updated="emit('sync-topic-height', $event)"></textarea>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 sm:gap-3">
            <AppButton variant="secondary" size="sm" :icon="Plus" label="Tambah Materi"
              title="Tambah baris materi pembelajaran baru"
              class="btn-xs sm:btn-sm text-indigo-600 dark:text-indigo-400 uppercase tracking-wider text-[11px] sm:text-xs"
              @click="emit('add-topic')" />
            <AppButton v-if="isUjianMadrasah" :variant="!isPercentageValid ? 'danger' : 'secondary'" size="sm"
              :icon="!isPercentageValid ? AlertCircle : null" label="Atur Persentase"
              title="Atur persentase persebaran soal per jenjang kelas"
              class="btn-xs sm:btn-sm uppercase tracking-wider text-[11px] sm:text-xs"
              :class="{ 'text-indigo-600 dark:text-indigo-400': isPercentageValid }"
              @click="emit('open-percentage-modal')" />
          </div>
        </div>

      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <!-- Fitur Tambahan (1/3 ruang) -->
        <div class="lg:col-span-1 flex flex-col gap-2.5 sm:gap-3">
          <div
            class="flex items-center gap-2.5 p-2.5 sm:p-3 bg-indigo-50 dark:bg-indigo-500/10 rounded-xl border border-indigo-200 dark:border-indigo-500/20 transition-all hover:bg-indigo-100/50 dark:hover:bg-indigo-500/20">
            <input type="checkbox" id="wacanaToggle" v-model="config.includeWacana"
              class="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-white dark:bg-slate-800 border-indigo-300 dark:border-indigo-500/30 cursor-pointer" />
            <label for="wacanaToggle" class="flex items-center gap-1.5 cursor-pointer select-none grow">
              <span class="text-[11px] sm:text-xs font-bold text-indigo-900 dark:text-indigo-200">Soal Wacana</span>
              <span class="text-[9px] font-medium text-indigo-500/60 uppercase tracking-tighter">(Opsional)</span>
              <InputInfo title="Teks Wacana"
                content="Aktifkan untuk menyertakan teks bacaan/paragraf panjang yang menjadi acuan untuk beberapa butir soal sekaligus." />
            </label>
          </div>

          <div
            class="flex items-center gap-2.5 p-2.5 sm:p-3 bg-teal-50 dark:bg-teal-500/10 rounded-xl border border-teal-200 dark:border-teal-500/20 transition-all hover:bg-teal-100/50 dark:hover:bg-teal-500/20">
            <input type="checkbox" id="gambarToggle" v-model="config.includeGambar"
              class="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded text-teal-600 focus:ring-teal-500 bg-white dark:bg-slate-800 border-teal-300 dark:border-teal-500/30 cursor-pointer" />
            <label for="gambarToggle" class="flex items-center gap-1.5 cursor-pointer select-none grow">
              <span class="text-[11px] sm:text-xs font-bold text-teal-900 dark:text-teal-200">Soal Bergambar</span>
              <span class="text-[9px] font-medium text-teal-400/60 uppercase tracking-tighter">(Opsional)</span>
              <InputInfo title="Acuan Visual"
                content="AI akan menyertakan instruksi penempatan gambar [Sisipkan gambar: ...] yang relevan dengan pertanyaan secara otomatis." />
            </label>
          </div>
        </div>

        <!-- Jumlah Soal (2/3 ruang) -->
        <div
          class="lg:col-span-2 space-y-3 sm:space-y-4 p-3 sm:p-4 bg-slate-100 dark:bg-slate-900/50 rounded-xl sm:rounded-2xl border border-slate-300 dark:border-white/5">
          <div class="flex items-center justify-between mb-1">
            <label
              class="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider flex items-center">
              Komposisi Jumlah Soal
              <InputInfo title="Jumlah Soal"
                content="Tentukan berapa banyak soal yang ingin Anda hasilkan untuk setiap kategori (PG, Isian, atau Uraian)." />
            </label>
            <span v-if="totalQuestions > 0"
              class="text-[11px] sm:text-xs font-bold text-indigo-600 dark:text-indigo-400">
              Total: {{ totalQuestions }}
            </span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-4 gap-3 sm:gap-6">
            <!-- Pilihan Ganda (50%) -->
            <div class="md:col-span-2 space-y-1.5">
              <div class="flex items-center justify-between">
                <label
                  class="text-[11px] sm:text-xs font-bold text-slate-600 dark:text-gray-300 uppercase tracking-wider">Pilihan
                  Ganda</label>
                <span
                  class="text-[9px] sm:text-[10px] font-medium text-slate-400 dark:text-gray-500 uppercase">maks.
                  40</span>
              </div>
              <div class="flex flex-col sm:flex-row gap-2">
                <input v-model.number="config.pilganCount" type="number" min="0" max="40" placeholder="0"
                  class="w-full sm:w-1/2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-xl py-1.5 sm:py-2 px-3 sm:px-4 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all shadow-sm" />
                <SearchableSelect v-model="config.pilganOptions"
                  :disabled="!config.pilganCount || config.pilganCount === 0" :options="[
                    { value: 3, label: '3 Opsi (a,b,c)' },
                    { value: 4, label: '4 Opsi (a,b,c,d)' }
                  ]" placeholder="Opsi..." class="w-full sm:flex-1" />
              </div>
            </div>

            <!-- Isian Singkat (25%) -->
            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <label
                  class="text-[11px] sm:text-xs font-bold text-slate-600 dark:text-gray-300 uppercase tracking-wider">Isian</label>
                <span
                  class="text-[9px] sm:text-[10px] font-medium text-slate-400 dark:text-gray-500 uppercase">maks.
                  10</span>
              </div>
              <input v-model.number="config.isianCount" type="number" min="0" max="10" placeholder="0"
                class="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-xl py-1.5 sm:py-2 px-3 sm:px-4 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all shadow-sm" />
            </div>

            <!-- Uraian (25%) -->
            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <label
                  class="text-[11px] sm:text-xs font-bold text-slate-600 dark:text-gray-300 uppercase tracking-wider">Uraian</label>
                <span
                  class="text-[9px] sm:text-[10px] font-medium text-slate-400 dark:text-gray-500 uppercase">maks.
                  10</span>
              </div>
              <input v-model.number="config.uraianCount" type="number" min="0" max="10" placeholder="0"
                class="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-xl py-1.5 sm:py-2 px-3 sm:px-4 text-xs sm:text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all shadow-sm" />
            </div>
          </div>
        </div>

      </div>

    </div>

    <div class="flex gap-2.5 sm:gap-3">
      <AppButton variant="secondary" :icon="RotateCcw" label="Reset"
        title="Reset konfigurasi dan kosongkan semua data isian"
        class="flex-none sm:flex-1 py-2.5 sm:py-4 px-3 sm:px-6 text-xs sm:text-sm" @click="emit('reset')" />
      <AppButton variant="primary" :loading="loading" loading-text="Memproses..." :icon="Sparkles"
        icon-class="group-hover:rotate-12 transition-transform"
        :label="isUjianMadrasah && !isPercentageValid ? 'Cek Persentase' : 'Buat Soal'"
        :title="isUjianMadrasah && !isPercentageValid ? 'Harap atur persentase materi hingga total 100%' : 'Generate butir-butir soal otomatis menggunakan AI Gemini'"
        :disabled="loading || !config.subject || config.topics.every(t => !t.text) || !hasValidQuestionCount || (isUjianMadrasah && !isPercentageValid)"
        class="flex-1 sm:flex-2 py-2.5 sm:py-4 text-xs sm:text-sm group font-semibold"
        @click="emit('generate')" />
    </div>

  </div>
</template>
