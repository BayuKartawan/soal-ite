<script setup>
import { ref, computed, onMounted } from 'vue'
import { Printer, Download, Save, School, User, ListChecks, FileText, ChevronLeft, ChevronRight, History, FileSpreadsheet, Info, RotateCcw, Settings, Upload, X } from 'lucide-vue-next'
import QrcodeVue from 'qrcode.vue'
import SearchableSelect from '../components/SearchableSelect.vue'
import InputInfo from '../components/InputInfo.vue'
import { useCommonData } from '../composables/useCommonData'

const activeTab = ref('manual') // 'manual' or 'soal'
const quizHistory = ref([])
const selectedQuizIndex = ref(-1)

const madrasahData = {
  name: 'MADRASAH IBTIDAIYAH NW PENYENGGIR',
  nsm: '111234567890',
  npsn: '12345678',
  akreditasi: 'B',
  website: 'https://minwpenyenggir.netlify.app',
  email: 'minwpenyenggir1985@gmail.com'
}

const customKop = ref({
  logo: '',
  name: madrasahData.name,
  nsm: madrasahData.nsm,
  npsn: madrasahData.npsn,
  akreditasi: madrasahData.akreditasi,
  address: ''
})

const showKopModal = ref(false)

onMounted(() => {
  const history = JSON.parse(localStorage.getItem('quiz_history') || '[]')
  quizHistory.value = history

  const savedKop = localStorage.getItem('custom_kop_config')
  if (savedKop) {
    customKop.value = JSON.parse(savedKop)
  }
})

const saveKopConfig = () => {
  localStorage.setItem('custom_kop_config', JSON.stringify(customKop.value))
  showKopModal.value = false
}

const handleLogoUpload = (event) => {
  const file = event.target.files[0]
  if (file) {
    const reader = new FileReader()
    reader.onload = (e) => {
      customKop.value.logo = e.target.result
    }
    reader.readAsDataURL(file)
  }
}

const resetKopLogo = () => {
  customKop.value.logo = ''
}

const resetKopToDefault = () => {
  customKop.value = {
    logo: '',
    name: madrasahData.name,
    nsm: madrasahData.nsm,
    npsn: madrasahData.npsn,
    akreditasi: madrasahData.akreditasi,
    address: ''
  }
}

const selectQuiz = (index) => {
  selectedQuizIndex.value = index
  const quiz = quizHistory.value[index]
  if (quiz) {
    // Fill configuration from the selected quiz data
    madrasahInfo.value.examName = quiz.examName || 'Asesmen Sumatif Akhir Semester Ganjil'
    madrasahInfo.value.examNameCustom = quiz.examNameCustom || ''
    config.value.mcCount = quiz.pilganCount || 0
    config.value.isianCount = quiz.isianCount || 0
    config.value.showUraian = (quiz.uraianCount || 0) > 0
    config.value.optionsPerQuestion = quiz.pilganOptions || 4
  }
}

const { curricula, subjects, grades, examTypes, getAcademicYear } = useCommonData()

const config = ref({
  mcCount: 40,
  isianCount: 5,
  showUraian: true,
  optionsPerQuestion: 4, // A, B, C, D
  paperSize: 'f4', // f4 or a4
})

const automaticAcademicYear = getAcademicYear()

const madrasahInfo = ref({
  name: madrasahData.name,
  examName: 'Asesmen Sumatif Akhir Semester Ganjil',
  examNameCustom: '',
  semester: 'GANJIL'
})

const resetConfig = () => {
  madrasahInfo.value = {
    name: madrasahData.name,
    examName: 'Asesmen Sumatif Akhir Semester Ganjil',
    examNameCustom: '',
    semester: 'GANJIL'
  }
  config.value = {
    mcCount: 40,
    isianCount: 5,
    showUraian: true,
    optionsPerQuestion: 4,
    paperSize: 'f4',
  }
  selectedQuizIndex.value = -1
  resetKopToDefault()
  localStorage.removeItem('custom_kop_config')
}

const options = ['a', 'b', 'c', 'd', 'e']

const qrDataText = computed(() => {
  return `Ujian: ${displayExamName.value}\nTahun: ${automaticAcademicYear}\nWeb: ${madrasahData.website}`
})

const paperSizeClass = computed(() => {
  return config.value.paperSize === 'a4' ? 'a4-page' : 'f4-page'
})

const printAnswerSheet = () => {
  window.print()
}

const getQuestionsPerRow = (total) => {
  if (total <= 20) return 1
  if (total <= 40) return 2
  return 3
}

const mcLayout = computed(() => {
  const count = config.value.mcCount
  const groups = []

  // Create groups of 5 questions
  for (let i = 0; i < count; i += 5) {
    const groupQuestions = []
    const end = Math.min(i + 5, count)
    for (let j = i; j < end; j++) {
      groupQuestions.push(j + 1)
    }
    groups.push(groupQuestions)
  }

  return groups
})

const displayExamName = computed(() => {
  if (madrasahInfo.value.examName === 'Input Manual') {
    return madrasahInfo.value.examNameCustom || 'Input Manual'
  }
  return madrasahInfo.value.examName
})



const isSyncingScroll = ref(false)

const syncScroll = (source, target) => {
  if (!isSyncingScroll.value && target) {
    isSyncingScroll.value = true
    target.scrollLeft = source.scrollLeft
    // Reset flag after a short delay to allow the event to settle
    setTimeout(() => {
      isSyncingScroll.value = false
    }, 20)
  }
}


</script>

<template>
  <div
    class="flex flex-col gap-6 lg:gap-8 min-h-screen bg-slate-50 dark:bg-slate-950 w-full overflow-x-hidden selection:bg-indigo-500 selection:text-white">
    <!-- Controls Panel -->
    <div class="w-full shrink-0 relative z-30 print:hidden flex flex-col pt-4 lg:pt-8 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-white/5">
      <div class="px-4 lg:px-6 space-y-4 pb-12 lg:pb-8 overflow-y-auto custom-scrollbar overflow-x-visible">
        <!-- Tab Switcher -->
        <div class="flex p-1 bg-slate-100 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-white/5">
          <button 
            @click="activeTab = 'manual'"
            :class="activeTab === 'manual' ? 'bg-white dark:bg-white/10 shadow-sm text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-gray-500 hover:text-slate-700 dark:hover:text-gray-300'"
            class="flex-1 py-1.5 px-3 rounded-xl text-[10px] transition-all flex items-center justify-center gap-2"
          >
            <User :size="12" />
            Manual
          </button>
          <button 
            @click="activeTab = 'soal'"
            :class="activeTab === 'soal' ? 'bg-white dark:bg-white/10 shadow-sm text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-gray-500 hover:text-slate-700 dark:hover:text-gray-300'"
            class="flex-1 py-1.5 px-3 rounded-xl text-[10px] transition-all flex items-center justify-center gap-2"
          >
            <History :size="12" />
            Dari Riwayat Soal
          </button>
        </div>

        <!-- Quiz History Selector -->
        <div v-if="activeTab === 'soal'" class="space-y-3">
          <div class="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-[10px] uppercase tracking-widest px-1">
            <FileSpreadsheet :size="14" />
            Pilih Riwayat Soal
          </div>
          <div v-if="quizHistory.length === 0" class="p-4 bg-amber-500/5 border border-amber-500/10 rounded-2xl flex items-start gap-3">
            <Info :size="16" class="text-amber-500 shrink-0 mt-0.5" />
            <p class="text-[10px] text-amber-600 dark:text-amber-400 leading-relaxed font-medium">Belum ada riwayat soal. Buat soal terlebih dahulu.</p>
          </div>
          <div v-else class="space-y-2 max-h-[180px] overflow-y-auto pr-1 custom-scrollbar">
            <button 
              v-for="(history, index) in quizHistory" 
              :key="history.id"
              @click="selectQuiz(index)"
              :class="selectedQuizIndex === index ? 'border-indigo-500 bg-indigo-500/5 ring-1 ring-indigo-500' : 'border-slate-200 dark:border-white/5 hover:border-indigo-500/30 hover:bg-slate-50 dark:hover:bg-white/5'"
              class="w-full text-left p-2.5 rounded-xl border transition-all text-[10px]"
            >
              <div class="font-bold text-slate-900 dark:text-white mb-0.5 truncate">{{ history.subject }}</div>
              <div class="flex justify-between items-center text-[9px] text-slate-500">
                <span>Kelas {{ history.grade }} | {{ history.count }} Soal</span>
                <span>{{ new Date(history.date).toLocaleDateString('id-ID') }}</span>
              </div>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-4">
          <!-- Configuration Section -->
          <div class="glass p-4 lg:p-5 rounded-3xl border border-slate-300 dark:border-white/10 space-y-4 shadow-sm">
            <div
              class="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-xs uppercase tracking-widest mb-2 border-b border-slate-200 dark:border-white/5 pb-2">
              <ListChecks :size="16" />
              Konfigurasi Lembar Jawaban
            </div>

            <div class="space-y-4">
              <button 
                @click="showKopModal = true"
                class="w-full bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border border-indigo-200 dark:border-indigo-500/20 shadow-sm mb-2"
              >
                <Settings :size="14" />
                Pengaturan Kop Surat
              </button>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 items-start px-1">
                <!-- Column 1: Identity & Exam Type -->
                <div class="space-y-4">
                  <div v-if="activeTab === 'manual'" class="space-y-4">
                    <div class="relative">
                      <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1 flex items-center">
                        Nama Ujian
                        <InputInfo title="Nama Ujian" content="Pilih nama ujian yang akan tertera pada kop Lembar Jawaban Komputer (LJK)." />
                      </label>
                      <SearchableSelect 
                        v-model="madrasahInfo.examName" 
                        :options="examTypes" 
                        placeholder="Pilih nama ujian..."
                      />
                    </div>
                    <div v-if="madrasahInfo.examName === 'Input Manual'" class="relative animate-in slide-in-from-top-2 duration-300">
                      <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1">Nama Ujian Custom</label>
                      <input v-model="madrasahInfo.examNameCustom" type="text" placeholder="Ketik nama ujian..."
                        class="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all shadow-sm" />
                    </div>
                    
                    <div>
                      <div class="flex justify-between items-center mb-1">
                        <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1 flex items-center">
                          Tampilkan Uraian
                          <InputInfo title="Uraian" content="Aktifkan ini jika Anda ingin menyediakan ruang kosong di bagian bawah LJK untuk jawaban uraian/essay." />
                        </label>
                      </div>
                      <button 
                        @click="config.showUraian = !config.showUraian"
                        :class="config.showUraian ? 'bg-indigo-600 text-white border-indigo-600 shadow-indigo-600/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-white/5'"
                        class="w-full py-2.5 rounded-xl text-xs font-bold transition-all border shadow-sm"
                      >
                        {{ config.showUraian ? 'AKTIF' : 'NON-AKTIF' }}
                      </button>
                    </div>
                  </div>
                  <div v-else class="p-4 bg-indigo-500/5 border border-indigo-500/10 rounded-2xl space-y-3">
                    <div class="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                       <FileText :size="14" />
                       Info Soal Terpilih
                    </div>
                    <div v-if="selectedQuizIndex === -1" class="text-[10px] text-slate-400 italic">Silakan pilih riwayat soal di atas</div>
                    <div v-else class="space-y-2">
                       <div class="flex justify-between items-center">
                         <span class="text-[10px] text-slate-500">Nama Ujian:</span>
                         <span class="text-[10px] font-bold text-slate-900 dark:text-white">{{ displayExamName }}</span>
                       </div>
                       <div class="flex justify-between items-center">
                         <span class="text-[10px] text-slate-500">Komposisi:</span>
                         <span class="text-[10px] font-bold text-slate-900 dark:text-white">{{ config.mcCount }} PG, {{ config.isianCount }} Isian</span>
                       </div>
                       <div class="flex justify-between items-center">
                         <span class="text-[10px] text-slate-500">Uraian:</span>
                         <span class="text-[10px] font-bold text-indigo-600">{{ config.showUraian ? 'AKTIF' : 'NON-AKTIF' }}</span>
                       </div>
                    </div>
                  </div>
                </div>

                <!-- Column 2: Numbers & Logic -->
                <div class="space-y-6">
                  <div v-if="activeTab === 'manual'" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div class="space-y-1">
                      <div class="flex justify-between items-center px-1">
                        <label class="text-[10px] text-slate-500 dark:text-gray-500 font-bold uppercase tracking-wider flex items-center">
                          PG
                          <InputInfo title="Pilihan Ganda" content="Banyaknya butir soal pilihan ganda yang akan muncul pada LJK." />
                        </label>
                        <span class="text-xs font-bold text-indigo-600 dark:text-indigo-400">{{ config.mcCount }}</span>
                      </div>
                      <input v-model.number="config.mcCount" type="range" min="0" max="40" step="5"
                        class="w-full h-1.5 bg-slate-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500" />
                    </div>
                    <div class="space-y-1">
                      <div class="flex justify-between items-center px-1">
                        <label class="text-[10px] text-slate-500 dark:text-gray-500 font-bold uppercase tracking-wider flex items-center">
                          Isian
                          <InputInfo title="Isian Singkat" content="Jumlah baris jawaban yang disediakan untuk soal tipe isian singkat." />
                        </label>
                        <span class="text-xs font-bold text-indigo-600 dark:text-indigo-400">{{ config.isianCount }}</span>
                      </div>
                      <input v-model.number="config.isianCount" type="range" min="0" max="10" step="5"
                        class="w-full h-1.5 bg-slate-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500" />
                    </div>
                  </div>

                  <div class="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-white/5">
                    <div v-if="activeTab === 'manual'" class="relative">
                      <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1 flex items-center">
                        Opsi
                        <InputInfo title="Opsi Jawaban" content="Pilih jumlah pilihan jawaban (A-C atau A-D) sesuai dengan tingkat kelas MI." />
                      </label>
                      <SearchableSelect 
                        v-model="config.optionsPerQuestion" 
                        :options="[
                          { value: 3, label: '3 Opsi' },
                          { value: 4, label: '4 Opsi' }
                        ]" 
                        placeholder="Opsi..."
                      />
                    </div>
                    <div v-else class="relative">
                      <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1 flex items-center">
                        Opsi PG
                      </label>
                      <div class="bg-slate-50 dark:bg-white/5 px-4 py-2 rounded-xl text-sm font-bold text-indigo-600">
                        {{ config.optionsPerQuestion }} Opsi
                      </div>
                    </div>

                    <div class="relative">
                      <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1 flex items-center">
                        Kertas
                        <InputInfo title="Ukuran Kertas" content="Pilih ukuran kertas yang akan digunakan untuk mencetak LJK (F4 atau A4)." />
                      </label>
                      <SearchableSelect 
                        v-model="config.paperSize" 
                        :options="[
                          { value: 'f4', label: 'F4' },
                          { value: 'a4', label: 'A4' }
                        ]" 
                        placeholder="Ukuran..."
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Sticky Button Mobile -->
      <div
        class="fixed bottom-0 left-0 right-0 p-4 bg-white/90 dark:bg-slate-900/90 opacity-95 border-t border-slate-200 dark:border-white/10 lg:static lg:bg-transparent lg:p-0 lg:border-none z-50 lg:hidden print:hidden">
        <div class="flex flex-col gap-2">
          <button @click="printAnswerSheet"
            class="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-600/20 active:scale-[0.98]">
            <Printer :size="18" />
            Cetak Lembar Jawaban
          </button>
          <button @click="resetConfig"
            class="w-full bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-gray-400 py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border border-slate-200 dark:border-white/5">
            <RotateCcw :size="14" />
            Reset Pengaturan
          </button>
        </div>
      </div>

      <!-- Desktop Button (Inside flow) -->
      <div class="hidden lg:block px-6 pb-6 mt-4">
        <div class="flex flex-col gap-3">
          <button @click="printAnswerSheet"
            class="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-lg shadow-indigo-600/20 active:scale-[0.98] text-base">
            <Printer :size="24" />
            <span>Cetak Lembar Jawaban</span>
          </button>
          <button @click="resetConfig"
            class="w-full bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-gray-400 py-3 rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 border border-slate-200 dark:border-white/5">
            <RotateCcw :size="18" />
            Reset Pengaturan
          </button>
        </div>
      </div>
    </div>

    <!-- Preview Canvas -->
    <div
      class="flex-1 w-full max-w-full flex flex-col bg-transparent lg:bg-black/5 dark:lg:bg-black/20 lg:rounded-3xl lg:mb-8 lg:mx-8 overflow-hidden print:bg-white print:p-0 print:overflow-visible print:m-0">
      
      <!-- Top Scrollbar Hook -->
      <div ref="topScroll" class="w-full overflow-x-auto print:hidden hidden lg:block custom-scrollbar-top" 
           @scroll="(e) => syncScroll(e.target, $refs.previewContent)">
        <div :style="{ width: config.paperSize === 'a4' ? '240mm' : '245mm' }" class="h-1"></div>
      </div>

      <div
        ref="previewContent"
        class="w-full h-full overflow-x-auto overflow-y-auto p-4 lg:p-8 flex flex-col items-center lg:block custom-scrollbar"
        @scroll="(e) => syncScroll(e.target, $refs.topScroll)">
        <div class="min-w-fit mx-auto shadow-2xl print:shadow-none">
          <div id="f4-canvas" :class="paperSizeClass"
            class="bg-white text-black p-[8mm] lg:p-[10mm] shadow-xl lg:shadow-2xl print:shadow-none mx-auto shrink-0">
            <!-- Header Madrasah -->
            <div class="border-b-[3px] border-black pb-3 mb-4 flex items-center gap-4">
              <!-- Madrasah Logo (Left) -->
              <div class="w-20 h-20 flex items-center justify-center bg-white ">
                <img :src="customKop.logo || '/logoMadrasah.webp'" alt="Logo Madrasah" class="max-w-full max-h-full object-contain" />
              </div>
              
              <div class="flex-1 text-center px-2">
                <h2 class="text-lg font-bold uppercase leading-tight">{{ customKop.name }}</h2>
                <p class="text-[9px] font-medium leading-tight mt-0.5">
                  NSM: {{ customKop.nsm }} | NPSN: {{ customKop.npsn }} | Akreditasi: {{ customKop.akreditasi }}
                </p>
                <p v-if="customKop.address" class="text-[8px] font-medium leading-tight opacity-80">{{ customKop.address }}</p>
                <div class="mt-1 text-base font-bold border-t-2 border-black pt-1 uppercase">
                  {{ displayExamName }}
                </div>
              </div>

              <!-- QR Code (Right) -->
              <div class="w-20 h-20 flex items-center justify-center bg-white ">
                <qrcode-vue :value="qrDataText" :size="72" level="M" render-as="svg" />
              </div>
            </div>

            <!-- Student Identity -->
            <div class="grid grid-cols-2 gap-x-10 gap-y-1 mb-4">
              <div class="space-y-0.5">
                <div class="flex items-center gap-2">
                  <span class="w-24 text-[11px] font-bold uppercase">Nama Siswa</span>
                  <span>:</span>
                  <div class="flex-1 border-b border-black h-4"></div>
                </div>
                <div class="flex items-center gap-2">
                  <span class="w-24 text-[11px] font-bold uppercase">No. Peserta</span>
                  <span>:</span>
                  <div class="flex-1 border-b border-black h-4"></div>
                </div>
                <div class="flex items-center gap-2">
                  <span class="w-24 text-[11px] font-bold uppercase">Mapel</span>
                  <span>:</span>
                  <div class="flex-1 border-b border-black h-4 text-[11px] font-bold px-1"></div>
                </div>
              </div>
              <div class="space-y-0.5">
                <div class="flex items-center gap-2">
                  <span class="w-24 text-[11px] font-bold uppercase">Kelas</span>
                  <span>:</span>
                  <div class="flex-1 border-b border-black h-4 text-[11px] font-bold px-1"></div>
                </div>
                <div class="flex items-center gap-2">
                  <span class="w-24 text-[11px] font-bold uppercase">Hari / Tanggal</span>
                  <span>:</span>
                  <div class="flex-1 border-b border-black h-4"></div>
                </div>
                <div class="flex items-center gap-2">
                  <span class="w-24 text-[11px] font-bold uppercase">Tanda Tangan</span>
                  <span>:</span>
                  <div class="flex-1 border-b border-black h-4"></div>
                </div>
              </div>
            </div>

            <div v-if="config.mcCount > 0" class="mb-4">
              <div class="border-y-2 border-black py-1 mb-3">
                <div class="flex justify-between items-center">
                  <h3 class="text-[11px] font-bold uppercase italic">I. Pilihan Ganda</h3>
                  <div class="flex items-center gap-3">
                    <span class="text-[9px] font-medium italic">*(Hitamkan/Silang pada kotak jawaban yang dianggap
                      benar) (Jangan di coblos ya!)</span>
                    <div class="flex items-center gap-2">
                      <span class="text-[8px] font-medium">Contoh:</span>
                      <div class="flex gap-1">
                        <div class="w-4 h-4 border border-black flex items-center justify-center">
                          <svg class="w-3 h-3" viewBox="0 0 12 12">
                            <line x1="2" y1="2" x2="10" y2="10" stroke="black" stroke-width="1.5" />
                            <line x1="10" y1="2" x2="2" y2="10" stroke="black" stroke-width="1.5" />
                          </svg>
                        </div>
                        <span class="text-[8px] self-center">atau</span>
                        <div class="w-4 h-4 border border-black bg-black"></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="grid grid-cols-4 gap-x-4 gap-y-3">
                <div v-for="(group, groupIdx) in mcLayout" :key="groupIdx" class="border border-black p-1">
                  <div v-for="n in group" :key="n" class="flex items-center gap-1 py-0.5">
                    <span class="w-5 text-[10px] font-bold text-right">{{ n }}.</span>
                    <div class="flex gap-1.5">
                      <div v-for="opt in options.slice(0, config.optionsPerQuestion)" :key="opt"
                        class="w-5 h-5 border border-black flex items-center justify-center text-[11px] font-bold hover:bg-gray-100 transition-colors">
                        {{ opt }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Isian -->
            <div v-if="config.isianCount > 0" class="mb-4">
              <div class="border-y-2 border-black py-1 mb-3 flex justify-between items-center">
                <h3 class="text-[11px] font-bold uppercase italic">II. Isian Singkat</h3>
                <span class="text-[9px] font-medium italic">*(Jawablah dengan singkat dan tepat pada baris yang
                  tersedia)</span>
              </div>
              <div class="space-y-1">
                <div v-for="n in config.isianCount" :key="n" class="flex items-start gap-2">
                  <div class="text-[11px] font-bold min-w-[20px] h-6 flex items-center">{{ n }}.</div>
                  <div class="flex-1">
                    <div class="w-full border-b border-black h-6"></div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Uraian -->
            <div v-if="config.showUraian" class="flex-1 flex flex-col mt-4 min-h-0">
              <div class="border-y-2 border-black py-1 mb-3 flex justify-between items-center shrink-0">
                <h3 class="text-[11px] font-bold uppercase italic">III. Uraian</h3>
                <span class="text-[9px] font-medium italic">*(Jawablah dengan jelas dan rinci pada baris yang tersedia)</span>
              </div>
              <!-- Fill remaining space with lines -->
              <div class="flex-1 border-t border-black bg-[linear-gradient(transparent_calc(28px-1px),#000_28px)] bg-[size:100%_28px]">
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <!-- Modal Konfigurasi Kop -->
    <Transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div v-if="showKopModal" class="fixed inset-0 z-[100] flex items-center justify-center p-4 lg:p-6 bg-slate-900/60 opacity-95 print:hidden">
        <div class="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col max-h-[90vh]">
          <!-- Modal Header -->
          <div class="px-6 py-4 border-b border-slate-100 dark:border-white/5 flex justify-between items-center">
            <div class="flex items-center gap-3">
              <div class="p-2 bg-indigo-500/10 rounded-lg text-indigo-500">
                <Settings :size="20" />
              </div>
              <div>
                <h3 class="font-bold text-slate-900 dark:text-white">Pengaturan Kop Surat</h3>
                <p class="text-[10px] text-slate-500 dark:text-gray-500 uppercase tracking-wider font-semibold">Kustomisasi Identitas Madrasah</p>
              </div>
            </div>
            <button @click="showKopModal = false" class="p-2 hover:bg-slate-100 dark:hover:bg-white/5 rounded-full text-slate-400 transition-colors">
              <X :size="20" />
            </button>
          </div>

          <!-- Modal Body -->
          <div class="p-6 overflow-y-auto custom-scrollbar space-y-6">
            <!-- Logo Upload -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div class="flex flex-col items-center gap-3">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest self-start">Logo Madrasah</label>
                <div class="relative group">
                  <div class="w-32 h-32 rounded-2xl border-2 border-dashed border-slate-200 dark:border-white/10 flex items-center justify-center overflow-hidden bg-slate-50 dark:bg-white/5 group-hover:border-indigo-500 transition-colors">
                    <img v-if="customKop.logo" :src="customKop.logo" class="w-28 h-28 object-contain" />
                    <div v-else class="flex flex-col items-center gap-2 text-slate-400">
                      <School :size="40" stroke-width="1.5" />
                      <span class="text-[10px] font-medium">No Logo</span>
                    </div>
                  </div>
                  <label class="absolute inset-0 cursor-pointer opacity-0 ring-0 h-full w-full">
                    <input type="file" @change="handleLogoUpload" accept="image/*" class="hidden" />
                  </label>
                  <div v-if="customKop.logo" @click="resetKopLogo" class="absolute -top-2 -right-2 p-1.5 bg-red-500 text-white rounded-full shadow-lg cursor-pointer hover:bg-red-600 transition-colors">
                    <X :size="12" />
                  </div>
                </div>
                <label class="cursor-pointer bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 px-4 py-1.5 rounded-full text-[10px] font-bold flex items-center gap-2 transition-all">
                  <Upload :size="12" />
                  Ganti Logo
                  <input type="file" @change="handleLogoUpload" accept="image/*" class="hidden" />
                </label>
              </div>

              <div class="md:col-span-2 space-y-4">
                <div class="space-y-1.5">
                  <label class="text-xs font-bold text-slate-500 dark:text-gray-400 ml-1 uppercase tracking-widest">Nama Madrasah</label>
                  <input v-model="customKop.name" type="text" placeholder="Masukkan nama madrasah..."
                    class="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
                </div>
                <div class="grid grid-cols-2 gap-4">
                  <div class="space-y-1.5">
                    <label class="text-xs font-bold text-slate-500 dark:text-gray-400 ml-1 uppercase tracking-widest">NSM</label>
                    <input v-model="customKop.nsm" type="text" placeholder="Nomor NSM..."
                      class="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
                  </div>
                  <div class="space-y-1.5">
                    <label class="text-xs font-bold text-slate-500 dark:text-gray-400 ml-1 uppercase tracking-widest">NPSN</label>
                    <input v-model="customKop.npsn" type="text" placeholder="Nomor NPSN..."
                      class="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
                  </div>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div class="space-y-1.5">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 ml-1 uppercase tracking-widest">Akreditasi</label>
                <SearchableSelect 
                  v-model="customKop.akreditasi" 
                  :options="[
                    { value: 'A', label: 'Terakreditasi A' },
                    { value: 'B', label: 'Terakreditasi B' },
                    { value: 'C', label: 'Terakreditasi C' },
                    { value: 'Belum', label: 'Belum Akreditasi' }
                  ]" 
                  placeholder="Pilih Akreditasi..."
                />
              </div>
              <div class="space-y-1.5">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 ml-1 uppercase tracking-widest">Alamat (Opsional)</label>
                <input v-model="customKop.address" type="text" placeholder="Masukkan alamat lengkap..."
                  class="w-full bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
              </div>
            </div>

            <!-- Preview Card -->
            <div class="p-4 bg-slate-50 dark:bg-white/5 rounded-2xl border border-slate-200 dark:border-white/10">
              <div class="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-3">Live Preview Header</div>
              <div class="bg-white p-4 border border-slate-300 rounded shadow-sm scale-[0.85] origin-top">
                <div class="border-b-2 border-black pb-2 mb-2 flex items-center gap-3">
                  <div class="w-12 h-12 flex items-center justify-center bg-gray-50 overflow-hidden">
                    <img :src="customKop.logo || '/logoMadrasah.webp'" class="max-w-full max-h-full object-contain" />
                  </div>
                  <div class="flex-1 text-center">
                    <h2 class="text-xs font-bold uppercase leading-tight text-black">{{ customKop.name }}</h2>
                    <p class="text-[6px] font-medium leading-tight mt-0.5 text-black">
                      NSM: {{ customKop.nsm }} | NPSN: {{ customKop.npsn }} | Akreditasi: {{ customKop.akreditasi }}
                    </p>
                    <p v-if="customKop.address" class="text-[5px] font-medium leading-tight text-black">{{ customKop.address }}</p>
                  </div>
                  <div class="w-12 h-12 flex items-center justify-center">
                     <div class="w-10 h-10 border border-black/20 flex items-center justify-center text-[5px] text-gray-300 italic">QR CODE</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Modal Footer -->
          <div class="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-white/5 flex flex-wrap gap-3">
            <button @click="resetKopToDefault" class="px-4 py-2.5 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all border border-transparent hover:border-red-200">
              Reset ke Default
            </button>
            <div class="flex-1 flex gap-3 min-w-[240px]">
              <button @click="showKopModal = false" class="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-all">
                Batal
              </button>
              <button @click="saveKopConfig" class="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-2">
                <Save :size="18" />
                Simpan Perubahan
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.f4-page {
  /* F4 size: 215.9mm x 330mm */
  width: 215.9mm;
  min-height: 330mm;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  page: f4;
}

.a4-page {
  /* A4 size: 210mm x 297mm */
  width: 210mm;
  min-height: 297mm;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  page: a4;
}

/* Adjust layout for A4 - smaller spacing */
.a4-page .border-b-\[3px\] {
  padding-bottom: 8px !important;
  margin-bottom: 12px !important;
}

.a4-page .mb-4 {
  margin-bottom: 12px !important;
}

.a4-page .gap-y-3 {
  row-gap: 8px !important;
}

.a4-page .space-y-2>*+* {
  margin-top: 6px !important;
}

.a4-page .h-7 {
  height: 24px !important;
}

.a4-page .h-6 {
  height: 20px !important;
}

/* Fix z-index and overflow for dropdowns */
.glass {
  position: relative;
  z-index: 20;
}

:deep(.relative.w-full) {
  z-index: 30;
}

/* Ensure parents of dropdowns have higher z-index when focused */
.space-y-4 > div:focus-within {
  z-index: 50 !important;
  position: relative;
}


/* Fix dropdown options color in dark mode */
select option {
  background-color: rgb(15 23 42);
  color: white;
}

@media (prefers-color-scheme: light) {
  select option {
    background-color: rgb(226 232 240);
    color: rgb(15 23 42);
  }
}

@media screen and (max-width: 768px) {

  /* Ensure canvas container allows scrolling */
  .custom-scrollbar {
    -webkit-overflow-scrolling: touch;
  }

  .custom-scrollbar-top {
    height: 8px;
    background: rgba(0, 0, 0, 0.05);
  }

  .dark .custom-scrollbar-top {
    background: rgba(255, 255, 255, 0.05);
  }

  .custom-scrollbar-top::-webkit-scrollbar {
    height: 6px;
  }

  .custom-scrollbar-top::-webkit-scrollbar-track {
    background: transparent;
  }

  .custom-scrollbar-top::-webkit-scrollbar-thumb {
    background: rgba(99, 102, 241, 0.3);
    border-radius: 10px;
  }

  .custom-scrollbar-top::-webkit-scrollbar-thumb:hover {
    background: rgba(99, 102, 241, 0.5);
  }
}


@media print {
  @page {
    margin: 0;
  }

  /* Use named pages to handle different sizes */
  @page f4 {
    size: 215.9mm 330mm;
  }

  @page a4 {
    size: A4;
  }

  /* Reset body and html */
  html,
  body {
    margin: 0 !important;
    padding: 0 !important;
    overflow: hidden !important;
    background: white !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* Hide absolutely everything first */
  body>* {
    display: none !important;
  }

  /* Show only the parent container of f4-canvas */
  body>div {
    display: block !important;
  }

  /* Hide all children except the preview canvas container */
  body>div>* {
    display: none !important;
  }

  /* Show only the flex container that holds the canvas */
  .flex.flex-col.lg\:flex-row {
    display: flex !important;
  }

  /* Hide the controls panel */
  .flex.flex-col.lg\:flex-row>.w-full.lg\:w-96 {
    display: none !important;
  }

  /* Show only the preview canvas container */
  .flex.flex-col.lg\:flex-row>.flex-1 {
    display: block !important;
    background: white !important;
    padding: 0 !important;
    margin: 0 !important;
    border-radius: 0 !important;
  }

  /* Position the canvas at the top-left of the page */
  #f4-canvas {
    position: absolute !important;
    left: 0 !important;
    top: 0 !important;
    margin: 0 !important;
    padding: 8mm !important;
    box-shadow: none !important;
    border: none !important;
    transform: none !important;
    background: white !important;
    display: flex !important;
  }

  /* F4 specific print dimensions */
  #f4-canvas.f4-page {
    width: 215.9mm !important;
    height: 330mm !important;
  }

  /* A4 specific print dimensions */
  #f4-canvas.a4-page {
    width: 210mm !important;
    height: 297mm !important;
    padding: 6mm !important;
  }
}

/* Custom range slider styling */
input[type="range"]::-webkit-slider-thumb {
  appearance: none;
  width: 16px;
  height: 16px;
  background: #6366f1;
  border-radius: 50%;
  cursor: pointer;
  transition: all 0.2s ease-in-out;
}

input[type="range"]::-webkit-slider-thumb:hover {
  transform: scale(1.2);
  box-shadow: 0 0 10px rgba(99, 102, 241, 0.5);
}
</style>