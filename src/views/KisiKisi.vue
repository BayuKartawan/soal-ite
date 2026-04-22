<script setup>
import { ref, onMounted, computed, watch, nextTick } from 'vue'
import { useRoute, onBeforeRouteLeave } from 'vue-router'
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
  RotateCcw,
  AlertCircle
} from 'lucide-vue-next'
import { GoogleGenAI } from '@google/genai'
import SearchableSelect from '../components/SearchableSelect.vue'
import ApiKeyModal from '../components/ApiKeyModal.vue'
import ConfirmModal from '../components/ConfirmModal.vue'
import InputInfo from '../components/InputInfo.vue'
import PercentageModal from '../components/PercentageModal.vue'
import { useCommonData } from '../composables/useCommonData'
import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import { saveAs } from 'file-saver'

const route = useRoute()
const confirmModal = ref(null)
const activeTab = ref('manual') // 'manual' or 'auto'
const loading = ref(false)
const loadingMessage = ref('')
const showApiKeyModal = ref(false)
const quizHistory = ref([])
const selectedQuizIndex = ref(-1)

const { curricula, subjects, grades, geminiModels, examTypes, getAcademicYear } = useCommonData()

const config = ref({
  curriculum: '',
  examName: '',
  examNameCustom: '',
  subject: '',
  grade: '',
  topics: [{ text: '', grade: '4' }],
  mcqCount: null,
  fillCount: null,
  essayCount: null,
  model: geminiModels[0].value,
  gradePercentages: { '4': 20, '5': 30, '6': 50 }
})

const showPercentageModal = ref(false)

const isUjianMadrasah = computed(() => {
  const name = config.value.examName?.toLowerCase() || ''
  const custom = config.value.examNameCustom?.toLowerCase() || ''
  return name === 'ujian madrasah' || (config.value.examName === 'Input Manual' && custom === 'ujian madrasah')
})

const activeGrades = computed(() => {
  if (!isUjianMadrasah.value) return ['4', '5', '6']
  const grades = config.value.topics
    .filter(t => t.text?.trim() !== '')
    .map(t => t.grade)
  return [...new Set(grades)].sort()
})

const isPercentageValid = computed(() => {
  if (!isUjianMadrasah.value) return true
  if (activeGrades.value.length === 0) return false
  const total = activeGrades.value.reduce((acc, grade) => {
    return acc + (parseInt(config.value.gradePercentages[grade]) || 0)
  }, 0)
  return total === 100
})

watch(isUjianMadrasah, (newVal) => {
  if (newVal) {
    config.value.grade = '6'
  }
})

const hasValidQuestionCount = computed(() => {
  return config.value.mcqCount > 0 || config.value.fillCount > 0 || config.value.essayCount > 0
})

const resetConfig = () => {
  config.value = {
    curriculum: '',
    examName: '',
    examNameCustom: '',
    subject: '',
    grade: '',
    topics: [{ text: '', grade: '4' }],
    mcqCount: null,
    fillCount: null,
    essayCount: null,
    model: geminiModels[0].value
  }
  selectedQuizIndex.value = -1
  results.value = null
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
      config.value.topics = Array.isArray(item.topics) ? item.topics.map(t => typeof t === 'string' ? { text: t, grade: '4' } : { ...t }) : [{ text: item.subject, grade: '4' }]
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

const topicTextareas = ref([])

const addTopic = async () => {
  config.value.topics.push({ text: '', grade: '4' })
  await nextTick()
  const lastIndex = config.value.topics.length - 1
  if (topicTextareas.value[lastIndex]) {
    topicTextareas.value[lastIndex].focus()
    topicTextareas.value[lastIndex].scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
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
  loadingMessage.value = 'Mempersiapkan analisis...'
  results.value = null
  currentPage.value = 1

  try {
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
4. HANYA sertakan teks berbahasa Arab jika memang relevan dengan daftar soal yang diberikan (biasanya untuk mapel Agama/Bahasa Arab). Jika tidak ada di soal, JANGAN mengada-ada teks Arab. Jika ada teks Arab, WAJIB menyertakan harakat/syakal/baris yang lengkap dan benar.

Format JSON array:
[
  { "no": 1, "materi": "...", "indikator": "...", "level": "L1", "bentuk": "PG", "no_soal": "1, 2", "jumlah": 2 },
  ...
]

PENTING: Berikan HANYA JSON array tanpa penjelasan tambahan, tanpa markdown code block.`
    } else {
      const topicsString = config.value.topics
        .filter(t => t.text?.trim() !== '')
        .map(t => isUjianMadrasah.value ? `Kelas ${t.grade}: ${t.text.trim()}` : t.text.trim())
        .join(', ')

      const percentageText = isUjianMadrasah.value && activeGrades.value.length > 0 
        ? `\nPENTING UNTUK UJIAN MADRASAH:
Komposisi persentase jumlah soal berdasarkan kelas harus SESUAI ATAU MENDEKATI persentase berikut: ${activeGrades.value.map(g => `Kelas ${g} (${config.value.gradePercentages[g] || 0}%)`).join(', ')}.
Distribusikan indikator soal ini dengan perbandingan persentase tersebut secara proporsional.\n` 
        : ''

      prompt = `Buatkan kisi-kisi (specification grid) assessment UNTUK JENJANG MI (Madrasah Ibtidaiyah) Kelas ${config.value.grade}.
Kurikulum yang digunakan adalah Kurikulum Merdeka yang secara khusus DIINTEGRASIKAN dengan:
1. KBC (Kurikulum Berbasis Cinta): Menekankan pada aspek karakter, kasih sayang, dan spiritualitas.
2. Deep Learning: Menekankan pada pemahaman konsep yang mendalam (meaningful learning) melalui pendekatan Mindfull, Meaningfull, dan Joyfull.
${percentageText}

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

PENTING: JANGAN gunakan teks berbahasa Arab kecuali untuk mata pelajaran Agama Islam (seperti Fikih, Akidah Akhlak, Al-Qur'an Hadist, dll) atau Bahasa Arab. Untuk mata pelajaran UMUM seperti Bahasa Indonesia, Matematika, IPAS, dll, gunakan Bahasa Indonesia SEPENUHNYA. Jika ada teks Arab pada mapel agama, WAJIB menyertakan harakat/syakal/baris yang lengkap dan benar.

Format JSON:
[
  { "no": 1, "materi": "...", "indikator": "...", "level": "L2", "bentuk": "PG", "no_soal": "1-3", "jumlah": 3 },
  ...
]

PENTING: Berikan HANYA JSON array tanpa penjelasan tambahan, tanpa markdown code block.`
    }

    const genAI = new GoogleGenAI({ apiKey })
    let success = false;
    let lastError = null;

    for (const modelInfo of geminiModels) {
      if (success) break;
      
      try {
        console.log(`Mencoba model ${modelInfo.label} (${modelInfo.value})...`);
        loadingMessage.value = `Menyusun kisi-kisi dengan ${modelInfo.label}...`;
        const response = await genAI.models.generateContent({ 
          model: modelInfo.value,
          contents: prompt
        })
        const text = response.text
        
        const jsonMatch = text.match(/\[[\s\S]*\]/)
        if (jsonMatch) {
          const parsedResults = JSON.parse(jsonMatch[0])
          results.value = parsedResults
          config.value.model = modelInfo.value;
          saveToHistory(parsedResults)
          success = true;
          break;
        } else {
          throw new Error(`Gagal memproses format response AI dari ${modelInfo.label}.`)
        }
      } catch (error) {
        console.warn(`Gagal menggunakan model ${modelInfo.label}:`, error);
        lastError = error;
      }
    }

    if (!success) {
      throw lastError || new Error('Semua model Gemini gagal memproses permintaan, mungkin karena limit kuota. Silakan coba lagi nanti.');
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

  try {
    const subject = activeTab.value === 'auto' ? quizHistory.value[selectedQuizIndex.value].subject : config.value.subject
    const grade = activeTab.value === 'auto' ? quizHistory.value[selectedQuizIndex.value].grade : config.value.grade
    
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
      curriculum: config.value.curriculum,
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
  } catch (error) {
    console.error(error)
    alert('Gagal mendownload DOCX: ' + error.message)
  }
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

onBeforeRouteLeave(async (to, from, next) => {
  const c = config.value;
  const isConfigModified = !!c.curriculum || 
         !!c.examName || 
         !!c.examNameCustom || 
         !!c.subject || 
         !!c.grade || 
         c.topics.some(t => t.text?.trim() !== '') || 
         (c.mcqCount !== null && c.mcqCount > 0) || 
         (c.fillCount !== null && c.fillCount > 0) || 
         (c.essayCount !== null && c.essayCount > 0);
         
  if (isConfigModified) {
    const answer = await confirmModal.value.show(
      'Konfirmasi Navigasi',
      'Data yang diisi di konfigurasi tidak tersimpan dan akan ke default. Yakin ingin pindah halaman?'
    );
    if (answer) {
      next();
    } else {
      next(false);
    }
  } else {
    next();
  }
});
</script>

<template>
  <div class="space-y-8 animate-in fade-in duration-500 pb-20">

    <div class="flex flex-col gap-8">
      <!-- Config Panel -->
      <div class="w-full space-y-6">
        <div class="glass p-6 rounded-3xl border border-slate-300 dark:border-white/10 space-y-6 dark:bg-slate-900/40">
          
          <!-- Tab Switcher (Moved inside) -->
          <div class="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-white/10">
            <button 
              @click="activeTab = 'manual'"
              :class="activeTab === 'manual' ? 'bg-white dark:bg-white/10 shadow-sm text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-gray-400 hover:text-slate-700 dark:hover:text-gray-200'"
              class="flex-1 py-2 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-2"
            >
              <Plus :size="14" />
              Input Manual
            </button>
            <button 
              @click="activeTab = 'auto'"
              :class="activeTab === 'auto' ? 'bg-white dark:bg-white/10 shadow-sm text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-gray-400 hover:text-slate-700 dark:hover:text-gray-200'"
              class="flex-1 py-2 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-2"
            >
              <History :size="14" />
              Dari Riwayat Soal
            </button>
          </div>

          <div v-if="activeTab === 'auto'" class="space-y-4">
            <div class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                Pilih Riwayat Soal
                <InputInfo title="Riwayat Soal" content="Pilih data soal yang sudah pernah Anda buat sebelumnya untuk dianalisis menjadi kisi-kisi baru." />
              </label>
              
              <div v-if="quizHistory.length === 0" class="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-3">
                <Info :size="18" class="text-amber-500 shrink-0 mt-0.5" />
                <p class="text-xs text-amber-600 dark:text-amber-400 leading-relaxed font-medium">Belum ada riwayat soal. Silakan buat soal terlebih dahulu di halaman "Buat Soal".</p>
              </div>
              <div v-else class="space-y-2 max-h-[220px] overflow-y-auto pr-2 custom-scrollbar">
                <button 
                  v-for="(history, index) in quizHistory" 
                  :key="history.id"
                  @click="selectedQuizIndex = index"
                  :class="selectedQuizIndex === index ? 'border-indigo-500 bg-indigo-500/5 ring-1 ring-indigo-500' : 'border-slate-300 dark:border-white/10 hover:border-indigo-500/50 hover:bg-slate-100 dark:hover:bg-white/5'"
                  class="w-full text-left p-4 rounded-xl border transition-all"
                >
                  <div class="flex justify-between items-start mb-2">
                    <span class="text-sm font-bold text-slate-900 dark:text-white">{{ history.subject }}</span>
                    <span class="text-[10px] text-slate-400 dark:text-gray-500 font-medium">{{ formatDate(history.date) }}</span>
                  </div>
                  <div class="flex flex-wrap gap-2">
                    <span class="text-[10px] px-1.5 py-0.5 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-md font-bold text-uppercase">{{ history.curriculum }}</span>
                    <span class="text-[10px] px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-gray-400 rounded-md font-bold">Kelas {{ history.grade }}</span>
                    <span class="text-[10px] px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-gray-400 rounded-md font-bold">{{ history.results?.length || 0 }} soal</span>
                  </div>
                </button>
              </div>
            </div>
          </div>

          <!-- Manual Input Section -->
          <div v-else class="space-y-6">
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <!-- drop down -->
              <div class="grid grid-cols-1 gap-6 self-start">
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
                      class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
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

                <div v-if="!isUjianMadrasah" class="space-y-2">
                  <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                    Kelas (MI)
                    <InputInfo title="Kelas" content="Tingkat kelas Madrasah Ibtida'iyah (1-6) untuk penyesuaian materi." />
                  </label>
                  <SearchableSelect 
                    v-model="config.grade" 
                    :options="grades" 
                    placeholder="Pilih kelas..."
                  />
                </div>
              </div>

              <!-- Topics Dynamic Input Section -->
              <div class="lg:col-span-2 space-y-4 p-4 bg-slate-100 dark:bg-slate-900/50 rounded-2xl border border-slate-300 dark:border-white/10">
                <div class="flex items-center justify-between mb-1">
                  <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                    Daftar Materi Pokok
                    <InputInfo title="Daftar Materi" content="Masukkan poin-poin materi yang akan diujikan. AI akan memecah materi ini menjadi indikator-indikator soal yang spesifik." />
                  </label>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start lg:max-h-[400px] overflow-y-auto p-1 custom-scrollbar">
                  <div v-for="(topic, index) in config.topics" :key="index" 
                    class="flex flex-col gap-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 p-4 rounded-xl focus-within:ring-2 focus-within:ring-indigo-500/50 transition-all shadow-sm min-w-0"
                  >
                    <div class="flex justify-between items-center border-b border-slate-100 dark:border-white/5 pb-2 mb-1">
                      <div class="flex items-center gap-2">
                        <span class="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Materi {{ index + 1 }}</span>
                        <select v-if="isUjianMadrasah" v-model="config.topics[index].grade" class="text-[10px] bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-white/10 rounded-lg px-2 py-0.5 text-slate-600 dark:text-gray-300 font-bold outline-none cursor-pointer">
                          <option value="4">Kelas 4</option>
                          <option value="5">Kelas 5</option>
                          <option value="6">Kelas 6</option>
                        </select>
                      </div>
                      <button 
                        v-if="config.topics.length > 1"
                        @click="removeTopic(index)" 
                        class="text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition-colors shrink-0"
                      >
                        <Trash2 :size="14" />
                      </button>
                    </div>
                    <textarea 
                      ref="topicTextareas"
                      v-model="config.topics[index].text"
                      placeholder="Tulis rincian materi di sini..."
                      class="w-full bg-transparent border-none outline-none text-sm text-slate-900 dark:text-white min-w-0 resize-none overflow-y-auto max-h-32 custom-scrollbar"
                      rows="1"
                      @input="(e) => { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px' }"
                      @vue:mounted="(vnode) => { if(vnode.el) { vnode.el.style.height = 'auto'; vnode.el.style.height = vnode.el.scrollHeight + 'px'; } }"
                      @vue:updated="(vnode) => { if(vnode.el) { vnode.el.style.height = 'auto'; vnode.el.style.height = vnode.el.scrollHeight + 'px'; } }"
                    ></textarea>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-3">
                  <button 
                    @click="addTopic" 
                    class="flex items-center gap-1.5 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 rounded-xl transition-all shadow-sm text-xs font-bold uppercase tracking-wider w-fit"
                  >
                    <Plus :size="16" />
                    Tambah Materi
                  </button>
                  <button v-if="isUjianMadrasah" @click="showPercentageModal = true"
                    :class="!isPercentageValid ? 'border-red-500/50 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20' : 'border-purple-200 dark:border-purple-500/30 text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/20 hover:bg-purple-100 dark:hover:bg-purple-900/40'"
                    class="flex items-center gap-1.5 px-4 py-2 border rounded-xl transition-all shadow-sm text-xs font-bold uppercase tracking-wider w-fit">
                    <AlertCircle v-if="!isPercentageValid" :size="16" />
                    Atur Persentase
                  </button>
                </div>
              </div>

            </div>


            <!-- Question Composition Section -->
            <div class="space-y-4 p-4 bg-slate-100 dark:bg-slate-900/50 rounded-2xl border border-slate-300 dark:border-white/10">
              <div class="flex items-center justify-between mb-2">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                  Komposisi Jumlah Soal
                  <InputInfo title="Jumlah Soal" content="Tentukan target jumlah soal yang ingin direncanakan untuk setiap kategori." />
                </label>
              </div>
              
              <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                <!-- Pilihan Ganda -->
                <div class="space-y-2">
                  <div class="flex items-center justify-between">
                    <label class="text-xs font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-tight">Pilihan Ganda</label>
                    <span class="text-[10px] font-medium text-slate-400 dark:text-gray-500 uppercase">maks. 40</span>
                  </div>
                  <input 
                    v-model.number="config.mcqCount"
                    type="number" 
                    min="0"
                    max="40"
                    placeholder="0"
                    class="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none transition-all"
                  />
                </div>

                <!-- Isian Singkat -->
                <div class="space-y-2">
                  <div class="flex items-center justify-between">
                    <label class="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-tight">Isian Singkat</label>
                    <span class="text-[10px] font-medium text-slate-400 dark:text-gray-500 uppercase">maks. 10</span>
                  </div>
                  <input 
                    v-model.number="config.fillCount"
                    type="number" 
                    min="0"
                    max="10"
                    placeholder="0"
                    class="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/50 outline-none transition-all"
                  />
                </div>

                <!-- Uraian -->
                <div class="space-y-2">
                  <div class="flex items-center justify-between">
                    <label class="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-tight">Uraian</label>
                    <span class="text-[10px] font-medium text-slate-400 dark:text-gray-500 uppercase">maks. 10</span>
                  </div>
                  <input 
                    v-model.number="config.essayCount"
                    type="number" 
                    min="0"
                    max="10"
                    placeholder="0"
                    class="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all"
                  />
                </div>
              </div>
            </div>
          </div>

          <div class="flex gap-3">
            <button 
              @click="resetConfig"
              class="flex-1 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-gray-300 py-4 px-6 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all border border-slate-300 dark:border-white/5 text-sm"
            >
              <RotateCcw :size="16" />
              <span class="hidden md:inline">Reset</span>
            </button>
            <button 
              @click="generateKisiKisi"
              :disabled="loading || (activeTab === 'auto' && selectedQuizIndex === -1) || (activeTab === 'manual' && (!config.subject || config.topics.every(t => !t.text) || (isUjianMadrasah && !isPercentageValid) || !hasValidQuestionCount))"
              class="flex-[2] bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 text-white py-4 px-6 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-xl shadow-indigo-600/20 group text-sm sm:text-base"
            >
              <Loader2 v-if="loading" class="animate-spin" :size="20" />
              <Sparkles v-else class="group-hover:rotate-12 transition-transform" :size="20" />
              {{ loading ? 'Menganalisis...' : (activeTab === 'manual' && isUjianMadrasah && !isPercentageValid ? 'Cek Persentase' : 'Buat Kisi-kisi') }}
            </button>
          </div>
        </div>
      </div>

      <!-- Result Panel -->
      <div class="w-full space-y-6">
        <div v-if="!results && !loading" class="min-h-[400px] glass rounded-3xl border border-dashed border-slate-300 dark:border-white/10 flex flex-col items-center justify-center p-12 text-center dark:bg-slate-900/20">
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
          <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">AI sedang memproses...</h3>
          <p class="text-slate-500 dark:text-gray-500">{{ loadingMessage }}</p>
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
    <PercentageModal :show="showPercentageModal" :activeGrades="activeGrades" v-model="config.gradePercentages" @update:show="val => showPercentageModal = val" />
    <ConfirmModal ref="confirmModal" />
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
