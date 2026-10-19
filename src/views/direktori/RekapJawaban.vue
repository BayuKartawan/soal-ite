<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router'
import { 
  Camera, Upload, Loader2, Sparkles, CheckCircle2, XCircle, Trash2, 
  ClipboardList, User, BookOpen, Download, FileSpreadsheet, 
  ListChecks, Check, AlertCircle, RefreshCw, ChevronDown, ChevronUp,
  FileQuestion, ExternalLink, ArrowRight, Eye
} from 'lucide-vue-next'
import { GoogleGenAI } from '@google/genai'
import * as XLSX from 'xlsx'
import ApiKeyModal from '../../components/ApiKeyModal.vue'
import ConfirmModal from '../../components/ConfirmModal.vue'
import { useCommonData } from '../../composables/useCommonData'

interface QuestionItem {
  no?: number
  tipe?: string
  pertanyaan?: string
  pilihan?: string[]
  opsi?: string[]
  kunci?: string
  jawaban?: string
  kunci_jawaban?: string
  [key: string]: any
}

interface QuizHistoryItem {
  id: string | number
  subject?: string
  grade?: string
  curriculum?: string
  examName?: string
  examNameCustom?: string
  results?: QuestionItem[]
  count?: number
  date?: string
  model?: string
  [key: string]: any
}

interface StudentInfo {
  nama: string
  nomor?: string
  mapel: string
  [key: string]: any
}

interface ItemResult {
  no: number
  jawaban_siswa: string
  kunci: string | null
  status: 'benar' | 'salah' | 'unknown' | string
}

interface SummaryResult {
  total_soal: number
  benar: number
  salah: number
  nilai_persentase: number
}

interface ScanData {
  id?: number | string
  date?: string
  quizId?: string | number | null
  quizTitle?: string
  siswa: StudentInfo
  hasil: ItemResult[]
  ringkasan: SummaryResult
  [key: string]: any
}

const route = useRoute()
const router = useRouter()
const { geminiModels } = useCommonData()
const confirmModal = ref<any>(null)

const apiKey = ref<string>(localStorage.getItem('gemini_api_key') || '')
const loading = ref<boolean>(false)
const loadingMessage = ref<string>('')
const showApiKeyModal = ref<boolean>(false)

// Image upload state
const imagePreviews = ref<string[]>([])
const selectedFiles = ref<File[]>([])
const activePreviewIndex = ref<number>(0)

// Scan and Quiz state
const quizHistory = ref<QuizHistoryItem[]>([])
const selectedQuizId = ref<string | number | ''>('')
const showKeyPreview = ref<boolean>(false)
const results = ref<ScanData | null>(null)
const manualKeyOverrides = ref<Record<number, string>>({})

// Filter scan history
const scanHistory = ref<ScanData[]>([])
const filterCurrentQuizOnly = ref<boolean>(true)

// Load Quiz History and Scan History
const loadData = (): void => {
  quizHistory.value = JSON.parse(localStorage.getItem('quiz_history') || '[]')
  scanHistory.value = JSON.parse(localStorage.getItem('scan_history') || '[]')

  const targetId = (route.query.quizId || route.query.id)?.toString()
  if (targetId) {
    const found = quizHistory.value.find(q => q.id.toString() === targetId)
    if (found) {
      selectedQuizId.value = found.id
    } else if (quizHistory.value.length > 0) {
      selectedQuizId.value = quizHistory.value[0].id
    }
  } else if (quizHistory.value.length > 0 && !selectedQuizId.value) {
    selectedQuizId.value = quizHistory.value[0].id
  }
}

onMounted(() => {
  loadData()
  window.addEventListener('storage', loadData)
})

watch(() => route.query.quizId, (newId) => {
  if (newId) {
    const found = quizHistory.value.find(q => q.id.toString() === newId.toString())
    if (found) {
      selectedQuizId.value = found.id
    }
  }
})

// Current selected quiz
const currentQuiz = computed<QuizHistoryItem | null>(() => {
  if (!selectedQuizId.value) return null
  return quizHistory.value.find(q => q.id.toString() === selectedQuizId.value.toString()) || null
})

// Clean letter extraction (e.g. "A" -> "a", "b. Jawaban" -> "b")
const cleanKeyLetter = (val: any): string => {
  if (!val) return ''
  const str = String(val).trim()
  const match = str.match(/^([a-eA-E])\b/i)
  if (match) return match[1].toLowerCase()
  return str.charAt(0).toLowerCase()
}

// Extracted answer keys from current quiz
const extractedAnswerKeys = computed<{
  list: { no: number; key: string }[]
  keyMap: Record<number, string>
  answerKeyString: string
  totalQuestions: number
}>(() => {
  if (!currentQuiz.value || !Array.isArray(currentQuiz.value.results)) {
    return { list: [], keyMap: {}, answerKeyString: '', totalQuestions: 0 }
  }

  const list: { no: number; key: string }[] = []
  const keyMap: Record<number, string> = {}
  const pairs: string[] = []

  let seq = 0
  currentQuiz.value.results.forEach((q, idx) => {
    // Only process multiple choice (pilgan) or items with choices
    const isPilgan = q.tipe === 'pilgan' || 
                     (Array.isArray(q.pilihan) && q.pilihan.length > 0) || 
                     (Array.isArray(q.opsi) && q.opsi.length > 0) ||
                     (!q.tipe && (q.kunci || q.jawaban))

    if (isPilgan) {
      seq++
      const no = q.no !== undefined && q.no !== null ? Number(q.no) : seq
      let rawKey = q.kunci || q.jawaban || q.kunci_jawaban || ''
      let key = cleanKeyLetter(rawKey)

      // Apply any teacher manual override if set
      if (manualKeyOverrides.value[no]) {
        key = manualKeyOverrides.value[no].toLowerCase()
      }

      keyMap[no] = key
      list.push({ no, key })
      if (key) {
        pairs.push(`${no}.${key}`)
      }
    }
  })

  return {
    list,
    keyMap,
    answerKeyString: pairs.join(', '),
    totalQuestions: list.length
  }
})

// Filtered Scan History
const filteredScanHistory = computed<ScanData[]>(() => {
  if (filterCurrentQuizOnly.value && selectedQuizId.value) {
    return scanHistory.value.filter(h => h.quizId && h.quizId.toString() === selectedQuizId.value.toString())
  }
  return scanHistory.value
})

const formatExamTitle = (quiz: QuizHistoryItem): string => {
  const parts: string[] = []
  if (quiz.subject) parts.push(quiz.subject)
  if (quiz.grade) parts.push(`Kelas ${quiz.grade}`)
  const exam = quiz.examName === 'Input Manual' ? quiz.examNameCustom : quiz.examName
  if (exam) parts.push(exam)
  return parts.join(' - ') || 'Soal Tanpa Judul'
}

// Compress images before sending to AI
const compressImage = (file: File, maxWidth = 1600, maxHeight = 1600, quality = 0.8): Promise<{ file: File; dataUrl: string }> => {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.readAsDataURL(file)
    reader.onload = (event) => {
      const img = new Image()
      img.src = event.target?.result as string
      img.onload = () => {
        let width = img.width
        let height = img.height

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width)
            width = maxWidth
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height)
            height = maxHeight
          }
        }

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx?.drawImage(img, 0, 0, width, height)

        canvas.toBlob((blob) => {
          if (!blob) {
            resolve({ file, dataUrl: event.target?.result as string })
            return
          }
          const newFile = new File([blob], file.name, {
            type: 'image/jpeg',
            lastModified: Date.now()
          })
          resolve({ file: newFile, dataUrl: canvas.toDataURL('image/jpeg', quality) })
        }, 'image/jpeg', quality)
      }
    }
  })
}

const handleFileUpload = async (event: Event): Promise<void> => {
  const target = event.target as HTMLInputElement
  const files = Array.from(target.files || [])
  if (files.length === 0) return

  if (files.length > 5) {
    alert('Maksimal 5 lembar jawaban siswa dalam sekali proses rekap untuk mencegah limit kuota AI.')
    return
  }

  loading.value = true
  loadingMessage.value = 'Mengompres gambar lembar jawaban...'
  selectedFiles.value = []
  imagePreviews.value = []

  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      if (file.type.startsWith('image/')) {
        const compressed = await compressImage(file)
        selectedFiles.value.push(compressed.file)
        imagePreviews.value.push(compressed.dataUrl)
      } else {
        selectedFiles.value.push(file)
        const reader = new FileReader()
        reader.onload = (e) => {
          imagePreviews.value.push(e.target?.result as string)
        }
        reader.readAsDataURL(file)
      }
    }
    activePreviewIndex.value = 0
  } catch (err) {
    console.error('Error processing files:', err)
  } finally {
    loading.value = false
  }
}

const removeFile = (index: number): void => {
  selectedFiles.value.splice(index, 1)
  imagePreviews.value.splice(index, 1)
  if (activePreviewIndex.value >= imagePreviews.value.length) {
    activePreviewIndex.value = Math.max(0, imagePreviews.value.length - 1)
  }
}

const resetFiles = (): void => {
  selectedFiles.value = []
  imagePreviews.value = []
  activePreviewIndex.value = 0
  results.value = null
}

const fileToGenerativePart = async (file: File): Promise<{ inlineData: { data: string; mimeType: string } }> => {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const result = reader.result as string
      resolve({
        inlineData: {
          data: result.split(',')[1],
          mimeType: file.type || 'image/jpeg'
        }
      })
    }
    reader.readAsDataURL(file)
  })
}

const analyzeImage = async (): Promise<void> => {
  const key = localStorage.getItem('gemini_api_key')
  if (!key) {
    showApiKeyModal.value = true
    return
  }

  if (selectedFiles.value.length === 0) {
    alert('Silakan pilih atau ambil gambar lembar jawaban terlebih dahulu.')
    return
  }

  if (!currentQuiz.value) {
    alert('Silakan pilih data soal dari direktori terlebih dahulu.')
    return
  }

  const { answerKeyString, keyMap, totalQuestions } = extractedAnswerKeys.value
  if (!answerKeyString) {
    const proceed = confirm('Kunci jawaban dari soal ini belum terdeteksi. Apakah ingin melanjutkan proses rekap?')
    if (!proceed) return
  }

  loading.value = true
  results.value = null

  try {
    for (let i = 0; i < selectedFiles.value.length; i++) {
      const currentFile = selectedFiles.value[i]
      loadingMessage.value = `Menyiapkan lembar jawaban ${i + 1} dari ${selectedFiles.value.length}...`
      
      const imagePart = await fileToGenerativePart(currentFile)
      
      const prompt = `
Analisis gambar lembar jawaban siswa ini dengan sangat teliti.

KONTEKS:
Mata Pelajaran: "${currentQuiz.value.subject || 'Umum'}".
Kelas: "${currentQuiz.value.grade || '-'}".
Ujian: "${currentQuiz.value.examNameCustom || currentQuiz.value.examName || '-'}".
Kunci Jawaban Resmi: "${answerKeyString || 'TIDAK ADA KUNCI'}"

INSTRUKSI OCR & KOREKSI:
1. Ekstrak data siswa: Nama Siswa, Nomor/NIS/No Peserta, dan Mata Pelajaran.
2. Identifikasi tanda silang/arsiran/huruf pilihan ganda untuk setiap nomor (misal 1: A, 2: B, dst).
3. Bandingkan jawaban siswa dengan Kunci Jawaban Resmi yang diberikan di atas.
4. "jawaban_siswa" dan "kunci" harus berupa SATU HURUF KECIL (a, b, c, d, atau e).
5. Jika siswa menjawab kosong / tidak jelas, isi jawaban_siswa dengan "".
6. Jika jawaban sama persis dengan kunci resmi, status: "benar". Jika tidak sama, status: "salah".

PENTING:
- Kembalikan HANYA format JSON valid tanpa format markdown tambahan.
- "nilai_persentase" adalah bilangan bulat (0-100).
- "hasil" adalah array berisi objek { "no": integer, "jawaban_siswa": string, "kunci": string, "status": "benar"|"salah" }

STRUKTUR JSON:
{
  "siswa": { "nama": "string", "nomor": "string", "mapel": "string" },
  "hasil": [ { "no": 1, "jawaban_siswa": "a", "kunci": "a", "status": "benar" } ],
  "ringkasan": { "total_soal": 0, "benar": 0, "salah": 0, "nilai_persentase": 0 }
}
`

      const genAI = new GoogleGenAI({ apiKey: key })
      let success = false
      let lastError: any = null

      for (const modelInfo of geminiModels) {
        if (success) break

        try {
          loadingMessage.value = `Gambar ${i + 1}/${selectedFiles.value.length}: Memproses dengan AI (${modelInfo.label})...`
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
          const text = response.text || ''
          const resultObj: ScanData = JSON.parse(text)

          // Fallback / sanitize student info with connected quiz metadata
          if (resultObj.siswa) {
            if (!resultObj.siswa.mapel || resultObj.siswa.mapel === 'string' || resultObj.siswa.mapel.trim() === '') {
              resultObj.siswa.mapel = currentQuiz.value.subject || 'Umum'
            }
            if (!resultObj.siswa.nama || resultObj.siswa.nama === 'string') {
              resultObj.siswa.nama = `Siswa Lembar ${i + 1}`
            }
          }

          // Strict Client-Side Key Verification against connected quiz answer key
          let correctCount = 0
          let wrongCount = 0

          if (Array.isArray(resultObj.hasil)) {
            resultObj.hasil.forEach(item => {
              const expectedKey = keyMap[item.no]
              if (expectedKey) {
                item.kunci = expectedKey
                const studentAns = cleanKeyLetter(item.jawaban_siswa)
                item.jawaban_siswa = studentAns
                if (studentAns && studentAns === expectedKey) {
                  item.status = 'benar'
                  correctCount++
                } else {
                  item.status = 'salah'
                  wrongCount++
                }
              }
            })
          }

          const totalEvalSoal = resultObj.hasil?.length || totalQuestions || 1
          resultObj.ringkasan = {
            total_soal: totalEvalSoal,
            benar: correctCount,
            salah: wrongCount,
            nilai_persentase: Math.round((correctCount / totalEvalSoal) * 100)
          }

          saveToHistory(resultObj)
          
          if (i === selectedFiles.value.length - 1) {
            results.value = resultObj
          }
          success = true
          break
        } catch (error) {
          console.warn(`Gagal menggunakan model ${modelInfo.label}:`, error)
          lastError = error
        }
      }

      if (!success) {
        throw lastError || new Error(`Gagal memproses gambar ke-${i + 1}. Silakan coba lagi nanti.`)
      }

      if (i < selectedFiles.value.length - 1) {
        loadingMessage.value = `Jeda aman kuota AI (2 detik)...`
        await new Promise(resolve => setTimeout(resolve, 2000))
      }
    }
    
    alert(`Berhasil merekap ${selectedFiles.value.length} lembar jawaban siswa!`)
  } catch (error: any) {
    console.error(error)
    alert('Terjadi kesalahan: ' + (error?.message || 'Error tidak diketahui'))
  } finally {
    loading.value = false
  }
}

const saveToHistory = (data: ScanData): void => {
  const historyEntry: ScanData = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    date: new Date().toISOString(),
    quizId: currentQuiz.value?.id || null,
    quizTitle: currentQuiz.value ? formatExamTitle(currentQuiz.value) : '',
    ...data
  }
  scanHistory.value = [historyEntry, ...scanHistory.value].slice(0, 30)
  localStorage.setItem('scan_history', JSON.stringify(scanHistory.value))
}

const recalculateAndUpdate = (): void => {
  if (!results.value) return
  
  let correct = 0
  let wrong = 0
  
  results.value.hasil.forEach(item => {
    const k = cleanKeyLetter(item.kunci)
    const j = cleanKeyLetter(item.jawaban_siswa)
    if (!k) {
      item.status = 'unknown'
    } else if (j && j === k) {
      item.status = 'benar'
      correct++
    } else {
      item.status = 'salah'
      wrong++
    }
  })
  
  const total = results.value.hasil.length || 1
  results.value.ringkasan.benar = correct
  results.value.ringkasan.salah = wrong
  results.value.ringkasan.nilai_persentase = Math.round((correct / total) * 100)
  
  const index = scanHistory.value.findIndex(h => h.id === results.value!.id)
  if (index !== -1) {
    scanHistory.value[index] = { ...results.value }
  } else {
    results.value.id = results.value.id || Date.now()
    scanHistory.value = [results.value, ...scanHistory.value].slice(0, 30)
  }
  
  localStorage.setItem('scan_history', JSON.stringify(scanHistory.value))
  alert('Nilai dan koreksi berhasil dihitung ulang!')
}

const loadHistory = (data: ScanData): void => {
  results.value = data
  window.scrollTo({ top: 400, behavior: 'smooth' })
}

const deleteHistory = async (id: number | string): Promise<void> => {
  const answer = await confirmModal.value.show(
    'Hapus Riwayat',
    'Apakah Anda yakin ingin menghapus hasil rekap ini dari daftar?',
    'Ya, Hapus',
    'Batal'
  )
  if (answer) {
    scanHistory.value = scanHistory.value.filter(h => h.id !== id)
    localStorage.setItem('scan_history', JSON.stringify(scanHistory.value))
    if (results.value?.id === id) {
      results.value = null
    }
  }
}

const deleteAllHistory = async (): Promise<void> => {
  const answer = await confirmModal.value.show(
    'Hapus Semua Riwayat',
    'Apakah Anda yakin ingin menghapus seluruh riwayat rekap? Tindakan ini tidak dapat dibatalkan.',
    'Ya, Hapus Semua',
    'Batal'
  )
  if (answer) {
    if (filterCurrentQuizOnly.value && selectedQuizId.value) {
      scanHistory.value = scanHistory.value.filter(h => h.quizId?.toString() !== selectedQuizId.value.toString())
    } else {
      scanHistory.value = []
    }
    localStorage.setItem('scan_history', JSON.stringify(scanHistory.value))
    results.value = null
  }
}

const downloadDetailExcel = (): void => {
  if (!results.value) return
  const { siswa, hasil, ringkasan } = results.value
  
  const data: (string | number)[][] = [
    ['REKAP HASIL UJIAN SISWA'],
    ['Soal Ujian', currentQuiz.value ? formatExamTitle(currentQuiz.value) : '-'],
    ['Nama Siswa', siswa.nama],
    ['Nomor/NIS', siswa.nomor || '-'],
    ['Mata Pelajaran', siswa.mapel],
    ['Skor Akhir (%)', ringkasan.nilai_persentase],
    ['Jumlah Benar', ringkasan.benar],
    ['Jumlah Salah', ringkasan.salah],
    ['Total Soal', ringkasan.total_soal],
    [],
    ['No', 'Jawaban Siswa', 'Kunci Resmi', 'Status']
  ]
  
  hasil.forEach(item => {
    data.push([
      item.no, 
      item.jawaban_siswa ? item.jawaban_siswa.toUpperCase() : '-', 
      item.kunci ? item.kunci.toUpperCase() : '', 
      item.status.toUpperCase()
    ])
  })
  
  const worksheet = XLSX.utils.aoa_to_sheet(data)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Detail Koreksi')
  const fileName = `Koreksi_${siswa.nama.replace(/\s+/g, '_')}_${siswa.mapel.replace(/\s+/g, '_')}.xlsx`
  XLSX.writeFile(workbook, fileName)
}

const downloadAllHistoryExcel = (): void => {
  const listToExport = filteredScanHistory.value
  if (listToExport.length === 0) return
  
  const data: (string | number)[][] = [
    ['Waktu Rekap', 'Nama Siswa', 'Nomor/NIS', 'Mata Pelajaran', 'Soal Terhubung', 'Skor (%)', 'Benar', 'Salah', 'Total Soal']
  ]
  
  listToExport.forEach(h => {
    data.push([
      h.date ? new Date(h.date).toLocaleString('id-ID') : new Date(Number(h.id) || Date.now()).toLocaleString('id-ID'),
      h.siswa.nama,
      h.siswa.nomor || '-',
      h.siswa.mapel,
      h.quizTitle || (currentQuiz.value ? formatExamTitle(currentQuiz.value) : '-'),
      h.ringkasan.nilai_persentase,
      h.ringkasan.benar,
      h.ringkasan.salah,
      h.ringkasan.total_soal
    ])
  })
  
  const worksheet = XLSX.utils.aoa_to_sheet(data)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Rekap Keseluruhan')
  XLSX.writeFile(workbook, `Rekap_Nilai_${currentQuiz.value?.subject || 'Siswa'}.xlsx`)
}

// Clean leave check
onBeforeRouteLeave(async (to, from, next) => {
  if (loading.value) {
    const answer = await confirmModal.value.show(
      'Proses Sedang Berjalan',
      'AI sedang menganalisis lembar jawaban. Yakin ingin keluar?',
      'Ya, Keluar',
      'Batal'
    )
    if (answer) next()
    else next(false)
  } else {
    next()
  }
})
</script>

<template>
  <div class="space-y-8 animate-in fade-in duration-500 pb-20">
    <!-- Header Section with Breadcrumbs -->
    <PageHeader
      title="Rekap & Koreksi Nilai"
      description="Pindai lembar jawaban ujian siswa dan rekapitulasi penilaian otomatis terhubung dengan soal"
      :icon="ListChecks"
      icon-gradient="emerald"
      back-to="/direktori"
      back-label="Kembali ke Direktori"
      badge="Terhubung ke Soal"
    />

    <!-- Empty State if No Quizzes in Direktori -->
    <div v-if="quizHistory.length === 0" class="p-8 rounded-3xl border border-dashed border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-slate-900/40 text-center space-y-4">
      <div class="w-16 h-16 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto">
        <FileQuestion :size="32" />
      </div>
      <div>
        <h3 class="text-base font-bold text-slate-900 dark:text-white">Belum Ada Soal di Direktori</h3>
        <p class="text-xs text-slate-500 dark:text-gray-400 mt-1 max-w-md mx-auto">
          Rekap jawaban memerlukan data soal agar kunci jawaban terisi otomatis tanpa perlu upload manual. Buat soal terlebih dahulu di direktori.
        </p>
      </div>
      <div class="flex items-center justify-center gap-3 pt-2">
        <router-link
          to="/direktori/soal-ai"
          class="inline-flex items-center gap-2 px-4 py-2.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
        >
          <Sparkles :size="15" />
          <span>Soal (AI)</span>
        </router-link>
        <router-link
          to="/direktori/soal-manual"
          class="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
        >
          <span>Soal Manual</span>
        </router-link>
      </div>
    </div>

    <!-- Main Workspace (When Quizzes Exist) -->
    <div v-else class="space-y-6">
      
      <!-- STEP 1: Connected Exam & Auto Key Card -->
      <div class="p-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-xs space-y-5">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div class="space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">
                1. Soal & Kunci Jawaban
              </span>
              <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <Check :size="12" /> Kunci Otomatis dari Soal
              </span>
            </div>
            <p class="text-xs text-slate-500 dark:text-gray-400">
              Kunci jawaban otomatis dimuat dari paket soal yang dipilih. Anda tidak perlu mengupload kunci jawaban lagi!
            </p>
          </div>

          <!-- Selector to switch quiz if needed -->
          <div class="flex items-center gap-2 shrink-0">
            <label class="text-xs font-medium text-slate-500 dark:text-gray-400 hidden sm:inline">Pilih Soal:</label>
            <div class="relative min-w-55">
              <select
                v-model="selectedQuizId"
                class="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-white/10 rounded-xl py-2 pl-3 pr-8 text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500/50 cursor-pointer appearance-none"
              >
                <option v-for="q in quizHistory" :key="q.id" :value="q.id">
                  {{ formatExamTitle(q) }}
                </option>
              </select>
              <ChevronDown :size="14" class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>
        </div>

        <!-- Selected Exam Info Banner -->
        <div v-if="currentQuiz" class="p-4 rounded-2xl bg-linear-to-r from-emerald-500/5 via-teal-500/5 to-transparent border border-emerald-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <BookOpen :size="20" />
            </div>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h4 class="text-sm font-bold text-slate-900 dark:text-white">
                  {{ currentQuiz.subject || 'Mata Pelajaran' }}
                </h4>
                <span v-if="currentQuiz.grade" class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300">
                  Kelas {{ currentQuiz.grade }}
                </span>
                <span class="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                  {{ extractedAnswerKeys.totalQuestions }} Soal PG Terhubung
                </span>
              </div>
              <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                {{ currentQuiz.examName === 'Input Manual' ? currentQuiz.examNameCustom : (currentQuiz.examName || 'Ujian') }}
                <span v-if="currentQuiz.curriculum">• {{ currentQuiz.curriculum }}</span>
              </p>
            </div>
          </div>

          <!-- Toggle Key Preview Button -->
          <div class="flex items-center gap-2 self-end sm:self-auto">
            <button
              @click="showKeyPreview = !showKeyPreview"
              class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all bg-white dark:bg-slate-800 text-slate-700 dark:text-gray-300 border border-slate-200 dark:border-white/10 hover:border-emerald-500/50 cursor-pointer shadow-xs"
            >
              <Eye :size="13" class="text-emerald-500" />
              <span>{{ showKeyPreview ? 'Tutup Kunci' : 'Lihat Kunci Jawaban' }}</span>
              <component :is="showKeyPreview ? ChevronUp : ChevronDown" :size="13" />
            </button>
          </div>
        </div>

        <!-- Collapsible Key Preview Grid -->
        <Transition
          enter-active-class="transition duration-200 ease-out"
          enter-from-class="opacity-0 -translate-y-2"
          enter-to-class="opacity-100 translate-y-0"
          leave-active-class="transition duration-150 ease-in"
          leave-from-class="opacity-100 translate-y-0"
          leave-to-class="opacity-0 -translate-y-2"
        >
          <div v-if="showKeyPreview" class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-white/5 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-slate-700 dark:text-gray-300">
                Kunci Jawaban Aktif ({{ extractedAnswerKeys.list.length }} Butir)
              </span>
              <span class="text-[10px] text-slate-400 dark:text-gray-500 italic">
                Klik pada huruf jika ingin mengubah kunci jawaban secara cepat
              </span>
            </div>

            <div v-if="extractedAnswerKeys.list.length > 0" class="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 gap-2 max-h-56 overflow-y-auto p-1">
              <div
                v-for="item in extractedAnswerKeys.list"
                :key="item.no"
                class="flex items-center justify-between p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-xs"
              >
                <span class="text-[11px] font-bold text-slate-400 dark:text-gray-500 pl-1">{{ item.no }}.</span>
                <input
                  v-model="manualKeyOverrides[item.no]"
                  :placeholder="item.key ? item.key.toUpperCase() : '-'"
                  maxlength="1"
                  @input="manualKeyOverrides[item.no] = ($event.target as HTMLInputElement).value.toLowerCase()"
                  class="w-6 h-6 rounded-lg text-center text-xs font-black uppercase bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 focus:ring-2 focus:ring-emerald-500/50 outline-none"
                />
              </div>
            </div>

            <div v-else class="text-xs text-amber-600 dark:text-amber-400 italic">
              Tidak ditemukan soal pilihan ganda atau kunci jawaban pada paket soal ini.
            </div>
          </div>
        </Transition>
      </div>

      <!-- STEP 2: Upload / Capture Student LJK Photos -->
      <div class="p-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-xs space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest block">
              2. Ambil Foto / Upload Lembar Jawaban Siswa
            </label>
            <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
              Pilih foto lembar jawaban siswa (LJK) yang sudah diisi. Anda dapat mengupload hingga 5 lembar sekaligus.
            </p>
          </div>

          <div v-if="selectedFiles.length > 0" class="flex items-center gap-2">
            <button
              @click="resetFiles"
              class="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
            >
              <Trash2 :size="13" />
              <span>Hapus Semua Foto</span>
            </button>
          </div>
        </div>

        <!-- Dropzone / Input Area -->
        <div v-if="imagePreviews.length === 0" class="relative group">
          <input
            type="file"
            accept="image/*"
            multiple
            @change="handleFileUpload"
            class="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
          />
          <div class="h-64 rounded-3xl border-2 border-dashed border-slate-300 dark:border-white/15 flex flex-col items-center justify-center gap-3 group-hover:border-emerald-500/50 group-hover:bg-emerald-500/5 transition-all bg-slate-50 dark:bg-slate-800/40 cursor-pointer text-center p-6">
            <div class="w-16 h-16 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
              <Camera :size="32" />
            </div>
            <div>
              <p class="text-sm font-bold text-slate-900 dark:text-white">
                Klik atau Seret Foto Lembar Jawaban di Sini
              </p>
              <p class="text-xs text-slate-500 dark:text-gray-400 mt-1">
                Mendukung format JPG, PNG, WEBP (Maksimal 5 file sekaligus)
              </p>
            </div>
            <span class="inline-flex items-center gap-1.5 px-3 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl text-xs font-bold text-slate-700 dark:text-gray-300 shadow-xs">
              <Upload :size="13" /> Pilih File Gambar
            </span>
          </div>
        </div>

        <!-- Previews when files are selected -->
        <div v-else class="space-y-4">
          <!-- Thumbnail Strip -->
          <div class="flex items-center gap-3 overflow-x-auto pb-2">
            <div
              v-for="(img, idx) in imagePreviews"
              :key="idx"
              @click="activePreviewIndex = idx"
              class="relative shrink-0 w-24 h-28 rounded-2xl overflow-hidden border-2 cursor-pointer transition-all group"
              :class="activePreviewIndex === idx ? 'border-emerald-500 shadow-md ring-2 ring-emerald-500/30' : 'border-slate-200 dark:border-white/10 hover:border-slate-400'"
            >
              <img :src="img" class="w-full h-full object-cover" />
              <div class="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors"></div>
              <span class="absolute bottom-1 left-1 bg-black/70 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md">
                LJK {{ idx + 1 }}
              </span>
              <button
                @click.stop="removeFile(idx)"
                class="absolute top-1 right-1 p-1 bg-rose-500 text-white rounded-md opacity-0 group-hover:opacity-100 transition-opacity"
                title="Hapus gambar ini"
              >
                <Trash2 :size="12" />
              </button>
            </div>

            <!-- Add more button if less than 5 -->
            <label
              v-if="imagePreviews.length < 5"
              class="relative shrink-0 w-24 h-28 rounded-2xl border-2 border-dashed border-slate-300 dark:border-white/15 flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all text-slate-500 dark:text-gray-400"
            >
              <input
                type="file"
                accept="image/*"
                multiple
                @change="handleFileUpload"
                class="hidden"
              />
              <Camera :size="20" />
              <span class="text-[10px] font-bold">+ Tambah</span>
            </label>
          </div>

          <!-- Active Preview Frame -->
          <div class="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-black/5 dark:bg-black/20 max-h-96 flex items-center justify-center p-2">
            <img
              :src="imagePreviews[activePreviewIndex]"
              class="max-h-88 object-contain rounded-xl shadow-xs"
            />
            <div class="absolute top-4 left-4 bg-black/70 backdrop-blur-md text-white text-xs font-bold px-3 py-1.5 rounded-xl">
              Lembar Jawaban {{ activePreviewIndex + 1 }} dari {{ imagePreviews.length }}
            </div>
          </div>
        </div>

        <!-- Action Button: Start Analysis -->
        <button
          @click="analyzeImage"
          :disabled="loading || selectedFiles.length === 0"
          class="w-full bg-linear-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 disabled:opacity-50 text-white py-4 px-6 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-lg shadow-emerald-500/20 active:scale-[0.98] cursor-pointer"
        >
          <Loader2 v-if="loading" class="animate-spin" :size="20" />
          <Sparkles v-else :size="20" />
          <span>
            {{ loading ? 'Sedang Memproses Lembar Jawaban...' : `Analisis & Koreksi ${selectedFiles.length > 0 ? selectedFiles.length + ' Lembar Jawaban' : ''}` }}
          </span>
        </button>
      </div>

      <!-- Loading State Overlay Card -->
      <div v-if="loading" class="min-h-80 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 flex flex-col items-center justify-center p-12 text-center shadow-xs">
        <div class="relative w-24 h-24 mb-6">
          <div class="absolute inset-0 rounded-full border-4 border-emerald-500/20"></div>
          <div class="absolute inset-0 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin"></div>
          <div class="absolute inset-4 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Sparkles :size="32" class="animate-pulse" />
          </div>
        </div>
        <h3 class="text-lg font-bold text-slate-900 dark:text-white mb-1">
          AI Vision Sedang Membaca Lembar Jawaban...
        </h3>
        <p class="text-xs text-slate-500 dark:text-gray-400 max-w-md">
          {{ loadingMessage }}
        </p>
      </div>

      <!-- STEP 3: Scan Results & Correction Details -->
      <div v-if="results && !loading" class="space-y-6 animate-in slide-in-from-bottom duration-500">
        <!-- Summary Cards Grid -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <!-- Student Card -->
          <div class="p-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-xs">
            <div class="flex items-center gap-3 mb-3">
              <div class="p-2 bg-indigo-500/10 rounded-xl text-indigo-600 dark:text-indigo-400">
                <User :size="18" />
              </div>
              <span class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Identitas Siswa</span>
            </div>
            <h4 class="text-base font-bold text-slate-900 dark:text-white truncate">
              {{ results.siswa.nama }}
            </h4>
            <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
              No / NIS: {{ results.siswa.nomor || '-' }}
            </p>
          </div>

          <!-- Subject Card -->
          <div class="p-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-xs">
            <div class="flex items-center gap-3 mb-3">
              <div class="p-2 bg-violet-500/10 rounded-xl text-violet-600 dark:text-violet-400">
                <BookOpen :size="18" />
              </div>
              <span class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Mata Pelajaran</span>
            </div>
            <h4 class="text-base font-bold text-slate-900 dark:text-white truncate">
              {{ results.siswa.mapel }}
            </h4>
            <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
              {{ currentQuiz ? formatExamTitle(currentQuiz) : 'Paket Soal' }}
            </p>
          </div>

          <!-- Final Score Card -->
          <div class="p-6 rounded-3xl border border-emerald-500/30 bg-emerald-500/5 relative overflow-hidden shadow-xs">
            <div class="flex items-center gap-3 mb-2">
              <div class="p-2 bg-emerald-500/10 rounded-xl text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 :size="18" />
              </div>
              <span class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Skor Akhir</span>
            </div>
            <h4 class="text-4xl font-black text-slate-900 dark:text-white">
              {{ results.ringkasan.nilai_persentase }}%
            </h4>
            <p class="text-xs text-emerald-600 dark:text-emerald-500 font-bold mt-1">
              {{ results.ringkasan.benar }} Benar • {{ results.ringkasan.salah }} Salah (dari {{ results.ringkasan.total_soal }} Soal)
            </p>
            <div class="absolute -right-4 -bottom-4 opacity-10 pointer-events-none">
              <CheckCircle2 :size="90" class="text-emerald-600" />
            </div>
          </div>
        </div>

        <!-- Detail Table -->
        <div class="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
          <div class="p-6 border-b border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 class="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardList :size="18" class="text-emerald-600 dark:text-emerald-400" />
                <span>Detail Koreksi per Butir Soal</span>
              </h3>
              <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                Kunci otomatis dicocokkan dengan paket soal. Anda dapat merevisi jawaban atau kunci jika diperlukan.
              </p>
            </div>

            <div class="flex items-center gap-2 flex-wrap">
              <button 
                @click="recalculateAndUpdate"
                class="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-gray-300 rounded-xl transition-colors text-xs font-bold cursor-pointer"
                title="Hitung ulang nilai jika ada kunci yang diubah"
              >
                <RefreshCw :size="13" />
                <span>Hitung Ulang</span>
              </button>
              <button 
                @click="downloadDetailExcel"
                class="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl transition-colors text-xs font-bold cursor-pointer shadow-xs"
              >
                <Download :size="13" />
                <span>Download Excel Siswa</span>
              </button>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-sm">
              <thead>
                <tr class="bg-slate-50 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider">
                  <th class="py-3 px-4 text-center w-16">No</th>
                  <th class="py-3 px-5">Jawaban Siswa</th>
                  <th class="py-3 px-5">Kunci Resmi (Soal)</th>
                  <th class="py-3 px-5 text-center w-36">Status</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-white/5">
                <tr 
                  v-for="item in results.hasil" 
                  :key="item.no" 
                  class="hover:bg-slate-50/60 dark:hover:bg-white/5 transition-colors"
                >
                  <td class="py-3 px-4 text-center text-xs font-bold text-slate-400 dark:text-gray-500">
                    {{ item.no }}
                  </td>
                  <td class="py-3 px-5">
                    <span 
                      class="inline-flex items-center justify-center w-8 h-8 rounded-xl font-bold text-xs uppercase"
                      :class="item.status === 'benar' 
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' 
                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'"
                    >
                      {{ item.jawaban_siswa ? item.jawaban_siswa.toUpperCase() : '-' }}
                    </span>
                  </td>
                  <td class="py-3 px-5">
                    <input 
                      v-model="item.kunci"
                      type="text"
                      maxlength="1"
                      @input="item.kunci = item.kunci ? item.kunci.toLowerCase() : ''"
                      class="w-10 h-8 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 rounded-xl text-center text-xs font-bold text-slate-900 dark:text-white uppercase outline-none focus:ring-2 focus:ring-emerald-500/50"
                    />
                  </td>
                  <td class="py-3 px-5 text-center">
                    <span 
                      v-if="item.status === 'benar'" 
                      class="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-bold bg-emerald-500/10 px-2.5 py-1 rounded-xl"
                    >
                      <CheckCircle2 :size="13" /> BENAR
                    </span>
                    <span 
                      v-else-if="item.status === 'salah'" 
                      class="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400 text-xs font-bold bg-rose-500/10 px-2.5 py-1 rounded-xl"
                    >
                      <XCircle :size="13" /> SALAH
                    </span>
                    <span v-else class="text-xs text-slate-400 font-bold">-</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- History Section (Bottom) -->
      <div v-if="scanHistory.length > 0" class="p-6 rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-xs space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ClipboardList :size="18" class="text-indigo-600 dark:text-indigo-400" />
              <span>Riwayat Hasil Rekap</span>
            </h3>
            <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
              Daftar rekap lembar jawaban siswa yang tersimpan di perangkat Anda
            </p>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <button
              @click="filterCurrentQuizOnly = !filterCurrentQuizOnly"
              class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all border"
              :class="filterCurrentQuizOnly 
                ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' 
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-gray-300 border-slate-200 dark:border-white/10'"
            >
              {{ filterCurrentQuizOnly ? 'Soal Ini Saja' : 'Semua Soal' }}
            </button>
            <button 
              @click="downloadAllHistoryExcel"
              class="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 rounded-xl transition-colors text-xs font-bold cursor-pointer"
            >
              <FileSpreadsheet :size="14" />
              <span>Export Rekap Excel</span>
            </button>
            <button 
              @click="deleteAllHistory"
              class="flex items-center gap-1.5 px-3.5 py-1.5 bg-rose-50 dark:bg-rose-500/10 text-rose-500 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 rounded-xl transition-colors text-xs font-bold cursor-pointer"
            >
              <Trash2 :size="14" />
              <span>Hapus</span>
            </button>
          </div>
        </div>

        <div v-if="filteredScanHistory.length > 0" class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          <div
            v-for="h in filteredScanHistory"
            :key="h.id"
            @click="loadHistory(h)"
            class="p-4 rounded-2xl border border-slate-200 dark:border-white/10 hover:border-emerald-500/50 bg-slate-50/50 dark:bg-slate-800/30 transition-all flex items-center justify-between cursor-pointer group shadow-xs"
          >
            <div class="flex items-center gap-3.5 min-w-0">
              <div class="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-lg shrink-0 group-hover:scale-105 transition-transform">
                {{ h.ringkasan.nilai_persentase }}%
              </div>
              <div class="min-w-0">
                <p class="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {{ h.siswa.nama }}
                </p>
                <p class="text-xs text-slate-500 dark:text-gray-400 truncate">
                  {{ h.siswa.mapel }} • {{ h.ringkasan.benar }}/{{ h.ringkasan.total_soal }} Benar
                </p>
                <p class="text-[10px] text-slate-400 dark:text-gray-500 mt-0.5">
                  {{ h.date ? new Date(h.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-' }}
                </p>
              </div>
            </div>

            <button
              @click.stop="deleteHistory(h.id!)"
              class="p-2 text-slate-400 hover:text-rose-500 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
              title="Hapus data ini"
            >
              <Trash2 :size="16" />
            </button>
          </div>
        </div>

        <div v-else class="text-center py-8 text-xs text-slate-400 dark:text-gray-500 italic">
          Belum ada riwayat rekap untuk soal ini.
        </div>
      </div>
    </div>

    <!-- Modals -->
    <ApiKeyModal :show="showApiKeyModal" @close="showApiKeyModal = false" />
    <ConfirmModal ref="confirmModal" />
  </div>
</template>
