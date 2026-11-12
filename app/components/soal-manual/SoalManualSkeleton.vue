<script setup lang="ts">
withDefaults(defineProps<{
  isFromSoalAi?: boolean
}>(), {
  isFromSoalAi: false
})
</script>

<template>
  <div class="space-y-6 sm:space-y-8 w-full animate-in fade-in duration-200 select-none">
    
    <!-- Config Panel Skeleton (Hanya jika bukan berasal dari Soal AI) -->
    <div
      v-if="!isFromSoalAi"
      class="p-4 sm:p-6 rounded-3xl border border-slate-300 dark:border-white/10 space-y-6 bg-white dark:bg-slate-900/40 shadow-xs"
    >
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <!-- Kurikulum -->
        <div class="space-y-2">
          <div class="skeleton h-3 w-20 rounded"></div>
          <div class="skeleton h-11 w-full rounded-xl"></div>
        </div>

        <!-- Nama Ujian -->
        <div class="space-y-2">
          <div class="skeleton h-3 w-24 rounded"></div>
          <div class="skeleton h-11 w-full rounded-xl"></div>
        </div>

        <!-- Mata Pelajaran -->
        <div class="space-y-2">
          <div class="skeleton h-3 w-28 rounded"></div>
          <div class="skeleton h-11 w-full rounded-xl"></div>
        </div>

        <!-- Tingkat Kelas -->
        <div class="space-y-2">
          <div class="skeleton h-3 w-24 rounded"></div>
          <div class="skeleton h-11 w-full rounded-xl"></div>
        </div>

        <!-- Tanggal Ujian -->
        <div class="space-y-2">
          <div class="skeleton h-3 w-28 rounded"></div>
          <div class="skeleton h-11 w-full rounded-xl"></div>
        </div>

        <!-- Waktu Pelaksanaan -->
        <div class="space-y-2">
          <div class="skeleton h-3 w-32 rounded"></div>
          <div class="grid grid-cols-2 gap-3">
            <div class="skeleton h-11 w-full rounded-xl"></div>
            <div class="skeleton h-11 w-full rounded-xl"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Content Area Skeleton (Daftar Soal) -->
    <div class="w-full space-y-6">
      
      <!-- Top Pagination Bar Skeleton -->
      <div class="flex items-center justify-between bg-white dark:bg-slate-900/50 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-white/5">
        <div class="skeleton h-3.5 w-32 rounded"></div>
        <div class="flex gap-2">
          <div class="skeleton w-8 h-8 rounded-xl"></div>
          <div class="skeleton w-8 h-8 rounded-xl"></div>
        </div>
      </div>

      <!-- Question Cards Skeleton List -->
      <div class="space-y-6">
        
        <!-- CARD 1: Pilihan Ganda -->
        <div class="p-4 sm:p-6 rounded-2xl border border-slate-300 dark:border-white/10 relative bg-white dark:bg-slate-900/40 shadow-xs space-y-4">
          <!-- Card Header -->
          <div class="flex justify-between items-start gap-4">
            <div class="flex items-center gap-3">
              <div class="skeleton w-8 h-8 rounded-full"></div>
              <div class="skeleton h-6 w-28 rounded"></div>
            </div>
            <div class="skeleton w-8 h-8 rounded-xl"></div>
          </div>

          <!-- Pertanyaan -->
          <div class="space-y-2">
            <div class="skeleton h-3 w-20 rounded"></div>
            <div class="skeleton h-20 w-full rounded-xl"></div>
          </div>

          <!-- Pilihan Jawaban -->
          <div class="space-y-3 pt-1">
            <div class="skeleton h-3 w-48 rounded"></div>
            <div v-for="opt in 4" :key="'soal-opt-' + opt" class="flex items-start gap-3">
              <div class="skeleton w-8 h-8 rounded-lg shrink-0 mt-0.5"></div>
              <div class="skeleton h-10 grow rounded-lg"></div>
            </div>

            <!-- Kunci Jawaban -->
            <div class="mt-4 pt-4 border-t border-slate-200 dark:border-white/5 flex items-center gap-3">
              <div class="skeleton h-3 w-24 rounded"></div>
              <div class="skeleton h-9 w-20 rounded-lg"></div>
            </div>
          </div>
        </div>

        <!-- CARD 2: Isian Singkat -->
        <div class="p-4 sm:p-6 rounded-2xl border border-slate-300 dark:border-white/10 relative bg-white dark:bg-slate-900/40 shadow-xs space-y-4">
          <div class="flex justify-between items-start gap-4">
            <div class="flex items-center gap-3">
              <div class="skeleton w-8 h-8 rounded-full"></div>
              <div class="skeleton h-6 w-24 rounded"></div>
            </div>
            <div class="skeleton w-8 h-8 rounded-xl"></div>
          </div>

          <div class="space-y-2">
            <div class="skeleton h-3 w-20 rounded"></div>
            <div class="skeleton h-16 w-full rounded-xl"></div>
          </div>

          <div class="space-y-2 pt-1">
            <div class="skeleton h-3 w-24 rounded"></div>
            <div class="skeleton h-10 w-full rounded-xl"></div>
          </div>
        </div>

        <!-- CARD 3: Uraian -->
        <div class="p-4 sm:p-6 rounded-2xl border border-slate-300 dark:border-white/10 relative bg-white dark:bg-slate-900/40 shadow-xs space-y-4">
          <div class="flex justify-between items-start gap-4">
            <div class="flex items-center gap-3">
              <div class="skeleton w-8 h-8 rounded-full"></div>
              <div class="skeleton h-6 w-20 rounded"></div>
            </div>
            <div class="skeleton w-8 h-8 rounded-xl"></div>
          </div>

          <div class="space-y-2">
            <div class="skeleton h-3 w-20 rounded"></div>
            <div class="skeleton h-16 w-full rounded-xl"></div>
          </div>

          <div class="space-y-2 pt-1">
            <div class="skeleton h-3 w-32 rounded"></div>
            <div class="skeleton h-14 w-full rounded-xl"></div>
          </div>
        </div>

      </div>

      <!-- Add Buttons Placeholder -->
      <div class="grid grid-cols-1 sm:flex sm:flex-wrap gap-3 pt-2">
        <div class="skeleton h-12 rounded-2xl sm:flex-1"></div>
        <div class="skeleton h-12 rounded-2xl sm:flex-1"></div>
        <div class="skeleton h-12 rounded-2xl sm:flex-1"></div>
      </div>

    </div>

  </div>
</template>

