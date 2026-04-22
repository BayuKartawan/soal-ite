<script setup>
import { ref, onMounted } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { Camera, Upload, Loader2, Sparkles, CheckCircle2, XCircle, FileSearch, Trash2, ClipboardList, User, School, BookOpen, Download, FileSpreadsheet } from 'lucide-vue-next'
import { GoogleGenAI } from '@google/genai'
import * as XLSX from 'xlsx'
import SearchableSelect from '../components/SearchableSelect.vue'
import ApiKeyModal from '../components/ApiKeyModal.vue'
import ConfirmModal from '../components/ConfirmModal.vue'
import { useCommonData } from '../composables/useCommonData'

const { geminiModels } = useCommonData()
const confirmModal = ref(null)

const apiKey = ref(localStorage.getItem('gemini_api_key') || '')
const loading = ref(false)
const loadingMessage = ref('')
const showApiKeyModal = ref(false)
const imagePreview = ref(null)
const selectedFile = ref(null)
const results = ref(null)
const answerKey = ref('')

const excelFileInput = ref(null)

const downloadTemplate = () => {
    const data = [
        ['No', 'Jawaban'],
        [1, 'a'],
        [2, 'b'],
        [3, 'c'],
        [4, 'd'],
        [5, 'e']
    ]
    const worksheet = XLSX.utils.aoa_to_sheet(data)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Kunci Jawaban')
    XLSX.writeFile(workbook, 'template_kunci_jawaban.xlsx')
}

const handleExcelUpload = (event) => {
    const file = event.target.files[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
        const data = new Uint8Array(e.target.result)
        const workbook = XLSX.read(data, { type: 'array' })
        const sheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[sheetName]
        const jsonData = XLSX.utils.sheet_to_json(worksheet)

        if (jsonData.length > 0) {
            const keys = jsonData.map(row => {
                const no = row.No || row.no || row.NO
                const jwb = row.Jawaban || row.jawaban || row.JAWABAN || row.Jawab || row.jawab
                if (no && jwb) return `${no}.${String(jwb).toLowerCase()}`
                return null
            }).filter(k => k !== null)

            answerKey.value = keys.join(', ')
        }
    }
    reader.readAsArrayBuffer(file)
}

// Load history if available
const scanHistory = ref(JSON.parse(localStorage.getItem('scan_history') || '[]'))

const handleFileUpload = (event) => {
    const file = event.target.files[0]
    if (file) {
        selectedFile.value = file
        const reader = new FileReader()
        reader.onload = (e) => {
            imagePreview.value = e.target.result
        }
        reader.readAsDataURL(file)
    }
}

const fileToGenerativePart = async (file) => {
    return new Promise((resolve) => {
        const reader = new FileReader()
        reader.onloadend = () => {
            resolve({
                inlineData: {
                    data: reader.result.split(',')[1],
                    mimeType: file.type
                }
            })
        }
        reader.readAsDataURL(file)
    })
}

const analyzeImage = async () => {
    const key = localStorage.getItem('gemini_api_key')
    if (!key) {
        showApiKeyModal.value = true
        return
    }
    if (!selectedFile.value) {
        alert('Silakan pilih atau ambil gambar lembar jawaban terlebih dahulu.')
        return
    }

    loading.value = true
    loadingMessage.value = 'Menyiapkan gambar dan prompt...'
    results.value = null

    try {
        const imagePart = await fileToGenerativePart(selectedFile.value)
        
        const prompt = `
            Analisis gambar lembar jawaban ini dengan sangat teliti.
            
            KONTEKS:
            Ini adalah lembar jawaban ujian siswa. Tugasmu adalah melakukan OCR dan koreksi otomatis.
            
            INSTRUKSI:
            1. Identifikasi Nama Siswa, Nomor/NIS, dan Mata Pelajaran.
            2. Ekstrak daftar jawaban pilihan ganda (misal: 1.A, 2.B, dst).
            3. Bandingkan dengan Kunci Jawaban ini: "${answerKey.value || 'TIDAK ADA KUNCI'}"
            4. Jika kunci jawaban diberikan, hitung jumlah benar, salah, dan nilai persentase (benar / total * 100).
            5. Jika kunci tidak diberikan, "kunci" diisi null dan "status" diisi "unknown".
            
            PENTING:
            - Kembalikan data dalam struktur JSON yang ketat.
            - "nilai_persentase" harus berupa angka (0-100).
            - "jawaban_siswa" dan "kunci" harus menggunakan HURUF KECIL (a, b, c, d, e).
            - "hasil" adalah array berisi objek { "no": integer, "jawaban_siswa": string, "kunci": string|null, "status": "benar"|"salah"|"unknown" }

            STRUKTUR JSON:
            {
                "siswa": { "nama": "string", "nomor": "string", "mapel": "string" },
                "hasil": [ { "no": 1, "jawaban_siswa": "a", "kunci": "a", "status": "benar" } ],
                "ringkasan": { "total_soal": 0, "benar": 0, "salah": 0, "nilai_persentase": 0 }
            }
        `

        const genAI = new GoogleGenAI({ apiKey: key })
        let success = false;
        let lastError = null;

        for (const modelInfo of geminiModels) {
            if (success) break;

            try {
                console.log(`Mencoba model ${modelInfo.label} (${modelInfo.value})...`);
                loadingMessage.value = `Memproses gambar dengan ${modelInfo.label}...`;
                const response = await genAI.models.generateContent({ 
                    model: modelInfo.value,
                    contents: [
                        {
                            role: 'user',
                            parts: [
                                { text: prompt },
                                imagePart
                            ]
                        }
                    ],
                    config: {
                        responseMimeType: "application/json",
                    }
                })
                const text = response.text
                
                results.value = JSON.parse(text)
                saveToHistory(results.value)
                success = true;
                break;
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
    const historyEntry = {
        id: Date.now(),
        date: new Date().toISOString(),
        ...data
    }
    scanHistory.value = [historyEntry, ...scanHistory.value].slice(0, 20)
    localStorage.setItem('scan_history', JSON.stringify(scanHistory.value))
}

const reset = () => {
    imagePreview.value = null
    selectedFile.value = null
    results.value = null
}

const deleteHistory = (id) => {
    scanHistory.value = scanHistory.value.filter(h => h.id !== id)
    localStorage.setItem('scan_history', JSON.stringify(scanHistory.value))
}

onBeforeRouteLeave(async (to, from, next) => {
  const isConfigModified = !!answerKey.value || !!selectedFile.value;
         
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
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-3xl font-bold text-slate-900 dark:text-white mb-2">Rekap Jawaban AI</h1>
        <p class="text-slate-500 dark:text-gray-400">Scan lembar jawaban siswa dan koreksi otomatis menggunakan kecerdasan buatan.</p>
      </div>
      <div class="hidden md:block">
        <FileSearch :size="48" class="text-indigo-500 opacity-20" />
      </div>
    </div>

    <div class="flex flex-col gap-8">
      <!-- Input Panel -->
      <div class="w-full space-y-6">
        <div class="glass p-6 rounded-3xl border border-slate-300 dark:border-white/10 space-y-6">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div class="space-y-4">
            <div class="flex items-center justify-between">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest block">1. Kunci Jawaban (Opsional)</label>
                <div class="flex gap-2">
                    <button 
                        @click="downloadTemplate"
                        title="Download Template Excel"
                        class="p-1.5 text-indigo-500 hover:bg-indigo-500/10 rounded-lg transition-colors"
                    >
                        <Download :size="16" />
                    </button>
                    <button 
                        @click="excelFileInput.click()"
                        title="Upload Excel"
                        class="p-1.5 text-emerald-500 hover:bg-emerald-500/10 rounded-lg transition-colors"
                    >
                        <FileSpreadsheet :size="16" />
                    </button>
                    <input 
                        type="file" 
                        ref="excelFileInput" 
                        class="hidden" 
                        accept=".xlsx, .xls" 
                        @change="handleExcelUpload"
                    />
                </div>
            </div>
            <textarea 
                v-model="answerKey"
                placeholder="Misal: 1.a, 2.b, 3.c, 4.d, 5.e..."
                class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-3 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all h-32 text-sm"
            ></textarea>
            <p class="text-[10px] text-slate-500 dark:text-gray-500 italic">Masukkan kunci jawaban manual atau upload file Excel.</p>
          </div>

          <div class="space-y-4">
            <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest block">2. Ambil / Upload Gambar</label>
            
            <div v-if="!imagePreview" class="relative group">
                <input 
                    type="file" 
                    accept="image/*" 
                    capture="environment"
                    @change="handleFileUpload" 
                    class="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                />
                <div class="aspect-[3/4] rounded-2xl border-2 border-dashed border-slate-400 dark:border-white/10 flex flex-col items-center justify-center gap-4 group-hover:border-indigo-500/50 transition-all bg-slate-200 dark:bg-white/5">
                    <div class="w-16 h-16 bg-indigo-500/10 rounded-full flex items-center justify-center text-indigo-500 dark:text-indigo-400 group-hover:scale-110 transition-transform">
                        <Camera :size="32" />
                    </div>
                    <div class="text-center">
                        <p class="text-slate-900 dark:text-white font-medium">Klik untuk Scan</p>
                        <p class="text-xs text-slate-500 dark:text-gray-500">Ambil foto atau upload gambar</p>
                    </div>
                </div>
            </div>

            <div v-else class="relative group">
                <img :src="imagePreview" class="w-full aspect-[3/4] object-cover rounded-2xl border border-slate-300 dark:border-white/10" />
                <button 
                    @click="reset" 
                    class="absolute top-4 right-4 p-2 bg-red-500/80 hover:bg-red-500 text-white rounded-xl shadow-lg transition-colors"
                >
                    <Trash2 :size="18" />
                </button>
            </div>
            </div>
          </div>

          <button 
            @click="analyzeImage"
            :disabled="loading || !selectedFile"
            class="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 text-white py-4 px-6 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-xl shadow-indigo-600/20 group"
          >
            <Loader2 v-if="loading" class="animate-spin" :size="20" />
            <Sparkles v-else class="group-hover:rotate-12 transition-transform" :size="20" />
            {{ loading ? 'Menganalisis...' : 'Analisis Jawaban' }}
          </button>
        </div>
      </div>

      <!-- Result Panel -->
      <div class="w-full space-y-6">
        <div v-if="!results && !loading" class="min-h-[400px] glass rounded-3xl border border-dashed border-slate-400 dark:border-white/10 flex flex-col items-center justify-center p-12 text-center">
          <div class="w-20 h-20 bg-slate-200 dark:bg-white/5 rounded-full flex items-center justify-center mb-6">
            <ClipboardList :size="32" class="text-slate-400 dark:text-gray-600" />
          </div>
          <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">Siap untuk memproses</h3>
          <p class="text-slate-500 dark:text-gray-500 max-w-sm">Upload foto lembar jawaban siswa untuk mulai melakukan rekap data otomatis dengan AI.</p>
        </div>

        <div v-if="loading" class="h-full min-h-[400px] glass rounded-3xl border border-slate-300 dark:border-white/10 flex flex-col items-center justify-center p-12 text-center">
          <div class="relative w-24 h-24 mb-8">
            <div class="absolute inset-0 rounded-full border-4 border-indigo-500/20"></div>
            <div class="absolute inset-0 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin"></div>
            <div class="absolute inset-4 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-500 dark:text-indigo-400">
               <Sparkles :size="32" class="animate-pulse" />
            </div>
          </div>
          <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">AI sedang memproses...</h3>
          <p class="text-slate-500 dark:text-gray-500">{{ loadingMessage }}</p>
        </div>

        <div v-if="results && !loading" class="space-y-6 animate-in slide-in-from-bottom duration-500">
          <!-- Summary Card -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="glass p-6 rounded-3xl border border-slate-300 dark:border-white/10 bg-indigo-500/5">
                <div class="flex items-center gap-3 mb-4">
                    <div class="p-2 bg-indigo-500/10 rounded-lg text-indigo-600 dark:text-indigo-400">
                        <User :size="20" />
                    </div>
                    <span class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Siswa</span>
                </div>
                <h4 class="text-lg font-bold text-slate-900 dark:text-white">{{ results.siswa.nama }}</h4>
                <p class="text-sm text-slate-500 dark:text-gray-500">{{ results.siswa.nomor || 'No. Peserta -' }}</p>
            </div>
            <div class="glass p-6 rounded-3xl border border-slate-300 dark:border-white/10">
                <div class="flex items-center gap-3 mb-4">
                    <div class="p-2 bg-violet-500/10 rounded-lg text-violet-500 dark:text-violet-400">
                        <BookOpen :size="20" />
                    </div>
                    <span class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Mata Pelajaran</span>
                </div>
                <h4 class="text-lg font-bold text-slate-900 dark:text-white">{{ results.siswa.mapel }}</h4>
            </div>
            <div class="glass p-6 rounded-3xl border border-slate-300 dark:border-white/10 bg-green-500/5 relative overflow-hidden">
                <div class="flex items-center gap-3 mb-4">
                    <div class="p-2 bg-green-500/10 rounded-lg text-green-500 dark:text-green-400">
                        <CheckCircle2 :size="20" />
                    </div>
                    <span class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Skor Akhir</span>
                </div>
                <h4 class="text-4xl font-black text-slate-900 dark:text-white">{{ results.ringkasan.nilai_persentase }}%</h4>
                <p class="text-xs text-green-600 dark:text-green-500 font-medium mt-1">{{ results.ringkasan.benar }} Benar dari {{ results.ringkasan.total_soal }} Soal</p>
                <div class="absolute -right-4 -bottom-4 opacity-10">
                    <CheckCircle2 :size="80" class="text-green-500" />
                </div>
            </div>
          </div>

          <!-- Detail Table -->
          <div class="glass rounded-3xl border border-slate-300 dark:border-white/10 overflow-hidden">
            <div class="p-6 border-b border-slate-300 dark:border-white/5 flex items-center justify-between">
                <h3 class="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ClipboardList :size="20" class="text-indigo-600 dark:text-indigo-400" />
                    Detail Koreksi
                </h3>
            </div>
            <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-slate-200 dark:bg-white/5">
                            <th class="p-4 text-xs font-bold text-slate-500 dark:text-gray-500 uppercase">No</th>
                            <th class="p-4 text-xs font-bold text-slate-500 dark:text-gray-500 uppercase">Jawaban Siswa</th>
                            <th class="p-4 text-xs font-bold text-slate-500 dark:text-gray-500 uppercase">Kunci</th>
                            <th class="p-4 text-xs font-bold text-slate-500 dark:text-gray-500 uppercase">Status</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-300 dark:divide-white/5">
                        <tr v-for="item in results.hasil" :key="item.no" class="hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                            <td class="p-4 text-sm text-slate-500 dark:text-gray-400 font-medium">{{ item.no }}</td>
                            <td class="p-4 font-bold" :class="item.status === 'benar' ? 'text-green-600 dark:text-green-400' : item.status === 'salah' ? 'text-red-500 dark:text-red-400' : 'text-slate-900 dark:text-white'">
                                {{ item.jawaban_siswa || '-' }}
                            </td>
                            <td class="p-4 text-sm text-slate-500 dark:text-gray-500">{{ item.kunci || '-' }}</td>
                            <td class="p-4">
                                <div v-if="item.status === 'benar'" class="flex items-center gap-1.5 text-green-500 text-xs font-bold bg-green-500/10 px-2 py-1 rounded-lg w-fit">
                                    <CheckCircle2 :size="14" /> BENAR
                                </div>
                                <div v-else-if="item.status === 'salah'" class="flex items-center gap-1.5 text-red-500 text-xs font-bold bg-red-500/10 px-2 py-1 rounded-lg w-fit">
                                    <XCircle :size="14" /> SALAH
                                </div>
                                <div v-else class="text-gray-600 text-[10px] uppercase font-bold">-</div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
          </div>
        </div>

        <!-- History Section (Bottom) -->
        <div v-if="scanHistory.length > 0" class="space-y-4">
            <h3 class="text-lg font-bold text-slate-900 dark:text-white px-2">Riwayat Terbaru</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div v-for="h in scanHistory" :key="h.id" class="glass p-5 rounded-2xl border border-slate-200 dark:border-white/10 group hover:border-slate-300 dark:hover:border-white/20 transition-all flex items-center justify-between">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 bg-slate-100 dark:bg-white/5 rounded-xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold text-xl">
                            {{ h.ringkasan.nilai_persentase }}
                        </div>
                        <div>
                            <p class="text-slate-900 dark:text-white font-bold text-sm">{{ h.siswa.nama }}</p>
                            <p class="text-[10px] text-slate-500 dark:text-gray-500">{{ h.siswa.mapel }} • {{ new Date(h.id).toLocaleDateString() }}</p>
                        </div>
                    </div>
                    <button @click="deleteHistory(h.id)" class="p-2 text-slate-500 hover:text-red-500 dark:text-gray-600 dark:hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all">
                        <Trash2 :size="16" />
                    </button>
                </div>
            </div>
        </div>
      </div>
    </div>
    <ApiKeyModal :show="showApiKeyModal" @close="showApiKeyModal = false" />
    <ConfirmModal ref="confirmModal" />
  </div>
</template>
