<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { usePageLoading } from '~/composables/usePageLoading'

const props = withDefaults(defineProps<{
  isAuth?: boolean
}>(), {
  isAuth: true
})

const route = useRoute()
const { targetPath, targetName } = usePageLoading()

// Tentukan archetype skeleton berdasarkan rute saat ini atau target navigasi
const pageType = computed<'login' | 'beranda' | 'direktori' | 'soal-ai' | 'soal-manual' | 'kisi-kisi' | 'print' | 'rekap' | 'pengaturan' | 'default'>(() => {
  const p = targetPath.value || route.path || ''
  const name = String(targetName.value || route.name || '').toLowerCase()

  if (!props.isAuth || p === '/login' || name === 'login') {
    return 'login'
  }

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
      <div class="w-full max-w-sm sm:max-w-md p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl space-y-5 text-center">
        <div class="flex items-center justify-start mb-2">
          <div class="skeleton h-4 w-32 rounded-lg"></div>
        </div>
        <div class="flex flex-col items-center gap-2.5 mb-5">
          <div class="skeleton w-14 h-14 sm:w-16 sm:h-16 rounded-2xl mx-auto"></div>
          <div class="skeleton h-6 w-44 rounded-xl"></div>
          <div class="skeleton h-3.5 w-60 rounded"></div>
        </div>
        <div class="space-y-3.5 pt-2">
          <div class="skeleton h-12 w-full rounded-xl"></div>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 2. SKELETON: BERANDA (Centered Hero)                                      -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'beranda'"
      class="relative isolate flex-1 w-full flex flex-col items-center justify-center text-center px-4 py-6 max-w-xl mx-auto my-auto select-none animate-in fade-in duration-150"
    >
      <div class="relative z-10 flex flex-col items-center space-y-2 mb-8">
        <!-- Heading & App Name -->
        <div class="skeleton h-8 sm:h-10 md:h-11 w-64 sm:w-96 rounded-2xl"></div>
        <div class="skeleton h-3.5 sm:h-4 w-32 sm:w-40 rounded-md"></div>
      </div>
      <!-- Tombol Buat Soal -->
      <div>
        <div class="skeleton h-13 w-40 rounded-2xl shadow-sm"></div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 3. SKELETON: DIREKTORI DOKUMEN                                            -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'direktori'"
      class="space-y-8 w-full pb-20 animate-in fade-in duration-150"
    >
      <!-- Action & Search Toolbar -->
      <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <!-- Search & Sort Integrated Group -->
        <div class="flex items-center flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-xs h-12 px-4 gap-3">
          <div class="skeleton w-4 h-4 rounded-full shrink-0"></div>
          <div class="skeleton h-4 w-44 rounded"></div>
          <div class="ml-auto w-px h-6 bg-slate-200 dark:border-white/10 shrink-0"></div>
          <div class="skeleton h-4 w-20 rounded shrink-0"></div>
        </div>

        <!-- Buat Dokumen Button Dropdown -->
        <div class="skeleton h-12 w-full sm:w-44 rounded-2xl shrink-0"></div>
      </div>

      <!-- File List -->
      <div class="space-y-4">
        <!-- Desktop Table View -->
        <div class="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl overflow-hidden shadow-xs">
          <table class="w-full text-left text-sm border-collapse">
            <thead>
              <tr class="bg-slate-50/80 dark:bg-white/5 border-b border-slate-200 dark:border-white/10">
                <th class="py-4 px-4 text-center w-12"><div class="skeleton h-3.5 w-5 rounded mx-auto"></div></th>
                <th class="py-4 px-5"><div class="skeleton h-3.5 w-32 rounded"></div></th>
                <th class="py-4 px-4 text-center w-24"><div class="skeleton h-3.5 w-14 rounded mx-auto"></div></th>
                <th class="py-4 px-4 text-center w-32"><div class="skeleton h-3.5 w-20 rounded mx-auto"></div></th>
                <th class="py-4 px-5"><div class="skeleton h-3.5 w-24 rounded"></div></th>
                <th class="py-4 px-5 w-40"><div class="skeleton h-3.5 w-24 rounded"></div></th>
                <th class="py-4 px-4 text-center w-28"><div class="skeleton h-3.5 w-12 rounded mx-auto"></div></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-white/5">
              <tr v-for="i in 5" :key="i" class="h-14">
                <td class="py-3.5 px-4 text-center"><div class="skeleton h-3.5 w-4 rounded mx-auto"></div></td>
                <td class="py-3.5 px-5"><div class="skeleton h-4 w-48 rounded-md"></div></td>
                <td class="py-3.5 px-4 text-center"><div class="skeleton h-6 w-16 rounded-lg mx-auto"></div></td>
                <td class="py-3.5 px-4 text-center"><div class="skeleton h-4 w-20 rounded mx-auto"></div></td>
                <td class="py-3.5 px-5"><div class="skeleton h-4 w-28 rounded"></div></td>
                <td class="py-3.5 px-5"><div class="skeleton h-3.5 w-24 rounded"></div></td>
                <td class="py-3.5 px-4 text-center"><div class="skeleton h-7 w-16 rounded-xl mx-auto"></div></td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Mobile Card View -->
        <div class="md:hidden space-y-2.5">
          <div 
            v-for="i in 4" 
            :key="i"
            class="p-3.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 shadow-xs space-y-2.5"
          >
            <div class="flex items-start justify-between gap-2.5">
              <div class="space-y-1.5 flex-1">
                <div class="flex items-center gap-2">
                  <div class="skeleton h-4 w-36 rounded"></div>
                  <div class="skeleton h-4 w-14 rounded-md"></div>
                </div>
                <div class="skeleton h-3 w-48 rounded"></div>
              </div>
              <div class="skeleton h-7 w-7 rounded-lg shrink-0"></div>
            </div>
            <div class="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-white/5">
              <div class="skeleton h-3 w-20 rounded"></div>
              <div class="skeleton h-4 w-16 rounded-full"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 4. SKELETON: SOAL AI                                                      -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'soal-ai'"
      class="space-y-4 sm:space-y-6 w-full pb-20 animate-in fade-in duration-150"
    >
      <!-- PageHeader Card -->
      <div class="bg-white dark:bg-slate-900/60 border border-slate-300 dark:border-white/10 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 shadow-xs">
        <div class="pb-2.5 sm:pb-3.5 mb-2.5 sm:mb-3.5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between w-full">
          <div class="flex items-center gap-2 sm:gap-3">
            <div class="skeleton h-6.5 w-20 rounded-xl"></div>
            <div class="h-3.5 w-px bg-slate-200 dark:bg-white/10"></div>
            <div class="skeleton h-4 w-32 rounded-md"></div>
          </div>
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div class="skeleton h-6 sm:h-7 w-48 sm:w-60 rounded-xl"></div>
          <div class="grid grid-cols-2 sm:flex sm:items-center gap-1.5 sm:gap-2">
            <div class="skeleton h-8 w-24 sm:w-28 rounded-xl"></div>
            <div class="skeleton h-8 w-16 sm:w-20 rounded-xl"></div>
            <div class="skeleton h-8 w-20 sm:w-24 rounded-xl"></div>
            <div class="skeleton h-8 w-20 sm:w-24 rounded-xl"></div>
          </div>
        </div>
      </div>

      <!-- Config Form Card -->
      <div class="p-3.5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-300 dark:border-white/10 space-y-4 sm:space-y-6 bg-white dark:bg-slate-900/40 shadow-sm">
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          <!-- Col 1: Dropdown Selects -->
          <div class="grid grid-cols-1 gap-3 sm:gap-4 self-start">
            <div v-for="i in 4" :key="i" class="space-y-1.5">
              <div class="skeleton h-3 w-20 rounded"></div>
              <div class="skeleton h-10 w-full rounded-xl"></div>
            </div>
          </div>
          <!-- Col 2: Topik Materi -->
          <div class="space-y-1.5 self-start">
            <div class="skeleton h-3 w-28 rounded"></div>
            <div class="skeleton h-48 w-full rounded-2xl"></div>
            <div class="skeleton h-8 w-28 rounded-xl mt-2"></div>
          </div>
          <!-- Col 3: Jumlah & Tipe Soal -->
          <div class="space-y-3 self-start">
            <div class="skeleton h-3 w-24 rounded"></div>
            <div v-for="i in 3" :key="i" class="skeleton h-10 w-full rounded-xl"></div>
            <div class="flex justify-end pt-3">
              <div class="skeleton h-11 w-36 rounded-2xl"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Question Preview Card -->
      <div class="p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/40 shadow-xs space-y-4">
        <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
          <div class="skeleton h-5 w-32 rounded"></div>
          <div class="skeleton h-6 w-20 rounded-full"></div>
        </div>
        <div class="space-y-2 pt-1">
          <div class="skeleton h-4 w-5/6 rounded"></div>
          <div class="skeleton h-4 w-3/5 rounded"></div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
          <div v-for="opt in 4" :key="opt" class="skeleton h-10 rounded-xl"></div>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 5. SKELETON: SOAL MANUAL                                                  -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'soal-manual'"
      class="space-y-6 w-full pb-20 animate-in fade-in duration-150"
    >
      <!-- PageHeader Card -->
      <div class="bg-white dark:bg-slate-900/60 border border-slate-300 dark:border-white/10 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 shadow-xs">
        <div class="pb-2.5 sm:pb-3.5 mb-2.5 sm:mb-3.5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between w-full">
          <div class="flex items-center gap-2 sm:gap-3">
            <div class="skeleton h-6.5 w-20 rounded-xl"></div>
            <div class="h-3.5 w-px bg-slate-200 dark:bg-white/10"></div>
            <div class="skeleton h-4 w-32 rounded-md"></div>
          </div>
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div class="skeleton h-6 sm:h-7 w-48 sm:w-60 rounded-xl"></div>
          <div class="grid grid-cols-2 sm:flex sm:items-center gap-1.5 sm:gap-2">
            <div class="skeleton h-8 w-24 sm:w-28 rounded-xl"></div>
            <div class="skeleton h-8 w-24 sm:w-28 rounded-xl"></div>
            <div class="skeleton h-8 w-20 sm:w-24 rounded-xl"></div>
            <div class="skeleton h-8 w-20 sm:w-24 rounded-xl"></div>
            <div class="skeleton h-8 w-20 sm:w-24 rounded-xl"></div>
          </div>
        </div>
      </div>

      <!-- Config Panel Card -->
      <div class="p-6 rounded-3xl border border-slate-300 dark:border-white/10 space-y-6 bg-white dark:bg-slate-900/40 shadow-xs">
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div v-for="i in 4" :key="i" class="space-y-2">
            <div class="skeleton h-3.5 w-24 rounded"></div>
            <div class="skeleton h-11 w-full rounded-xl"></div>
          </div>
        </div>
      </div>

      <!-- Question Card -->
      <div class="p-5 sm:p-8 rounded-3xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/40 shadow-xs space-y-5">
        <div class="flex items-center justify-between">
          <div class="skeleton h-7 w-24 rounded-xl"></div>
          <div class="skeleton h-8 w-24 rounded-xl"></div>
        </div>
        <div class="skeleton h-24 w-full rounded-2xl"></div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div v-for="opt in 4" :key="opt" class="skeleton h-11 rounded-xl"></div>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 6. SKELETON: KISI-KISI                                                    -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'kisi-kisi'"
      class="space-y-6 w-full pb-20 animate-in fade-in duration-150"
    >
      <!-- PageHeader Card -->
      <div class="bg-white dark:bg-slate-900/60 border border-slate-300 dark:border-white/10 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 shadow-xs">
        <div class="pb-2.5 sm:pb-3.5 mb-2.5 sm:mb-3.5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between w-full">
          <div class="flex items-center gap-2 sm:gap-3">
            <div class="skeleton h-6.5 w-20 rounded-xl"></div>
            <div class="h-3.5 w-px bg-slate-200 dark:bg-white/10"></div>
            <div class="skeleton h-4 w-32 rounded-md"></div>
          </div>
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div class="skeleton h-6 sm:h-7 w-48 sm:w-64 rounded-xl"></div>
          <div class="flex items-center gap-2">
            <div class="skeleton h-8 w-28 rounded-xl"></div>
            <div class="skeleton h-8 w-24 rounded-xl"></div>
          </div>
        </div>
      </div>

      <!-- Table Card -->
      <div class="p-4 sm:p-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/40 shadow-xs space-y-4">
        <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-white/10">
          <div class="skeleton h-4 w-36 rounded"></div>
          <div class="skeleton h-8 w-28 rounded-xl"></div>
        </div>
        <div class="grid grid-cols-6 gap-3 pb-3 border-b border-slate-200 dark:border-white/10">
          <div v-for="i in 6" :key="i" class="skeleton h-4 w-full rounded"></div>
        </div>
        <div v-for="row in 4" :key="row" class="grid grid-cols-6 gap-3 py-3 border-b border-slate-100 dark:border-white/5 last:border-0">
          <div v-for="col in 6" :key="col" class="skeleton h-3.5 w-full rounded"></div>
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
      <div class="w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-white/10 rounded-b-2xl sm:rounded-b-3xl px-3 sm:px-6 py-2.5 sm:py-3.5 flex flex-col sm:flex-row justify-between items-center gap-2.5 sm:gap-3 shadow-xs">
        <div class="flex items-center gap-3 w-full sm:w-auto">
          <div class="skeleton h-8 w-24 rounded-xl"></div>
          <div class="skeleton h-5 w-40 rounded"></div>
        </div>
        <div class="flex items-center gap-2 w-full sm:w-auto justify-end">
          <div class="skeleton h-8 w-24 rounded-xl"></div>
          <div class="skeleton h-8 w-28 rounded-xl"></div>
        </div>
      </div>

      <!-- Main Workspace (Config Panel + Paper) -->
      <div class="flex-1 w-full flex flex-col lg:flex-row p-2.5 sm:p-6 lg:p-8 gap-4 sm:gap-6 pb-36 lg:pb-8">
        <!-- Configuration Panel on Desktop -->
        <div class="hidden lg:block w-80 shrink-0 p-5 rounded-3xl border border-slate-300 dark:border-white/10 bg-white/70 dark:bg-slate-900/70 space-y-4 shadow-sm self-start">
          <div class="skeleton h-5 w-32 rounded mb-3"></div>
          <div v-for="i in 5" :key="i" class="space-y-1.5">
            <div class="skeleton h-3 w-20 rounded"></div>
            <div class="skeleton h-9 w-full rounded-xl"></div>
          </div>
        </div>

        <!-- Paper Canvas Container -->
        <div class="flex-1 min-w-0 w-full flex flex-col items-center justify-start">
          <div class="p-6 sm:p-8 bg-white dark:bg-slate-900 shadow-md border border-slate-200 dark:border-white/10 rounded-xl w-[92%] max-w-170 min-h-160 space-y-6">
            <div class="flex items-center gap-4 pb-4 border-b-2 border-slate-200 dark:border-white/10">
              <div class="skeleton w-14 h-14 rounded-full shrink-0"></div>
              <div class="flex-1 space-y-2">
                <div class="skeleton h-4 w-3/4 rounded mx-auto"></div>
                <div class="skeleton h-3.5 w-1/2 rounded mx-auto"></div>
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
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 8. SKELETON: REKAP JAWABAN                                                -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'rekap'"
      class="space-y-8 w-full pb-20 animate-in fade-in duration-150"
    >
      <!-- PageHeader Card -->
      <div class="bg-white dark:bg-slate-900/60 border border-slate-300 dark:border-white/10 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 shadow-xs">
        <div class="pb-2.5 sm:pb-3.5 mb-2.5 sm:mb-3.5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between w-full">
          <div class="flex items-center gap-2 sm:gap-3">
            <div class="skeleton h-6.5 w-20 rounded-xl"></div>
            <div class="h-3.5 w-px bg-slate-200 dark:bg-white/10"></div>
            <div class="skeleton h-4 w-32 rounded-md"></div>
          </div>
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div class="skeleton h-6 sm:h-7 w-52 sm:w-64 rounded-xl"></div>
          <div class="skeleton h-8 w-28 rounded-xl"></div>
        </div>
      </div>

      <div class="p-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 shadow-xs space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div v-for="i in 3" :key="i" class="space-y-1.5">
            <div class="skeleton h-3 w-20 rounded"></div>
            <div class="skeleton h-11 w-full rounded-xl"></div>
          </div>
        </div>
      </div>

      <div class="p-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 shadow-xs space-y-4">
        <div class="grid grid-cols-5 gap-3 pb-3 border-b border-slate-200 dark:border-white/10">
          <div v-for="i in 5" :key="i" class="skeleton h-3.5 w-full rounded"></div>
        </div>
        <div v-for="r in 4" :key="r" class="grid grid-cols-5 gap-3 py-3 border-b border-slate-100 dark:border-white/5 last:border-0 items-center">
          <div v-for="c in 5" :key="c" class="skeleton h-3.5 w-4/5 rounded"></div>
        </div>
      </div>
    </div>

    <!-- ========================================================================= -->
    <!-- 9. SKELETON: PENGATURAN                                                   -->
    <!-- ========================================================================= -->
    <div 
      v-else-if="pageType === 'pengaturan'"
      class="w-full pb-20 animate-in fade-in duration-150"
    >
      <!-- PageHeader Card with mb-8 -->
      <div class="bg-white dark:bg-slate-900/60 border border-slate-300 dark:border-white/10 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 shadow-xs mb-8">
        <div class="pb-2.5 sm:pb-3.5 mb-2.5 sm:mb-3.5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between w-full">
          <div class="flex items-center gap-2 sm:gap-3">
            <div class="skeleton h-6.5 w-24 rounded-xl"></div>
          </div>
        </div>
        <div class="flex items-center gap-3">
          <div class="skeleton w-10 h-10 rounded-2xl shrink-0"></div>
          <div class="space-y-1.5 flex-1">
            <div class="skeleton h-6 sm:h-7 w-40 rounded-xl"></div>
            <div class="skeleton h-3.5 w-60 rounded"></div>
          </div>
        </div>
      </div>

      <!-- Grid 2 Kolom -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <!-- Kolom Kiri: API Key & Sesi -->
        <div class="space-y-6">
          <div class="p-6 md:p-8 rounded-3xl border border-slate-300 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 space-y-4 shadow-xs">
            <div class="flex items-center gap-3 pb-3 border-b border-slate-300 dark:border-white/10">
              <div class="skeleton w-8 h-8 rounded-lg"></div>
              <div class="skeleton h-5 w-36 rounded"></div>
            </div>
            <div class="skeleton h-3.5 w-24 rounded"></div>
            <div class="skeleton h-14 w-full rounded-2xl"></div>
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
        <div class="p-6 md:p-8 rounded-3xl border border-slate-300 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 space-y-4 shadow-xs">
          <div class="flex items-center justify-between pb-3 border-b border-slate-300 dark:border-white/10">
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
      class="space-y-6 w-full pb-20 animate-in fade-in duration-150"
    >
      <!-- PageHeader Card -->
      <div class="bg-white dark:bg-slate-900/60 border border-slate-300 dark:border-white/10 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 shadow-xs">
        <div class="flex items-center justify-between">
          <div class="space-y-2">
            <div class="skeleton h-6 sm:h-7 w-48 rounded-xl"></div>
            <div class="skeleton h-3.5 w-64 rounded"></div>
          </div>
          <div class="skeleton h-9 w-28 rounded-xl"></div>
        </div>
      </div>

      <div class="p-6 md:p-8 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 space-y-4 shadow-xs">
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
