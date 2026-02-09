<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { Sparkles, Loader2, Copy, Check, Download, BrainCircuit, Plus, Trash2 } from 'lucide-vue-next'
import { GoogleGenerativeAI } from '@google/generative-ai'
import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import { saveAs } from 'file-saver'

const route = useRoute()

const config = ref({
  curriculum: 'Kurikulum Merdeka',
  subject: '',
  grade: '1',
  topics: [''],
  count: 10,
  type: 'Pilihan Ganda',
  model: 'gemini-2.5-flash'
})

const loading = ref(false)
const results = ref(null)
const copied = ref(false)

onMounted(() => {
  const historyId = route.query.id
  if (historyId) {
    const history = JSON.parse(localStorage.getItem('quiz_history') || '[]')
    const item = history.find(h => h.id === parseInt(historyId))
    if (item) {
      config.value = {
        curriculum: item.curriculum,
        subject: item.subject,
        grade: item.grade,
        topics: Array.isArray(item.topics) ? item.topics : [item.subject], // Fallback if topics not saved correctly
        count: item.count,
        type: item.type,
        model: item.model
      }
      results.value = item.results
    }
  }
})

const addTopic = () => {
  config.value.topics.push('')
}

const removeTopic = (index) => {
  if (config.value.topics.length > 1) {
    config.value.topics.splice(index, 1)
  }
}

const generateQuestions = async () => {
  const apiKey = localStorage.getItem('gemini_api_key')
  if (!apiKey) {
    alert('Harap masukkan API Key di halaman Pengaturan terlebih dahulu.')
    return
  }

  loading.value = true
  
  try {
    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({ model: config.value.model })

    const topicsString = config.value.topics.filter(t => t.trim() !== '').join(', ')
    const prompt = `Buatkan ${config.value.count} soal ${config.value.type} untuk jenjang MI (Madrasah Ibtida'iyah) Kelas ${config.value.grade} dengan Kurikulum ${config.value.curriculum} pada Mata Pelajaran ${config.value.subject}. 
    Materi yang harus dicakup meliputi: ${topicsString}.
    Soal ini ditujukan untuk evaluasi semester, jadi pastikan bobot soal sesuai dan mencakup materi tersebut secara merata.
    
    Format jawaban harus dalam JSON array dengan struktur: 
    [{ "no": 1, "pertanyaan": "...", "pilihan": ["A...", "B...", "C...", "D..."], "kunci": "A", "penjelasan": "..." }]
    Jika tipe soal adalah Essay, hilangkan field "pilihan" dan "kunci", ganti dengan "jawaban_referensi".
    Gunakan Bahasa Indonesia yang baik dan benar, serta sesuaikan bahasa untuk anak tingkat MI.`

    const result = await model.generateContent(prompt)
    const response = await result.response
    const text = response.text()
    
    const jsonMatch = text.match(/\[[\s\S]*\]/)
    if (jsonMatch) {
      results.value = JSON.parse(jsonMatch[0])
      saveToHistory(results.value)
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
    const history = JSON.parse(localStorage.getItem('quiz_history') || '[]')
    const newEntry = {
      id: Date.now(),
      date: new Date().toISOString(),
      subject: config.value.subject,
      grade: config.value.grade,
      curriculum: config.value.curriculum,
      topics: [...config.value.topics],
      type: config.value.type,
      count: config.value.count,
      model: config.value.model,
      results: data
    }
    
    // Add to beginning and limit to 10
    const updatedHistory = [newEntry, ...history].slice(0, 10)
    localStorage.setItem('quiz_history', JSON.stringify(updatedHistory))
  } catch (e) {
    console.error('Failed to save history:', e)
  }
}

const copyToClipboard = () => {
  navigator.clipboard.writeText(JSON.stringify(results.value, null, 2))
  copied.value = true
  setTimeout(() => (copied.value = false), 2000)
}

const downloadAsDocx = async () => {
  if (!results.value) return

  try {
    // 1. Ambil template dari folder public
    const response = await fetch('/template.docx')
    if (!response.ok) {
        throw new Error('Template file "public/template.docx" tidak ditemukan. Harap pastikan file tersebut sudah ada di folder public.')
    }
    const content = await response.arrayBuffer()

    // 2. Load template menggunakan PizZip
    const zip = new PizZip(content)
    
    // 3. Inisialisasi Docxtemplater
    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
    })

    // 4. Siapkan data untuk dikirim ke template
    const data = {
      subject: config.value.subject,
      grade: config.value.grade,
      curriculum: config.value.curriculum,
      type: config.value.type,
      results: results.value.map(q => ({
        ...q,
        // Helper untuk mempermudah pengecekan di template
        is_mcq: !!q.pilihan,
        is_essay: !!q.jawaban_referensi
      }))
    }

    // 5. Render data ke dalam template
    doc.render(data)

    // 6. Generate blob dan download
    const out = doc.getZip().generate({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    })
    
    saveAs(out, `Soal_${config.value.subject}_Kelas_${config.value.grade}_MI.docx`)
  } catch (error) {
    console.error(error)
    alert('Gagal mendownload DOCX: ' + error.message)
  }
}
</script>

<template>
  <div class="space-y-8 animate-in fade-in duration-500 pb-20">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-3xl font-bold text-slate-900 dark:text-white mb-2">Pembuat Soal (Edisi MI)</h1>
        <p class="text-slate-500 dark:text-gray-400">Pembuat soal otomatis khusus jenjang Madrasah Ibtida'iyah.</p>
      </div>
      <div class="hidden md:block">
        <BrainCircuit :size="48" class="text-indigo-500 opacity-20" />
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <!-- Config Panel -->
      <div class="lg:col-span-1 space-y-6">
        <div class="glass p-6 rounded-3xl border border-slate-300 dark:border-white/10 space-y-6">
          <div class="grid grid-cols-1 gap-4">
            <div class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Kurikulum</label>
              <select v-model="config.curriculum" class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-3 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all">
                <option>Kurikulum Merdeka</option>
                <option>Kurikulum 2013 (K13)</option>
              </select>
            </div>
            
            <div class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Mata Pelajaran</label>
              <input 
                v-model="config.subject"
                type="text" 
                placeholder="Misal: Akidah Akhlak, Fikih, IPA..."
                class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-3 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all"
              />
            </div>

            <div class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Kelas (MI)</label>
              <select v-model="config.grade" class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-3 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all">
                <option v-for="i in 6" :key="i" :value="i">{{ i }} (Ibtida'iyah)</option>
              </select>
            </div>
          </div>

          <!-- Topics Dynamic Input -->
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Daftar Materi Semester</label>
              <button @click="addTopic" class="text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300 transition-colors">
                <Plus :size="18" />
              </button>
            </div>
            <div v-for="(topic, index) in config.topics" :key="index" class="flex gap-2">
              <input 
                v-model="config.topics[index]"
                type="text" 
                :placeholder="'Materi ' + (index + 1)"
                class="flex-1 bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all"
              />
              <button 
                v-if="config.topics.length > 1"
                @click="removeTopic(index)" 
                class="p-2 text-slate-500 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 transition-colors"
              >
                <Trash2 :size="16" />
              </button>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Jumlah Soal</label>
              <input 
                v-model="config.count"
                type="number" 
                class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-3 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all"
              />
            </div>
            <div class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Tipe Soal</label>
              <select v-model="config.type" class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-3 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all">
                <option>Pilihan Ganda</option>
                <option>Essay</option>
              </select>
            </div>
          </div>

          <div class="space-y-2">
            <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Model Gemini</label>
            <select v-model="config.model" class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-3 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all">
              <optgroup label="Gemini 3 (Terbaru)">
                <option value="gemini-3-pro-preview">Gemini 3 Pro Preview</option>
                <option value="gemini-3-flash-preview">Gemini 3 Flash Preview</option>
              </optgroup>
              <optgroup label="Gemini 2.5 (Stabil)">
                <option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
                <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
                <option value="gemini-2.5-flash-lite">Gemini 2.5 Flash-Lite</option>
              </optgroup>
            </select>
          </div>

          <button 
            @click="generateQuestions"
            :disabled="loading || !config.subject || config.topics.every(t => !t)"
            class="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 text-white py-4 px-6 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-xl shadow-indigo-600/20 group text-sm sm:text-base"
          >
            <Loader2 v-if="loading" class="animate-spin" :size="20" />
            <Sparkles v-else class="group-hover:rotate-12 transition-transform" :size="20" />
            {{ loading ? 'Memproses...' : 'Buat Soal' }}
          </button>
        </div>
      </div>

      <!-- Result Panel -->
      <div class="lg:col-span-2 space-y-6">
        <div v-if="!results && !loading" class="h-full min-h-[400px] glass rounded-3xl border border-dashed border-slate-300 dark:border-white/10 flex flex-col items-center justify-center p-12 text-center">
          <div class="w-20 h-20 bg-slate-200 dark:bg-white/5 rounded-full flex items-center justify-center mb-6">
            <Sparkles :size="32" class="text-slate-400 dark:text-gray-600" />
          </div>
          <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">Belum ada soal dihasilkan</h3>
          <p class="text-slate-500 dark:text-gray-500 max-w-sm">Lengkapi data Kurikulum, Mapel, dan Materi di sebelah kiri untuk mulai membuat soal.</p>
        </div>

        <div v-if="loading" class="h-full min-h-[400px] glass rounded-3xl border border-slate-300 dark:border-white/10 flex flex-col items-center justify-center p-12 text-center">
          <div class="relative w-24 h-24 mb-8">
            <div class="absolute inset-0 rounded-full border-4 border-indigo-500/20"></div>
            <div class="absolute inset-0 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin"></div>
            <div class="absolute inset-4 rounded-full bg-indigo-500/10 flex items-center justify-center">
              <BrainCircuit :size="32" class="text-indigo-400" />
            </div>
          </div>
          <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">AI sedang menyusun soal MI...</h3>
          <p class="text-slate-500 dark:text-gray-500">Mencocokkan materi dengan kurikulum dan tingkat pemahaman anak MI.</p>
        </div>

        <div v-if="results && !loading" class="space-y-6">
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-4">
            <div>
              <h2 class="text-xl font-bold text-slate-900 dark:text-white">Hasil Soal {{ config.subject }}</h2>
              <p class="text-xs text-slate-500 dark:text-gray-500">Kelas {{ config.grade }} MI • {{ config.curriculum }}</p>
            </div>
            <div class="flex gap-2 w-full sm:w-auto">
              <button @click="copyToClipboard" class="flex-1 sm:flex-initial flex items-center justify-center gap-2 p-3 glass rounded-xl text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors relative">
                <Copy v-if="!copied" :size="20" />
                <Check v-else :size="20" class="text-green-400" />
                <span class="sm:hidden text-xs font-bold">Salin JSON</span>
              </button>
              <button @click="downloadAsDocx" class="flex-1 sm:flex-initial flex items-center justify-center gap-2 p-3 glass rounded-xl text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                <Download :size="20" />
                <span class="sm:hidden text-xs font-bold">Unduh DOCX</span>
              </button>
            </div>
          </div>

          <div class="space-y-4">
            <div v-for="q in results" :key="q.no" class="glass p-6 rounded-3xl border border-slate-300 dark:border-white/10 hover:border-indigo-500/50 dark:hover:border-white/20 transition-all">
              <div class="flex gap-4">
                <span class="w-8 h-8 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-lg flex items-center justify-center font-bold flex-shrink-0 text-sm">
                  {{ q.no }}
                </span>
                <div class="space-y-4 flex-1 min-w-0">
                  <p class="text-slate-900 dark:text-white text-base sm:text-lg font-medium leading-relaxed">{{ q.pertanyaan }}</p>
                  
                  <div v-if="q.pilihan" class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div 
                      v-for="(opt, idx) in q.pilihan" 
                      :key="idx"
                      :class="opt.startsWith(q.kunci) ? 'bg-green-500/10 border-green-500/30 text-green-600 dark:text-green-300' : 'bg-slate-100 dark:bg-white/5 border-slate-300 dark:border-white/5 text-slate-600 dark:text-gray-400'"
                      class="p-4 rounded-2xl border text-sm transition-colors"
                    >
                      {{ opt }}
                    </div>
                  </div>

                  <div v-if="q.jawaban_referensi" class="p-4 bg-indigo-500/10 border border-indigo-500/30 rounded-2xl">
                    <p class="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase mb-2">Jawaban Referensi:</p>
                    <p class="text-sm text-slate-700 dark:text-gray-300">{{ q.jawaban_referensi }}</p>
                  </div>

                  <div v-if="q.penjelasan" class="p-4 bg-slate-200 dark:bg-slate-900 rounded-2xl border border-slate-300 dark:border-white/5">
                    <p class="text-xs font-bold text-slate-500 dark:text-gray-500 uppercase mb-2">Penjelasan:</p>
                    <p class="text-xs text-slate-500 dark:text-gray-400 italic">{{ q.penjelasan }}</p>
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
