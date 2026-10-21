<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick, type Directive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Plus, Trash2, Download, RotateCcw, PenLine, Save, ImagePlus, X, ChevronLeft, ChevronRight, CheckCircle, AlertCircle, Printer, SlidersHorizontal, ChevronDown, Type } from 'lucide-vue-next'
import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import ImageModule from 'docxtemplater-image-module-free'
import { saveAs } from 'file-saver'
import SearchableSelect from '../../components/SearchableSelect.vue'
import InputInfo from '../../components/InputInfo.vue'
import { useCommonData } from '../../composables/useCommonData'
import ConfirmModal from '../../components/ConfirmModal.vue'
import AppButton from '../../components/AppButton.vue'

interface QuestionItem {
  id: number | string
  tipe: 'pilgan' | 'isian' | 'uraian' | string
  pertanyaan: string
  pilihan: string[]
  kunci: string
  jawaban_singkat: string
  jawaban_referensi: string
  penjelasan: string
  gambar: string | null
  gambarName: string
  gambarWidth?: number
  gambarHeight?: number
  originalIndex?: number
  [key: string]: any
}

interface ManualConfig {
  curriculum: string
  examName: string
  examNameCustom: string
  subject: string
  grade: string
  examDate: string
  examStartTime: string
  examEndTime: string
}

interface ToastState {
  show: boolean
  message: string
  type: 'success' | 'error' | 'info'
}

interface QuizHistoryItem {
  id: string | number
  subject?: string
  grade?: string
  curriculum?: string
  examName?: string
  examNameCustom?: string
  examDate?: string
  examStartTime?: string
  examEndTime?: string
  model?: string
  results?: any[]
  [key: string]: any
}

const { curricula, subjects, grades, examTypes, getAcademicYear } = useCommonData()
const route = useRoute()
const router = useRouter()
const confirmModal = ref<any>(null)

const config = ref<ManualConfig>({
  curriculum: '',
  examName: '',
  examNameCustom: '',
  subject: '',
  grade: '',
  examDate: '',
  examStartTime: '',
  examEndTime: ''
})

const questions = ref<QuestionItem[]>([])

const currentHistoryId = ref<string | number | null>(null)
const sourceModel = ref<string | null>(null)
const showConfig = ref<boolean>(true)

// Font switching state (Default: non-arab / regular font)
const selectedFont = ref<'regular' | 'arabic'>(
  (localStorage.getItem('soal_manual_font') as 'regular' | 'arabic') || 'regular'
)

// Font size state (Default: 15px, range: 12px - 26px)
const fontSize = ref<number>(
  parseInt(localStorage.getItem('soal_manual_font_size') || '15', 10)
)

const setFontSize = (size: number): void => {
  fontSize.value = Math.min(Math.max(size, 12), 26)
  localStorage.setItem('soal_manual_font_size', fontSize.value.toString())
  triggerResizeAll()
}

const increaseFontSize = (): void => {
  setFontSize(fontSize.value + 1)
}

const decreaseFontSize = (): void => {
  setFontSize(fontSize.value - 1)
}

const resetFontSize = (): void => {
  setFontSize(15)
}

const toggleFont = (): void => {
  selectedFont.value = selectedFont.value === 'regular' ? 'arabic' : 'regular'
  localStorage.setItem('soal_manual_font', selectedFont.value)
  showToast(`Font diubah ke: ${selectedFont.value === 'arabic' ? 'Font Arab (Uthman Taha)' : 'Font Reguler'}`, 'info')
  triggerResizeAll()
}

const inputFontClass = computed<string>(() => {
  return selectedFont.value === 'arabic' ? 'font-arabic-ui' : 'font-sans'
})

const inputFontStyle = computed(() => {
  return {
    fontSize: `${fontSize.value}px`,
    lineHeight: selectedFont.value === 'arabic' ? '1.9' : '1.6'
  }
})

const isFromSoalAi = computed<boolean>(() => {
  return route.query.from === 'soal-ai' || (!!sourceModel.value && sourceModel.value !== 'manual')
})

// Floating Action Button (FAB) state & scroll detection
const headerWrapperRef = ref<HTMLElement | null>(null)
const isHeaderHidden = ref<boolean>(false)
const isFabOpen = ref<boolean>(false)

const handleScroll = (): void => {
  if (headerWrapperRef.value) {
    const rect = headerWrapperRef.value.getBoundingClientRect()
    const mainEl = document.querySelector('main')
    const containerTop = mainEl ? mainEl.getBoundingClientRect().top : 0
    isHeaderHidden.value = rect.bottom <= containerTop
  } else {
    const mainEl = document.querySelector('main')
    const scrollY = Math.max(
      mainEl ? mainEl.scrollTop : 0,
      window.scrollY || document.documentElement.scrollTop || 0
    )
    isHeaderHidden.value = scrollY > 120
  }

  if (!isHeaderHidden.value && isFabOpen.value) {
    isFabOpen.value = false
  }
}

const toggleFab = (): void => {
  isFabOpen.value = !isFabOpen.value
}

const closeFab = (): void => {
  isFabOpen.value = false
}

const handleFabSave = (): void => {
  closeFab()
  saveData()
}

const handleFabPrint = (): void => {
  closeFab()
  printPreview()
}

const handleFabDownload = (): void => {
  closeFab()
  downloadAsDocx()
}

const pageTitle = computed<string>(() => {
  if (config.value.subject) {
    const sub = config.value.subject.trim()
    return sub.toLowerCase().startsWith('soal') ? sub : `Soal ${sub}`
  }
  return 'Soal Manual'
})
const toast = ref<ToastState>({
  show: false,
  message: '',
  type: 'success'
})

const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success'): void => {
  toast.value = { show: true, message, type }
  setTimeout(() => {
    toast.value.show = false
  }, 3000)
}

const currentPage = ref<number>(1)
const itemsPerPage = ref<number>(20)
const questionsTopRef = ref<HTMLElement | null>(null)

const totalPages = computed<number>(() => {
  return Math.ceil(questions.value.length / itemsPerPage.value) || 1
})

const paginatedQuestions = computed<QuestionItem[]>(() => {
  const start = (currentPage.value - 1) * itemsPerPage.value
  return questions.value.slice(start, start + itemsPerPage.value).map((q, idx) => {
    // Menambahkan originalIndex tanpa merusak reaktivitas objek asli
    q.originalIndex = start + idx
    return q
  })
})

const setPage = async (page: number): Promise<void> => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
    await nextTick()
    if (questionsTopRef.value) {
      questionsTopRef.value.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}

// Helper untuk menormalisasi data soal dari AI atau riwayat
const normalizeQuestions = (data: any): QuestionItem[] => {
  if (!Array.isArray(data)) return [];
  return data.map((q, i) => {
    let type = q.tipe || '';
    if (!type) {
      if (q.pilihan || q.opsi) type = 'pilgan';
      else if (q.jawaban_singkat) type = 'isian';
      else if (q.jawaban_referensi) type = 'uraian';
      else type = 'pilgan'; // fallback
    }

    // Normalisasi field Jawaban (untuk Isian & Uraian)
    let jawabanSingkat = q.jawaban_singkat || '';
    let jawabanReferensi = q.jawaban_referensi || '';

    if (type === 'isian' && !jawabanSingkat) {
      jawabanSingkat = q.kunci || q.jawaban || q.kunci_jawaban || '';
    } else if (type === 'uraian' && !jawabanReferensi) {
      jawabanReferensi = q.jawaban_referensi || q.kunci || q.jawaban || q.jawaban_lengkap || q.kunci_jawaban || '';
    }

    return {
      id: q.id || (Date.now() + i),
      tipe: type,
      pertanyaan: q.pertanyaan || '',
      pilihan: Array.isArray(q.pilihan) ? [...q.pilihan] : (Array.isArray(q.opsi) ? [...q.opsi] : ['', '', '', '']),
      kunci: q.kunci || q.jawaban || 'a',
      jawaban_singkat: jawabanSingkat,
      jawaban_referensi: jawabanReferensi,
      penjelasan: q.penjelasan || '',
      gambar: q.gambar || null,
      gambarName: q.gambarName || '',
      gambarWidth: q.gambarWidth || 324,
      gambarHeight: q.gambarHeight || 200
    }
  });
}

const loadHistoryToEditor = (id: string | number): boolean => {
  const history: QuizHistoryItem[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
  const historyItem = history.find(h => h.id.toString() === id.toString())
  if (!historyItem) return false

  config.value = {
    curriculum: historyItem.curriculum || '',
    examName: historyItem.examName || '',
    examNameCustom: historyItem.examNameCustom || '',
    subject: historyItem.subject || '',
    grade: historyItem.grade || '',
    examDate: historyItem.examDate || '',
    examStartTime: historyItem.examStartTime || '',
    examEndTime: historyItem.examEndTime || ''
  }

  if (historyItem.results && Array.isArray(historyItem.results)) {
    questions.value = normalizeQuestions(historyItem.results)
  } else {
    questions.value = []
  }

  currentHistoryId.value = historyItem.id
  sourceModel.value = historyItem.model || 'manual'
  if (route.query.from === 'soal-ai' || (historyItem.model && historyItem.model !== 'manual')) {
    showConfig.value = false
  } else {
    showConfig.value = true
  }
  currentPage.value = 1
  return true
}

const resetToNew = (): void => {
  config.value = {
    curriculum: '',
    examName: '',
    examNameCustom: '',
    subject: '',
    grade: '',
    examDate: '',
    examStartTime: '',
    examEndTime: ''
  }
  questions.value = []
  currentHistoryId.value = null
  sourceModel.value = null
  showConfig.value = true
  currentPage.value = 1
  localStorage.removeItem('draft_inputmanual')
}

onMounted(() => {
  const queryId = route.query.id as string | undefined
  if (queryId) {
    const loaded = loadHistoryToEditor(queryId)
    if (!loaded) {
      resetToNew()
    }
  } else {
    resetToNew()
  }

  window.addEventListener('scroll', handleScroll, { capture: true, passive: true })
  handleScroll()
  triggerResizeAll()
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll, true)
})

watch(() => route.query.id, (newId) => {
  if (newId) {
    const loaded = loadHistoryToEditor(newId as string)
    if (!loaded) {
      resetToNew()
    }
  } else {
    resetToNew()
  }
  triggerResizeAll()
})

const formatIndonesianDate = (dateStr?: string): string => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  const dayName = days[date.getDay()];
  const day = date.getDate();
  const monthName = months[date.getMonth()];
  const year = date.getFullYear();

  return `${dayName}, ${day} ${monthName} ${year}`;
}

const formatExamTime = (start?: string, end?: string): string => {
  if (!start || !end) return '';
  const [h1, m1] = start.split(':').map(Number);
  const [h2, m2] = end.split(':').map(Number);

  let totalMinutes = (h2 * 60 + m2) - (h1 * 60 + m1);
  if (totalMinutes < 0) totalMinutes += 24 * 60; // Handle overnight if any

  return `${start} - ${end} ( ${totalMinutes} Menit )`;
}

const printPreview = (): void => {
  if (!isFormValid.value) {
    showToast('Harap lengkapi konfigurasi soal terlebih dahulu.', 'error')
    return
  }

  const printData = {
    config: config.value,
    questions: questions.value
  }

  sessionStorage.setItem('print_soal_data', JSON.stringify(printData))
  router.push('/direktori/print-soal')
}

const resizeElement = (el: HTMLElement | null) => {
  if (!el) return
  el.style.height = 'auto'
  const scrollH = el.scrollHeight
  if (scrollH > 0) {
    el.style.height = `${scrollH + 4}px`
  }
}

// Directive for auto-resizing textarea
const vAutoresize: Directive = {
  mounted: (el: HTMLElement) => {
    el.style.overflowY = 'hidden'
    el.style.boxSizing = 'border-box'
    const resize = () => resizeElement(el)
    el.addEventListener('input', resize)
    window.addEventListener('resize', resize)
    requestAnimationFrame(resize)
    setTimeout(resize, 40)
    setTimeout(resize, 200)
  },
  updated: (el: HTMLElement) => {
    requestAnimationFrame(() => resizeElement(el))
  }
}

const triggerResizeAll = async () => {
  await nextTick()
  if (document.fonts) {
    try {
      await document.fonts.ready
    } catch {
      // ignore
    }
  }
  const runResize = () => {
    const textareas = document.querySelectorAll<HTMLTextAreaElement>('textarea.auto-expand')
    textareas.forEach(el => resizeElement(el))
  }
  requestAnimationFrame(runResize)
  setTimeout(runResize, 50)
  setTimeout(runResize, 250)
}

watch([selectedFont, fontSize, currentPage], () => {
  triggerResizeAll()
})

const addQuestion = (type: string): void => {
  const base = { id: Date.now(), tipe: type, pertanyaan: '', penjelasan: '', gambar: null, gambarName: '' }
  if (type === 'pilgan') {
    questions.value.push({ ...base, pilihan: ['', '', '', ''], kunci: 'a', jawaban_singkat: '', jawaban_referensi: '' })
  } else if (type === 'isian') {
    questions.value.push({ ...base, pilihan: [], kunci: '', jawaban_singkat: '', jawaban_referensi: '' })
  } else if (type === 'uraian') {
    questions.value.push({ ...base, pilihan: [], kunci: '', jawaban_singkat: '', jawaban_referensi: '' })
  }

  // Go to last page
  setTimeout(() => {
    currentPage.value = totalPages.value
  }, 0)
}

// Image handling
const handleImageUpload = (event: Event, index: number): void => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = (e) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      let width = img.width
      let height = img.height

      // Target lebar gambar untuk resolusi tinggi (300 DPI)
      const TARGET_WIDTH = 1012

      // Hanya perkecil jika gambar lebih besar dari target untuk menjaga ketajaman
      if (width > TARGET_WIDTH) {
        height = Math.round((height * TARGET_WIDTH) / width)
        width = TARGET_WIDTH
      }

      canvas.width = width
      canvas.height = height

      const ctx = canvas.getContext('2d')
      if (ctx) {
        // Gunakan kualitas smoothing tertinggi dari browser
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'

        // Gunakan background putih jika gambar memiliki transparansi (opsional, tapi bagus untuk cetak)
        ctx.fillStyle = 'white'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)
      }

      // Gunakan PNG (lossless) agar teks dan garis diagram tetap tajam tanpa artefak kompresi
      questions.value[index].gambar = canvas.toDataURL('image/png')
      questions.value[index].gambarName = file.name
      questions.value[index].gambarWidth = width
      questions.value[index].gambarHeight = height
    }
    img.src = e.target?.result as string
  }
  reader.readAsDataURL(file)
}

const removeImage = (index: number): void => {
  questions.value[index].gambar = null
  questions.value[index].gambarName = ''
}

const removeQuestion = async (index: number): Promise<void> => {
  const result = await confirmModal.value.show(
    'Hapus Soal',
    'Apakah Anda yakin ingin menghapus soal ini? Data yang dihapus tidak dapat dikembalikan.',
    'Ya, Hapus',
    'Batal'
  )
  if (!result) return

  questions.value.splice(index, 1)
  if (currentPage.value > totalPages.value) {
    currentPage.value = Math.max(1, totalPages.value)
  }
}

const resetForm = async (): Promise<void> => {
  const result = await confirmModal.value.show(
    'Reset Form',
    'Apakah Anda yakin ingin mereset semua form dan soal? Semua progres Anda akan hilang.',
    'Ya, Reset Semua',
    'Batal'
  )
  if (result) {
    resetToNew()
    if (route.query.id) {
      router.replace({ query: {} })
    }
  }
}

const saveButtonText = computed<string>(() => {
  if (currentHistoryId.value) {
    return 'Perbarui'
  }
  return 'Simpan'
})

const displayExamName = computed<string>(() => {
  const name = config.value.examName
  const custom = config.value.examNameCustom
  if (name === 'Input Manual') {
    return custom || 'Input Manual'
  }
  return name || ''
})

const isFormValid = computed<boolean>(() => {
  if (isFromSoalAi.value) {
    return questions.value.length > 0
  }
  return !!(config.value.curriculum && config.value.examName && config.value.subject && config.value.grade && questions.value.length > 0)
})

const getLetter = (index: number): string => String.fromCharCode(97 + index)

const hasImageTag = (text?: string): boolean => {
  if (!text) return false
  return /\[Sisipkan gambar:.*?\]/i.test(text) || text.toLowerCase().includes('sisipgambar')
}

// Computed: per-type question number (isian & uraian start from 1, not continuing from pilgan)
const getTypeNumber = (index: number): number => {
  const q = questions.value[index]
  if (!q) return 1
  let count = 0
  for (let i = 0; i <= index; i++) {
    if (questions.value[i].tipe === q.tipe) count++
  }
  return count
}

const downloadAsDocx = async (): Promise<void> => {
  if (!isFormValid.value) return

  if (!config.value.examDate || !config.value.examStartTime || !config.value.examEndTime) {
    showToast('Harap lengkapi hari/tanggal dan waktu ujian di konfigurasi sebelum mengunduh.', 'error')
    showConfig.value = true
    return
  }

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

    const imageOptions = {
      getImage: function (tagValue: string) {
        if (!tagValue) return null;
        const parts = tagValue.split(',');
        const base64str = parts[2];
        if (!base64str) return null;

        const binary_string = window.atob(base64str);
        const len = binary_string.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binary_string.charCodeAt(i);
        }
        return bytes.buffer;
      },
      getSize: function (img: any, tagValue: string) {
        if (!tagValue) return [324, 200]; // Default fallback
        const parts = tagValue.split(',');
        const w = parseInt(parts[0], 10);
        const h = parseInt(parts[1], 10);
        if (!isNaN(w) && !isNaN(h)) {
          // PENTING: Meskipun gambar aslinya high-res (misal 1012px), 
          // kita tetap beri tahu Word untuk menampilkannya di lebar 324 (8.57 cm @ 96 DPI)
          // agar layout tetap konsisten namun gambar terlihat sangat tajam saat dicetak.
          const targetW = 324;
          const targetH = Math.round((h * targetW) / w);
          return [targetW, targetH];
        }
        return [324, 200];
      }
    };

    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      modules: [new ImageModule(imageOptions)]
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

    const mappedResults = sortedQuestions.map(q => {
      let pertanyaan_before = q.pertanyaan;
      let pertanyaan_after = '';

      // Hanya hapus tag [Sisipkan gambar:] jika gambar benar-benar di-upload
      if (q.gambar) {
        const match = q.pertanyaan.match(/\[Sisipkan gambar:.*?\]/i);
        const sisipIndex = q.pertanyaan.toLowerCase().indexOf('sisipgambar');

        if (match) {
          const parts = q.pertanyaan.split(match[0]);
          pertanyaan_before = parts[0] ? parts[0].trimEnd() : '';
          const afterText = parts[1] ? parts[1].trimStart() : '';
          pertanyaan_after = afterText ? '\n' + afterText : '';
        } else if (sisipIndex !== -1) {
          pertanyaan_before = q.pertanyaan.substring(0, sisipIndex).trimEnd();
          const afterText = q.pertanyaan.substring(sisipIndex + 'sisipgambar'.length).trimStart();
          pertanyaan_after = afterText ? '\n' + afterText : '';
        }
      }

      return {
        ...q,
        pertanyaan_before,
        pertanyaan_after,
        kunci: q.tipe === 'pilgan' ? q.kunci : (q.jawaban_singkat || q.jawaban_referensi || ''),
        options: q.pilihan ? q.pilihan.map((opt, idx) => ({
          huruf: String.fromCharCode(97 + idx),
          teks: opt
        })) : [],
        is_mcq: q.tipe === 'pilgan',
        is_isian: q.tipe === 'isian',
        is_essay: q.tipe === 'uraian',
        has_gambar: !!q.gambar,
        gambar_base64: q.gambar ? `${q.gambarWidth || 324},${q.gambarHeight || 200},${q.gambar.split(',')[1]}` : '',
        penjelasan: q.penjelasan || ''
      }
    })

    const totalQuestions = questions.value.length

    const data = {
      type: displayExamName.value,
      thn_ajaran: getAcademicYear(),
      subject: config.value.subject,
      grade: config.value.grade,
      curriculum: config.value.curriculum,
      hari_tgl: formatIndonesianDate(config.value.examDate),
      waktu: formatExamTime(config.value.examStartTime, config.value.examEndTime),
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

    const safeAcademicYear = getAcademicYear().replace(/\//g, '-')
    saveAs(out, `soal_${config.value.subject}_${config.value.grade}_${displayExamName.value}_${safeAcademicYear}.docx`)
  } catch (error: any) {
    console.error(error)
    showToast('Gagal mendownload DOCX: ' + (error?.message || 'Error tidak diketahui'), 'error')
  }
}

const saveData = (): void => {
  if (!isFormValid.value) return;

  try {
    const history: any[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')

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

    const existingEntry = currentHistoryId.value ? history.find(h => h.id.toString() === currentHistoryId.value!.toString()) : null
    const entryId = currentHistoryId.value || Date.now()
    const entry: any = {
      ...existingEntry,
      id: entryId,
      date: existingEntry?.date || new Date().toISOString(),
      lastModified: new Date().toISOString(),
      subject: config.value.subject,
      grade: config.value.grade,
      curriculum: config.value.curriculum,
      examName: config.value.examName,
      examNameCustom: config.value.examNameCustom,
      examDate: config.value.examDate,
      examStartTime: config.value.examStartTime,
      examEndTime: config.value.examEndTime,
      topics: existingEntry?.topics || [],
      pilganCount: pilganCount,
      pilganOptions: 4,
      isianCount: isianCount,
      uraianCount: uraianCount,
      model: existingEntry?.model || sourceModel.value || 'manual',
      results: sortedForSave,
      count: questions.value.length,
      kisiKisi: existingEntry?.kisiKisi
    }

    if (currentHistoryId.value) {
      const indexToUpdate = history.findIndex(h => h.id.toString() === currentHistoryId.value!.toString())
      if (indexToUpdate !== -1) {
        history[indexToUpdate] = entry
      } else {
        history.unshift(entry)
      }
    } else {
      currentHistoryId.value = entryId
      history.unshift(entry)
    }

    // Update URL query with current ID
    if (route.query.id?.toString() !== currentHistoryId.value?.toString()) {
      router.replace({ query: { ...route.query, id: currentHistoryId.value } })
    }

    // Keep last 30 elements
    const updatedHistory = history.slice(0, 30)
    const isUpdate = !!currentHistoryId.value

    localStorage.setItem('quiz_history', JSON.stringify(updatedHistory))
    localStorage.removeItem('draft_inputmanual')
    showToast(`Soal berhasil ${isUpdate ? 'diperbarui' : 'disimpan'} ke riwayat!`, 'success')
  } catch (e) {
    console.error('Failed to save manual questions:', e)
    showToast('Gagal menyimpan soal.', 'error')
  }
}

// Function to paste multiple lines of text into the respective inputs
const handlePastePilgan = (e: ClipboardEvent, questionIndex: number): void => {
  const pasteData = (e.clipboardData || (window as any).clipboardData)?.getData('text') || '';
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
  <div class="space-y-6 animate-in fade-in duration-500 pb-20">

    <!-- Header Section -->
    <div ref="headerWrapperRef">
      <PageHeader
        :title="pageTitle"
        description="Penyusunan dan pengeditan butir soal secara mandiri tanpa AI"
        :icon="PenLine"
        icon-gradient="emerald"
        back-to="/direktori"
        back-label="Kembali"
      >
        <template #badge v-if="currentHistoryId">
          <div
            class="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 rounded-full text-xs font-bold">
            <span class="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
            Mengedit: {{ config.subject || 'Soal' }} ({{ sourceModel === 'manual' ? 'Manual' : 'AI' }})
          </div>
        </template>
        <template #actions>
          <div class="grid grid-cols-2 sm:flex sm:items-center w-full sm:w-auto gap-1.5 sm:gap-2">
            <!-- Tombol Buka / Tutup Konfigurasi (Hanya untuk Soal Manual asli, disembunyikan untuk Soal AI) -->
            <AppButton
              v-if="!isFromSoalAi"
              variant="secondary"
              size="sm"
              :icon="SlidersHorizontal"
              :icon-right="ChevronDown"
              :icon-right-class="['hidden sm:inline transition-transform duration-200', { 'rotate-180': showConfig }]"
              :label="showConfig ? 'Tutup Konfigurasi' : 'Konfigurasi'"
              :title="showConfig ? 'Sembunyikan Konfigurasi' : 'Tampilkan Konfigurasi'"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              :class="{ 'text-indigo-600 dark:text-indigo-400 border-indigo-300 dark:border-indigo-500/30': showConfig }"
              @click="showConfig = !showConfig"
            />

            <!-- Tombol Ganti Font (Default: Reguler) -->
            <AppButton
              variant="secondary"
              size="sm"
              :icon="Type"
              :label="selectedFont === 'arabic' ? 'Font: Arab' : 'Font: Reguler'"
              :title="`Ganti jenis font (saat ini: ${selectedFont === 'arabic' ? 'Arab' : 'Reguler'})`"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              :class="{ 'text-indigo-600 dark:text-indigo-400 border-indigo-300 dark:border-indigo-500/30': selectedFont === 'arabic' }"
              @click="toggleFont"
            />

            <!-- Ukuran Font Stepper di Header -->
            <div class="inline-flex items-center bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-xl px-1.5 py-1 text-xs shadow-xs">
              <button
                type="button"
                @click="decreaseFontSize"
                title="Perkecil Ukuran Font (A-)"
                class="w-6 h-6 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10 rounded font-bold text-slate-600 dark:text-gray-300 transition-colors disabled:opacity-40"
                :disabled="fontSize <= 12"
              >
                A-
              </button>
              <span class="px-1.5 font-bold text-indigo-600 dark:text-indigo-400 text-[11px] min-w-8.5 text-center select-none" title="Ukuran Font Card Soal">
                {{ fontSize }}px
              </span>
              <button
                type="button"
                @click="increaseFontSize"
                title="Perbesar Ukuran Font (A+)"
                class="w-6 h-6 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-white/10 rounded font-bold text-slate-600 dark:text-gray-300 transition-colors disabled:opacity-40"
                :disabled="fontSize >= 26"
              >
                A+
              </button>
            </div>

            <!-- Tombol Simpan Progres -->
            <AppButton
              :variant="isFromSoalAi ? 'primary' : 'secondary'"
              size="sm"
              :icon="Save"
              :label="saveButtonText"
              :title="`${saveButtonText} progres butir soal`"
              :disabled="!isFormValid || questions.length === 0"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              :class="{ 'bg-emerald-600! text-white! border-emerald-600! hover:bg-emerald-700!': isFromSoalAi }"
              @click="saveData"
            />

            <!-- Tombol Pratinjau Cetak (Disembunyikan jika dari Soal AI) -->
            <AppButton
              v-if="!isFromSoalAi"
              variant="secondary"
              size="sm"
              :icon="Printer"
              label="Cetak"
              title="Pratinjau Cetak Soal"
              :disabled="!isFormValid || questions.length === 0"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              @click="printPreview"
            />

            <!-- Tombol Unduh DOCX (Disembunyikan jika dari Soal AI) -->
            <AppButton
              v-if="!isFromSoalAi"
              variant="primary"
              size="sm"
              :icon="Download"
              label="Unduh"
              title="Unduh File DOCX (.docx)"
              :disabled="!isFormValid || questions.length === 0"
              class="btn-xs sm:btn-sm justify-center text-[11px] sm:text-xs last:odd:col-span-2 sm:last:odd:col-span-1"
              @click="downloadAsDocx"
            />
          </div>
        </template>
      </PageHeader>
    </div>

    <div class="flex flex-col gap-8">
      <!-- Config Panel (Disembunyikan jika dari Soal AI) -->
      <div v-if="!isFromSoalAi && showConfig" class="w-full space-y-6">
        <div class=" p-6 rounded-3xl border border-slate-300 dark:border-white/10 space-y-6">

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div class="space-y-2">
              <label
                class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                Kurikulum
              </label>
              <SearchableSelect v-model="config.curriculum" :options="curricula" placeholder="Pilih kurikulum..." />
            </div>

            <div class="space-y-2">
              <label
                class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                Nama Ujian
              </label>
              <SearchableSelect v-model="config.examName" :options="examTypes" placeholder="Pilih nama ujian..." />
              <div v-if="config.examName === 'Input Manual'" class="mt-2">
                <input v-model="config.examNameCustom" type="text" placeholder="Ketik nama ujian..."
                  class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
              </div>
            </div>

            <div class="space-y-2">
              <label
                class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                Mata Pelajaran
              </label>
              <SearchableSelect v-model="config.subject" :options="subjects"
                placeholder="Cari atau pilih mata pelajaran..." />
            </div>

            <div class="space-y-2">
              <label
                class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                Kelas (MI)
              </label>
              <SearchableSelect v-model="config.grade" :options="grades" placeholder="Pilih kelas..." />
            </div>

            <div class="space-y-2">
              <label
                class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                Hari / Tanggal
              </label>
              <input v-model="config.examDate" type="date"
                class="w-full bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
            </div>

            <div class="space-y-2">
              <label
                class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                Waktu Ujian
              </label>
              <div class="flex items-center gap-2">
                <input v-model="config.examStartTime" type="time"
                  class="flex-1 bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
                <span class="text-slate-400">s/d</span>
                <input v-model="config.examEndTime" type="time"
                  class="flex-1 bg-slate-200 dark:bg-slate-900 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
              </div>
              <div v-if="config.examStartTime && config.examEndTime"
                class="mt-1 text-[10px] text-indigo-500 font-bold text-right italic">
                Durasi: {{ formatExamTime(config.examStartTime, config.examEndTime).split('(')[1].replace(')', '') }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Content Area -->
      <div ref="questionsTopRef" class="w-full space-y-6 scroll-mt-6 sm:scroll-mt-8">
        <div class="space-y-6">
          <!-- Typography & View Toolbar for Cards -->
          <div class="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900/60 p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-white/10 shadow-xs">
            <div class="flex items-center gap-2">
              <span class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                <Type :size="14" class="text-indigo-500" />
                Format Teks:
              </span>
              <button
                type="button"
                @click="toggleFont"
                class="px-2.5 py-1 text-xs font-semibold rounded-lg border transition-all cursor-pointer"
                :class="selectedFont === 'arabic' ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300 border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-slate-700'"
              >
                {{ selectedFont === 'arabic' ? 'Font Arab (Uthman Taha)' : 'Font Reguler' }}
              </button>
            </div>

            <div class="flex items-center gap-2">
              <span class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider">Ukuran:</span>
              <div class="inline-flex items-center bg-slate-100 dark:bg-slate-800/80 rounded-xl p-0.5 border border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  @click="decreaseFontSize"
                  :disabled="fontSize <= 12"
                  class="px-2 py-1 text-xs font-bold text-slate-600 dark:text-gray-300 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-all disabled:opacity-40 cursor-pointer"
                  title="Perkecil Font (A-)"
                >
                  A-
                </button>
                <span class="px-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 min-w-9.5 text-center select-none">
                  {{ fontSize }}px
                </span>
                <button
                  type="button"
                  @click="increaseFontSize"
                  :disabled="fontSize >= 26"
                  class="px-2 py-1 text-xs font-bold text-slate-600 dark:text-gray-300 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-all disabled:opacity-40 cursor-pointer"
                  title="Perbesar Font (A+)"
                >
                  A+
                </button>
              </div>

              <!-- Quick size presets -->
              <div class="hidden sm:flex items-center gap-1">
                <button
                  v-for="preset in [13, 15, 18, 22]"
                  :key="preset"
                  type="button"
                  @click="setFontSize(preset)"
                  class="px-2 py-0.5 text-[11px] font-semibold rounded-md transition-all cursor-pointer"
                  :class="fontSize === preset ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold border border-indigo-500/30' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'"
                >
                  {{ preset === 13 ? 'S' : preset === 15 ? 'M' : preset === 18 ? 'L' : 'XL' }}
                </button>
              </div>
            </div>
          </div>

          <!-- Pagination Top -->
          <div v-if="questions.length > itemsPerPage"
            class="flex items-center justify-between bg-white dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200 dark:border-white/5">
            <div class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">
              Halaman {{ currentPage }} dari {{ totalPages }}
            </div>
            <div class="flex gap-2">
              <button @click="setPage(currentPage - 1)" :disabled="currentPage === 1"
                class="p-2 bg-slate-100 dark:bg-white/5 rounded-xl disabled:opacity-30 hover:bg-slate-200 dark:hover:bg-white/10 transition-all border border-slate-200 dark:border-white/10">
                <ChevronLeft :size="18" />
              </button>
              <button @click="setPage(currentPage + 1)" :disabled="currentPage === totalPages"
                class="p-2 bg-slate-100 dark:bg-white/5 rounded-xl disabled:opacity-30 hover:bg-slate-200 dark:hover:bg-white/10 transition-all border border-slate-200 dark:border-white/10">
                <ChevronRight :size="18" />
              </button>
            </div>
          </div>

          <!-- Question List -->
          <div v-for="q in paginatedQuestions" :key="q.id"
            class="p-6 rounded-2xl border border-slate-300 dark:border-white/10 relative">

            <div class="flex justify-between items-start mb-4 gap-4">
              <div class="flex items-center gap-3">
                <span
                  class="flex items-center justify-center w-8 h-8 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold">
                  {{ getTypeNumber(q.originalIndex) }}
                </span>
                <span
                  class="px-2 py-1 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-gray-300 rounded text-xs font-bold uppercase tracking-wider">
                  {{ q.tipe === 'pilgan' ? 'Pilihan Ganda' : (q.tipe === 'isian' ? 'Isian Singkat' : 'Uraian') }}
                </span>
              </div>

              <div class="flex items-center gap-1.5">
                <!-- Custom Font Size Adjuster on Card -->
                <div class="flex items-center bg-slate-100 dark:bg-slate-800/80 rounded-lg p-0.5 border border-slate-200 dark:border-white/5 text-[11px]">
                  <button
                    type="button"
                    @click="decreaseFontSize"
                    :disabled="fontSize <= 12"
                    class="px-1.5 py-0.5 font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white rounded transition-colors disabled:opacity-30 cursor-pointer"
                    title="Perkecil Font Card Soal (A-)"
                  >
                    A-
                  </button>
                  <span class="px-1 font-semibold text-indigo-600 dark:text-indigo-400 text-[10px] min-w-7 text-center select-none">
                    {{ fontSize }}px
                  </span>
                  <button
                    type="button"
                    @click="increaseFontSize"
                    :disabled="fontSize >= 26"
                    class="px-1.5 py-0.5 font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white rounded transition-colors disabled:opacity-30 cursor-pointer"
                    title="Perbesar Font Card Soal (A+)"
                  >
                    A+
                  </button>
                </div>

                <button @click="removeQuestion(q.originalIndex)"
                  class="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-colors cursor-pointer"
                  title="Hapus Soal">
                  <Trash2 :size="18" />
                </button>
              </div>
            </div>

            <!-- Pertanyaan -->
            <div class="space-y-2 mb-4">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Pertanyaan</label>
              <textarea v-model="q.pertanyaan" v-autoresize rows="1" dir="auto"
                :class="['w-full bg-white dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-xl py-3 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-colors disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 resize-none auto-expand', inputFontClass]"
                :style="inputFontStyle"
                placeholder="Ketik pertanyaan..."></textarea>
            </div>

            <!-- Gambar Soal (muncul jika ada tag sisipgambar) -->
            <div v-if="hasImageTag(q.pertanyaan) || q.gambar"
              class="space-y-2 mb-4 animate-in slide-in-from-top-2 duration-300">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase flex items-center gap-2">
                <ImagePlus :size="14" />
                Gambar Soal
                <span v-if="hasImageTag(q.pertanyaan) && !q.gambar"
                  class="text-[10px] text-indigo-500 lowercase font-normal">(Tag terdeteksi: silakan upload)</span>
              </label>
              <div v-if="q.gambar" class="relative inline-block">
                <img :src="q.gambar" :alt="q.gambarName"
                  class="max-h-40 rounded-xl border border-slate-300 dark:border-white/10 object-contain bg-white dark:bg-slate-900" />
                <button @click="removeImage(q.originalIndex)"
                  class="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full shadow-sm hover:bg-red-600 transition-colors">
                  <X :size="14" />
                </button>
                <p class="text-[10px] text-slate-400 mt-1 truncate max-w-50">{{ q.gambarName }}</p>
              </div>
              <label v-else
                class="flex items-center gap-3 px-4 py-3 bg-slate-100 dark:bg-slate-800/50 border-2 border-dashed border-slate-300 dark:border-white/10 rounded-xl cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-500/5 transition-all">
                <ImagePlus :size="20" class="text-slate-400" />
                <span class="text-sm text-slate-500 dark:text-gray-400">Klik untuk upload gambar...</span>
                <input type="file" accept="image/*" class="hidden"
                  @change="handleImageUpload($event, q.originalIndex)" />
              </label>
            </div>

            <!-- Pilgan -->
            <div v-if="q.tipe === 'pilgan'" class="space-y-3">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase mb-2 block">Pilihan Jawaban
                (Bisa di-paste beberapa baris di input pertama)</label>
              <div v-for="(opt, optIdx) in q.pilihan" :key="'opt' + optIdx" class="flex items-start gap-3">
                <div
                  class="w-8 h-8 flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded font-bold text-slate-600 dark:text-gray-400 text-sm shrink-0 mt-1">
                  {{ getLetter(optIdx) }}
                </div>
                <textarea
                  v-model="q.pilihan[optIdx]"
                  v-autoresize
                  rows="1"
                  dir="auto"
                  @paste="optIdx === 0 ? handlePastePilgan($event, q.originalIndex) : null"
                  :class="['grow bg-white dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-lg py-2.5 px-3 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-colors disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 resize-none auto-expand', inputFontClass]"
                  :style="inputFontStyle"
                  placeholder="Isi opsi..."></textarea>
              </div>

              <!-- Kunci Pilgan -->
              <div class="mt-4 pt-4 border-t border-slate-200 dark:border-white/5 inline-flex items-center gap-3">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Kunci Jawaban</label>
                <select v-model="q.kunci"
                  class="bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-lg py-1.5 px-3 text-sm font-bold text-indigo-600 dark:text-indigo-400 outline-none cursor-pointer disabled:opacity-70">
                  <option v-for="(_, optIdx) in q.pilihan" :key="optIdx" :value="getLetter(optIdx)">{{ getLetter(optIdx)
                    }}</option>
                </select>
              </div>
            </div>

            <!-- Isian Singkat -->
            <div v-else-if="q.tipe === 'isian'" class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Kunci Jawaban</label>
              <textarea
                v-model="q.jawaban_singkat"
                v-autoresize
                rows="1"
                dir="auto"
                :class="['w-full bg-white dark:bg-slate-900/50 border border-green-300 dark:border-green-500/30 rounded-xl py-2.5 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-green-500/50 outline-none transition-colors disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 resize-none auto-expand', inputFontClass]"
                :style="inputFontStyle"
                placeholder="Kunci jawaban (opsional)..."></textarea>
            </div>

            <!-- Uraian -->
            <div v-else-if="q.tipe === 'uraian'" class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Kunci / Referensi
                Jawaban</label>
              <textarea v-model="q.jawaban_referensi" v-autoresize rows="1" dir="auto"
                :class="['w-full bg-white dark:bg-slate-900/50 border border-green-300 dark:border-green-500/30 rounded-xl py-2.5 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-green-500/50 outline-none transition-colors disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 resize-none auto-expand', inputFontClass]"
                :style="inputFontStyle"
                placeholder="Pedoman penskoran / kunci jawaban (opsional)..."></textarea>
            </div>

            <!-- Penjelasan (opsional) -->
            <div class="space-y-2 mt-4 pt-4 border-t border-slate-200 dark:border-white/5">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Penjelasan Jawaban
                (Opsional)</label>
              <textarea v-model="q.penjelasan" v-autoresize rows="1" dir="auto"
                :class="['w-full bg-white dark:bg-slate-900/50 border border-indigo-200 dark:border-indigo-500/20 rounded-xl py-2.5 px-4 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-colors disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 resize-none auto-expand', inputFontClass]"
                :style="inputFontStyle"
                placeholder="Tambahkan penjelasan atau pembahasan soal..."></textarea>
            </div>
          </div>

          <!-- Add Buttons Container -->
          <div class="grid grid-cols-1 sm:flex sm:flex-wrap gap-3">
            <button @click="addQuestion('pilgan')"
              class="flex items-center justify-center gap-2 px-4 py-3 bg-purple-500/10 text-purple-600 dark:text-purple-400 hover:bg-purple-500/20 rounded-2xl transition-all font-bold text-sm border border-purple-500/20 sm:flex-1">
              <Plus :size="18" /> <span class="whitespace-nowrap">Pilihan Ganda</span>
            </button>
            <button @click="addQuestion('isian')"
              class="flex items-center justify-center gap-2 px-4 py-3 bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 rounded-2xl transition-all font-bold text-sm border border-blue-500/20 sm:flex-1">
              <Plus :size="18" /> <span class="whitespace-nowrap">Isian Singkat</span>
            </button>
            <button @click="addQuestion('uraian')"
              class="flex items-center justify-center gap-2 px-4 py-3 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20 rounded-2xl transition-all font-bold text-sm border border-indigo-500/20 sm:flex-1">
              <Plus :size="18" /> <span class="whitespace-nowrap">Uraian</span>
            </button>
          </div>

          <!-- Pagination Bottom -->
          <div v-if="questions.length > itemsPerPage"
            class="flex items-center justify-between bg-white dark:bg-slate-900/50 p-4 mb-20 rounded-2xl border border-slate-200 dark:border-white/5">
            <div class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">
              Halaman {{ currentPage }} dari {{ totalPages }}
            </div>
            <div class="flex gap-2">
              <button @click="setPage(currentPage - 1)" :disabled="currentPage === 1"
                class="p-2 bg-slate-100 dark:bg-white/5 rounded-xl disabled:opacity-30 hover:bg-slate-200 dark:hover:bg-white/10 transition-all border border-slate-200 dark:border-white/10">
                <ChevronLeft :size="18" />
              </button>
              <button @click="setPage(currentPage + 1)" :disabled="currentPage === totalPages"
                class="p-2 bg-slate-100 dark:bg-white/5 rounded-xl disabled:opacity-30 hover:bg-slate-200 dark:hover:bg-white/10 transition-all border border-slate-200 dark:border-white/10">
                <ChevronRight :size="18" />
              </button>
            </div>
          </div>

        </div>
      </div>

    <!-- Backdrop for click-away -->
    <div
      v-if="!isFromSoalAi && isFabOpen"
      class="fixed inset-0 z-30 bg-black/10 dark:bg-black/20 backdrop-blur-[1px] transition-opacity"
      @click="closeFab"
    ></div>

    <!-- Floating Action Button in Bottom-Right Corner -->
    <transition
      enter-active-class="transition-all duration-300 ease-out"
      enter-from-class="opacity-0 translate-y-8 scale-75"
      enter-to-class="opacity-100 translate-y-0 scale-100"
      leave-active-class="transition-all duration-200 ease-in"
      leave-from-class="opacity-100 translate-y-0 scale-100"
      leave-to-class="opacity-0 translate-y-8 scale-75"
    >
      <div
        v-if="questions.length > 0 && isHeaderHidden"
        class="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-40 flex flex-col items-end gap-3 print:hidden"
      >
        <!-- Speed Dial Actions (Hanya jika Soal Manual biasa dengan multiple actions) -->
        <transition
          enter-active-class="transition-all duration-200 ease-out"
          enter-from-class="opacity-0 translate-y-4 scale-95"
          enter-to-class="opacity-100 translate-y-0 scale-100"
          leave-active-class="transition-all duration-150 ease-in"
          leave-from-class="opacity-100 translate-y-0 scale-100"
          leave-to-class="opacity-0 translate-y-3 scale-95"
        >
          <div v-if="!isFromSoalAi && isFabOpen" class="flex flex-col items-end gap-2.5">
            <!-- Tombol Ganti Font -->
            <div class="flex items-center gap-2.5 group">
              <span class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-900/85 dark:bg-slate-800 text-white shadow-md backdrop-blur-xs select-none">
                {{ selectedFont === 'arabic' ? 'Font: Arab' : 'Font: Reguler' }}
              </span>
              <button
                type="button"
                @click="toggleFont"
                class="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-slate-700 hover:bg-slate-600 text-white shadow-lg hover:shadow-slate-600/30 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                :title="`Ganti jenis font (saat ini: ${selectedFont === 'arabic' ? 'Arab' : 'Reguler'})`"
                aria-label="Ganti Font"
              >
                <Type :size="20" />
              </button>
            </div>

            <!-- Tombol Unduh -->
            <div class="flex items-center gap-2.5 group">
              <span class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-900/85 dark:bg-slate-800 text-white shadow-md backdrop-blur-xs select-none">
                Unduh DOCX
              </span>
              <button
                type="button"
                @click="handleFabDownload"
                :disabled="!isFormValid"
                class="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white shadow-lg hover:shadow-indigo-500/30 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                title="Unduh File DOCX (.docx)"
                aria-label="Unduh DOCX"
              >
                <Download :size="20" />
              </button>
            </div>

            <!-- Tombol Cetak -->
            <div class="flex items-center gap-2.5 group">
              <span class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-900/85 dark:bg-slate-800 text-white shadow-md backdrop-blur-xs select-none">
                Pratinjau Cetak
              </span>
              <button
                type="button"
                @click="handleFabPrint"
                :disabled="!isFormValid"
                class="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white shadow-lg hover:shadow-slate-700/30 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                title="Pratinjau Cetak Soal"
                aria-label="Pratinjau Cetak Soal"
              >
                <Printer :size="20" />
              </button>
            </div>

            <!-- Tombol Simpan -->
            <div class="flex items-center gap-2.5 group">
              <span class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-900/85 dark:bg-slate-800 text-white shadow-md backdrop-blur-xs select-none">
                {{ saveButtonText }}
              </span>
              <button
                type="button"
                @click="handleFabSave"
                :disabled="!isFormValid"
                class="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white shadow-lg hover:shadow-emerald-500/30 flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                :title="`${saveButtonText} Progres`"
                :aria-label="saveButtonText"
              >
                <Save :size="20" />
              </button>
            </div>
          </div>
        </transition>

        <!-- Main Action Button (FAB) -->
        <!-- Jika berasal dari Soal AI: Cukup 1 tombol Simpan langsung -->
        <button
          v-if="isFromSoalAi"
          type="button"
          @click="saveData"
          :disabled="!isFormValid"
          class="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white shadow-xl hover:shadow-emerald-500/35 flex items-center justify-center transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer focus:outline-hidden ring-4 ring-white/20 dark:ring-white/10 group"
          :title="`${saveButtonText} Progres Soal`"
          :aria-label="saveButtonText"
        >
          <Save :size="24" class="transition-transform group-hover:scale-110" />
        </button>

        <!-- Jika Soal Manual Asli: Tampilkan speed dial (Unduh, Cetak, Simpan) -->
        <button
          v-else
          type="button"
          @click="toggleFab"
          class="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-linear-to-br from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-xl hover:shadow-indigo-500/35 flex items-center justify-center transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer focus:outline-hidden ring-4 ring-white/20 dark:ring-white/10"
          :class="{ 'rotate-45 bg-slate-800! dark:bg-slate-700! ring-slate-800/20! shadow-slate-900/40': isFabOpen }"
          :title="isFabOpen ? 'Tutup menu aksi' : 'Menu aksi soal'"
          aria-label="Menu Aksi"
        >
          <Plus :size="24" class="transition-transform duration-300" />
        </button>
      </div>
    </transition>

    </div>
    <ConfirmModal ref="confirmModal" />

    <!-- Toast Notification -->
    <Transition enter-active-class="transition duration-300 ease-out" enter-from-class="-translate-y-4 opacity-0"
      enter-to-class="translate-y-0 opacity-100" leave-active-class="transition duration-200 ease-in"
      leave-from-class="opacity-100" leave-to-class="opacity-0">
      <div v-if="toast.show" class="fixed top-6 left-1/2 -translate-x-1/2 z-100 w-full max-w-sm px-4">
        <div :class="toast.type === 'success' ? 'bg-emerald-500 ' : 'bg-red-500 '"
          class="flex items-center gap-3 p-4 rounded-2xl shadow-sm text-white">
          <CheckCircle v-if="toast.type === 'success'" :size="20" />
          <AlertCircle v-else :size="20" />
          <span class="text-sm font-bold">{{ toast.message }}</span>
        </div>
      </div>
    </Transition>
  </div>
</template>
