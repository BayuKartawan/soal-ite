<script setup>
import { ref, onMounted, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { 
  Sparkles, 
  Loader2, 
  Download, 
  BrainCircuit, 
  Plus, 
  Trash2, 
  ChevronLeft, 
  ChevronRight,
  ClipboardList,
  History,
  Info,
  RotateCcw
} from 'lucide-vue-next'
import { GoogleGenerativeAI } from '@google/generative-ai'
import SearchableSelect from '../components/SearchableSelect.vue'
import ApiKeyModal from '../components/ApiKeyModal.vue'
import InputInfo from '../components/InputInfo.vue'
import { useCommonData } from '../composables/useCommonData'
import { 
  Document, 
  Packer, 
  Paragraph, 
  Table, 
  TableCell, 
  TableRow, 
  WidthType, 
  AlignmentType, 
  BorderStyle,
  TextRun,
  HeadingLevel
} from 'docx'
import { saveAs } from 'file-saver'

const route = useRoute()
const activeTab = ref('manual') // 'manual' or 'auto'
const loading = ref(false)
const showApiKeyModal = ref(false)
const quizHistory = ref([])
const selectedQuizIndex = ref(-1)

const { curricula, subjects, grades, geminiModels, examTypes } = useCommonData()

const config = ref({
  curriculum: 'Kurikulum Merdeka',
  examName: 'Asesmen Sumatif Akhir Semester Ganjil',
  examNameCustom: '',
  subject: '',
  grade: '1',
  topics: [''],
  mcqCount: 10,
  fillCount: 5,
  essayCount: 5,
  model: geminiModels[0].value
})

const resetConfig = () => {
  config.value = {
    curriculum: 'Kurikulum Merdeka',
    examName: 'Asesmen Sumatif Akhir Semester Ganjil',
    examNameCustom: '',
    subject: '',
    grade: '1',
    topics: [''],
    mcqCount: 10,
    fillCount: 5,
    essayCount: 5,
    model: geminiModels[0].value
  }
  selectedQuizIndex.value = -1
}

const results = ref(null)
const currentPage = ref(1)
const itemsPerPage = 10

const topScrollRef = ref(null)
const bottomScrollRef = ref(null)
const tableRef = ref(null)
const tableWidth = ref(1000)

const syncScroll = (source, target) => {
  if (source && target) {
    target.scrollLeft = source.scrollLeft
  }
}

onMounted(() => {
  const history = JSON.parse(localStorage.getItem('quiz_history') || '[]')
  quizHistory.value = history
  if (history.length > 0) {
    selectedQuizIndex.value = 0
  }

  // Check if directed from history
  const historyId = route.query.id
  if (historyId) {
    const kisiHistory = JSON.parse(localStorage.getItem('kisi_history') || '[]')
    const item = kisiHistory.find(h => h.id == historyId)
    if (item) {
      results.value = item.results
      config.value.subject = item.subject
      config.value.grade = item.grade
      config.value.curriculum = item.curriculum
      config.value.topics = item.topics || ['']
      config.value.model = item.model
      
      // Auto switch tab if needed or stay on manual
      if (item.topics && item.topics.length > 0) activeTab.value = 'manual'
    }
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

const addTopic = () => {
  config.value.topics.push('')
}

const removeTopic = (index) => {
  if (config.value.topics.length > 1) {
    config.value.topics.splice(index, 1)
  }
}

const totalPages = computed(() => {
  if (!results.value) return 0
  return Math.ceil(results.value.length / itemsPerPage)
})

const displayExamName = computed(() => {
  const name = config.value.examName
  const custom = config.value.examNameCustom
  if (name === 'Input Manual') {
    return custom || 'Input Manual'
  }
  return name || ''
})

const paginatedResults = computed(() => {
  if (!results.value) return []
  const start = (currentPage.value - 1) * itemsPerPage
  const end = start + itemsPerPage
  return results.value.slice(start, end)
})

const goToPage = (page) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
    // Reset scroll when page changes
    if (topScrollRef.value) topScrollRef.value.scrollLeft = 0
    if (bottomScrollRef.value) bottomScrollRef.value.scrollLeft = 0
    
    // Only scroll if we are not at the top already, but user requested top pagination so they might be at the top
    const element = document.getElementById('kisi-table')
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}

const generateKisiKisi = async () => {
  const apiKey = localStorage.getItem('gemini_api_key')
  if (!apiKey) {
    showApiKeyModal.value = true
    return
  }

  loading.value = true
  results.value = null
  currentPage.value = 1

  try {
    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({ model: config.value.model })

    let prompt = ''
    if (activeTab.value === 'auto') {
      const selectedQuiz = quizHistory.value[selectedQuizIndex.value]
      if (!selectedQuiz) {
        alert('Pilih riwayat soal terlebih dahulu.')
        loading.value = false
        return
      }

      prompt = `Buatkan kisi-kisi (specification grid) yang TERSTRUKTUR DAN UMUM berdasarkan daftar soal berikut:
${JSON.stringify(selectedQuiz.results)}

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

Format JSON array:
[
  { "no": 1, "materi": "...", "indikator": "...", "level": "L1", "bentuk": "PG", "no_soal": "1, 2", "jumlah": 2 },
  ...
]

PENTING: Berikan HANYA JSON array tanpa penjelasan tambahan, tanpa markdown code block.`
    } else {
      const topicsString = config.value.topics.filter(t => t.trim() !== '').join(', ')
      prompt = `Buatkan kisi-kisi (specification grid) assessment UNTUK JENJANG MI (Madrasah Ibtidaiyah) Kelas ${config.value.grade}.
Kurikulum yang digunakan adalah Kurikulum Merdeka yang secara khusus DIINTEGRASIKAN dengan:
1. KBC (Kurikulum Berbasis Cinta): Menekankan pada aspek karakter, kasih sayang, dan spiritualitas.
2. Deep Learning: Menekankan pada pemahaman konsep yang mendalam (meaningful learning) melalui pendekatan Mindfull, Meaningfull, dan Joyfull.

Data Assessment:
- Mata Pelajaran: ${config.value.subject}
- Materi Pokok: ${topicsString}
- KOMPOSISI JUMLAH SOAL:
  * Pilihan Ganda (PG): ${config.value.mcqCount} soal
  * Isian: ${config.value.fillCount} soal
  * Uraian: ${config.value.essayCount} soal

Hasil harus berupa JSON array berisi draf kisi-kisi yang dikelompokkan per indikator.
Jumlah total soal dalam kisi-kisi (jumlah dari kolom 'jumlah') HARUS sesuai dengan komposisi di atas (Total PG=${config.value.mcqCount}, Isian=${config.value.fillCount}, Uraian=${config.value.essayCount}).

Setiap entri harus memiliki field:
1. no (Nomor urut)
2. materi (Materi spesifik)
3. indikator (Indikator soal yang mencerminkan integrasi KBC & Deep Learning)
4. level (Level kognitif L1/L2/L3)
5. bentuk (PG/Isian/Uraian)
6. no_soal (Rentang nomor soal yang diusulkan, misal: "1-3")
7. jumlah (Jumlah soal per indikator tersebut)

Format JSON:
[
  { "no": 1, "materi": "...", "indikator": "...", "level": "L2", "bentuk": "PG", "no_soal": "1-3", "jumlah": 3 },
  ...
]

PENTING: Berikan HANYA JSON array tanpa penjelasan tambahan, tanpa markdown code block.`
    }

    const result = await model.generateContent(prompt)
    const response = await result.response
    const text = response.text()
    
    const jsonMatch = text.match(/\[[\s\S]*\]/)
    if (jsonMatch) {
      const parsedResults = JSON.parse(jsonMatch[0])
      results.value = parsedResults
      saveToHistory(parsedResults)
    } else {
      throw new Error('Gagal memproses format response AI.')
    }
  } catch (error) {
    console.error(error)
    alert('Terjadi kesalahan: ' + error.message)
  } finally {
    loading.value = false
  }
}

const saveToHistory = (data) => {
  try {
    const history = JSON.parse(localStorage.getItem('kisi_history') || '[]')
    const totalSoal = data.reduce((acc, item) => acc + (parseInt(item.jumlah || item.JumlahSoal) || 1), 0)
    
    const newEntry = {
      id: Date.now(),
      date: new Date().toISOString(),
      subject: activeTab.value === 'auto' ? quizHistory.value[selectedQuizIndex.value].subject : config.value.subject,
      grade: activeTab.value === 'auto' ? quizHistory.value[selectedQuizIndex.value].grade : config.value.grade,
      curriculum: config.value.curriculum,
      examName: activeTab.value === 'auto' ? quizHistory.value[selectedQuizIndex.value].examName : config.value.examName,
      examNameCustom: activeTab.value === 'auto' ? quizHistory.value[selectedQuizIndex.value].examNameCustom : config.value.examNameCustom,
      topics: [...config.value.topics],
      model: config.value.model,
      results: data,
      count: totalSoal,
      type: 'Kisi-kisi'
    }
    
    const updatedHistory = [newEntry, ...history].slice(0, 10)
    localStorage.setItem('kisi_history', JSON.stringify(updatedHistory))
  } catch (e) {
    console.error('Failed to save history:', e)
  }
}

const downloadDocx = async () => {
  if (!results.value) return

  const subject = activeTab.value === 'auto' ? quizHistory.value[selectedQuizIndex.value].subject : config.value.subject
  const grade = activeTab.value === 'auto' ? quizHistory.value[selectedQuizIndex.value].grade : config.value.grade

  const doc = new Document({
    sections: [{
      properties: {},
      children: [
        new Paragraph({
          text: `KISI-KISI ASESMEN`,
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.CENTER,
        }),
        new Paragraph({
          children: [
            new TextRun({ text: `Mata Pelajaran: ${subject}`, bold: true }),
          ],
          alignment: AlignmentType.CENTER,
        }),
        new Paragraph({
          children: [
            new TextRun({ text: `Kelas/Jenjang: ${grade} (MI)`, bold: true }),
          ],
          alignment: AlignmentType.CENTER,
          spacing: { after: 400 },
        }),
        new Table({
          width: {
            size: 100,
            type: WidthType.PERCENTAGE,
          },
          rows: [
            new TableRow({
              children: [
                new TableCell({ children: [new Paragraph({ text: "No", bold: true, alignment: AlignmentType.CENTER })], width: { size: 5, type: WidthType.PERCENTAGE } }),
                new TableCell({ children: [new Paragraph({ text: "Materi", bold: true, alignment: AlignmentType.CENTER })], width: { size: 15, type: WidthType.PERCENTAGE } }),
                new TableCell({ children: [new Paragraph({ text: "Indikator Soal", bold: true, alignment: AlignmentType.CENTER })], width: { size: 40, type: WidthType.PERCENTAGE } }),
                new TableCell({ children: [new Paragraph({ text: "Level", bold: true, alignment: AlignmentType.CENTER })], width: { size: 8, type: WidthType.PERCENTAGE } }),
                new TableCell({ children: [new Paragraph({ text: "Bentuk", bold: true, alignment: AlignmentType.CENTER })], width: { size: 10, type: WidthType.PERCENTAGE } }),
                new TableCell({ children: [new Paragraph({ text: "No. Soal", bold: true, alignment: AlignmentType.CENTER })], width: { size: 12, type: WidthType.PERCENTAGE } }),
                new TableCell({ children: [new Paragraph({ text: "Jml", bold: true, alignment: AlignmentType.CENTER })], width: { size: 10, type: WidthType.PERCENTAGE } }),
              ],
            }),
            ...results.value.map(item => new TableRow({
              children: [
                new TableCell({ children: [new Paragraph({ text: String(item.no), alignment: AlignmentType.CENTER })] }),
                new TableCell({ children: [new Paragraph({ text: item.materi || item.Materi })] }),
                new TableCell({ children: [new Paragraph({ text: item.indikator || item.IndikatorSoal })] }),
                new TableCell({ children: [new Paragraph({ text: item.level || item.LevelKognitif, alignment: AlignmentType.CENTER })] }),
                new TableCell({ children: [new Paragraph({ text: item.bentuk || item.BentukSoal, alignment: AlignmentType.CENTER })] }),
                new TableCell({ children: [new Paragraph({ text: String(item.no_soal || item.NomorSoal), alignment: AlignmentType.CENTER })] }),
                new TableCell({ children: [new Paragraph({ text: String(item.jumlah || item.JumlahSoal || 1), alignment: AlignmentType.CENTER })] }),
              ],
            }))
          ],
        }),
      ],
    }],
  })

  Packer.toBlob(doc).then(blob => {
    saveAs(blob, `Kisi-kisi_${subject}_Kelas_${grade}_MI.docx`)
  })
}

const formatDate = (dateString) => {
  return new Date(dateString).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}
</script>

<template>
  <div class="space-y-8 animate-in fade-in duration-500 pb-20">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-3xl font-bold text-slate-900 dark:text-white mb-2">Pembuat Kisi-kisi AI</h1>
        <p class="text-slate-500 dark:text-gray-400">Susun kisi-kisi soal assessment secara umum/per-materi.</p>
      </div>
      <div class="hidden md:block">
        <ClipboardList :size="48" class="text-indigo-500 opacity-20" />
      </div>
    </div>

    <!-- Tabs -->
    <div class="flex p-1 bg-slate-200 dark:bg-slate-800 rounded-2xl w-full max-w-md border border-slate-300 dark:border-white/10">
      <button 
        @click="activeTab = 'manual'"
        :class="activeTab === 'manual' ? 'bg-white dark:bg-white/10 shadow-sm text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-gray-400 hover:text-slate-700 dark:hover:text-gray-200'"
        class="flex-1 py-2.5 px-4 rounded-xl text-sm transition-all flex items-center justify-center gap-2"
      >
        <Plus :size="18" />
        Input Manual
      </button>
      <button 
        @click="activeTab = 'auto'"
        :class="activeTab === 'auto' ? 'bg-white dark:bg-white/10 shadow-sm text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-gray-400 hover:text-slate-700 dark:hover:text-gray-200'"
        class="flex-1 py-2.5 px-4 rounded-xl text-sm transition-all flex items-center justify-center gap-2"
      >
        <History :size="18" />
        Dari Riwayat Soal
      </button>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <!-- Config Panel -->
      <div class="lg:col-span-1 space-y-6">
        <div class="glass p-6 rounded-3xl border border-slate-300 dark:border-white/10 space-y-6 dark:bg-slate-900/40">
          <div v-if="activeTab === 'auto'" class="space-y-4">
            <div class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Pilih Riwayat Soal</label>
              <div v-if="quizHistory.length === 0" class="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-3">
                <Info :size="18" class="text-amber-500 shrink-0 mt-0.5" />
                <p class="text-xs text-amber-600 dark:text-amber-400 leading-relaxed">Belum ada riwayat soal. Silakan buat soal terlebih dahulu di halaman "Buat Soal".</p>
              </div>
              <div v-else class="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                <button 
                  v-for="(history, index) in quizHistory" 
                  :key="history.id"
                  @click="selectedQuizIndex = index"
                  :class="selectedQuizIndex === index ? 'border-indigo-500 bg-indigo-500/5 ring-1 ring-indigo-500' : 'border-slate-300 dark:border-white/10 hover:border-indigo-500/50 hover:bg-slate-100 dark:hover:bg-white/5'"
                  class="w-full text-left p-4 rounded-2xl border transition-all group"
                >
                  <div class="flex justify-between items-start mb-1">
                    <span class="text-sm font-bold text-slate-900 dark:text-indigo-300 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">{{ history.subject }}</span>
                    <span class="text-[10px] text-slate-400 dark:text-gray-500 font-medium">{{ formatDate(history.date) }}</span>
                  </div>
                  <div class="flex gap-2">
                    <span class="text-[10px] px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded-md text-slate-500 dark:text-gray-400">Kelas {{ history.grade }}</span>
                    <span class="text-[10px] px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 rounded-md text-slate-500 dark:text-gray-400">{{ history.results?.length || 0 }} soal</span>
                  </div>
                </button>
              </div>
            </div>
          </div>

          <div v-else class="space-y-6">
            <div class="space-y-4">
              <div class="space-y-2">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                  Kurikulum
                  <InputInfo title="Kurikulum" content="Pilih kurikulum yang digunakan (Merdeka/K13). AI akan menyesuaikan indikator soal dengan standar kurikulum tersebut." />
                </label>
                <SearchableSelect 
                  v-model="config.curriculum" 
                  :options="curricula" 
                  placeholder="Pilih kurikulum..."
                />
              </div>

              <div class="space-y-2">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                  Nama Ujian
                  <InputInfo title="Nama Ujian" content="Tentukan nama asesmen (misal: Sumatif Akhir Semester) untuk ditampilkan pada header dokumen." />
                </label>
                <SearchableSelect 
                  v-model="config.examName" 
                  :options="examTypes" 
                  placeholder="Pilih nama ujian..."
                />
                <div v-if="config.examName === 'Input Manual'" class="mt-2">
                  <input v-model="config.examNameCustom" type="text" placeholder="Ketik nama ujian..."
                    class="w-full bg-slate-200 dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
                </div>
              </div>
              
              <div class="space-y-2">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                  Mata Pelajaran
                  <InputInfo title="Mata Pelajaran" content="Pilih mata pelajaran yang akan disusun kisi-kisinya." />
                </label>
                <SearchableSelect 
                  v-model="config.subject" 
                  :options="subjects" 
                  placeholder="Cari atau pilih mata pelajaran..."
                />
              </div>

              <div class="space-y-2">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                  Kelas
                  <InputInfo title="Kelas" content="Tingkat kelas Madrasah Ibtida'iyah (1-6) untuk penyesuaian materi." />
                </label>
                <SearchableSelect 
                  v-model="config.grade" 
                  :options="grades" 
                  placeholder="Pilih kelas..."
                />
              </div>

              <!-- Question Composition -->
              <div class="grid grid-cols-3 gap-2 pt-2">
                <div class="space-y-1">
                  <label class="text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-tight">PG</label>
                  <input 
                    v-model.number="config.mcqCount"
                    type="number" 
                    class="w-full bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-lg py-1.5 px-3 text-sm text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-indigo-500 transition-all"
                  />
                </div>
                <div class="space-y-1">
                  <label class="text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-tight">Isian</label>
                  <input 
                    v-model.number="config.fillCount"
                    type="number" 
                    class="w-full bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-lg py-1.5 px-3 text-sm text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-indigo-500 transition-all"
                  />
                </div>
                <div class="space-y-1">
                  <label class="text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-tight">Uraian</label>
                  <input 
                    v-model.number="config.essayCount"
                    type="number" 
                    class="w-full bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-lg py-1.5 px-3 text-sm text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-indigo-500 transition-all"
                  />
                </div>
              </div>
            </div>

            <div class="space-y-3">
              <div class="flex items-center justify-between">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                  Daftar Materi
                  <InputInfo title="Daftar Materi" content="Masukkan poin-poin materi yang akan diujikan. AI akan memecah materi ini menjadi indikator-indikator soal yang spesifik." />
                </label>
                <button @click="addTopic" class="text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 transition-colors">
                  <Plus :size="18" />
                </button>
              </div>
              <div v-for="(topic, index) in config.topics" :key="index" class="flex gap-2">
                <input 
                  v-model="config.topics[index]"
                  type="text" 
                  :placeholder="'Materi ' + (index + 1)"
                  class="flex-1 bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
                <button 
                  v-if="config.topics.length > 1"
                  @click="removeTopic(index)" 
                  class="p-2 text-slate-500 hover:text-red-500 transition-colors"
                >
                  <Trash2 :size="16" />
                </button>
              </div>
            </div>
          </div>

          <div class="space-y-2">
            <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
              Model Gemini
              <InputInfo 
                title="Informasi Model AI" 
                content="Gunakan model Gemini 3 Flash untuk hasil terbaik, tercepat, dan gratis dengan kuota yang sangat besar."
                actionText="Atur API Key Gemini"
                actionPath="/pengaturan"
              >
                <template #extra>
                  <div class="w-full bg-slate-50 dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/5 overflow-hidden mb-6">
                    <table class="w-full text-[10px] text-left">
                      <thead class="bg-indigo-500/5 border-b border-slate-200 dark:border-white/5">
                        <tr>
                          <th class="px-3 py-2 font-bold text-indigo-600">Model</th>
                          <th class="px-3 py-2 font-bold text-indigo-600">Token Limit</th>
                          <th class="px-3 py-2 font-bold text-indigo-600">Free Tier</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100 dark:divide-white/5">
                        <tr>
                          <td class="px-3 py-2 font-semibold">Gemini 3 Flash</td>
                          <td class="px-3 py-2 italic text-slate-500">1.0M Context</td>
                          <td class="px-3 py-2 text-green-600 font-bold">15 RPM</td>
                        </tr>
                        <tr>
                          <td class="px-3 py-2 font-semibold">Gemini 3 Pro</td>
                          <td class="px-3 py-2 italic text-slate-500">2.0M Context</td>
                          <td class="px-3 py-2 text-green-600 font-bold">2 RPM</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </template>
              </InputInfo>
            </label>
            <SearchableSelect 
              v-model="config.model" 
              :options="geminiModels" 
              placeholder="Pilih model AI..."
            />
          </div>

          <div class="grid grid-cols-1 gap-3">
            <button 
              @click="generateKisiKisi"
              :disabled="loading || (activeTab === 'auto' && selectedQuizIndex === -1) || (activeTab === 'manual' && (!config.subject || config.topics.every(t => !t)))"
              class="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-90 disabled:opacity-50 text-white py-4 px-6 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-xl shadow-indigo-600/20 order-1"
            >
              <Loader2 v-if="loading" class="animate-spin" :size="20" />
              <Sparkles v-else :size="20" />
              {{ loading ? 'Menganalisis...' : 'Buat Kisi-kisi' }}
            </button>
            <button 
              @click="resetConfig"
              class="w-full bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-gray-300 py-3 px-6 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all border border-slate-300 dark:border-white/5 text-sm order-2"
            >
              <RotateCcw :size="16" />
              Reset Pengaturan
            </button>
          </div>
        </div>
      </div>

      <!-- Result Panel -->
      <div class="lg:col-span-2 space-y-6">
        <div v-if="!results && !loading" class="h-full min-h-[400px] glass rounded-3xl border border-dashed border-slate-300 dark:border-white/10 flex flex-col items-center justify-center p-12 text-center dark:bg-slate-900/20">
          <div class="w-20 h-20 bg-slate-200 dark:bg-slate-800 rounded-full flex items-center justify-center mb-6">
            <ClipboardList :size="32" class="text-slate-400 dark:text-gray-600" />
          </div>
          <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">Belum ada kisi-kisi dihasilkan</h3>
          <p class="text-slate-500 dark:text-gray-500 max-w-sm">
            {{ activeTab === 'auto' ? 'Pilih riwayat soal dan klik tombol buat untuk analisis soal.' : 'Lengkapi data manual dan klik tombol buat untuk menyusun kisi-kisi.' }}
          </p>
        </div>

        <div v-if="loading" class="h-full min-h-[400px] glass rounded-3xl border border-slate-300 dark:border-white/10 flex flex-col items-center justify-center p-12 text-center dark:bg-slate-900/20">
          <div class="relative w-24 h-24 mb-8">
            <div class="absolute inset-0 rounded-full border-4 border-indigo-500/20"></div>
            <div class="absolute inset-0 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin"></div>
            <div class="absolute inset-4 rounded-full bg-indigo-500/10 flex items-center justify-center">
              <BrainCircuit :size="32" class="text-indigo-400" />
            </div>
          </div>
          <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">AI sedang menyusun kisi-kisi...</h3>
          <p class="text-slate-500 dark:text-gray-500">Menganalisis indikator soal dan menyesuaikan level kognitif.</p>
        </div>

        <div v-if="results && !loading" class="space-y-6">
          <div class="flex items-center justify-between px-4">
            <div>
              <h2 class="text-xl font-bold text-slate-900 dark:text-white">Kisi-kisi Tergenerate</h2>
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                <span class="text-xs font-medium text-slate-500 dark:text-gray-400">{{ displayExamName }} •</span>
                <span class="text-xs text-slate-500 dark:text-gray-500">Total {{ results.length }} entri kisi-kisi ({{ config.subject }})</span>
              </div>
            </div>
            <button @click="downloadDocx" class="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-bold transition-all shadow-lg shadow-indigo-600/20">
              <Download :size="18" />
              Download Word
            </button>
          </div>

          <!-- Pagination Top -->
          <div v-if="totalPages > 1" class="px-4 py-3 glass rounded-2xl border border-slate-300 dark:border-white/10 flex items-center justify-between dark:bg-slate-900/40">
            <p class="text-xs text-slate-500 dark:text-gray-400">Halaman {{ currentPage }} dari {{ totalPages }}</p>
            <div class="flex items-center gap-2">
              <button 
                @click="goToPage(currentPage - 1)"
                :disabled="currentPage === 1"
                class="p-2 glass rounded-xl disabled:opacity-30 border border-slate-300 dark:border-white/5 transition-all dark:bg-slate-800"
              >
                <ChevronLeft :size="18" class="text-slate-600 dark:text-gray-400" />
              </button>
              <div class="flex gap-1">
                <button 
                  v-for="page in totalPages" 
                  :key="page"
                  @click="goToPage(page)"
                  :class="currentPage === page ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-600/30' : 'glass text-slate-600 dark:text-gray-400 border-slate-300 dark:border-white/5 dark:bg-slate-800'"
                  class="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold border transition-all"
                >
                  {{ page }}
                </button>
              </div>
              <button 
                @click="goToPage(currentPage + 1)"
                :disabled="currentPage === totalPages"
                class="p-2 glass rounded-xl disabled:opacity-30 border border-slate-300 dark:border-white/5 transition-all dark:bg-slate-800"
              >
                <ChevronRight :size="18" class="text-slate-600 dark:text-gray-400" />
              </button>
            </div>
          </div>

          <!-- Top Scrollbar -->
          <div 
            v-if="results && results.length > 0"
            ref="topScrollRef"
            @scroll="syncScroll(topScrollRef, bottomScrollRef)"
            class="mx-4 overflow-x-auto h-4 custom-scrollbar lg:hidden"
          >
            <div :style="{ width: tableWidth + 'px' }" class="h-px"></div>
          </div>

          <div id="kisi-table" class="glass rounded-3xl border border-slate-300 dark:border-white/10 overflow-hidden dark:bg-slate-900/40">
            <div 
              ref="bottomScrollRef"
              @scroll="syncScroll(bottomScrollRef, topScrollRef)"
              class="overflow-x-auto"
            >
              <table ref="tableRef" class="w-full text-left border-collapse">
                <thead>
                  <tr class="bg-indigo-500/5 dark:bg-indigo-500/10 border-b border-slate-300 dark:border-white/10">
                    <th class="px-6 py-4 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap">No</th>
                    <th class="px-6 py-4 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap">Materi</th>
                    <th class="px-6 py-4 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap">Indikator Soal</th>
                    <th class="px-6 py-4 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap text-center">Level</th>
                    <th class="px-6 py-4 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap text-center">Bentuk</th>
                    <th class="px-6 py-4 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap text-center">No. Soal</th>
                    <th class="px-6 py-4 text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest whitespace-nowrap text-center">Jml</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-300 dark:divide-white/5">
                  <tr v-for="item in paginatedResults" :key="item.no" class="hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors">
                    <td class="px-6 py-4 text-sm font-bold text-slate-900 dark:text-indigo-200">{{ item.no }}</td>
                    <td class="px-6 py-4 text-sm text-slate-600 dark:text-gray-300">{{ item.materi || item.Materi }}</td>
                    <td class="px-6 py-4 text-sm text-slate-600 dark:text-gray-400 leading-relaxed">{{ item.indikator || item.IndikatorSoal }}</td>
                    <td class="px-6 py-4 text-center">
                      <span :class="{
                        'bg-blue-500/10 text-blue-600 dark:text-blue-400': (item.level || item.LevelKognitif) === 'L1',
                        'bg-green-500/10 text-green-600 dark:text-green-400': (item.level || item.LevelKognitif) === 'L2',
                        'bg-rose-500/10 text-rose-600 dark:text-rose-400': (item.level || item.LevelKognitif) === 'L3',
                      }" class="text-[10px] font-bold px-2 py-1 rounded-md border border-current opacity-80">
                        {{ item.level || item.LevelKognitif }}
                      </span>
                    </td>
                    <td class="px-6 py-4 text-center">
                      <span class="text-[10px] font-bold px-2 py-1 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-gray-400 border border-slate-300 dark:border-white/10">
                        {{ item.bentuk || item.BentukSoal }}
                      </span>
                    </td>
                    <td class="px-6 py-4 text-center text-sm font-medium text-slate-700 dark:text-indigo-300">{{ item.no_soal || item.NomorSoal }}</td>
                    <td class="px-6 py-4 text-center text-sm font-medium text-slate-700 dark:text-white">{{ item.jumlah || item.JumlahSoal || 1 }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Pagination Bottom -->
            <div v-if="totalPages > 1" class="p-4 border-t border-slate-300 dark:border-white/10 flex items-center justify-between">
              <p class="text-xs text-slate-500 dark:text-gray-400">Menampilkan {{ paginatedResults.length }} dari {{ results.length }} entri</p>
              <div class="flex items-center gap-2">
                <button 
                  @click="goToPage(currentPage - 1)"
                  :disabled="currentPage === 1"
                  class="p-2 glass rounded-xl disabled:opacity-30 border border-slate-300 dark:border-white/5 transition-all dark:bg-slate-800"
                >
                  <ChevronLeft :size="18" class="text-slate-600 dark:text-gray-400" />
                </button>
                <div class="flex gap-1">
                  <button 
                    v-for="page in totalPages" 
                    :key="page"
                    @click="goToPage(page)"
                    :class="currentPage === page ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-600/30' : 'glass text-slate-600 dark:text-gray-400 border-slate-300 dark:border-white/5 dark:bg-slate-800'"
                    class="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold border transition-all"
                  >
                    {{ page }}
                  </button>
                </div>
                <button 
                  @click="goToPage(currentPage + 1)"
                  :disabled="currentPage === totalPages"
                  class="p-2 glass rounded-xl disabled:opacity-30 border border-slate-300 dark:border-white/5 transition-all dark:bg-slate-800"
                >
                  <ChevronRight :size="18" class="text-slate-600 dark:text-gray-400" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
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
