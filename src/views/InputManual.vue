<script setup>
import { ref, computed, onMounted } from 'vue'
import { Plus, Trash2, Download, RotateCcw, PenLine, Save, FilePlus, History, Info } from 'lucide-vue-next'
import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import { saveAs } from 'file-saver'
import SearchableSelect from '../components/SearchableSelect.vue'
import InputInfo from '../components/InputInfo.vue'
import { useCommonData } from '../composables/useCommonData'

const { curricula, subjects, grades, examTypes, getAcademicYear } = useCommonData()

const config = ref({
  curriculum: '',
  examName: '',
  examNameCustom: '',
  subject: '',
  grade: ''
})

const questions = ref([])

const activeTab = ref('baru') // 'baru' or 'riwayat'
const quizHistory = ref([])
const selectedHistoryIndex = ref(-1)
const currentHistoryId = ref(null)

onMounted(() => {
  const history = JSON.parse(localStorage.getItem('quiz_history') || '[]')
  quizHistory.value = history
})

const selectHistory = (index) => {
  selectedHistoryIndex.value = index
  const history = quizHistory.value[index]
  if (history) {
    config.value = {
      curriculum: history.curriculum || '',
      examName: history.examName || '',
      examNameCustom: history.examNameCustom || '',
      subject: history.subject || '',
      grade: history.grade || ''
    }
    currentHistoryId.value = history.id
    
    if (history.results && Array.isArray(history.results)) {
      questions.value = history.results.map((q, i) => {
        let type = q.tipe || '';
        if (!type && q.pilihan) type = 'pilgan';
        if (!type && q.jawaban_singkat) type = 'isian';
        if (!type && q.jawaban_referensi) type = 'uraian';
        
        return {
          id: Date.now() + i, 
          tipe: type,
          pertanyaan: q.pertanyaan || '',
          pilihan: Array.isArray(q.pilihan) ? [...q.pilihan] : ['', '', '', ''],
          kunci: q.kunci || 'a',
          jawaban_singkat: q.jawaban_singkat || '',
          jawaban_referensi: q.jawaban_referensi || ''
        }
      })
    } else {
      questions.value = []
    }
  }
}

const addQuestion = (type) => {
  if (type === 'pilgan') {
    questions.value.push({
      id: Date.now(),
      tipe: 'pilgan',
      pertanyaan: '',
      pilihan: ['', '', '', ''],
      kunci: 'a'
    })
  } else if (type === 'isian') {
    questions.value.push({
      id: Date.now(),
      tipe: 'isian',
      pertanyaan: '',
      jawaban_singkat: ''
    })
  } else if (type === 'uraian') {
    questions.value.push({
      id: Date.now(),
      tipe: 'uraian',
      pertanyaan: '',
      jawaban_referensi: ''
    })
  }
}

const removeQuestion = (index) => {
  questions.value.splice(index, 1)
}

const resetForm = () => {
  if (confirm('Apakah Anda yakin ingin mereset semua form dan soal?')) {
    config.value = {
      curriculum: '',
      examName: '',
      examNameCustom: '',
      subject: '',
      grade: ''
    }
    questions.value = []
    currentHistoryId.value = null
    selectedHistoryIndex.value = -1
  }
}

const displayExamName = computed(() => {
  const name = config.value.examName
  const custom = config.value.examNameCustom
  if (name === 'Input Manual') {
    return custom || 'Input Manual'
  }
  return name || ''
})

const isFormValid = computed(() => {
  return config.value.curriculum && config.value.examName && config.value.subject && config.value.grade && questions.value.length > 0;
})

const getLetter = (index) => String.fromCharCode(97 + index)

const downloadAsDocx = async () => {
  if (!isFormValid.value) return

  try {
    let templateName = '/template1.docx'
    const examNameLower = config.value.examName.toLowerCase()
    const customExamNameLower = config.value.examNameCustom.toLowerCase()
    
    if (examNameLower === 'ujian madrasah' || examNameLower === 'ujian amadrasah' || 
       (config.value.examName === 'Input Manual' && (customExamNameLower === 'ujian madrasah' || customExamNameLower === 'ujian amadrasah'))) {
      templateName = '/template-um.docx'
    }

    const response = await fetch(templateName)
    if (!response.ok) {
        throw new Error(`Template file "public${templateName}" tidak ditemukan. Harap pastikan file tersebut sudah ada di folder public.`)
    }
    const content = await response.arrayBuffer()

    const zip = new PizZip(content)
    
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
    })

    // Beri penomoran masing-masing tipe soal secara berurutan
    let noPilgan = 1;
    let noIsian = 1;
    let noUraian = 1;

    // Filter per jenis
    const listPilgan = questions.value.filter(q => q.tipe === 'pilgan')
    const listIsian = questions.value.filter(q => q.tipe === 'isian')
    const listUraian = questions.value.filter(q => q.tipe === 'uraian')

    // Gabungkan dengan urutan: Pilgan, Isian, Uraian
    const sortedQuestions = [...listPilgan, ...listIsian, ...listUraian].map(q => {
      let no = 1;
      if (q.tipe === 'pilgan') no = noPilgan++;
      if (q.tipe === 'isian') no = noIsian++;
      if (q.tipe === 'uraian') no = noUraian++;
      return { ...q, no };
    });

    const mappedResults = sortedQuestions.map(q => ({
      ...q,
      kunci: q.tipe === 'pilgan' ? q.kunci : (q.jawaban_singkat || q.jawaban_referensi || ''),
      options: q.pilihan ? q.pilihan.map((opt, idx) => ({
        huruf: String.fromCharCode(97 + idx),
        teks: opt
      })) : [],
      is_mcq: q.tipe === 'pilgan',
      is_isian: q.tipe === 'isian',
      is_essay: q.tipe === 'uraian'
    }))

    const totalQuestions = questions.value.length

    const data = {
      type: displayExamName.value,
      thn_ajaran: getAcademicYear(),
      subject: config.value.subject,
      grade: config.value.grade,
      curriculum: config.value.curriculum,
      total_questions: totalQuestions,
      pg_count: mappedResults.filter(q => q.is_mcq).length,
      isian_count: mappedResults.filter(q => q.is_isian).length,
      uraian_count: mappedResults.filter(q => q.is_essay).length,
      results: mappedResults,
      soal_pilgan: mappedResults.filter(q => q.is_mcq),
      soal_isian: mappedResults.filter(q => q.is_isian),
      soal_uraian: mappedResults.filter(q => q.is_essay),
      has_pilgan: mappedResults.some(q => q.is_mcq),
      has_isian: mappedResults.some(q => q.is_isian),
      has_uraian: mappedResults.some(q => q.is_essay),
    }

    doc.render(data)

    const out = doc.getZip().generate({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    })
    
    saveAs(out, `Soal_Manual_${config.value.subject}_Kelas_${config.value.grade}.docx`)
  } catch (error) {
    console.error(error)
    alert('Gagal mendownload DOCX: ' + error.message)
  }
}

const saveData = () => {
  if (!isFormValid.value) return;

  try {
    const history = JSON.parse(localStorage.getItem('quiz_history') || '[]')
    
    // Beri penomoran masing-masing tipe soal secara berurutan
    let noPilgan = 1;
    let noIsian = 1;
    let noUraian = 1;

    const sortedForSave = questions.value.map(q => {
      let no = 1;
      if (q.tipe === 'pilgan') no = noPilgan++;
      if (q.tipe === 'isian') no = noIsian++;
      if (q.tipe === 'uraian') no = noUraian++;
      return { ...q, no };
    });

    const pilganCount = questions.value.filter(q => q.tipe === 'pilgan').length
    const isianCount = questions.value.filter(q => q.tipe === 'isian').length
    const uraianCount = questions.value.filter(q => q.tipe === 'uraian').length

    let entry = {
      date: new Date().toISOString(),
      subject: config.value.subject,
      grade: config.value.grade,
      curriculum: config.value.curriculum,
      examName: config.value.examName,
      examNameCustom: config.value.examNameCustom,
      topics: [],
      pilganCount: pilganCount,
      pilganOptions: 4,
      isianCount: isianCount,
      uraianCount: uraianCount,
      model: 'manual',
      results: sortedForSave,
      count: questions.value.length
    }

    if (currentHistoryId.value) {
      // Update
      const indexToUpdate = history.findIndex(h => h.id === currentHistoryId.value)
      if (indexToUpdate !== -1) {
        history[indexToUpdate] = { ...history[indexToUpdate], ...entry }
      } else {
        entry.id = Date.now()
        currentHistoryId.value = entry.id
        history.unshift(entry)
      }
    } else {
      // New
      entry.id = Date.now()
      currentHistoryId.value = entry.id
      history.unshift(entry)
    }

    // Keep last 15 elements
    const updatedHistory = history.slice(0, 15)
    localStorage.setItem('quiz_history', JSON.stringify(updatedHistory))
    quizHistory.value = updatedHistory
    
    alert('Soal berhasil disimpan ke riwayat!')
  } catch (e) {
    console.error('Failed to save manual questions:', e)
    alert('Gagal menyimpan soal.')
  }
}

// Function to paste multiple lines of text into the respective inputs
const handlePastePilgan = (e, questionIndex) => {
  const pasteData = (e.clipboardData || window.clipboardData).getData('text');
  const lines = pasteData.split(/\r?\n/).map(l => l.trim()).filter(l => l !== '');
  // Apabila yang dicopy berisi beberapa baris, coba assign ke pilihan A-D
  if (lines.length >= 4) {
    e.preventDefault(); // Mencegah paste biasa yang hanya masuk ke satu input
    const q = questions.value[questionIndex];
    // Ambil maksimal sejumlah option yang ada
    for (let i = 0; i < q.pilihan.length && i < lines.length; i++) {
        // Membersihkan label seperti "a.", "b)", "A-", dll jika terbawa
        q.pilihan[i] = lines[i].replace(/^[a-z0-9][\.\)\-\s]+\s*/i, '');
    }
  }
}
</script>

<template>
  <div class="space-y-8 animate-in fade-in duration-500 pb-20">
    <!-- Notice Banner -->
    <div class="bg-amber-500/10 border border-amber-500/20 rounded-3xl p-4 flex items-center gap-4">
      <div class="p-2 bg-amber-500 text-white rounded-xl shadow-lg shadow-amber-500/20">
        <Info :size="20" />
      </div>
      <div>
        <h3 class="text-sm font-bold text-amber-800 dark:text-amber-400">Pemberitahuan</h3>
        <p class="text-xs text-amber-700/80 dark:text-amber-400/80 font-medium">Menu masih dalam pengembangan atau uji coba.</p>
      </div>
    </div>

    <div class="flex flex-col gap-8">
      <!-- Config Panel -->
      <div class="w-full space-y-6">
        <div class="glass p-6 rounded-3xl border border-slate-300 dark:border-white/10 space-y-6">
          <div class="flex items-center gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
            <div class="p-3 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl">
              <PenLine :size="24" />
            </div>
            <div>
              <h2 class="text-lg font-bold text-slate-800 dark:text-white mb-1">Input Manual Soal</h2>
              <p class="text-sm text-slate-500 dark:text-gray-400">Buat soal tanpa bantuan AI, output docx.</p>
            </div>
          </div>

          <!-- Tab Switcher -->
          <div class="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-white/10">
            <button 
              @click="activeTab = 'baru'"
              :class="activeTab === 'baru' ? 'bg-white dark:bg-white/10 shadow-sm text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-gray-400 hover:text-slate-700 dark:hover:text-gray-200'"
              class="flex-1 py-2 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-2"
            >
              <FilePlus :size="14" />
              Mulai Baru
            </button>
            <button 
              @click="activeTab = 'riwayat'"
              :class="activeTab === 'riwayat' ? 'bg-white dark:bg-white/10 shadow-sm text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-gray-400 hover:text-slate-700 dark:hover:text-gray-200'"
              class="flex-1 py-2 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-2"
            >
              <History :size="14" />
              Ambil Dari Riwayat
            </button>
          </div>

          <div v-if="activeTab === 'riwayat'" class="space-y-4">
            <div class="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-[10px] uppercase tracking-widest px-1">
              <History :size="14" />
              Pilih Riwayat Soal (Mengedit akan mengubah data sebelumnya)
            </div>
            
            <div v-if="quizHistory.length === 0" class="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-3">
              <Info :size="16" class="text-amber-500 shrink-0 mt-0.5" />
              <p class="text-xs text-amber-600 dark:text-amber-400 leading-relaxed font-medium">Belum ada riwayat pembuatan soal. Silakan mulai buat soal baru.</p>
            </div>
            
            <div v-else class="space-y-2 max-h-[220px] overflow-y-auto pr-2 custom-scrollbar">
              <button 
                v-for="(history, index) in quizHistory" 
                :key="history.id"
                @click="selectHistory(index)"
                :class="selectedHistoryIndex === index ? 'border-indigo-500 bg-indigo-500/5 ring-1 ring-indigo-500' : 'border-slate-300 dark:border-white/10 hover:border-indigo-500/50 hover:bg-slate-100 dark:hover:bg-white/5'"
                class="w-full text-left p-4 rounded-xl border transition-all"
              >
                <div class="flex justify-between items-start mb-2">
                  <span class="text-sm font-bold text-slate-900 dark:text-white">{{ history.subject }}</span>
                  <span class="text-[10px] text-slate-400 dark:text-gray-500 font-medium">{{ new Date(history.date).toLocaleDateString('id-ID') }}</span>
                </div>
                <div class="flex flex-wrap gap-2">
                  <span class="text-[10px] px-1.5 py-0.5 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-md font-bold uppercase">{{ history.curriculum }}</span>
                  <span class="text-[10px] px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-gray-400 rounded-md font-bold">Kelas {{ history.grade }}</span>
                  <span class="text-[10px] px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-gray-400 rounded-md font-bold">{{ history.count }} soal</span>
                </div>
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
            <div class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                Kurikulum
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
              </label>
              <SearchableSelect 
                v-model="config.subject" 
                :options="subjects" 
                placeholder="Cari atau pilih mata pelajaran..."
              />
            </div>

            <div class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                Kelas (MI)
              </label>
              <SearchableSelect 
                v-model="config.grade" 
                :options="grades" 
                placeholder="Pilih kelas..."
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Content Area -->
      <div class="w-full space-y-6">
        <div class="space-y-6">
          <!-- Question List -->
          <div v-for="(q, index) in questions" :key="q.id" class="p-6 glass rounded-2xl border border-slate-300 dark:border-white/10 relative">
            
            <div class="flex justify-between items-start mb-4 gap-4">
              <div class="flex items-center gap-3">
                <span class="flex items-center justify-center w-8 h-8 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold">
                  {{ index + 1 }}
                </span>
                <span class="px-2 py-1 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-gray-300 rounded text-xs font-bold uppercase tracking-wider">
                  {{ q.tipe === 'pilgan' ? 'Pilihan Ganda' : (q.tipe === 'isian' ? 'Isian Singkat' : 'Uraian') }}
                </span>
              </div>
              <button @click="removeQuestion(index)" class="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-colors">
                <Trash2 :size="18" />
              </button>
            </div>

            <!-- Pertanyaan -->
            <div class="space-y-2 mb-4">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Pertanyaan</label>
              <textarea 
                v-model="q.pertanyaan" 
                rows="2"
                class="w-full bg-white dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-xl py-3 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all resize-y" 
                placeholder="Ketik pertanyaan..."></textarea>
            </div>

            <!-- Pilgan -->
            <div v-if="q.tipe === 'pilgan'" class="space-y-3">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase mb-2 block">Pilihan Jawaban (Bisa di-paste beberapa baris di input pertama)</label>
              <div v-for="(opt, optIdx) in q.pilihan" :key="'opt'+optIdx" class="flex items-center gap-3">
                <div class="w-8 h-8 flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded font-bold text-slate-600 dark:text-gray-400 text-sm shrink-0">
                  {{ getLetter(optIdx).toUpperCase() }}
                </div>
                <input 
                  type="text" 
                  v-model="q.pilihan[optIdx]" 
                  @paste="optIdx === 0 ? handlePastePilgan($event, index) : null"
                  class="flex-grow bg-white dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-lg py-2 px-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" 
                  placeholder="Isi opsi..."
                />
              </div>
              
              <!-- Kunci Pilgan -->
              <div class="mt-4 pt-4 border-t border-slate-200 dark:border-white/5 inline-flex items-center gap-3">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Kunci Jawaban</label>
                <select v-model="q.kunci" class="bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-lg py-1.5 px-3 text-sm font-bold text-indigo-600 dark:text-indigo-400 outline-none cursor-pointer">
                  <option v-for="(_, optIdx) in q.pilihan" :key="optIdx" :value="getLetter(optIdx)">{{ getLetter(optIdx).toUpperCase() }}</option>
                </select>
              </div>
            </div>

            <!-- Isian Singkat -->
            <div v-else-if="q.tipe === 'isian'" class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Kunci Jawaban</label>
              <input 
                type="text" 
                v-model="q.jawaban_singkat" 
                class="w-full bg-white dark:bg-slate-900/50 border border-green-300 dark:border-green-500/30 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-green-500/50 outline-none transition-all" 
                placeholder="Kunci jawaban (opsional)..."
              />
            </div>

            <!-- Uraian -->
            <div v-else-if="q.tipe === 'uraian'" class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Kunci / Referensi Jawaban</label>
              <textarea 
                v-model="q.jawaban_referensi" 
                rows="2"
                class="w-full bg-white dark:bg-slate-900/50 border border-green-300 dark:border-green-500/30 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-green-500/50 outline-none transition-all resize-y" 
                placeholder="Pedoman penskoran / kunci jawaban (opsional)..."></textarea>
            </div>
          </div>

          <!-- Add Buttons Container -->
          <div class="flex flex-wrap gap-3">
            <button @click="addQuestion('pilgan')" class="flex items-center gap-2 px-4 py-3 bg-purple-500/10 text-purple-600 dark:text-purple-400 hover:bg-purple-500/20 rounded-xl transition-all font-bold text-sm border border-purple-500/20">
              <Plus :size="18" /> Tambah Pilihan Ganda
            </button>
            <button @click="addQuestion('isian')" class="flex items-center gap-2 px-4 py-3 bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 rounded-xl transition-all font-bold text-sm border border-blue-500/20">
              <Plus :size="18" /> Tambah Isian Singkat
            </button>
            <button @click="addQuestion('uraian')" class="flex items-center gap-2 px-4 py-3 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20 rounded-xl transition-all font-bold text-sm border border-indigo-500/20">
              <Plus :size="18" /> Tambah Uraian
            </button>
          </div>
          
        </div>
      </div>
      
      <!-- Action Buttons Sticky Bottom Menu -->
      <div class="fixed bottom-0 left-0 right-0 p-4 lg:pl-64 bg-slate-50/80 dark:bg-slate-950/80 backdrop-blur-xl border-t border-slate-200 dark:border-white/10 z-40 transition-all">
        <div class="flex gap-3 max-w-5xl mx-auto items-center">
            <button 
              @click="resetForm"
              class="flex-1 max-w-[150px] bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-gray-300 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all border border-slate-300 dark:border-white/5 text-sm"
            >
              <RotateCcw :size="16" />
              Reset
            </button>
            <button 
              @click="saveData"
              :disabled="!isFormValid"
              class="flex-1 bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white py-3.5 px-4 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-xl shadow-green-600/20 text-sm sm:text-base"
            >
              <Save :size="20" />
              Simpan
            </button>
            <button 
              @click="downloadAsDocx"
              :disabled="!isFormValid"
              class="flex-1 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 text-white py-3.5 px-4 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-xl shadow-indigo-600/20 text-sm sm:text-base"
            >
              <Download :size="20" />
              Unduh DOCX
            </button>
        </div>
      </div>
      <div class="h-10"></div> <!-- space for sticky block -->

    </div>
  </div>
</template>
