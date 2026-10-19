<script setup lang="ts">
import { ref, onMounted, computed, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import {
  Sparkles,
  Download,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileSpreadsheet,
  RotateCcw,
  Plus
} from 'lucide-vue-next'
import { GoogleGenAI } from '@google/genai'
import ApiKeyModal from '../../components/ApiKeyModal.vue'
import AppButton from '../../components/AppButton.vue'
import { useCommonData } from '../../composables/useCommonData'
import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import { saveAs } from 'file-saver'

interface KisiResultItem {
  no: number | string
  materi?: string
  Materi?: string
  indikator?: string
  IndikatorSoal?: string
  level?: string
  LevelKognitif?: string
  bentuk?: string
  BentukSoal?: string
  no_soal?: string
  NomorSoal?: string
  jumlah?: number | string
  JumlahSoal?: number | string
  [key: string]: any
}

interface QuizHistoryItem {
  id: string | number
  subject: string
  grade: string
  curriculum: string
  examName?: string
  examNameCustom?: string
  results: any[]
  kisiKisi?: {
    results: KisiResultItem[]
    date: string
    totalSoal?: number
  }
  [key: string]: any
}

const route = useRoute()
const { geminiModels, getAcademicYear } = useCommonData()

const loading = ref<boolean>(false)
const loadingMessage = ref<string>('')
const showApiKeyModal = ref<boolean>(false)
const quizHistory = ref<QuizHistoryItem[]>([])
const selectedQuizIndex = ref<number>(0)

const results = ref<KisiResultItem[] | null>(null)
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

const selectedQuiz = computed<QuizHistoryItem | null>(() => {
  if (selectedQuizIndex.value >= 0 && selectedQuizIndex.value < quizHistory.value.length) {
    return quizHistory.value[selectedQuizIndex.value]
  }
  return null
})

const displayExamName = computed<string>(() => {
  if (!selectedQuiz.value) return ''
  const name = selectedQuiz.value.examName
  const custom = selectedQuiz.value.examNameCustom
  if (name === 'Input Manual') {
    return custom || 'Input Manual'
  }
  return name || ''
})

const totalPages = computed<number>(() => {
  if (!results.value) return 0
  return Math.ceil(results.value.length / itemsPerPage)
})

const paginatedResults = computed<KisiResultItem[]>(() => {
  if (!results.value) return []
  const start = (currentPage.value - 1) * itemsPerPage
  const end = start + itemsPerPage
  return results.value.slice(start, end)
})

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

const findSavedKisi = (quiz: QuizHistoryItem): { results: KisiResultItem[], date?: string } | null => {
  if (!quiz) return null

  // 1. Cek langsung di objek quiz
  if (quiz.kisiKisi && Array.isArray(quiz.kisiKisi.results) && quiz.kisiKisi.results.length > 0) {
    return {
      results: quiz.kisiKisi.results,
      date: quiz.kisiKisi.date
    }
  }

  // 2. Cek di kisi_history (fallback)
  try {
    const kisiHist: any[] = JSON.parse(localStorage.getItem('kisi_history') || '[]')
    const match = kisiHist.find(k => 
      (k.quizId && k.quizId.toString() === quiz.id.toString()) ||
      (k.id && k.id.toString() === quiz.id.toString()) ||
      (k.subject === quiz.subject && k.grade === quiz.grade && (k.examName === quiz.examName || !k.examName || quiz.examName === 'Input Manual'))
    )

    if (match && Array.isArray(match.results) && match.results.length > 0) {
      quiz.kisiKisi = {
        results: match.results,
        date: match.date || new Date().toISOString(),
        totalSoal: match.count || match.results.length
      }
      const allQuizzes: QuizHistoryItem[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
      const qIdx = allQuizzes.findIndex(q => q.id.toString() === quiz.id.toString())
      if (qIdx !== -1) {
        allQuizzes[qIdx].kisiKisi = quiz.kisiKisi
        localStorage.setItem('quiz_history', JSON.stringify(allQuizzes))
      }
      return {
        results: match.results,
        date: match.date
      }
    }
  } catch (e) {
    console.error('Failed to find saved kisi from history:', e)
  }

  return null
}

const handleSelectQuiz = (index: number): void => {
  if (index < 0 || index >= quizHistory.value.length) return
  selectedQuizIndex.value = index
  const quiz = quizHistory.value[index]
  if (quiz) {
    const saved = findSavedKisi(quiz)
    if (saved) {
      results.value = saved.results
    } else {
      results.value = null
    }
    currentPage.value = 1
  }
}

const loadFromQuiz = (quizId: string | number): void => {
  const qIdx = quizHistory.value.findIndex(q => q.id.toString() === quizId.toString())
  if (qIdx !== -1) {
    handleSelectQuiz(qIdx)
  }
}

watch(() => [route.query.quizId, route.query.id, route.query.soalId], ([newQuizId, newId, newSoalId]) => {
  const target = (newQuizId || newId || newSoalId) as string | undefined
  if (target && quizHistory.value.length > 0) {
    loadFromQuiz(target)
  }
})

onMounted(() => {
  const history: QuizHistoryItem[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
  quizHistory.value = history

  // Backfill kisiKisi ke quizHistory jika pernah dibuat di kisi_history
  try {
    const kisiHist: any[] = JSON.parse(localStorage.getItem('kisi_history') || '[]')
    let backfilled = false
    quizHistory.value.forEach(quiz => {
      if (!quiz.kisiKisi) {
        const match = kisiHist.find(k => 
          (k.quizId && k.quizId.toString() === quiz.id.toString()) ||
          (k.id && k.id.toString() === quiz.id.toString()) ||
          (k.subject === quiz.subject && k.grade === quiz.grade && (k.examName === quiz.examName || !k.examName || quiz.examName === 'Input Manual'))
        )
        if (match && Array.isArray(match.results) && match.results.length > 0) {
          quiz.kisiKisi = {
            results: match.results,
            date: match.date || new Date().toISOString(),
            totalSoal: match.count || match.results.length
          }
          backfilled = true
        }
      }
    })
    if (backfilled) {
      localStorage.setItem('quiz_history', JSON.stringify(quizHistory.value))
    }
  } catch (e) {
    console.error('Error during onMounted kisi backfill:', e)
  }

  // Cek parameter query URL (quizId, id, soalId)
  const targetId = (route.query.quizId || route.query.id || route.query.soalId) as string | undefined
  if (targetId) {
    const qIdx = quizHistory.value.findIndex(q => q.id.toString() === targetId.toString())
    if (qIdx !== -1) {
      handleSelectQuiz(qIdx)
    } else {
      const kisiHistory: any[] = JSON.parse(localStorage.getItem('kisi_history') || '[]')
      const item = kisiHistory.find(h => h.id.toString() === targetId.toString() || (h.quizId && h.quizId.toString() === targetId.toString()))
      if (item) {
        results.value = item.results
      }
    }
  } else if (quizHistory.value.length > 0) {
    handleSelectQuiz(0)
  }

  // Handle table width and scroll sync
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
  })
})

const generateKisiKisi = async (): Promise<void> => {
  if (!selectedQuiz.value) {
    alert('Pilih data soal terlebih dahulu.')
    return
  }

  const apiKey = localStorage.getItem('gemini_api_key')
  if (!apiKey) {
    showApiKeyModal.value = true
    return
  }

  loading.value = true
  loadingMessage.value = 'Mempersiapkan analisis soal...'
  results.value = null
  currentPage.value = 1

  try {
    const prompt = `Buatkan kisi-kisi (specification grid) yang TERSTRUKTUR DAN UMUM berdasarkan daftar soal berikut:
${JSON.stringify(selectedQuiz.value.results)}

PENTING:
1. JANGAN buat 1 baris per soal. 
2. Kelompokkan soal yang memiliki Materi, Indikator, dan Level Kognitif yang SAMA dalam satu baris.
3. Untuk setiap baris, tentukan:
 - Materi (Materi pokok)
 - IndikatorSoal (Indikator pencapaian kompetensi yang diukur)
 - LevelKognitif (L1, L2, atau L3)
 - BentukSoal (PG, Isian, atau Uraian)
 - NomorSoal (Daftar nomor soal, contoh: "1, 2, 5" atau "10-12")
 - JumlahSoal (Total soal dalam kelompok tersebut)
4. HANYA sertakan teks berbahasa Arab jika memang relevan dengan daftar soal yang diberikan (biasanya untuk mapel Agama/Bahasa Arab). Jika tidak ada di soal, JANGAN mengada-ada teks Arab. Jika ada teks Arab, WAJIB menyertakan harakat/syakal/baris yang lengkap dan benar.

Format JSON array:
[
 { "no": 1, "materi": "...", "indikator": "...", "level": "L1", "bentuk": "PG", "no_soal": "1, 2", "jumlah": 2 },
 ...
]

PENTING: Berikan HANYA JSON array tanpa penjelasan tambahan, tanpa markdown code block.`

    const genAI = new GoogleGenAI({ apiKey })
    let success = false
    let lastError: any = null

    for (const modelInfo of geminiModels) {
      if (success) break

      try {
        console.log(`Mencoba model ${modelInfo.label} (${modelInfo.value})...`)
        loadingMessage.value = `Menyusun kisi-kisi dengan ${modelInfo.label}...`
        const response = await genAI.models.generateContent({
          model: modelInfo.value,
          contents: prompt
        })
        const text = response.text || ''

        const jsonMatch = text.match(/\[[\s\S]*\]/)
        if (jsonMatch) {
          const parsedResults: KisiResultItem[] = JSON.parse(jsonMatch[0])
          results.value = parsedResults
          saveToHistory(parsedResults)
          success = true
          break
        } else {
          throw new Error(`Gagal memproses format response AI dari ${modelInfo.label}.`)
        }
      } catch (error) {
        console.warn(`Gagal menggunakan model ${modelInfo.label}:`, error)
        lastError = error
      }
    }

    if (!success) {
      throw lastError || new Error('Semua model Gemini gagal memproses permintaan, mungkin karena limit kuota. Silakan coba lagi nanti.')
    }
  } catch (error: any) {
    console.error(error)
    alert('Terjadi kesalahan: ' + (error?.message || 'Error tidak diketahui'))
  } finally {
    loading.value = false
  }
}

const saveToHistory = (data: KisiResultItem[]): void => {
  if (!selectedQuiz.value) return
  try {
    const totalSoal = data.reduce((acc, item) => acc + (parseInt(String(item.jumlah || item.JumlahSoal || 1)) || 1), 0)
    const nowIso = new Date().toISOString()

    // 1. Simpan ke quiz_history
    selectedQuiz.value.kisiKisi = {
      results: data,
      date: nowIso,
      totalSoal
    }

    const allQuizzes: QuizHistoryItem[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
    const qIdx = allQuizzes.findIndex(q => q.id.toString() === selectedQuiz.value!.id.toString())
    if (qIdx !== -1) {
      allQuizzes[qIdx].kisiKisi = selectedQuiz.value.kisiKisi
      localStorage.setItem('quiz_history', JSON.stringify(allQuizzes))
    }

    // 2. Simpan ke kisi_history
    const history: any[] = JSON.parse(localStorage.getItem('kisi_history') || '[]')
    const newEntry = {
      id: Date.now(),
      quizId: selectedQuiz.value.id,
      date: nowIso,
      subject: selectedQuiz.value.subject,
      grade: selectedQuiz.value.grade,
      curriculum: selectedQuiz.value.curriculum || 'Kurikulum Merdeka',
      examName: selectedQuiz.value.examName,
      examNameCustom: selectedQuiz.value.examNameCustom,
      results: data,
      count: totalSoal,
      type: 'Kisi-kisi'
    }

    const updatedHistory = [newEntry, ...history.filter(h => h.quizId?.toString() !== selectedQuiz.value!.id.toString())].slice(0, 15)
    localStorage.setItem('kisi_history', JSON.stringify(updatedHistory))
  } catch (e) {
    console.error('Failed to save history:', e)
  }
}

const downloadDocx = async (): Promise<void> => {
  if (!results.value || !selectedQuiz.value) return

  try {
    const subject = selectedQuiz.value.subject
    const grade = selectedQuiz.value.grade
    const curriculum = selectedQuiz.value.curriculum || 'Kurikulum Merdeka'

    const response = await fetch('/template-kisi.docx')
    if (!response.ok) {
      throw new Error('Template "template-kisi.docx" tidak ditemukan di folder public.')
    }
    const content = await response.arrayBuffer()

    const zip = new PizZip(content)

    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
    })

    const data = {
      type: displayExamName.value,
      thn_ajaran: getAcademicYear(),
      subject: subject,
      grade: grade,
      curriculum: curriculum,
      results: results.value.map(item => ({
        no: item.no,
        materi: item.materi || item.Materi,
        indikator: item.indikator || item.IndikatorSoal,
        level: item.level || item.LevelKognitif,
        bentuk: item.bentuk || item.BentukSoal,
        no_soal: item.no_soal || item.NomorSoal,
        jumlah: item.jumlah || item.JumlahSoal || 1
      }))
    }

    doc.render(data)

    const out = doc.getZip().generate({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    })

    const safeAcademicYear = getAcademicYear().replace(/\//g, '-')
    saveAs(out, `kisi-kisi_${subject}_${grade}_${displayExamName.value}_${safeAcademicYear}.docx`)
  } catch (error: any) {
    console.error(error)
    alert('Gagal mendownload DOCX: ' + (error?.message || 'Error tidak diketahui'))
  }
}
</script>

<template>
  <div class="space-y-6 animate-in fade-in duration-500 pb-20">

    <!-- Header Section -->
    <PageHeader
      :title="selectedQuiz ? `Kisi-kisi ${selectedQuiz.subject} Kelas ${selectedQuiz.grade}` : 'Kisi-kisi Ujian (AI)'"
      description="Penyusunan matriks kisi-kisi dan capaian indikator soal secara otomatis dari data soal"
      :icon="ClipboardList"
      icon-gradient="amber"
      back-to="/direktori"
      back-label="Kembali ke Direktori"
      badge="Matriks Soal"
    >
      <template #actions>
        <div v-if="results && !loading" class="grid grid-cols-2 sm:flex sm:items-center w-full sm:w-auto gap-1.5 sm:gap-2">
          <AppButton
            variant="secondary"
            size="sm"
            :icon="RotateCcw"
            label="Buat Ulang (AI)"
            title="Generate ulang kisi-kisi dengan AI"
            class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs"
            :disabled="loading"
            @click="generateKisiKisi"
          />
          <AppButton
            variant="primary"
            size="sm"
            :icon="Download"
            label="Unduh"
            title="Unduh kisi-kisi ke format Word (.docx)"
            class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs"
            @click="downloadDocx"
          />
        </div>
      </template>
    </PageHeader>

    <!-- Empty State: No Quizzes in Directory -->
    <div v-if="quizHistory.length === 0"
      class="p-12 rounded-3xl border border-dashed border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/40 text-center space-y-4 shadow-xs">
      <div class="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
        <FileSpreadsheet :size="32" />
      </div>
      <div class="space-y-1">
        <h3 class="text-lg font-bold text-slate-900 dark:text-white">Belum Ada Soal di Direktori</h3>
        <p class="text-sm text-slate-500 dark:text-gray-400 max-w-md mx-auto">
          Kisi-kisi disusun secara otomatis dari butir soal yang sudah ada. Silakan buat dokumen soal terlebih dahulu.
        </p>
      </div>
      <router-link
        to="/direktori/soal-ai"
        class="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-all shadow-sm"
      >
        <Plus :size="16" />
        Buat Soal Sekarang
      </router-link>
    </div>

    <!-- Main Content when Quizzes Exist -->
    <div v-else class="space-y-6">

      <!-- State 1: Kisi-kisi Not Generated Yet -->
      <div v-if="!results && !loading && selectedQuiz"
        class="p-8 sm:p-14 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/50 shadow-xs flex flex-col items-center justify-center text-center space-y-5">
        <div class="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-inner">
          <FileSpreadsheet :size="32" />
        </div>
        <div class="space-y-1.5 max-w-md">
          <h3 class="text-lg font-bold text-slate-900 dark:text-white">Kisi-kisi Belum Dibuat</h3>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-gray-400 leading-relaxed">
            AI akan menganalisis {{ selectedQuiz.results?.length || 0 }} butir soal pada mata pelajaran <strong>{{ selectedQuiz.subject }}</strong> dan mengelompokkannya ke dalam matriks indikator capaian secara otomatis.
          </p>
        </div>
        <AppButton
          variant="primary"
          size="md"
          :icon="Sparkles"
          label="Buat Kisi-kisi (AI)"
          :disabled="loading"
          class="px-6 py-3.5! bg-linear-to-r! from-amber-500! to-amber-600! hover:from-amber-600! hover:to-amber-700! text-white! font-bold! rounded-2xl! shadow-lg! shadow-amber-500/20! hover:shadow-amber-500/35! text-sm!"
          @click="generateKisiKisi"
        />
      </div>

      <!-- State 2: AI Loading State -->
      <div v-if="loading"
        class="h-full min-h-100 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/40 flex flex-col items-center justify-center p-12 text-center shadow-xs">
        <div class="relative w-24 h-24 mb-8">
          <div class="absolute inset-0 rounded-full border-4 border-amber-500/20"></div>
          <div class="absolute inset-0 rounded-full border-4 border-amber-500 border-t-transparent animate-spin"></div>
          <div class="absolute inset-4 rounded-full bg-amber-500/10 flex items-center justify-center">
            <BrainCircuit :size="32" class="text-amber-500" />
          </div>
        </div>
        <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">AI sedang menyusun kisi-kisi...</h3>
        <p class="text-sm text-slate-500 dark:text-gray-400">{{ loadingMessage }}</p>
      </div>

      <!-- State 3: Results Generated / Loaded -->
      <div v-if="results && !loading" class="space-y-6">

        <!-- Pagination Top -->
        <div v-if="totalPages > 1"
          class="px-4 py-3 rounded-2xl border border-slate-200 dark:border-white/10 flex items-center justify-between bg-white dark:bg-slate-900/40">
          <p class="text-xs text-slate-500 dark:text-gray-400">Halaman {{ currentPage }} dari {{ totalPages }}</p>
          <div class="flex items-center gap-2">
            <button @click="goToPage(currentPage - 1)" :disabled="currentPage === 1"
              class="p-2 rounded-xl disabled:opacity-30 border border-slate-200 dark:border-white/10 transition-all dark:bg-slate-800 cursor-pointer disabled:cursor-not-allowed">
              <ChevronLeft :size="16" class="text-slate-600 dark:text-gray-400" />
            </button>
            <div class="flex gap-1">
              <button v-for="page in totalPages" :key="page" @click="goToPage(page)"
                :class="currentPage === page ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'text-slate-600 dark:text-gray-400 border-slate-200 dark:border-white/10 dark:bg-slate-800'"
                class="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold border transition-all cursor-pointer">
                {{ page }}
              </button>
            </div>
            <button @click="goToPage(currentPage + 1)" :disabled="currentPage === totalPages"
              class="p-2 rounded-xl disabled:opacity-30 border border-slate-200 dark:border-white/10 transition-all dark:bg-slate-800 cursor-pointer disabled:cursor-not-allowed">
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
            <table ref="tableRef" class="w-full text-left border-collapse">
              <thead>
                <tr class="bg-indigo-500/5 dark:bg-indigo-500/10 border-b border-slate-200 dark:border-white/10">
                  <th class="px-5 py-3.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap">
                    No
                  </th>
                  <th class="px-5 py-3.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap">
                    Materi
                  </th>
                  <th class="px-5 py-3.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap">
                    Indikator Soal
                  </th>
                  <th class="px-5 py-3.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap text-center">
                    Level
                  </th>
                  <th class="px-5 py-3.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap text-center">
                    Bentuk
                  </th>
                  <th class="px-5 py-3.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap text-center">
                    No. Soal
                  </th>
                  <th class="px-5 py-3.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap text-center">
                    Jml
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200 dark:divide-white/5">
                <tr v-for="item in paginatedResults" :key="item.no"
                  class="hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                  <td class="px-5 py-3.5 text-xs font-bold text-slate-900 dark:text-indigo-200">{{ item.no }}</td>
                  <td class="px-5 py-3.5 text-xs text-slate-700 dark:text-gray-300 font-arabic-ui text-left">
                    {{ item.materi || item.Materi }}
                  </td>
                  <td class="px-5 py-3.5 text-xs text-slate-600 dark:text-gray-400 leading-relaxed font-arabic-ui text-left">
                    {{ item.indikator || item.IndikatorSoal }}
                  </td>
                  <td class="px-5 py-3.5 text-center">
                    <span :class="{
                      'bg-blue-500/10 text-blue-600 dark:text-blue-400': (item.level || item.LevelKognitif) === 'L1',
                      'bg-green-500/10 text-green-600 dark:text-green-400': (item.level || item.LevelKognitif) === 'L2',
                      'bg-rose-500/10 text-rose-600 dark:text-rose-400': (item.level || item.LevelKognitif) === 'L3',
                    }" class="text-[10px] font-bold px-2 py-0.5 rounded-md border border-current opacity-85">
                      {{ item.level || item.LevelKognitif }}
                    </span>
                  </td>
                  <td class="px-5 py-3.5 text-center">
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-gray-300 border border-slate-200 dark:border-white/10">
                      {{ item.bentuk || item.BentukSoal }}
                    </span>
                  </td>
                  <td class="px-5 py-3.5 text-center text-xs font-semibold text-slate-700 dark:text-indigo-300">
                    {{ item.no_soal || item.NomorSoal }}
                  </td>
                  <td class="px-5 py-3.5 text-center text-xs font-semibold text-slate-700 dark:text-white">
                    {{ item.jumlah || item.JumlahSoal || 1 }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Pagination Bottom -->
          <div v-if="totalPages > 1"
            class="p-4 border-t border-slate-200 dark:border-white/10 flex items-center justify-between">
            <p class="text-xs text-slate-500 dark:text-gray-400">
              Menampilkan {{ paginatedResults.length }} dari {{ results.length }} entri
            </p>
            <div class="flex items-center gap-2">
              <button @click="goToPage(currentPage - 1)" :disabled="currentPage === 1"
                class="p-2 rounded-xl disabled:opacity-30 border border-slate-200 dark:border-white/10 transition-all dark:bg-slate-800 cursor-pointer disabled:cursor-not-allowed">
                <ChevronLeft :size="16" class="text-slate-600 dark:text-gray-400" />
              </button>
              <div class="flex gap-1">
                <button v-for="page in totalPages" :key="page" @click="goToPage(page)"
                  :class="currentPage === page ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'text-slate-600 dark:text-gray-400 border-slate-200 dark:border-white/10 dark:bg-slate-800'"
                  class="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold border transition-all cursor-pointer">
                  {{ page }}
                </button>
              </div>
              <button @click="goToPage(currentPage + 1)" :disabled="currentPage === totalPages"
                class="p-2 rounded-xl disabled:opacity-30 border border-slate-200 dark:border-white/10 transition-all dark:bg-slate-800 cursor-pointer disabled:cursor-not-allowed">
                <ChevronRight :size="16" class="text-slate-600 dark:text-gray-400" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- API Key Modal -->
    <ApiKeyModal :show="showApiKeyModal" @close="showApiKeyModal = false" />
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
