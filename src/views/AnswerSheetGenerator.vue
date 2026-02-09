<script setup>
import { ref, computed } from 'vue'
import { Printer, Download, Save, School, User, ListChecks, FileText, ChevronLeft, ChevronRight } from 'lucide-vue-next'

const madrasahInfo = ref({
  name: 'MADRASAH IBTIDAIYAH NEGERI 1',
  address: 'Jl. Pendidikan No. 123, Kota Pendidikan',
  examName: 'PENILAIAN AKHIR SEMESTER (PAS)',
  semester: 'GANJIL',
  academicYear: '2023/2024',
  subject: 'Teknologi Informasi dan Komunikasi'
})

const config = ref({
  mcCount: 40,
  essayCount: 5,
  optionsPerQuestion: 4, // A, B, C, D
})

const options = ['A', 'B', 'C', 'D', 'E']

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
  const cols = 4 // Fixed to 4 columns as requested
  const perCol = Math.ceil(count / cols)
  
  const columns = []
  for (let i = 0; i < cols; i++) {
    const start = i * perCol
    const end = Math.min(start + perCol, count)
    const questions = []
    for (let j = start; j < end; j++) {
      questions.push(j + 1)
    }
    columns.push(questions)
  }
  return columns
})

</script>

<template>
  <div class="flex flex-col lg:flex-row gap-8 min-h-screen pb-12 print:p-0 print:m-0">
    <!-- Controls Panel -->
    <div class="w-full lg:w-96 space-y-6 print:hidden">
      <div class="mb-4">
        <h1 class="text-3xl font-bold text-slate-900 dark:text-white mb-2">Lembar Jawaban</h1>
        <p class="text-slate-500 dark:text-gray-400 text-sm">Generate lembar jawaban otomatis ukuran F4.</p>
      </div>

      <!-- Madrasah Identity -->
      <div class="glass p-6 rounded-3xl border border-slate-300 dark:border-white/10 space-y-4">
        <div class="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-xs uppercase tracking-widest mb-2">
          <School :size="16" />
          Identitas Madrasah
        </div>
        
        <div class="space-y-3">
          <div>
            <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1">Nama Madrasah</label>
            <input v-model="madrasahInfo.name" type="text" class="w-full bg-slate-200 dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
          </div>
          <div>
            <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1">Alamat/Instansi</label>
            <input v-model="madrasahInfo.address" type="text" class="w-full bg-slate-200 dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
          </div>
          <div>
            <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1">Nama Ujian</label>
            <input v-model="madrasahInfo.examName" type="text" class="w-full bg-slate-200 dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1">Mata Pelajaran</label>
              <input v-model="madrasahInfo.subject" type="text" class="w-full bg-slate-200 dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
            </div>
            <div>
              <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1">Tahun Ajaran</label>
              <input v-model="madrasahInfo.academicYear" type="text" class="w-full bg-slate-200 dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
            </div>
          </div>
        </div>
      </div>

      <!-- Configuration -->
      <div class="glass p-6 rounded-3xl border border-slate-300 dark:border-white/10 space-y-4">
        <div class="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-xs uppercase tracking-widest mb-2">
          <ListChecks :size="16" />
          Konfigurasi Soal
        </div>

        <div class="space-y-4">
          <div>
            <div class="flex justify-between items-center mb-1">
              <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1">Jumlah Pilihan Ganda</label>
              <span class="text-xs font-bold text-indigo-600 dark:text-indigo-400">{{ config.mcCount }}</span>
            </div>
            <input v-model.number="config.mcCount" type="range" min="0" max="40" step="1" class="w-full h-1.5 bg-slate-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500" />
          </div>

          <div>
            <div class="flex justify-between items-center mb-1">
              <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1">Jumlah Essay</label>
              <span class="text-xs font-bold text-indigo-600 dark:text-indigo-400">{{ config.essayCount }}</span>
            </div>
            <input v-model.number="config.essayCount" type="range" min="0" max="10" step="1" class="w-full h-1.5 bg-slate-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500" />
          </div>

          <div>
            <label class="text-xs text-slate-500 dark:text-gray-500 font-medium ml-1">Opsi Jawaban</label>
            <select v-model="config.optionsPerQuestion" class="w-full bg-slate-200 dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50">
              <option :value="3">A, B, C (3 Opsi)</option>
              <option :value="4">A, B, C, D (4 Opsi)</option>
              <option :value="5">A, B, C, D, E (5 Opsi)</option>
            </select>
          </div>
        </div>
      </div>

      <button 
        @click="printAnswerSheet"
        class="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-600/20 active:scale-[0.98]"
      >
        <Printer :size="20" />
        Cetak Lembar Jawaban
      </button>
    </div>

    <!-- Preview Canvas -->
    <div class="flex-1 flex justify-center bg-black/20 rounded-3xl p-4 lg:p-8 overflow-auto print:bg-white print:p-0 print:overflow-visible">
      <div id="f4-canvas" class="f4-page bg-white text-black p-[10mm] shadow-2xl origin-top print:shadow-none">
        <!-- Header Madrasah -->
        <div class="border-b-[3px] border-black pb-3 mb-4 flex items-center gap-4">
          <div class="w-20 h-20 border-2 border-black flex items-center justify-center text-[10px] text-black text-center uppercase font-bold">
            Logo<br>Madrasah
          </div>
          <div class="flex-1 text-center">
            <h2 class="text-lg font-bold uppercase leading-tight">{{ madrasahInfo.name }}</h2>
            <p class="text-[10px] font-medium leading-tight">{{ madrasahInfo.address }}</p>
            <div class="mt-1 text-base font-bold border-t-2 border-black pt-1 uppercase">
              {{ madrasahInfo.examName }}
            </div>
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
              <span class="w-24 text-[11px] font-bold uppercase">Mata Pelajaran</span>
              <span>:</span>
              <span class="text-[11px] font-bold uppercase">{{ madrasahInfo.subject }}</span>
            </div>
          </div>
          <div class="space-y-0.5">
            <div class="flex items-center gap-2">
              <span class="w-24 text-[11px] font-bold uppercase">Kelas</span>
              <span>:</span>
              <div class="flex-1 border-b border-black h-4"></div>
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
          <div class="border-y-2 border-black py-1 mb-3 flex justify-between items-center">
            <h3 class="text-[11px] font-bold uppercase italic">I. Pilihan Ganda</h3>
            <span class="text-[9px] font-medium italic">*(Hitamkan dengan pensil pada huruf jawaban yang dianggap benar)</span>
          </div>
          
          <div class="flex justify-between gap-4">
            <div v-for="(col, colIdx) in mcLayout" :key="colIdx" class="flex-1 max-w-fit space-y-0.5">
              <div v-for="n in col" :key="n" class="flex items-center gap-1 py-0.5 border-b border-gray-100">
                <span class="w-4 text-[10px] font-bold text-right">{{ n }}.</span>
                <div class="flex gap-1">
                  <div v-for="opt in options.slice(0, config.optionsPerQuestion)" :key="opt" 
                    class="w-5 h-5 border border-black rounded-full flex items-center justify-center text-[9px] font-bold hover:bg-gray-100 transition-colors"
                  >
                    {{ opt }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Essay -->
        <div v-if="config.essayCount > 0">
          <div class="border-y-2 border-black py-1 mb-3 flex justify-between items-center">
            <h3 class="text-[11px] font-bold uppercase italic">II. Essay / Uraian</h3>
            <span class="text-[9px] font-medium italic">*(Jawablah dengan singkat, tepat, dan jelas pada baris yang tersedia)</span>
          </div>
          <div class="space-y-2">
            <div v-for="n in config.essayCount" :key="n" class="flex items-start gap-2">
              <div class="text-[11px] font-bold min-w-[20px] h-7 flex items-end pb-1.5">{{ n }}.</div>
              <div class="flex-1">
                <div class="w-full border-b border-black h-7"></div>
                <div class="w-full border-b border-black h-7"></div>
                <div class="w-full border-b border-black h-7"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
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
}

@media screen and (max-width: 1024px) {
  .f4-page {
    transform: scale(0.6);
    margin-top: -150px;
  }
}

@media screen and (max-width: 768px) {
  .f4-page {
    transform: scale(0.4);
    margin-top: -250px;
  }
}

@media print {
  @page {
    size: 215.9mm 330mm;
    margin: 0;
  }
  
  /* Hide everything except the canvas */
  body {
    background: white !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* Hide background decorative elements from App.vue */
  div[class*="fixed top-[-10%]"],
  div[class*="fixed bottom-[-10%]"],
  aside,
  button,
  .print\:hidden {
    display: none !important;
  }

  main {
    margin: 0 !important;
    padding: 0 !important;
    margin-left: 0 !important;
    width: 100% !important;
  }

  .f4-page {
    position: relative !important;
    width: 215.9mm !important;
    height: 330mm !important;
    margin: 0 !important;
    padding: 8mm !important;
    box-shadow: none !important;
    border: none !important;
    transform: none !important;
    visibility: visible !important;
    display: flex !important;
  }

  #f4-canvas * {
    visibility: visible !important;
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
