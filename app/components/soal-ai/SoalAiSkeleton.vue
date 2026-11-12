<script setup lang="ts">
withDefaults(defineProps<{
  showConfig?: boolean
}>(), {
  showConfig: false
})
</script>

<template>
  <div class="space-y-4 sm:space-y-6 w-full animate-in fade-in duration-200 select-none">
    
    <!-- Config Panel Skeleton (Muncul jika konfigurasi terbuka) -->
    <div
      v-if="showConfig"
      class="p-3.5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/10 space-y-4 sm:space-y-6 bg-white dark:bg-slate-900/40 shadow-xs"
    >
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <!-- Col 1: Dropdown Selects -->
        <div class="grid grid-cols-1 gap-3 sm:gap-5 self-start">
          <div v-for="i in 4" :key="'cfg-sel-' + i" class="space-y-1.5">
            <div class="skeleton h-3 w-20 rounded"></div>
            <div class="skeleton h-10 w-full rounded-xl"></div>
          </div>
        </div>

        <!-- Col 2: Topik Materi -->
        <div class="space-y-3 self-start">
          <div class="skeleton h-3 w-28 rounded"></div>
          <div class="skeleton h-44 sm:h-52 w-full rounded-2xl"></div>
          <div class="flex gap-2">
            <div class="skeleton h-8 w-28 rounded-xl"></div>
          </div>
        </div>

        <!-- Col 3: Jumlah & Tipe Soal -->
        <div class="space-y-3 self-start">
          <div class="skeleton h-3 w-24 rounded"></div>
          <div v-for="i in 3" :key="'cfg-cnt-' + i" class="skeleton h-10 w-full rounded-xl"></div>
          <div class="flex justify-end pt-2">
            <div class="skeleton h-10 w-36 rounded-xl"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Results Panel Skeleton (Daftar Soal yang sedang dimuat) -->
    <div class="w-full space-y-4 sm:space-y-6">
      
      <!-- Top Row: Jumlah Soal & Pagination Placeholder -->
      <div class="flex flex-wrap items-center justify-between gap-2.5 px-2 sm:px-4 py-2 border-b border-slate-200 dark:border-white/5">
        <div class="flex items-center gap-2">
          <div class="skeleton h-4 sm:h-5 w-24 sm:w-28 rounded-md"></div>
          <div class="skeleton h-4 sm:h-5 w-14 sm:w-16 rounded-full"></div>
        </div>

        <!-- Pagination Controls Skeleton -->
        <div class="flex items-center gap-1 sm:gap-1.5">
          <div class="skeleton w-6 h-6 sm:w-8 sm:h-8 rounded-lg"></div>
          <div class="flex gap-1">
            <div class="skeleton w-6 h-6 sm:w-8 sm:h-8 rounded-lg"></div>
            <div class="skeleton w-6 h-6 sm:w-8 sm:h-8 rounded-lg"></div>
          </div>
          <div class="skeleton w-6 h-6 sm:w-8 sm:h-8 rounded-lg"></div>
        </div>
      </div>

      <!-- Section Header Skeleton -->
      <div class="px-2 sm:px-4 space-y-1.5 sm:space-y-2">
        <div class="skeleton h-4 sm:h-5 w-36 sm:w-48 rounded-md"></div>
        <div class="h-0.5 sm:h-1 w-12 sm:w-16 bg-indigo-500/40 rounded-full"></div>
      </div>

      <!-- Question Cards Skeleton List -->
      <div class="space-y-3 sm:space-y-4">
        
        <!-- CARD 1: Pilihan Ganda -->
        <div class="p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/40 shadow-xs flex flex-col sm:flex-row gap-3 sm:gap-6 relative">
          <!-- Col Kiri: Nomor & Badge -->
          <div class="flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-2 sm:gap-3 shrink-0">
            <div class="flex sm:flex-col items-center sm:items-start gap-2">
              <div class="skeleton w-7 h-7 sm:w-8 sm:h-8 rounded-full"></div>
              <div class="flex gap-1.5">
                <div class="skeleton h-5 sm:h-6 w-9 sm:w-11 rounded sm:rounded-md"></div>
                <div class="skeleton h-5 sm:h-6 w-7 sm:w-9 rounded sm:rounded-md"></div>
              </div>
            </div>
            <div class="sm:hidden skeleton h-5 w-16 rounded"></div>
          </div>

          <!-- Col Kanan: Isi Pertanyaan & Pilihan Jawaban -->
          <div class="space-y-2.5 sm:space-y-4 flex-1 min-w-0">
            <!-- Materi tag -->
            <div class="skeleton h-4 sm:h-5 w-32 sm:w-40 rounded-md"></div>

            <!-- Teks Pertanyaan -->
            <div class="space-y-2">
              <div class="skeleton h-4 w-11/12 rounded"></div>
              <div class="skeleton h-4 w-4/5 rounded"></div>
              <div class="skeleton h-4 w-2/3 rounded"></div>
            </div>

            <!-- Grid Pilihan Jawaban -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3 pt-1">
              <div v-for="i in 4" :key="'c1-opt-' + i" class="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/5 flex items-center gap-2.5">
                <div class="skeleton w-4 h-4 rounded-full shrink-0"></div>
                <div class="skeleton h-3.5 rounded flex-1" :style="{ width: (60 + (i * 8)) + '%' }"></div>
              </div>
            </div>

            <!-- Kunci Jawaban Box (Desktop) -->
            <div class="hidden sm:flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/5 mt-2">
              <div class="skeleton h-3.5 w-40 rounded"></div>
              <div class="skeleton h-5 w-20 rounded-md"></div>
            </div>
          </div>
        </div>

        <!-- CARD 2: Pilihan Ganda dengan Ilustrasi Gambar -->
        <div class="p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/40 shadow-xs flex flex-col sm:flex-row gap-3 sm:gap-6 relative">
          <!-- Col Kiri: Nomor & Badge -->
          <div class="flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-2 sm:gap-3 shrink-0">
            <div class="flex sm:flex-col items-center sm:items-start gap-2">
              <div class="skeleton w-7 h-7 sm:w-8 sm:h-8 rounded-full"></div>
              <div class="flex gap-1.5">
                <div class="skeleton h-5 sm:h-6 w-9 sm:w-11 rounded sm:rounded-md"></div>
                <div class="skeleton h-5 sm:h-6 w-7 sm:w-9 rounded sm:rounded-md"></div>
              </div>
            </div>
            <div class="sm:hidden skeleton h-5 w-16 rounded"></div>
          </div>

          <!-- Col Kanan -->
          <div class="space-y-2.5 sm:space-y-4 flex-1 min-w-0">
            <div class="skeleton h-4 sm:h-5 w-28 sm:w-36 rounded-md"></div>

            <div class="space-y-2">
              <div class="skeleton h-4 w-full rounded"></div>
              <div class="skeleton h-4 w-3/4 rounded"></div>
            </div>

            <!-- Gambar Placeholder -->
            <div class="my-2 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-dashed border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-slate-900/50 flex flex-col items-center justify-center gap-2 max-w-sm">
              <div class="skeleton h-28 sm:h-36 w-full rounded-xl"></div>
              <div class="skeleton h-3 w-32 rounded"></div>
            </div>

            <!-- Grid Pilihan Jawaban -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3">
              <div v-for="i in 4" :key="'c2-opt-' + i" class="p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/5 flex items-center gap-2.5">
                <div class="skeleton w-4 h-4 rounded-full shrink-0"></div>
                <div class="skeleton h-3.5 rounded flex-1" :style="{ width: (55 + (i * 10)) + '%' }"></div>
              </div>
            </div>

            <div class="hidden sm:flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/5 mt-2">
              <div class="skeleton h-3.5 w-36 rounded"></div>
              <div class="skeleton h-5 w-20 rounded-md"></div>
            </div>
          </div>
        </div>

        <!-- CARD 3: Isian / Uraian -->
        <div class="p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/40 shadow-xs flex flex-col sm:flex-row gap-3 sm:gap-6 relative">
          <!-- Col Kiri -->
          <div class="flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-2 sm:gap-3 shrink-0">
            <div class="flex sm:flex-col items-center sm:items-start gap-2">
              <div class="skeleton w-7 h-7 sm:w-8 sm:h-8 rounded-full"></div>
              <div class="flex gap-1.5">
                <div class="skeleton h-5 sm:h-6 w-11 sm:w-14 rounded sm:rounded-md"></div>
                <div class="skeleton h-5 sm:h-6 w-7 sm:w-9 rounded sm:rounded-md"></div>
              </div>
            </div>
          </div>

          <!-- Col Kanan -->
          <div class="space-y-2.5 sm:space-y-4 flex-1 min-w-0">
            <div class="skeleton h-4 sm:h-5 w-36 rounded-md"></div>

            <div class="space-y-2">
              <div class="skeleton h-4 w-full rounded"></div>
              <div class="skeleton h-4 w-5/6 rounded"></div>
            </div>

            <!-- Jawaban Box -->
            <div class="p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/5 space-y-2 mt-2">
              <div class="skeleton h-3 w-28 rounded"></div>
              <div class="skeleton h-10 w-full rounded-lg"></div>
            </div>
          </div>
        </div>

      </div>

      <!-- Bottom Pagination Skeleton -->
      <div class="flex items-center justify-center gap-2 px-2 sm:px-4 pt-3 sm:pt-4">
        <div class="skeleton h-8 w-8 rounded-lg"></div>
        <div class="skeleton h-4 w-36 rounded"></div>
        <div class="skeleton h-8 w-8 rounded-lg"></div>
      </div>

    </div>

  </div>
</template>

