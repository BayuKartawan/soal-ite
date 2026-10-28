<script setup lang="ts">
definePageMeta({
  name: 'Cetak Soal',
  alias: ['/print-soal'],
  noPadding: true,
  breadcrumbs: [
    { label: 'Direktori', to: '/direktori' },
    { label: 'Soal Manual', to: '/direktori/soal-manual' },
    { label: 'Cetak Soal' }
  ]
})

import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { Printer, ChevronLeft } from 'lucide-vue-next'

interface QuestionItem {
  id?: string | number
  no?: number
  tipe: 'pilgan' | 'isian' | 'uraian' | string
  pertanyaan: string
  pilihan?: string[]
  kunci?: string
  jawaban_singkat?: string
  jawaban_referensi?: string
  penjelasan?: string
  gambar?: string | null
  gambarName?: string
  [key: string]: any
}

interface PrintConfig {
  curriculum?: string
  examName?: string
  examNameCustom?: string
  subject?: string
  grade?: string
  examDate?: string
  examStartTime?: string
  examEndTime?: string
  [key: string]: any
}

interface PrintData {
  config: PrintConfig
  questions: QuestionItem[]
}

interface CustomKop {
  logo: string
  name: string
  nsm: string
  npsn: string
  akreditasi: string
  address: string
}

interface PageItem {
  type: 'header' | 'footer' | 'q' | 'kunci'
  text?: string
  data?: QuestionItem
  num?: number
}

interface PageData {
  items: PageItem[]
}

const router = useRouter()

const printData = ref<PrintData | null>(null)
const madrasahData = {
 name: 'MADRASAH IBTIDAIYAH NW PENYENGGIR',
 nsm: '111252030083',
 npsn: '60721906',
 akreditasi: 'B',
}

const customKop = ref<CustomKop>({
 logo: '',
 name: madrasahData.name,
 nsm: madrasahData.nsm,
 npsn: madrasahData.npsn,
 akreditasi: madrasahData.akreditasi,
 address: ''
})

onMounted(() => {
 const data = sessionStorage.getItem('print_soal_data')
 if (data) {
 printData.value = JSON.parse(data)
 }
 
 const savedKop = localStorage.getItem('custom_kop_config')
 if (savedKop) {
 customKop.value = JSON.parse(savedKop)
 }
})

const handlePrint = (): void => {
 window.print()
}

const handleBack = (): void => {
 router.back()
}

const getFullExamName = computed<string>(() => {
 if (!printData.value) return ''
 const c = printData.value.config
 return c.examName === 'Input Manual' ? (c.examNameCustom || 'Ujian Madrasah') : (c.examName || '')
})

const getAcademicYear = (): string => {
 const currentYear = new Date().getFullYear()
 const currentMonth = new Date().getMonth() + 1
 const startYear = currentMonth >= 7 ? currentYear : currentYear - 1
 return `${startYear}/${startYear + 1}`
}

const formatText = (text?: string): string => {
 if (!text) return ''
 // Deteksi karakter Arab dan wrap dengan font khusus Arab
 const arabicRegex = /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\s\d,،؛؟]+)/g;
 
 return text.split(arabicRegex).map(part => {
 if (/[\u0600-\u06FF]/.test(part)) {
 return `<span style="font-family: 'Taha', 'Traditional Arabic', 'Amiri', serif; font-size: 14pt; direction: rtl; unicode-bidi: embed;">${part}</span>`
 }
 return `<span>${part}</span>`
 }).join('')
}

const questionPages = computed<PageData[]>(() => {
 if (!printData.value) return []
 
 const items: PageItem[] = []
 
 const pilgan = printData.value.questions.filter(q => q.tipe === 'pilgan')
 if (pilgan.length) {
 items.push({ type: 'header', text: 'I. Pilihan Ganda' })
 pilgan.forEach((q, i) => items.push({ type: 'q', data: q, num: i + 1 }))
 }
 
 const isian = printData.value.questions.filter(q => q.tipe === 'isian')
 if (isian.length) {
 items.push({ type: 'header', text: 'II. Isian Singkat' })
 isian.forEach((q, i) => items.push({ type: 'q', data: q, num: i + 1 }))
 }
 
 const uraian = printData.value.questions.filter(q => q.tipe === 'uraian')
 if (uraian.length) {
 items.push({ type: 'header', text: 'III. Uraian' })
 uraian.forEach((q, i) => items.push({ type: 'q', data: q, num: i + 1 }))
 }

 items.push({ type: 'footer', text: '--- Selamat Mengerjakan ---' })

 const getWeight = (item: PageItem): number => {
 if (item.type === 'header') return 40
 if (item.type === 'footer') return 40
 if (!item.data) return 0
 
 let h = 25 // Base height for question number and margins
 
 // Estimasi baris (asumsi ~45 karakter per baris dalam 1 kolom)
 const textLen = item.data.pertanyaan ? item.data.pertanyaan.length : 0
 const lines = Math.max(1, Math.ceil(textLen / 45))
 h += lines * 18 // 18px per baris
 
 if (item.data.gambar) {
 h += 220 // Rata-rata tinggi gambar 8.57cm
 }
 
 if (item.data.tipe === 'pilgan' && item.data.pilihan) {
 // Opsi disusun 2 kolom
 const optRows = Math.ceil(item.data.pilihan.length / 2)
 h += optRows * 22
 }
 
 return h
 }

 const pagesResult: PageData[] = []
 let currentPage: PageData = { items: [] }
 
 const PAGE_1_MAX_HEIGHT = 1840
 const NORMAL_PAGE_MAX_HEIGHT = 2160
 const GET_MAX_H = (isPage1: boolean): number => (isPage1 ? PAGE_1_MAX_HEIGHT : NORMAL_PAGE_MAX_HEIGHT)
 
 for (let i = 0; i < items.length; i++) {
 const item = items[i]
 const w = getWeight(item)
 const isPage1 = pagesResult.length === 0
 const maxH = GET_MAX_H(isPage1)
 
 let currentH = currentPage.items.reduce((sum, it) => sum + getWeight(it), 0)
 
 if (currentH + w > maxH) {
 pagesResult.push(currentPage)
 currentPage = { items: [] }
 }
 
 currentPage.items.push(item)
 }
 
 if (currentPage.items.length > 0) {
 pagesResult.push(currentPage)
 }
 
 return pagesResult
})

const answerKeyPages = computed<PageData[]>(() => {
 if (!printData.value) return []
 
 const items: PageItem[] = []
 
 const pilgan = printData.value.questions.filter(q => q.tipe === 'pilgan')
 if (pilgan.length) {
 items.push({ type: 'header', text: 'I. KUNCI JAWABAN PILIHAN GANDA' })
 pilgan.forEach((q, i) => items.push({ type: 'kunci', data: q, num: i + 1 }))
 }
 
 const isian = printData.value.questions.filter(q => q.tipe === 'isian')
 if (isian.length) {
 items.push({ type: 'header', text: 'II. KUNCI JAWABAN ISIAN SINGKAT' })
 isian.forEach((q, i) => items.push({ type: 'kunci', data: q, num: i + 1 }))
 }
 
 const uraian = printData.value.questions.filter(q => q.tipe === 'uraian')
 if (uraian.length) {
 items.push({ type: 'header', text: 'III. KUNCI JAWABAN URAIAN' })
 uraian.forEach((q, i) => items.push({ type: 'kunci', data: q, num: i + 1 }))
 }

 const getWeight = (item: PageItem): number => {
 if (item.type === 'header') return 40
 if (!item.data) return 0
 
 let h = 30 // Base height for margins
 
 let ansText = ''
 if (item.data.tipe === 'pilgan') ansText = item.data.kunci || ''
 else if (item.data.tipe === 'isian') ansText = item.data.jawaban_singkat || ''
 else if (item.data.tipe === 'uraian') ansText = item.data.jawaban_referensi || ''
 
 const textLen = (ansText || '').length
 const lines = Math.max(1, Math.ceil(textLen / 45))
 h += lines * 18
 
 if (item.data.penjelasan) {
 const explLen = item.data.penjelasan.length
 const explLines = Math.ceil(explLen / 45)
 h += explLines * 16 + 10
 }
 
 return h
 }

 const pagesResult: PageData[] = []
 let currentPage: PageData = { items: [] }
 
 const PAGE_1_MAX_HEIGHT = 1840
 const NORMAL_PAGE_MAX_HEIGHT = 2160
 const GET_MAX_H = (isPage1: boolean): number => (isPage1 ? PAGE_1_MAX_HEIGHT : NORMAL_PAGE_MAX_HEIGHT)
 
 for (let i = 0; i < items.length; i++) {
 const item = items[i]
 const w = getWeight(item)
 const isPage1 = pagesResult.length === 0
 const maxH = GET_MAX_H(isPage1)
 
 let currentH = currentPage.items.reduce((sum, it) => sum + getWeight(it), 0)
 
 if (currentH + w > maxH) {
 pagesResult.push(currentPage)
 currentPage = { items: [] }
 }
 
 currentPage.items.push(item)
 }
 
 if (currentPage.items.length > 0) {
 pagesResult.push(currentPage)
 }
 
 return pagesResult
})

</script>

<template>
  <div class="print-preview-container bg-slate-100 dark:bg-slate-950 min-h-screen pb-20 print:p-0 print:bg-white print:min-h-0 print:block">

 <!-- Toolbar -->
 <div class="sticky top-0 z-50 bg-white/90 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row justify-between items-center gap-4 print:hidden">
 <div class="flex items-center gap-3">
   <button @click="handleBack" class="flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-bold px-4 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all">
     <ChevronLeft :size="20" />
     Kembali
   </button>
   <div class="h-4 w-px bg-slate-200 dark:bg-white/10 hidden sm:block"></div>
   <Breadcrumb class="hidden sm:flex" />
 </div>
 <div class="flex items-center gap-4">
 <span class="text-sm font-medium text-slate-500 dark:text-slate-400 hidden sm:inline">Preview Cetak Soal (F4)</span>
 <button @click="handlePrint" class="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2.5 rounded-xl font-bold transition-all shadow-sm">
 <Printer :size="20" />
 Cetak Sekarang
 </button>
 </div>
 </div>

 <!-- Pages -->
 <div v-if="printData" class="w-full overflow-x-auto pb-4 sm:pb-0">
  <div class="flex flex-col items-center gap-8 p-4 sm:p-8 print:p-0 print:gap-0 print:block min-w-max sm:min-w-0">
   <div v-for="(page, pIdx) in questionPages" :key="pIdx" class="f4-paper bg-white shadow-sm print:shadow-none relative flex flex-col">
 
 <!-- KOP SURAT (Only Page 1) -->
 <div v-if="pIdx === 0" class="kop-header border-b-[3px] border-black pb-2 mb-4 flex items-center gap-4">
 <div class="w-20 h-20 flex items-center justify-center">
 <img :src="customKop.logo || '/logoMadrasah.webp'" alt="Logo" class="max-w-full max-h-full object-contain" />
 </div>
 <div class="flex-1 text-center">
 <h1 class="text-lg font-bold uppercase leading-tight">{{ customKop.name }}</h1>
 <p class="text-[10pt] font-bold mt-1">
 NSM: {{ customKop.nsm }} | NPSN: {{ customKop.npsn }} | Akreditasi: {{ customKop.akreditasi }}
 </p>
 <p v-if="customKop.address" class="text-[9px] mt-0.5">{{ customKop.address }}</p>
 <div class="mt-2 border-t-2 border-black pt-1">
 <h2 class="text-base font-black uppercase tracking-wider">{{ getFullExamName }}</h2>
 <p class="text-[11pt] font-bold">TAHUN PELAJARAN {{ getAcademicYear() }}</p>
 </div>
 </div>
 <div class="w-20 h-20"></div> <!-- Spacer -->
 </div>

 <!-- IDENTITAS SOAL (Only Page 1) -->
 <div v-if="pIdx === 0" class="grid grid-cols-2 gap-x-8 text-[11pt] font-bold mb-4 border-b border-black pb-2">
 <div class="space-y-0.5">
 <div class="flex"><span class="w-24 uppercase">Mata Pelajaran</span><span>: {{ printData.config.subject }}</span></div>
 <div class="flex"><span class="w-24 uppercase">Kelas</span><span>: {{ printData.config.grade }}</span></div>
 </div>
 <div class="space-y-0.5">
 <div class="flex"><span class="w-24 uppercase">Hari / Tanggal</span><span>: .............................</span></div>
 <div class="flex"><span class="w-24 uppercase">Waktu</span><span>: .............................</span></div>
 </div>
 </div>

 <!-- CONTENT 2 COLUMNS -->
 <div class="flex-1 overflow-hidden" style="columns: 2; column-gap: 2rem; column-fill: auto;">
  <div v-for="(item, iIdx) in page.items" :key="iIdx" class="mb-4 break-inside-auto">
 
 <!-- HEADER -->
 <h3 v-if="item.type === 'header'" class="text-xs font-bold uppercase italic border-b border-black inline-block mb-1">
 {{ item.text }}
 </h3>
 
 <!-- FOOTER -->
 <div v-else-if="item.type === 'footer'" class="text-center italic text-[10pt] font-bold mt-4">
 {{ item.text }}
 </div>
 
 <!-- QUESTION -->
 <div v-else-if="item.type === 'q'" class="flex gap-2 text-[11pt]">
 <span class="min-w-4.5">{{ item.num }}.</span>
 <div class="flex-1 overflow-hidden">
 <p class="leading-snug whitespace-pre-wrap" v-html="formatText(item.data.pertanyaan)"></p>
 
 <div v-if="item.data.gambar" class="my-2">
 <img :src="item.data.gambar" class="max-w-full rounded border border-slate-200" style="width: 8.57cm;" />
 </div>

 <!-- Options (Pilgan) -->
 <div v-if="item.data.tipe === 'pilgan'" class="grid grid-cols-2 gap-x-2 mt-2">
 <div v-for="(opt, oIdx) in item.data.pilihan" :key="oIdx" class="flex gap-1.5 items-start">
 <span>{{ String.fromCharCode(97 + oIdx) }}.</span>
 <span v-html="formatText(opt)"></span>
 </div>
 </div>
 </div>
 </div>

 </div>
 </div>

  </div>
  </div>
 </div>

    <!-- Answer Key Pages -->
    <div v-if="printData" class="w-full overflow-x-auto pb-4 sm:pb-0">
     <div class="flex flex-col items-center gap-8 p-4 sm:p-8 pt-0 print:p-0 print:gap-0 print:block min-w-max sm:min-w-0">
      <div v-for="(page, pIdx) in answerKeyPages" :key="'key-'+pIdx" class="f4-paper bg-white shadow-sm print:shadow-none relative flex flex-col">
        
        <!-- KOP SURAT (Only Page 1) -->
        <div v-if="pIdx === 0" class="kop-header border-b-[3px] border-black pb-2 mb-4 flex items-center gap-4">
          <div class="w-20 h-20 flex items-center justify-center">
            <img :src="customKop.logo || '/logoMadrasah.webp'" alt="Logo" class="max-w-full max-h-full object-contain" />
          </div>
          <div class="flex-1 text-center">
            <h1 class="text-lg font-bold uppercase leading-tight">{{ customKop.name }}</h1>
            <p class="text-[10pt] font-bold mt-1">
              NSM: {{ customKop.nsm }} | NPSN: {{ customKop.npsn }} | Akreditasi: {{ customKop.akreditasi }}
            </p>
            <div class="mt-2 border-t-2 border-black pt-1">
              <h2 class="text-base font-black uppercase tracking-wider">KUNCI JAWABAN {{ getFullExamName }}</h2>
              <p class="text-[11pt] font-bold">TAHUN PELAJARAN {{ getAcademicYear() }}</p>
            </div>
          </div>
          <div class="w-20 h-20"></div> <!-- Spacer -->
        </div>

        <!-- IDENTITAS SOAL (Only Page 1) -->
        <div v-if="pIdx === 0" class="grid grid-cols-2 gap-x-8 text-[11pt] font-bold mb-4 border-b border-black pb-2">
          <div class="space-y-0.5">
            <div class="flex"><span class="w-24 uppercase">Mata Pelajaran</span><span>: {{ printData.config.subject }}</span></div>
          </div>
          <div class="space-y-0.5">
            <div class="flex"><span class="w-24 uppercase">Kelas</span><span>: {{ printData.config.grade }}</span></div>
          </div>
        </div>

        <!-- CONTENT 2 COLUMNS -->
        <div class="flex-1 overflow-hidden" style="columns: 2; column-gap: 2rem; column-fill: auto;">
          <div v-for="(item, iIdx) in page.items" :key="iIdx" class="mb-4 break-inside-auto">
            
            <!-- HEADER -->
            <h3 v-if="item.type === 'header'" class="text-[10pt] font-bold uppercase italic border-b border-black inline-block mb-2">
              {{ item.text }}
            </h3>
            
            <!-- QUESTION -->
            <div v-else-if="item.type === 'kunci'" class="flex gap-2 text-[11pt] mb-3 border-b border-slate-100 pb-2">
              <span class="min-w-5">{{ item.num }}.</span>
              <div class="flex-1 overflow-hidden">
                <!-- Answer Row -->
                <div class="flex gap-2 items-start">
                  <span class="text-slate-500 font-bold min-w-16.25">Jawaban:</span>
                  <div class="flex-1">
                    <p v-if="item.data.tipe === 'pilgan'" class="font-bold uppercase">{{ item.data.kunci }}</p>
                    <p v-else-if="item.data.tipe === 'isian'" class="font-bold leading-snug whitespace-pre-wrap" v-html="formatText(item.data.jawaban_singkat)"></p>
                    <p v-else-if="item.data.tipe === 'uraian'" class="font-bold leading-snug whitespace-pre-wrap" v-html="formatText(item.data.jawaban_referensi)"></p>
                  </div>
                </div>

                <!-- Explanation Row -->
                <div v-if="item.data.penjelasan" class="flex gap-2 items-start mt-1.5 text-[10pt]">
                  <span class="text-slate-400 font-bold italic min-w-16.25">Penjelasan:</span>
                  <p class="flex-1 italic text-slate-600 leading-snug" v-html="formatText(item.data.penjelasan)"></p>
                </div>
              </div>
            </div>

          </div>
        </div>

      </div>
     </div>
    </div>
  </div>
</template>

<style scoped>
.f4-paper {
 width: 215.9mm;
 height: 330mm;
 padding: 15mm;
 box-sizing: border-box;
 background: white;
 color: black;
  font-family: Arial, Helvetica, sans-serif;
  font-size: 11pt;
  page-break-after: always;
 overflow: hidden;
}

/* Ensure the last page doesn't force a blank page after it */
.f4-paper:last-child {
 page-break-after: auto;
}

@media print {
 @page {
 size: 215.9mm 330mm;
 margin: 0;
 }
 
 body {
 background: white !important;
 }

 .print-preview-container {
 padding: 0 !important;
 background: white !important;
 }

 .f4-paper {
 box-shadow: none !important;
 margin: 0 !important;
 border: none !important;
 }
}

.whitespace-pre-wrap {
 white-space: pre-wrap;
}

/* Arabic text specifics */
 :deep(.arabic-text) {
  line-height: 1.6;
 }
</style>

<style>
/* Unscoped global print overrides to fix 1-page truncation bug */
@media print {
 html, body, #app {
 height: auto !important;
 min-height: 0 !important;
 overflow: visible !important;
 display: block !important;
 position: static !important;
 }
}
</style>
