<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Plus, Trash2, Download, RotateCcw, PenLine, Save, FilePlus, History, Info, ImagePlus, X, ChevronLeft, ChevronRight, CheckCircle, AlertCircle, Printer } from 'lucide-vue-next'
import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import ImageModule from 'docxtemplater-image-module-free'
import { saveAs } from 'file-saver'
import SearchableSelect from '../components/SearchableSelect.vue'
import InputInfo from '../components/InputInfo.vue'
import { useCommonData } from '../composables/useCommonData'
import ConfirmModal from '../components/ConfirmModal.vue'

const { curricula, subjects, grades, examTypes, getAcademicYear } = useCommonData()
const route = useRoute()
const router = useRouter()
const confirmModal = ref(null)
const showActionModal = ref(false)

const config = ref({
  curriculum: '',
  examName: '',
  examNameCustom: '',
  subject: '',
  grade: '',
  examDate: '',
  examStartTime: '',
  examEndTime: ''
})

const questions = ref([])

const activeTab = ref('baru') // 'baru' or 'riwayat'
const quizHistory = ref([])
const selectedHistoryIndex = ref(-1)
const currentHistoryId = ref(null)
const sourceModel = ref(null)
const previewConfig = ref({
  curriculum: '',
  examName: '',
  examNameCustom: '',
  subject: '',
  grade: ''
})
const previewQuestions = ref([])
const toast = ref({
  show: false,
  message: '',
  type: 'success'
})

const showToast = (message, type = 'success') => {
  toast.value = { show: true, message, type }
  setTimeout(() => {
    toast.value.show = false
  }, 3000)
}

const currentPage = ref(1)
const itemsPerPage = ref(5)

const totalPages = computed(() => {
  const source = activeTab.value === 'baru' ? questions.value : previewQuestions.value
  return Math.ceil(source.length / itemsPerPage.value) || 1
})

const paginatedQuestions = computed(() => {
  const start = (currentPage.value - 1) * itemsPerPage.value
  const source = activeTab.value === 'baru' ? questions.value : previewQuestions.value
  return source.slice(start, start + itemsPerPage.value).map((q, idx) => {
    // Menambahkan originalIndex tanpa merusak reaktivitas objek asli
    q.originalIndex = start + idx
    return q
  })
})

const setPage = (page) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
  }
}

onMounted(() => {
  const history = JSON.parse(localStorage.getItem('quiz_history') || '[]')
  quizHistory.value = history

  // Restore draft
  const draft = localStorage.getItem('draft_inputmanual')
  if (draft) {
    try {
      const parsedDraft = JSON.parse(draft)
      config.value = parsedDraft.config || config.value
      questions.value = parsedDraft.questions || questions.value
    } catch (e) {
      console.error('Failed to parse draft_inputmanual:', e)
    }
  }

  const queryId = route.query.id
  if (queryId) {
    const index = history.findIndex(h => h.id.toString() === queryId.toString())
    if (index !== -1) {
      activeTab.value = 'riwayat'
      selectHistory(index)
    }
  }
})

// Auto-save draft
watch([config, questions], () => {
  localStorage.setItem('draft_inputmanual', JSON.stringify({
    config: config.value,
    questions: questions.value
  }))
}, { deep: true })

// Helper untuk menormalisasi data soal dari AI atau riwayat
const normalizeQuestions = (data) => {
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

const selectHistory = (index) => {
  selectedHistoryIndex.value = index
  const history = quizHistory.value[index]
  if (history) {
    previewConfig.value = {
      curriculum: history.curriculum || '',
      examName: history.examName || '',
      examNameCustom: history.examNameCustom || '',
      subject: history.subject || '',
      grade: history.grade || '',
      examDate: history.examDate || '',
      examStartTime: history.examStartTime || '',
      examEndTime: history.examEndTime || ''
    }

    if (history.results && Array.isArray(history.results)) {
      previewQuestions.value = normalizeQuestions(history.results)
    } else {
      previewQuestions.value = []
    }

    // Reset page when selecting new history
    currentPage.value = 1
  }
}

const copyHistoryToEditor = () => {
  if (selectedHistoryIndex.value === -1) return

  const history = quizHistory.value[selectedHistoryIndex.value]
  config.value = { ...previewConfig.value }

  if (history.model === 'manual') {
    // Jika tipe manual, pertahankan ID asli agar bisa "Update/Perbarui"
    questions.value = previewQuestions.value.map(q => ({ ...q }))
    currentHistoryId.value = history.id
    sourceModel.value = 'manual'
    showToast('Soal dimuat untuk diperbarui!', 'success')
  } else {
    // Jika dari AI, buat ID baru agar menjadi "Simpan" sebagai draf baru
    questions.value = previewQuestions.value.map((q, i) => ({
      ...q,
      id: Date.now() + i
    }))
    currentHistoryId.value = null
    sourceModel.value = 'manual'
    showToast('Soal AI dimuat sebagai draf baru!', 'success')
  }

  activeTab.value = 'baru'
}

const formatIndonesianDate = (dateStr) => {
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

const formatExamTime = (start, end) => {
  if (!start || !end) return '';
  const [h1, m1] = start.split(':').map(Number);
  const [h2, m2] = end.split(':').map(Number);

  let totalMinutes = (h2 * 60 + m2) - (h1 * 60 + m1);
  if (totalMinutes < 0) totalMinutes += 24 * 60; // Handle overnight if any

  return `${start} - ${end} ( ${totalMinutes} Menit )`;
}

const printPreview = () => {
  if (!isFormValid.value) {
    showToast('Harap lengkapi konfigurasi soal terlebih dahulu.', 'error')
    return
  }

  const printData = {
    config: config.value,
    questions: questions.value
  }

  sessionStorage.setItem('print_soal_data', JSON.stringify(printData))
  router.push('/print-soal')
}

// Directive for auto-resizing textarea
const vAutoresize = {
  mounted: (el) => {
    el.style.overflowY = 'hidden'
    const resize = () => {
      el.style.height = 'auto'
      el.style.height = (el.scrollHeight) + 'px'
    }
    el.addEventListener('input', resize)
    window.addEventListener('resize', resize)
    setTimeout(resize, 0)
  },
  updated: (el) => {
    el.style.height = 'auto'
    el.style.height = (el.scrollHeight) + 'px'
  }
}

const addQuestion = (type) => {
  const base = { id: Date.now(), tipe: type, pertanyaan: '', penjelasan: '', gambar: null, gambarName: '' }
  if (type === 'pilgan') {
    questions.value.push({ ...base, pilihan: ['', '', '', ''], kunci: 'a' })
  } else if (type === 'isian') {
    questions.value.push({ ...base, jawaban_singkat: '' })
  } else if (type === 'uraian') {
    questions.value.push({ ...base, jawaban_referensi: '' })
  }

  // Go to last page
  setTimeout(() => {
    currentPage.value = totalPages.value
  }, 0)
}

// Image handling
const handleImageUpload = (event, index) => {
  const file = event.target.files[0]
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
      // Gunakan kualitas smoothing tertinggi dari browser
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'

      // Gunakan background putih jika gambar memiliki transparansi (opsional, tapi bagus untuk cetak)
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(img, 0, 0, width, height)

      // Gunakan PNG (lossless) agar teks dan garis diagram tetap tajam tanpa artefak kompresi
      questions.value[index].gambar = canvas.toDataURL('image/png')
      questions.value[index].gambarName = file.name
      questions.value[index].gambarWidth = width
      questions.value[index].gambarHeight = height
    }
    img.src = e.target.result
  }
  reader.readAsDataURL(file)
}

const removeImage = (index) => {
  questions.value[index].gambar = null
  questions.value[index].gambarName = ''
}

const removeQuestion = async (index) => {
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

const resetForm = async () => {
  const result = await confirmModal.value.show(
    'Reset Form',
    'Apakah Anda yakin ingin mereset semua form dan soal? Semua progres Anda akan hilang.',
    'Ya, Reset Semua',
    'Batal'
  )
  if (result) {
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
    selectedHistoryIndex.value = -1
    localStorage.removeItem('draft_inputmanual')
  }
}

const saveButtonText = computed(() => {
  if (currentHistoryId.value && sourceModel.value === 'manual') {
    return 'Perbarui'
  }
  return 'Simpan'
})

const displayExamName = computed(() => {
  const name = config.value.examName
  const custom = config.value.examNameCustom
  if (name === 'Input Manual') {
    return custom || 'Input Manual'
  }
  return name || ''
})

const isFormValid = computed(() => {
  return config.value.curriculum && config.value.examName && config.value.subject && config.value.grade && config.value.examDate && config.value.examStartTime && config.value.examEndTime && questions.value.length > 0;
})

const getLetter = (index) => String.fromCharCode(97 + index)

const hasImageTag = (text) => {
  if (!text) return false
  return /\[Sisipkan gambar:.*?\]/i.test(text) || text.toLowerCase().includes('sisipgambar')
}

// Computed: per-type question number (isian & uraian start from 1, not continuing from pilgan)
const getTypeNumber = (index) => {
  const source = activeTab.value === 'baru' ? questions.value : previewQuestions.value
  const q = source[index]
  if (!q) return 1
  let count = 0
  for (let i = 0; i <= index; i++) {
    if (source[i].tipe === q.tipe) count++
  }
  return count
}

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

    const imageOptions = {
      getImage: function (tagValue, tagName) {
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
      getSize: function (img, tagValue, tagName) {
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
  } catch (error) {
    console.error(error)
    showToast('Gagal mendownload DOCX: ' + error.message, 'error')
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
      examDate: config.value.examDate,
      examStartTime: config.value.examStartTime,
      examEndTime: config.value.examEndTime,
      topics: [],
      pilganCount: pilganCount,
      pilganOptions: 4,
      isianCount: isianCount,
      uraianCount: uraianCount,
      model: 'manual',
      results: sortedForSave,
      count: questions.value.length
    }

    if (currentHistoryId.value && sourceModel.value === 'manual') {
      // UPDATE existing manual entry
      const indexToUpdate = history.findIndex(h => h.id.toString() === currentHistoryId.value.toString())
      if (indexToUpdate !== -1) {
        // Move to top and update
        history.splice(indexToUpdate, 1)
        entry.id = currentHistoryId.value
        history.unshift(entry)
      } else {
        // ID not found, save as new
        entry.id = Date.now()
        currentHistoryId.value = entry.id
        sourceModel.value = 'manual'
        history.unshift(entry)
      }
    } else {
      // NEW entry (from AI source or fresh start)
      entry.id = Date.now()
      currentHistoryId.value = entry.id
      sourceModel.value = 'manual' // Now it is a manual item
      history.unshift(entry)
    }

    // Update URL query with current ID
    if (route.query.id?.toString() !== currentHistoryId.value?.toString()) {
      router.replace({ query: { ...route.query, id: currentHistoryId.value } })
    }

    // Keep last 15 elements
    const updatedHistory = history.slice(0, 15)
    const isUpdate = currentHistoryId.value && sourceModel.value === 'manual'

    localStorage.setItem('quiz_history', JSON.stringify(updatedHistory))
    quizHistory.value = updatedHistory
    localStorage.removeItem('draft_inputmanual')
    showToast(`Soal berhasil ${isUpdate ? 'diperbarui' : 'disimpan'} ke riwayat!`, 'success')
  } catch (e) {
    console.error('Failed to save manual questions:', e)
    showToast('Gagal menyimpan soal.', 'error')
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
  <div class="space-y-8 animate-in fade-in duration-500">

    <div class="flex flex-col gap-8">
      <!-- Config Panel -->
      <div class="w-full space-y-6">
        <div class=" p-6 rounded-3xl border border-slate-300 dark:border-white/10 space-y-6">

          <!-- Tab Switcher -->
          <div class="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-white/10">
            <button @click="activeTab = 'baru'"
              :class="activeTab === 'baru' ? 'bg-white dark:bg-white/10 shadow-sm text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-gray-400 hover:text-slate-700 dark:hover:text-gray-200'"
              class="flex-1 py-2 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-2">
              <FilePlus :size="14" />
              Mulai Baru
            </button>
            <button @click="activeTab = 'riwayat'"
              :class="activeTab === 'riwayat' ? 'bg-white dark:bg-white/10 shadow-sm text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-gray-400 hover:text-slate-700 dark:hover:text-gray-200'"
              class="flex-1 py-2 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-2">
              <History :size="14" />
              Ambil Dari Riwayat
            </button>
          </div>

          <div v-if="activeTab === 'riwayat'" class="space-y-4">
            <div
              class="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-[10px] uppercase tracking-widest px-1">
              <History :size="14" />
              Pilih Riwayat Soal (Data akan disalin sebagai soal baru)
            </div>

            <div v-if="quizHistory.length === 0"
              class="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-3">
              <Info :size="16" class="text-amber-500 shrink-0 mt-0.5" />
              <p class="text-xs text-amber-600 dark:text-amber-400 leading-relaxed font-medium">Belum ada riwayat
                pembuatan soal. Silakan mulai buat soal baru.</p>
            </div>

            <div v-else class="space-y-2 max-h-[220px] overflow-y-auto pr-2 custom-scrollbar">
              <button v-for="(history, index) in quizHistory" :key="history.id" @click="selectHistory(index)"
                :class="selectedHistoryIndex === index ? 'border-indigo-500 bg-indigo-500/5 ring-1 ring-indigo-500' : 'border-slate-300 dark:border-white/10 hover:border-indigo-500/50 hover:bg-slate-100 dark:hover:bg-white/5'"
                class="w-full text-left p-4 rounded-xl border transition-all">
                <div class="flex flex-col gap-0.5 mb-2">
                  <span class="text-sm font-bold text-slate-900 dark:text-white">{{ history.subject }}</span>
                  <span class="text-[10px] text-slate-500 dark:text-gray-400 font-medium">
                    {{ history.examName === 'Input Manual' ? history.examNameCustom || 'Input Manual' : history.examName
                    }}
                  </span>
                  <span class="text-[9px] text-slate-400 dark:text-gray-500 font-medium mt-1">{{ new
                    Date(history.date).toLocaleDateString('id-ID') }}</span>
                </div>
                <div class="flex flex-wrap gap-2">
                  <span
                    :class="history.model === 'manual' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-purple-500/10 text-purple-600 dark:text-purple-400'"
                    class="text-[10px] px-1.5 py-0.5 rounded-md font-bold uppercase border border-current/10">
                    {{ history.model === 'manual' ? 'Manual' : 'AI' }}
                  </span>
                  <span
                    class="text-[10px] px-1.5 py-0.5 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-md font-bold uppercase">{{
                    history.curriculum }}</span>
                  <span
                    class="text-[10px] px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-gray-400 rounded-md font-bold">Kelas
                    {{ history.grade }}</span>
                  <span
                    class="text-[10px] px-1.5 py-0.5 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-gray-400 rounded-md font-bold">{{
                    history.count }} soal</span>
                </div>
              </button>
            </div>

            <div v-if="selectedHistoryIndex !== -1" class="pt-2">
              <button @click="copyHistoryToEditor"
                class="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-sm active:scale-[0.98]">
                <PenLine :size="18" />
                Edit & Gunakan Soal Ini
              </button>
            </div>
          </div>

          <div v-if="activeTab === 'baru'" class="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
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
      <div class="w-full space-y-6">
        <div class="space-y-6">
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
              <button v-if="activeTab === 'baru'" @click="removeQuestion(q.originalIndex)"
                class="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-colors">
                <Trash2 :size="18" />
              </button>
            </div>

            <!-- Pertanyaan -->
            <div class="space-y-2 mb-4">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Pertanyaan</label>
              <textarea v-model="q.pertanyaan" v-autoresize :disabled="activeTab === 'riwayat'" rows="1"
                class="w-full bg-white dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-xl py-3 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 resize-none font-arabic-ui text-left"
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
                <button v-if="activeTab === 'baru'" @click="removeImage(q.originalIndex)"
                  class="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full shadow-sm hover:bg-red-600 transition-colors">
                  <X :size="14" />
                </button>
                <p class="text-[10px] text-slate-400 mt-1 truncate max-w-[200px]">{{ q.gambarName }}</p>
              </div>
              <label v-else-if="activeTab === 'baru'"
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
              <div v-for="(opt, optIdx) in q.pilihan" :key="'opt' + optIdx" class="flex items-center gap-3">
                <div
                  class="w-8 h-8 flex items-center justify-center bg-slate-100 dark:bg-slate-800 rounded font-bold text-slate-600 dark:text-gray-400 text-sm shrink-0">
                  {{ getLetter(optIdx) }}
                </div>
                <input type="text" v-model="q.pilihan[optIdx]" :disabled="activeTab === 'riwayat'"
                  @paste="optIdx === 0 ? handlePastePilgan($event, q.originalIndex) : null"
                  class="flex-grow bg-white dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-lg py-2 px-3 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 font-arabic-ui text-left"
                  placeholder="Isi opsi..." />
              </div>

              <!-- Kunci Pilgan -->
              <div class="mt-4 pt-4 border-t border-slate-200 dark:border-white/5 inline-flex items-center gap-3">
                <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Kunci Jawaban</label>
                <select v-model="q.kunci" :disabled="activeTab === 'riwayat'"
                  class="bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-lg py-1.5 px-3 text-sm font-bold text-indigo-600 dark:text-indigo-400 outline-none cursor-pointer disabled:opacity-70">
                  <option v-for="(_, optIdx) in q.pilihan" :key="optIdx" :value="getLetter(optIdx)">{{ getLetter(optIdx)
                    }}</option>
                </select>
              </div>
            </div>

            <!-- Isian Singkat -->
            <div v-else-if="q.tipe === 'isian'" class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Kunci Jawaban</label>
              <input type="text" v-model="q.jawaban_singkat" :disabled="activeTab === 'riwayat'"
                class="w-full bg-white dark:bg-slate-900/50 border border-green-300 dark:border-green-500/30 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-green-500/50 outline-none transition-all disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 font-arabic-ui text-left"
                placeholder="Kunci jawaban (opsional)..." />
            </div>

            <!-- Uraian -->
            <div v-else-if="q.tipe === 'uraian'" class="space-y-2">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Kunci / Referensi
                Jawaban</label>
              <textarea v-model="q.jawaban_referensi" v-autoresize :disabled="activeTab === 'riwayat'" rows="1"
                class="w-full bg-white dark:bg-slate-900/50 border border-green-300 dark:border-green-500/30 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-green-500/50 outline-none transition-all disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 resize-none font-arabic-ui text-left"
                placeholder="Pedoman penskoran / kunci jawaban (opsional)..."></textarea>
            </div>

            <!-- Penjelasan (opsional) -->
            <div class="space-y-2 mt-4 pt-4 border-t border-slate-200 dark:border-white/5">
              <label class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase">Penjelasan Jawaban
                (Opsional)</label>
              <textarea v-model="q.penjelasan" v-autoresize :disabled="activeTab === 'riwayat'" rows="1"
                class="w-full bg-white dark:bg-slate-900/50 border border-indigo-200 dark:border-indigo-500/20 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all disabled:opacity-70 disabled:bg-slate-50 dark:disabled:bg-slate-950 resize-none font-arabic-ui text-left"
                placeholder="Tambahkan penjelasan atau pembahasan soal..."></textarea>
            </div>
          </div>

          <!-- Add Buttons Container -->
          <div v-if="activeTab === 'baru'" class="grid grid-cols-1 sm:flex sm:flex-wrap gap-3">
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

      <!-- Floating Action Button (FAB) -->
      <div v-if="activeTab === 'baru'" class="fixed bottom-6 right-6 z-40">
        <button @click="showActionModal = true"
          class="group flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white p-4 sm:px-6 rounded-2xl shadow-sm transition-all hover:scale-105 active:scale-95">
          <Save :size="24" class="group-hover:rotate-12 transition-transform" />
          <span class="hidden sm:inline font-bold">Aksi Simpan</span>
        </button>
      </div>

      <!-- Action Modal Overlay -->
      <Transition enter-active-class="transition duration-300 ease-out" enter-from-class="opacity-0"
        enter-to-class="opacity-100" leave-active-class="transition duration-200 ease-in" leave-from-class="opacity-100"
        leave-to-class="opacity-0">
        <div v-if="showActionModal"
          class="fixed inset-0 z-60 flex items-end sm:items-center justify-center p-4 sm:p-6 bg-slate-900/60 "
          @click.self="showActionModal = false">
          <Transition enter-active-class="transition duration-300 ease-out"
            enter-from-class="opacity-0 translate-y-8 sm:scale-95"
            enter-to-class="opacity-100 translate-y-0 sm:scale-100" leave-active-class="transition duration-200 ease-in"
            leave-from-class="opacity-100 translate-y-0 sm:scale-100"
            leave-to-class="opacity-0 translate-y-8 sm:scale-95">
            <div
              class="w-full max-w-lg bg-white dark:bg-slate-900 rounded-[32px] shadow-sm border border-slate-200 dark:border-white/10 overflow-hidden">
              <div class="p-6 sm:p-8 space-y-6">
                <div class="flex justify-between items-center">
                  <div>
                    <h3 class="text-xl font-black text-slate-900 dark:text-white">Aksi Terakhir</h3>
                    <p class="text-sm text-slate-500 dark:text-gray-400">Simpan progres atau unduh hasil soal Anda</p>
                  </div>
                  <button @click="showActionModal = false"
                    class="p-2 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-colors">
                    <X :size="20" class="text-slate-400" />
                  </button>
                </div>

                <div class="flex flex-col gap-3">
                  <button @click="saveData(); showActionModal = false" :disabled="!isFormValid"
                    class="w-full bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white py-4 px-6 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-sm ">
                    <Save :size="20" />
                    {{ saveButtonText }} Progres
                  </button>

                  <button @click="downloadAsDocx(); showActionModal = false" :disabled="!isFormValid"
                    class="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 text-white py-4 px-6 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-sm ">
                    <Download :size="20" />
                    Unduh File DOCX
                  </button>

                  <button @click="printPreview(); showActionModal = false" :disabled="!isFormValid"
                    class="w-full bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white py-4 px-6 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-sm ">
                    <Printer :size="20" />
                    <span class="flex items-center gap-2">
                      Pratinjau Cetak Soal
                      <span
                        class="text-[9px] bg-amber-500 text-slate-900 px-1.5 py-0.5 rounded font-black uppercase leading-none">Beta</span>
                    </span>
                  </button>

                  <div class="pt-4 mt-2 border-t border-slate-100 dark:border-white/5">
                    <button @click="resetForm(); showActionModal = false"
                      class="w-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-gray-300 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all border border-slate-200 dark:border-white/5 text-sm">
                      <RotateCcw :size="16" />
                      Mulai Ulang (Reset)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </Transition>
        </div>
      </Transition>

    </div>
    <ConfirmModal ref="confirmModal" />

    <!-- Toast Notification -->
    <Transition enter-active-class="transition duration-300 ease-out" enter-from-class="-translate-y-4 opacity-0"
      enter-to-class="translate-y-0 opacity-100" leave-active-class="transition duration-200 ease-in"
      leave-from-class="opacity-100" leave-to-class="opacity-0">
      <div v-if="toast.show" class="fixed top-6 left-1/2 -translate-x-1/2 z-[100] w-full max-w-sm px-4">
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
