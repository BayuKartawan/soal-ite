<template>
  <div class="space-y-6 w-full animate-in fade-in duration-200 select-none">
    
    <!-- 1. Ringkasan Dokumen Soal Card Skeleton -->
    <div class="p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/40 shadow-xs space-y-4">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/5">
        <div class="flex items-center gap-2">
          <div class="skeleton w-8 h-8 rounded-xl"></div>
          <div class="space-y-1">
            <div class="skeleton h-3.5 w-36 rounded"></div>
            <div class="skeleton h-2.5 w-48 rounded"></div>
          </div>
        </div>
        <div class="skeleton h-6 w-24 rounded-full"></div>
      </div>

      <!-- Grid 4 Info Pills -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div v-for="i in 4" :key="'info-pill-' + i" class="p-3 rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-white/5 bg-slate-50 dark:bg-white/5 flex items-center gap-3">
          <div class="skeleton w-9 h-9 rounded-xl shrink-0"></div>
          <div class="space-y-1.5 flex-1 min-w-0">
            <div class="skeleton h-2.5 w-14 rounded"></div>
            <div class="skeleton h-4 w-24 rounded"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- 2. Distribusi Level Kognitif Bar Skeleton -->
    <div class="p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/40 shadow-xs space-y-3">
      <div class="flex items-center justify-between">
        <div class="skeleton h-3.5 w-40 rounded"></div>
        <div class="skeleton h-3.5 w-20 rounded"></div>
      </div>
      <div class="skeleton h-3 w-full rounded-full"></div>
      <div class="flex justify-between gap-2 pt-1">
        <div class="skeleton h-3 w-24 rounded"></div>
        <div class="skeleton h-3 w-24 rounded"></div>
        <div class="skeleton h-3 w-24 rounded"></div>
      </div>
    </div>

    <!-- 3. Matriks Tabel Kisi-Kisi Skeleton -->
    <div class="p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/40 shadow-xs space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/5">
        <div class="space-y-1">
          <div class="skeleton h-4 sm:h-5 w-44 rounded-md"></div>
          <div class="skeleton h-3 w-64 rounded"></div>
        </div>
        <div class="flex items-center gap-2">
          <div class="skeleton h-8 w-24 rounded-xl"></div>
          <div class="skeleton h-8 w-24 rounded-xl"></div>
        </div>
      </div>

      <!-- Table Header & Rows -->
      <div class="overflow-x-auto">
        <div class="min-w-200 space-y-2">
          <!-- Header Column Row -->
          <div class="grid grid-cols-12 gap-3 p-3 bg-slate-100 dark:bg-slate-800/60 rounded-xl border border-slate-200/80 dark:border-white/5">
            <div class="col-span-1 skeleton h-3.5 rounded"></div>
            <div class="col-span-3 skeleton h-3.5 rounded"></div>
            <div class="col-span-2 skeleton h-3.5 rounded"></div>
            <div class="col-span-3 skeleton h-3.5 rounded"></div>
            <div class="col-span-1 skeleton h-3.5 rounded"></div>
            <div class="col-span-1 skeleton h-3.5 rounded"></div>
            <div class="col-span-1 skeleton h-3.5 rounded"></div>
          </div>

          <!-- 5 Skeleton Rows -->
          <div v-for="row in 5" :key="'table-row-' + row" class="grid grid-cols-12 gap-3 p-3 bg-white dark:bg-slate-900/20 rounded-xl border border-slate-100 dark:border-white/5 items-center">
            <div class="col-span-1 skeleton h-3 w-6 rounded"></div>
            <div class="col-span-3 space-y-1.5">
              <div class="skeleton h-3 w-full rounded"></div>
              <div class="skeleton h-3 w-4/5 rounded"></div>
            </div>
            <div class="col-span-2 skeleton h-3 w-3/4 rounded"></div>
            <div class="col-span-3 space-y-1.5">
              <div class="skeleton h-3 w-full rounded"></div>
              <div class="skeleton h-3 w-2/3 rounded"></div>
            </div>
            <div class="col-span-1 skeleton h-5 w-10 rounded-md"></div>
            <div class="col-span-1 skeleton h-5 w-10 rounded-md"></div>
            <div class="col-span-1 skeleton h-3.5 w-12 rounded"></div>
          </div>
        </div>
      </div>
    </div>

  </div>
</template>

