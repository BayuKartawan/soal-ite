<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { ChevronLeft, ChevronRight, MoveHorizontal } from 'lucide-vue-next'
import type { KisiResultItem } from '../../types/kisiKisi'

const props = defineProps<{
  results: KisiResultItem[]
}>()

const currentPage = ref<number>(1)
const itemsPerPage: number = 20

const bottomScrollRef = ref<HTMLElement | null>(null)
const tableRef = ref<HTMLElement | null>(null)

// Drag-to-scroll & Smooth indicator state
const isDragging = ref<boolean>(false)
const canScrollLeft = ref<boolean>(false)
const canScrollRight = ref<boolean>(false)
let startX = 0
let scrollLeftStart = 0

const updateScrollIndicators = (): void => {
  if (!bottomScrollRef.value) return
  const el = bottomScrollRef.value
  const maxScroll = el.scrollWidth - el.clientWidth
  canScrollLeft.value = el.scrollLeft > 6
  canScrollRight.value = el.scrollLeft < maxScroll - 6
}

const onScroll = (): void => {
  updateScrollIndicators()
}

const scrollTable = (direction: 'left' | 'right'): void => {
  if (!bottomScrollRef.value) return
  const scrollAmount = 360
  bottomScrollRef.value.scrollBy({
    left: direction === 'left' ? -scrollAmount : scrollAmount,
    behavior: 'smooth'
  })
  setTimeout(updateScrollIndicators, 320)
}

const onMouseDown = (e: MouseEvent): void => {
  if (e.button !== 0) return
  const target = e.target as HTMLElement
  if (target.closest('button, a, input, select, textarea, [role="button"]')) return
  if (!bottomScrollRef.value) return

  isDragging.value = true
  startX = e.pageX
  scrollLeftStart = bottomScrollRef.value.scrollLeft

  window.addEventListener('mousemove', onWindowMouseMove, { passive: false })
  window.addEventListener('mouseup', onWindowMouseUp)
}

const onWindowMouseMove = (e: MouseEvent): void => {
  if (!isDragging.value || !bottomScrollRef.value) return
  const deltaX = e.pageX - startX
  if (Math.abs(deltaX) > 3) {
    e.preventDefault()
  }
  bottomScrollRef.value.scrollLeft = scrollLeftStart - deltaX * 1.3
  updateScrollIndicators()
}

const onWindowMouseUp = (): void => {
  isDragging.value = false
  window.removeEventListener('mousemove', onWindowMouseMove)
  window.removeEventListener('mouseup', onWindowMouseUp)
}

const totalPages = computed<number>(() => {
  if (!props.results) return 0
  return Math.ceil(props.results.length / itemsPerPage)
})

const isArabicText = (text?: string): boolean => {
  if (!text) return false
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text)
}

const paginatedResults = computed(() => {
  if (!props.results) return []
  const start = (currentPage.value - 1) * itemsPerPage
  const end = start + itemsPerPage
  const slice = props.results.slice(start, end)

  return slice.map((item, index) => {
    const materi = (item.materi || item.Materi || '').trim()
    const prevMateri = index > 0 ? (slice[index - 1]?.materi || slice[index - 1]?.Materi || '').trim() : ''
    const isSameMateri = index > 0 && materi !== '' && materi.toLowerCase() === prevMateri.toLowerCase()

    const indikator = item.indikator || item.IndikatorSoal || ''
    const level = String(item.level || item.LevelKognitif || '').toUpperCase()

    let levelClass = 'bg-slate-500/10 text-slate-600 dark:text-slate-400'
    let levelTitle = 'Level Kognitif'
    if (level.includes('L1') || level.includes('1')) {
      levelClass = 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30'
      levelTitle = 'Level 1: Pengetahuan & Pemahaman (C1 - C2)'
    } else if (level.includes('L3') || level.includes('3')) {
      levelClass = 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
      levelTitle = 'Level 3: Penalaran / HOTS (C4 - C6)'
    } else if (level.includes('L2') || level.includes('2')) {
      levelClass = 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
      levelTitle = 'Level 2: Aplikasi & Penerapan (C3)'
    }

    return {
      ...item,
      indexInSlice: index,
      displayMateri: materi,
      displayIndikator: indikator,
      isSameMateri,
      isMateriArabic: isArabicText(materi),
      isIndikatorArabic: isArabicText(indikator),
      displayLevel: item.level || item.LevelKognitif || '-',
      levelClass,
      levelTitle,
      displayBentuk: item.bentuk || item.BentukSoal || '-',
      displayNoSoal: item.no_soal || item.NomorSoal || '-',
      displayJumlah: item.jumlah || item.JumlahSoal || 1
    }
  })
})

watch(() => props.results, () => {
  currentPage.value = 1
  nextTick(updateScrollIndicators)
})

const goToPage = async (page: number): Promise<void> => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
    await nextTick()

    if (bottomScrollRef.value) {
      bottomScrollRef.value.scrollLeft = 0
    }
    updateScrollIndicators()

    const element = document.getElementById('kisi-table')
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}

onMounted(() => {
  nextTick(() => {
    updateScrollIndicators()
  })
  window.addEventListener('resize', updateScrollIndicators)
})

onUnmounted(() => {
  window.removeEventListener('mousemove', onWindowMouseMove)
  window.removeEventListener('mouseup', onWindowMouseUp)
  window.removeEventListener('resize', updateScrollIndicators)
})
</script>

<template>
  <div class="space-y-4">
    <!-- Toolbar: Pagination & Horizontal Scroll Navigation -->
    <div
      class="px-4 py-3 rounded-2xl border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900/40 shadow-xs">
      <!-- Info Halaman & Hint Scroll -->
      <div class="flex items-center gap-2.5">
        <p v-if="totalPages > 1" class="text-xs sm:text-sm text-slate-600 dark:text-gray-300 font-bold">
          Halaman {{ currentPage }} dari {{ totalPages }}
        </p>
        <span v-if="totalPages > 1" class="text-slate-300 dark:text-slate-700 hidden sm:inline">•</span>
        <div class="flex items-center gap-1.5 text-xs text-slate-400 dark:text-gray-500">
          <MoveHorizontal :size="14" class="text-indigo-500 shrink-0" />
          <span class="hidden sm:inline">Geser dengan mouse drag, trackpad, atau tombol</span>
          <span class="sm:hidden">Geser tabel untuk melihat kolom</span>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="flex items-center justify-between sm:justify-end gap-2.5 w-full sm:w-auto">
        <!-- Horizontal Scroll Controls (Left & Right Buttons) -->
        <div class="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/60 dark:border-white/5">
          <button 
            type="button"
            @click="scrollTable('left')" 
            :disabled="!canScrollLeft"
            class="p-1.5 rounded-lg transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-gray-200 hover:shadow-xs active:scale-95"
            title="Geser tabel ke kiri"
          >
            <ChevronLeft :size="16" />
          </button>
          <button 
            type="button"
            @click="scrollTable('right')" 
            :disabled="!canScrollRight"
            class="p-1.5 rounded-lg transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-gray-200 hover:shadow-xs active:scale-95"
            title="Geser tabel ke kanan"
          >
            <ChevronRight :size="16" />
          </button>
        </div>

        <!-- Page Numbers Navigation -->
        <div v-if="totalPages > 1" class="flex items-center gap-1.5 sm:gap-2">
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

    <!-- Result Table Card with Dynamic Edge Shadows -->
    <div id="kisi-table"
      class="relative scroll-mt-6 sm:scroll-mt-8 rounded-3xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white dark:bg-slate-900/60 shadow-xs">
      
      <!-- Left Edge Shadow Indicator -->
      <div 
        v-if="canScrollLeft" 
        class="pointer-events-none absolute left-0 top-0 bottom-0 w-8 z-10 bg-linear-to-r from-slate-900/10 dark:from-black/50 to-transparent transition-opacity duration-200"
      ></div>

      <!-- Right Edge Shadow Indicator -->
      <div 
        v-if="canScrollRight" 
        class="pointer-events-none absolute right-0 top-0 bottom-0 w-8 z-10 bg-linear-to-l from-slate-900/10 dark:from-black/50 to-transparent transition-opacity duration-200"
      ></div>

      <!-- Scroll Container -->
      <div 
        ref="bottomScrollRef" 
        @scroll="onScroll"
        @mousedown="onMouseDown"
        class="smooth-scroll-x"
        :class="{ 'cursor-grab': !isDragging, 'cursor-grabbing select-none': isDragging }"
      >
        <table ref="tableRef" class="w-full text-left border-collapse text-sm sm:text-base min-w-215">
          <thead>
            <tr class="bg-indigo-500/5 dark:bg-indigo-500/10 border-b border-slate-200 dark:border-white/10 select-none">
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap w-14 text-center">
                No
              </th>
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap min-w-44 sm:min-w-52">
                Materi
              </th>
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap min-w-72 sm:min-w-84">
                Indikator Soal
              </th>
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap text-center w-28 cursor-help"
                title="Level Kognitif Asesmen Standar Nasional: L1 (Pemahaman), L2 (Aplikasi), L3 (Penalaran / HOTS)">
                Level
              </th>
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap text-center w-28">
                Bentuk
              </th>
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap text-center w-24">
                No. Soal
              </th>
              <th class="px-5 py-4 text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider whitespace-nowrap text-center w-20">
                Jml
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-white/5">
            <tr v-for="item in paginatedResults" :key="item.no"
              class="hover:bg-slate-50/80 dark:hover:bg-white/5 transition-colors"
              :class="{ 'border-t-2 border-slate-300 dark:border-white/20': !item.isSameMateri && item.indexInSlice > 0 }">
              <td class="px-5 py-4 text-sm sm:text-base font-bold text-slate-900 dark:text-indigo-200 align-top text-center">
                {{ item.no }}
              </td>
              <td class="px-5 py-4 text-sm sm:text-base font-medium text-slate-800 dark:text-gray-200 text-left align-top leading-relaxed"
                :class="item.isMateriArabic ? 'font-arabic-ui' : 'font-sans'">
                <div class="flex items-start gap-1.5">
                  <span v-if="item.isSameMateri" class="text-xs text-indigo-500 dark:text-indigo-400 font-bold select-none shrink-0" title="Kelompok materi pokok sama">↳</span>
                  <span :class="{ 'text-slate-600 dark:text-slate-400': item.isSameMateri }">
                    {{ item.displayMateri }}
                  </span>
                </div>
              </td>
              <td class="px-5 py-4 text-sm sm:text-base text-slate-700 dark:text-gray-300 leading-relaxed text-left align-top"
                :class="item.isIndikatorArabic ? 'font-arabic-ui' : 'font-sans'">
                {{ item.displayIndikator }}
              </td>
              <td class="px-5 py-4 text-center align-top whitespace-nowrap">
                <span :class="item.levelClass"
                  :title="item.levelTitle"
                  class="text-xs sm:text-[13px] font-bold px-2.5 py-1 rounded-lg border border-current opacity-90 inline-block cursor-help shadow-2xs">
                  {{ item.displayLevel }}
                </span>
              </td>
              <td class="px-5 py-4 text-center align-top whitespace-nowrap">
                <span class="text-xs sm:text-[13px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300 border border-slate-200 dark:border-white/10 inline-block">
                  {{ item.displayBentuk }}
                </span>
              </td>
              <td class="px-5 py-4 text-center text-sm sm:text-base font-semibold text-slate-700 dark:text-indigo-300 align-top">
                {{ item.displayNoSoal }}
              </td>
              <td class="px-5 py-4 text-center text-sm sm:text-base font-semibold text-slate-700 dark:text-white align-top">
                {{ item.displayJumlah }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination Bottom -->
      <div v-if="totalPages > 1"
        class="p-4 sm:p-5 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-slate-900/40">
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
.smooth-scroll-x {
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior-x: contain;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-x pan-y;
  scrollbar-width: thin;
  scrollbar-color: rgba(99, 102, 241, 0.35) transparent;
  will-change: scroll-position;
}

.smooth-scroll-x::-webkit-scrollbar {
  height: 6px;
}

.smooth-scroll-x::-webkit-scrollbar-track {
  background: rgba(0, 0, 0, 0.03);
  border-radius: 9999px;
  margin: 0 12px;
}

:global(.dark) .smooth-scroll-x::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.04);
}

.smooth-scroll-x::-webkit-scrollbar-thumb {
  background: rgba(99, 102, 241, 0.35);
  border-radius: 9999px;
  transition: background 0.2s ease;
}

.smooth-scroll-x::-webkit-scrollbar-thumb:hover {
  background: rgba(99, 102, 241, 0.6);
}
</style>
