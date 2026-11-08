<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import type { KisiResultItem } from '../../types/kisiKisi'

const props = defineProps<{
  results: KisiResultItem[]
}>()

const currentPage = ref<number>(1)
const itemsPerPage: number = 20

const topScrollRef = ref<HTMLElement | null>(null)
const bottomScrollRef = ref<HTMLElement | null>(null)
const tableRef = ref<HTMLElement | null>(null)
const tableWidth = ref<number>(1000)

const syncScroll = (source: HTMLElement | null, target: HTMLElement | null): void => {
  if (source && target) {
    target.scrollLeft = source.scrollLeft
  }
}

const totalPages = computed<number>(() => {
  if (!props.results) return 0
  return Math.ceil(props.results.length / itemsPerPage)
})

const paginatedResults = computed<KisiResultItem[]>(() => {
  if (!props.results) return []
  const start = (currentPage.value - 1) * itemsPerPage
  const end = start + itemsPerPage
  return props.results.slice(start, end)
})

// Reset page when results dataset changes
watch(() => props.results, () => {
  currentPage.value = 1
})

const isArabicText = (text?: string): boolean => {
  if (!text) return false
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text)
}

const isSameMateriAsPrev = (index: number): boolean => {
  if (index === 0) return false
  const current = (paginatedResults.value[index]?.materi || paginatedResults.value[index]?.Materi || '').trim().toLowerCase()
  const prev = (paginatedResults.value[index - 1]?.materi || paginatedResults.value[index - 1]?.Materi || '').trim().toLowerCase()
  return current !== '' && current === prev
}


const goToPage = async (page: number): Promise<void> => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
    await nextTick()

    if (topScrollRef.value) topScrollRef.value.scrollLeft = 0
    if (bottomScrollRef.value) bottomScrollRef.value.scrollLeft = 0

    const element = document.getElementById('kisi-table')
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}

onMounted(() => {
  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      if (entry.target === tableRef.value) {
        tableWidth.value = entry.contentRect.width
      }
    }
  })

  watch(tableRef, (newVal) => {
    if (newVal) {
      resizeObserver.observe(newVal)
      tableWidth.value = newVal.offsetWidth
    }
  }, { immediate: true })
})
</script>

<template>
  <div class="space-y-6">
    <!-- Pagination Top -->
    <div v-if="totalPages > 1"
      class="px-4 py-3 rounded-2xl border border-slate-200 dark:border-white/10 flex items-center justify-between bg-white dark:bg-slate-900/40">
      <p class="text-xs sm:text-sm text-slate-500 dark:text-gray-400 font-medium">Halaman {{ currentPage }} dari {{ totalPages }}</p>
      <div class="flex items-center gap-1.5 sm:gap-2">
        <button @click="goToPage(currentPage - 1)" :disabled="currentPage === 1"
          class="p-2 sm:p-2.5 rounded-xl disabled:opacity-30 border border-slate-200 dark:border-white/10 transition-all dark:bg-slate-800 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700">
          <ChevronLeft :size="16" class="text-slate-600 dark:text-gray-400" />
        </button>
        <div class="flex gap-1">
          <button v-for="page in totalPages" :key="page" @click="goToPage(page)"
            :class="currentPage === page ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'text-slate-600 dark:text-gray-400 border-slate-200 dark:border-white/10 dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700'"
            class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-xs sm:text-sm font-bold border transition-all cursor-pointer">
            {{ page }}
          </button>
        </div>
        <button @click="goToPage(currentPage + 1)" :disabled="currentPage === totalPages"
          class="p-2 sm:p-2.5 rounded-xl disabled:opacity-30 border border-slate-200 dark:border-white/10 transition-all dark:bg-slate-800 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700">
          <ChevronRight :size="16" class="text-slate-600 dark:text-gray-400" />
        </button>
      </div>
    </div>

    <!-- Top Scrollbar for mobile/touch -->
    <div v-if="results && results.length > 0" ref="topScrollRef"
      @scroll="syncScroll(topScrollRef, bottomScrollRef)"
      class="mx-2 overflow-x-auto h-3 custom-scrollbar lg:hidden">
      <div :style="{ width: tableWidth + 'px' }" class="h-px"></div>
    </div>

    <!-- Result Table Card -->
    <div id="kisi-table"
      class="scroll-mt-6 sm:scroll-mt-8 rounded-3xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white dark:bg-slate-900/40 shadow-xs">
      <div ref="bottomScrollRef" @scroll="syncScroll(bottomScrollRef, topScrollRef)" class="overflow-x-auto">
        <table ref="tableRef" class="w-full text-left border-collapse text-sm sm:text-base">
          <thead>
            <tr class="bg-indigo-500/5 dark:bg-indigo-500/10 border-b border-slate-200 dark:border-white/10">
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap">
                No
              </th>
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap min-w-44 sm:min-w-52">
                Materi
              </th>
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap min-w-72 sm:min-w-80">
                Indikator Soal
              </th>
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap text-center cursor-help"
                title="Level Kognitif Asesmen Standar Nasional: L1 (Pemahaman), L2 (Aplikasi), L3 (Penalaran / HOTS)">
                Level
              </th>
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap text-center">
                Bentuk
              </th>
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap text-center">
                No. Soal
              </th>
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap text-center">
                Jml
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-white/5">
            <tr v-for="(item, idx) in paginatedResults" :key="item.no"
              class="hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
              :class="{ 'border-t-2 border-slate-300 dark:border-white/20': !isSameMateriAsPrev(idx) && idx > 0 }">
              <td class="px-5 py-4 text-sm sm:text-base font-bold text-slate-900 dark:text-indigo-200 align-top">{{ item.no }}</td>
              <td class="px-5 py-4 text-sm sm:text-base font-medium text-slate-800 dark:text-gray-200 text-left align-top leading-relaxed"
                :class="isArabicText(item.materi || item.Materi) ? 'font-arabic-ui' : 'font-sans'">
                <div class="flex items-start gap-1.5">
                  <span v-if="isSameMateriAsPrev(idx)" class="text-xs text-indigo-500 dark:text-indigo-400 font-bold select-none shrink-0" title="Kelompok materi pokok sama">↳</span>
                  <span :class="{ 'text-slate-600 dark:text-slate-400': isSameMateriAsPrev(idx) }">
                    {{ item.materi || item.Materi }}
                  </span>
                </div>
              </td>
              <td class="px-5 py-4 text-sm sm:text-base text-slate-700 dark:text-gray-300 leading-relaxed text-left align-top"
                :class="isArabicText(item.indikator || item.IndikatorSoal) ? 'font-arabic-ui' : 'font-sans'">
                {{ item.indikator || item.IndikatorSoal }}
              </td>
              <td class="px-5 py-4 text-center align-top whitespace-nowrap">
                <span :class="{
                  'bg-blue-500/10 text-blue-600 dark:text-blue-400': (item.level || item.LevelKognitif) === 'L1',
                  'bg-green-500/10 text-green-600 dark:text-green-400': (item.level || item.LevelKognitif) === 'L2',
                  'bg-rose-500/10 text-rose-600 dark:text-rose-400': (item.level || item.LevelKognitif) === 'L3',
                }" 
                :title="(item.level || item.LevelKognitif) === 'L1' ? 'Level 1: Pengetahuan & Pemahaman (C1 - C2)' : (item.level || item.LevelKognitif) === 'L3' ? 'Level 3: Penalaran / HOTS (C4 - C6)' : 'Level 2: Aplikasi & Penerapan (C3)'"
                class="text-xs sm:text-[13px] font-bold px-2.5 py-1 rounded-lg border border-current opacity-90 inline-block cursor-help shadow-2xs">
                  {{ item.level || item.LevelKognitif }}
                </span>
              </td>
              <td class="px-5 py-4 text-center align-top whitespace-nowrap">
                <span class="text-xs sm:text-[13px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300 border border-slate-200 dark:border-white/10 inline-block">
                  {{ item.bentuk || item.BentukSoal }}
                </span>
              </td>
              <td class="px-5 py-4 text-center text-sm sm:text-base font-semibold text-slate-700 dark:text-indigo-300 align-top">
                {{ item.no_soal || item.NomorSoal }}
              </td>
              <td class="px-5 py-4 text-center text-sm sm:text-base font-semibold text-slate-700 dark:text-white align-top">
                {{ item.jumlah || item.JumlahSoal || 1 }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination Bottom -->
      <div v-if="totalPages > 1"
        class="p-4 sm:p-5 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
        <p class="text-xs sm:text-sm text-slate-500 dark:text-gray-400 font-medium">
          Menampilkan {{ paginatedResults.length }} dari {{ results.length }} entri
        </p>
        <div class="flex items-center gap-1.5 sm:gap-2">
          <button @click="goToPage(currentPage - 1)" :disabled="currentPage === 1"
            class="p-2 sm:p-2.5 rounded-xl disabled:opacity-30 border border-slate-200 dark:border-white/10 transition-all dark:bg-slate-800 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700">
            <ChevronLeft :size="16" class="text-slate-600 dark:text-gray-400" />
          </button>
          <div class="flex gap-1">
            <button v-for="page in totalPages" :key="page" @click="goToPage(page)"
              :class="currentPage === page ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'text-slate-600 dark:text-gray-400 border-slate-200 dark:border-white/10 dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700'"
              class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-xs sm:text-sm font-bold border transition-all cursor-pointer">
              {{ page }}
            </button>
          </div>
          <button @click="goToPage(currentPage + 1)" :disabled="currentPage === totalPages"
            class="p-2 sm:p-2.5 rounded-xl disabled:opacity-30 border border-slate-200 dark:border-white/10 transition-all dark:bg-slate-800 cursor-pointer disabled:cursor-not-allowed hover:bg-slate-50 dark:hover:bg-slate-700">
            <ChevronRight :size="16" class="text-slate-600 dark:text-gray-400" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}

.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}

.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(99, 102, 241, 0.2);
  border-radius: 10px;
}

.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: rgba(99, 102, 241, 0.4);
}
</style>
