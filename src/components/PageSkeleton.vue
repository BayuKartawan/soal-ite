<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const props = withDefaults(defineProps<{
  isAuth?: boolean
}>(), {
  isAuth: true
})

const route = useRoute()

// Tentukan archetype skeleton berdasarkan rute saat ini
const pageType = computed<'login' | 'beranda' | 'direktori' | 'soal-ai' | 'soal-manual' | 'kisi-kisi' | 'print' | 'rekap' | 'pengaturan' | 'default'>(() => {
  if (!props.isAuth || route.path === '/login' || route.name === 'Login') {
    return 'login'
  }
  
  const p = route.path
  const name = String(route.name || '').toLowerCase()

  if (p === '/' || name === 'beranda') {
    return 'beranda'
  }
  if (p === '/direktori' || name === 'direktori') {
    return 'direktori'
  }
  if (p.includes('/pengaturan') || name === 'pengaturan') {
    return 'pengaturan'
  }
  if (p.includes('/lembar-jawaban') || p.includes('/print-soal') || name.includes('lembar') || name.includes('cetak')) {
    return 'print'
  }
  if (p.includes('/rekap-jawaban') || name.includes('rekap')) {
    return 'rekap'
  }
  if (p.includes('/kisi-kisi') || name.includes('kisi')) {
    return 'kisi-kisi'
  }
  if (p.includes('/soal-ai') || p.includes('/buat-soal') || name.includes('soal ai')) {
    return 'soal-ai'
  }
  if (p.includes('/soal-manual') || p.includes('/input-manual') || name.includes('manual')) {
    return 'soal-manual'
  }

  return 'default'
})
</script>

<template>
  <div class="w-full flex-1 flex flex-col print:hidden select-none">
    
    <!-- ========================================================================= -->
    <!-- 1. SKELETON: LOGIN                                                        -->
    <!-- ========================================================================= -->
    <div 
      v-if="pageType === 'login'"
      class="flex-1 w-full min-h-[75vh] flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div class="w-full max-w-sm p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 shadow-sm backdrop-blur-md space-y-5">
        <div class="flex flex-col items-center gap-2.5 mb-5">
          <div class="skeleton w-14 h-14 rounded-2xl"></div>
          <div class="skeleton h-5 w-36 rounded-lg"></div>
          <div class="skeleton h-3.5 w-48 rounded"></div>
        </div>
        <div class="space-y-3.5">
          <div class="space-y-1.5">
            <div class="skeleton h-3 w-16 rounded"></div>
            <div class="skeleton h-11 w-full rounded-xl"></div>
          </div>
          <div class="space-y-1.5">
            <div class="skeleton h-3 w-20 rounded"></div>
            <div class="skeleton h-11 w-full rounded-xl"></div>
          </div>
          <div class="skeleton h-11 w-full rounded-xl mt-4"></div>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 2. SKELETON: BERANDA (Centered Hero)                                      -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'beranda'"
      class="flex-1 w-full flex flex-col items-center justify-center text-center px-4 py-12 max-w-xl mx-auto my-auto space-y-6 animate-in fade-in duration-150"
    >
      <div class="space-y-3 flex flex-col items-center">
        <!-- Heading & App Name -->
        <div class="skeleton h-8 sm:h-10 w-64 sm:w-80 rounded-2xl"></div>
        <div class="skeleton h-3.5 sm:h-4 w-36 sm:w-44 rounded-md"></div>
      </div>
      <!-- Tombol Buat Soal -->
      <div class="pt-2">
        <div class="skeleton h-12 w-44 rounded-2xl shadow-sm"></div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 3. SKELETON: DIREKTORI DOKUMEN                                            -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'direktori'"
      class="space-y-6 max-w-6xl w-full mx-auto pb-12 animate-in fade-in duration-150"
    >
      <!-- Toolbar: Search Bar + Buat Dokumen Button -->
      <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div class="flex items-center flex-1 h-12 bg-white/60 dark:bg-slate-900/60 border border-slate-200 dark:border-white/10 rounded-2xl px-4 gap-3 shadow-xs">
          <div class="skeleton w-4 h-4 rounded-full shrink-0"></div>
          <div class="skeleton h-4 w-44 rounded"></div>
          <div class="ml-auto w-px h-6 bg-slate-200 dark:bg-white/10"></div>
          <div class="skeleton h-4 w-20 rounded"></div>
        </div>
        <div class="skeleton h-12 w-full sm:w-44 rounded-2xl shrink-0"></div>
      </div>

      <!-- File List Table Card -->
      <div class="bg-white/50 dark:bg-slate-900/50 border border-slate-200 dark:border-white/10 rounded-3xl overflow-hidden backdrop-blur-xs p-4 sm:p-6 space-y-4">
        <!-- Table Header (Desktop) -->
        <div class="hidden md:grid grid-cols-12 gap-4 pb-3 border-b border-slate-200 dark:border-white/10">
          <div class="col-span-1"><div class="skeleton h-3.5 w-6 rounded"></div></div>
          <div class="col-span-4"><div class="skeleton h-3.5 w-32 rounded"></div></div>
          <div class="col-span-2 text-center"><div class="skeleton h-3.5 w-16 rounded mx-auto"></div></div>
          <div class="col-span-2 text-center"><div class="skeleton h-3.5 w-24 rounded mx-auto"></div></div>
          <div class="col-span-2"><div class="skeleton h-3.5 w-20 rounded"></div></div>
          <div class="col-span-1 text-right"><div class="skeleton h-3.5 w-10 ml-auto rounded"></div></div>
        </div>

        <!-- Rows -->
        <div 
          v-for="i in 5" 
          :key="i" 
          class="flex flex-col md:grid md:grid-cols-12 gap-3 md:gap-4 py-3 border-b border-slate-100 dark:border-white/5 last:border-0 items-center"
        >
          <div class="hidden md:block col-span-1"><div class="skeleton h-3.5 w-5 rounded"></div></div>
          <div class="col-span-4 w-full flex items-center gap-3">
            <div class="skeleton w-8 h-8 rounded-lg shrink-0"></div>
            <div class="space-y-1.5 flex-1">
              <div class="skeleton h-4 w-3/4 rounded"></div>
              <div class="skeleton h-3 w-1/2 rounded"></div>
            </div>
          </div>
          <div class="col-span-2 w-full md:w-auto flex md:justify-center"><div class="skeleton h-5 w-16 rounded-full"></div></div>
          <div class="col-span-2 w-full md:w-auto flex md:justify-center"><div class="skeleton h-3.5 w-20 rounded"></div></div>
          <div class="col-span-2 w-full md:w-auto"><div class="skeleton h-3.5 w-24 rounded"></div></div>
          <div class="col-span-1 ml-auto"><div class="skeleton h-7 w-7 rounded-lg"></div></div>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 4. SKELETON: SOAL AI                                                      -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'soal-ai'"
      class="space-y-6 max-w-6xl w-full mx-auto pb-12 animate-in fade-in duration-150"
    >
      <!-- PageHeader -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="skeleton h-9 w-24 rounded-xl"></div>
          <div class="skeleton h-7 w-48 rounded-xl"></div>
        </div>
        <div class="flex items-center gap-2">
          <div class="skeleton h-9 w-28 rounded-xl"></div>
          <div class="skeleton h-9 w-24 rounded-xl"></div>
        </div>
      </div>

      <!-- Config Form Card -->
      <div class="p-6 md:p-8 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xs space-y-5">
        <div class="skeleton h-4 w-36 rounded-md"></div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div v-for="i in 4" :key="i" class="space-y-1.5">
            <div class="skeleton h-3.5 w-20 rounded"></div>
            <div class="skeleton h-11 w-full rounded-xl"></div>
          </div>
        </div>
        <div class="space-y-1.5 pt-1">
          <div class="skeleton h-3.5 w-28 rounded"></div>
          <div class="skeleton h-20 w-full rounded-2xl"></div>
        </div>
        <div class="flex justify-end pt-2">
          <div class="skeleton h-11 w-36 rounded-xl"></div>
        </div>
      </div>

      <!-- Question Preview Card -->
      <div class="p-6 md:p-8 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xs space-y-4">
        <div class="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-4">
          <div class="skeleton h-4 w-28 rounded"></div>
          <div class="skeleton h-6 w-16 rounded-full"></div>
        </div>
        <div class="space-y-2 pt-1">
          <div class="skeleton h-4 w-full rounded"></div>
          <div class="skeleton h-4 w-5/6 rounded"></div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
          <div v-for="opt in 4" :key="opt" class="skeleton h-9 rounded-xl"></div>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 5. SKELETON: SOAL MANUAL                                                  -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'soal-manual'"
      class="space-y-6 max-w-6xl w-full mx-auto pb-12 animate-in fade-in duration-150"
    >
      <!-- PageHeader -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="skeleton h-9 w-24 rounded-xl"></div>
          <div class="skeleton h-7 w-48 rounded-xl"></div>
        </div>
        <div class="flex items-center gap-2">
          <div class="skeleton h-9 w-28 rounded-xl"></div>
          <div class="skeleton h-9 w-24 rounded-xl"></div>
        </div>
      </div>

      <!-- Info Ujian strip -->
      <div class="p-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div v-for="i in 4" :key="i" class="space-y-1.5">
          <div class="skeleton h-3 w-16 rounded"></div>
          <div class="skeleton h-4 w-24 rounded"></div>
        </div>
      </div>

      <!-- Question Card 1 -->
      <div class="p-6 md:p-8 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 space-y-4">
        <div class="flex items-center justify-between">
          <div class="skeleton h-6 w-20 rounded-lg"></div>
          <div class="skeleton h-7 w-20 rounded-lg"></div>
        </div>
        <div class="skeleton h-20 w-full rounded-2xl"></div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div v-for="opt in 4" :key="opt" class="skeleton h-10 rounded-xl"></div>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 6. SKELETON: KISI-KISI                                                    -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'kisi-kisi'"
      class="space-y-6 max-w-6xl w-full mx-auto pb-12 animate-in fade-in duration-150"
    >
      <!-- PageHeader -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="skeleton h-9 w-24 rounded-xl"></div>
          <div class="skeleton h-7 w-48 rounded-xl"></div>
        </div>
        <div class="skeleton h-9 w-28 rounded-xl"></div>
      </div>

      <!-- Parameter Card -->
      <div class="p-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div v-for="i in 3" :key="i" class="space-y-1.5">
            <div class="skeleton h-3.5 w-20 rounded"></div>
            <div class="skeleton h-10 w-full rounded-xl"></div>
          </div>
        </div>
      </div>

      <!-- Table Card -->
      <div class="p-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 space-y-3">
        <div class="grid grid-cols-4 gap-4 pb-3 border-b border-slate-200 dark:border-white/10">
          <div v-for="i in 4" :key="i" class="skeleton h-4 w-24 rounded"></div>
        </div>
        <div v-for="row in 4" :key="row" class="grid grid-cols-4 gap-4 py-3 border-b border-slate-100 dark:border-white/5 last:border-0">
          <div v-for="col in 4" :key="col" class="skeleton h-3.5 w-full rounded"></div>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 7. SKELETON: LEMBAR JAWABAN / PRINT SOAL                                  -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'print'"
      class="w-full flex-1 flex flex-col items-center animate-in fade-in duration-150"
    >
      <!-- Top Sticky Toolbar -->
      <div class="w-full bg-white/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-white/10 px-4 py-3 flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="skeleton h-8 w-20 rounded-xl"></div>
          <div class="skeleton h-5 w-36 rounded"></div>
        </div>
        <div class="flex items-center gap-2">
          <div class="skeleton h-8 w-20 rounded-xl"></div>
          <div class="skeleton h-8 w-24 rounded-xl"></div>
        </div>
      </div>

      <!-- Kertas LJK / Dokumen Cetak -->
      <div class="my-6 p-6 sm:p-8 bg-white dark:bg-slate-900 shadow-md border border-slate-200 dark:border-white/10 rounded-xl w-[92%] max-w-170 min-h-115 space-y-6">
        <div class="flex items-center gap-4 pb-4 border-b-2 border-slate-200 dark:border-white/10">
          <div class="skeleton w-12 h-12 rounded-full shrink-0"></div>
          <div class="flex-1 space-y-2">
            <div class="skeleton h-4 w-3/4 rounded mx-auto"></div>
            <div class="skeleton h-4 w-1/2 rounded mx-auto"></div>
          </div>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
          <div v-for="col in 4" :key="col" class="space-y-3">
            <div v-for="n in 5" :key="n" class="flex items-center gap-2">
              <div class="skeleton h-3 w-4 rounded"></div>
              <div class="flex gap-1">
                <div v-for="b in 4" :key="b" class="skeleton w-3.5 h-3.5 rounded-full"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 8. SKELETON: REKAP JAWABAN                                                -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'rekap'"
      class="space-y-6 max-w-6xl w-full mx-auto pb-12 animate-in fade-in duration-150"
    >
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="skeleton h-8 w-44 rounded-xl"></div>
        <div class="skeleton h-9 w-28 rounded-xl"></div>
      </div>
      <div class="p-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 space-y-4">
        <div class="grid grid-cols-5 gap-3 pb-3 border-b border-slate-200 dark:border-white/10">
          <div v-for="i in 5" :key="i" class="skeleton h-3.5 w-full rounded"></div>
        </div>
        <div v-for="r in 5" :key="r" class="grid grid-cols-5 gap-3 py-3 border-b border-slate-100 dark:border-white/5 last:border-0 items-center">
          <div v-for="c in 5" :key="c" class="skeleton h-3.5 w-4/5 rounded"></div>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 9. SKELETON: PENGATURAN                                                   -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'pengaturan'"
      class="space-y-6 max-w-6xl w-full mx-auto pb-12 animate-in fade-in duration-150"
    >
      <!-- PageHeader -->
      <div class="flex items-center gap-3 pb-2">
        <div class="skeleton w-10 h-10 rounded-2xl"></div>
        <div class="space-y-1.5">
          <div class="skeleton h-7 w-40 rounded-xl"></div>
          <div class="skeleton h-3.5 w-52 rounded"></div>
        </div>
      </div>

      <!-- Grid 2 Kolom -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <!-- Kolom Kiri: API Key & Sesi -->
        <div class="space-y-6">
          <div class="p-6 md:p-8 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 space-y-4">
            <div class="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-white/10">
              <div class="skeleton w-8 h-8 rounded-lg"></div>
              <div class="skeleton h-5 w-36 rounded"></div>
            </div>
            <div class="skeleton h-3.5 w-24 rounded"></div>
            <div class="skeleton h-12 w-full rounded-2xl"></div>
            <div class="flex justify-end pt-1">
              <div class="skeleton h-10 w-32 rounded-xl"></div>
            </div>
          </div>

          <div class="p-6 rounded-3xl border border-red-200/50 dark:border-red-500/20 bg-red-50/20 dark:bg-red-500/5 space-y-3">
            <div class="flex items-center gap-3">
              <div class="skeleton w-8 h-8 rounded-lg"></div>
              <div class="skeleton h-4 w-28 rounded"></div>
            </div>
            <div class="skeleton h-3.5 w-3/4 rounded"></div>
          </div>
        </div>

        <!-- Kolom Kanan: Model Gemini -->
        <div class="p-6 md:p-8 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 space-y-4">
          <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
            <div class="flex items-center gap-3">
              <div class="skeleton w-8 h-8 rounded-lg"></div>
              <div class="skeleton h-5 w-36 rounded"></div>
            </div>
            <div class="skeleton h-5 w-14 rounded-full"></div>
          </div>

          <div class="space-y-2.5">
            <div v-for="m in 4" :key="m" class="p-3 rounded-2xl border border-slate-200/70 dark:border-white/5 bg-slate-100/50 dark:bg-slate-800/40 flex items-center justify-between">
              <div class="space-y-1">
                <div class="skeleton h-4 w-32 rounded"></div>
                <div class="skeleton h-3 w-40 rounded"></div>
              </div>
              <div class="flex gap-1">
                <div class="skeleton w-7 h-7 rounded-lg"></div>
                <div class="skeleton w-7 h-7 rounded-lg"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 10. DEFAULT / FALLBACK SKELETON                                           -->
    <!-- ========================================================================= -->
    <div 
      v-else 
      class="space-y-6 max-w-6xl w-full mx-auto pb-12 animate-in fade-in duration-150"
    >
      <div class="flex items-center justify-between pb-2">
        <div class="space-y-2">
          <div class="skeleton h-7 w-48 rounded-xl"></div>
          <div class="skeleton h-3.5 w-64 rounded"></div>
        </div>
        <div class="skeleton h-9 w-28 rounded-xl"></div>
      </div>
      <div class="p-6 md:p-8 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 space-y-4">
        <div class="skeleton h-5 w-36 rounded"></div>
        <div class="space-y-2 pt-2">
          <div class="skeleton h-4 w-full rounded"></div>
          <div class="skeleton h-4 w-5/6 rounded"></div>
          <div class="skeleton h-4 w-3/4 rounded"></div>
        </div>
      </div>
    </div>

  </div>
</template>
