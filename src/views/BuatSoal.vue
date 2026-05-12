<script setup>
import { ref, onMounted, computed, nextTick, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Sparkles, Loader2, Copy, Check, Download, BrainCircuit, Plus, Trash2, ChevronLeft, ChevronRight, History, FileSpreadsheet, Info, RotateCcw, AlertCircle, X } from 'lucide-vue-next'
import { GoogleGenAI } from '@google/genai'
import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import ImageModule from 'docxtemplater-image-module-free'
import { saveAs } from 'file-saver'
import SearchableSelect from '../components/SearchableSelect.vue'
import ApiKeyModal from '../components/ApiKeyModal.vue'
import InputInfo from '../components/InputInfo.vue'
import PercentageModal from '../components/PercentageModal.vue'
import { useCommonData } from '../composables/useCommonData'

const route = useRoute()

const activeTab = ref('manual') // 'manual' or 'kisi'
const kisiHistory = ref([])
const selectedKisiIndex = ref(-1)

const { curricula, subjects, grades, geminiModels, examTypes, getAcademicYear } = useCommonData()

const config = ref({
  curriculum: '',
  examName: '',
  examNameCustom: '',
  subject: '',
  grade: '',
  topics: [{ text: '', grade: '4' }],
  pilganCount: null,
  pilganOptions: 4,
  isianCount: null,
  uraianCount: null,
  model: geminiModels[0].value,
  includeWacana: false,
  gradePercentages: { '4': 20, '5': 30, '6': 50 }
})

const showPercentageModal = ref(false)
const showDownloadModal = ref(false)

const downloadConfig = ref({
  examDate: '',
  examStartTime: '',
  examEndTime: ''
})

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
  if (totalMinutes < 0) totalMinutes += 24 * 60;

  return `${start} - ${end} ( ${totalMinutes} Menit )`;
}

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
  if (!config.value.gradePercentages) return false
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

const resetConfig = () => {
  config.value = {
    curriculum: '',
    examName: '',
    examNameCustom: '',
    subject: '',
    grade: '',
    topics: [{ text: '', grade: '4' }],
    pilganCount: null,
    pilganOptions: 4,
    isianCount: null,
    uraianCount: null,
    model: geminiModels[0].value,
    includeWacana: false,
    includeGambar: false,
    gradePercentages: { '4': 20, '5': 30, '6': 50 }
  }
  selectedKisiIndex.value = -1
  results.value = null
  localStorage.removeItem('draft_buatsoal')
}

const selectKisi = (index) => {
  selectedKisiIndex.value = index
  const kisi = kisiHistory.value[index]
  if (kisi) {
    config.value.subject = kisi.subject
    config.value.grade = kisi.grade
    config.value.curriculum = kisi.curriculum
    const materiFromResults = kisi.results
      ? [...new Set(kisi.results.map(r => r.materi || r.Materi).filter(Boolean))]
      : []

    if (materiFromResults.length > 0) {
      config.value.topics = materiFromResults.map(t => ({ text: t, grade: '4' }))
    } else if (Array.isArray(kisi.topics) && kisi.topics.length > 0) {
      config.value.topics = kisi.topics.map(t => typeof t === 'string' ? { text: t, grade: '4' } : { ...t })
    } else {
      config.value.topics = [{ text: '', grade: '4' }]
    }
    config.value.examName = kisi.examName || config.value.examName
    config.value.examNameCustom = kisi.examNameCustom || ''

    let pg = 0
    let isian = 0
    let uraian = 0

    kisi.results.forEach(item => {
      const type = (item.bentuk || item.BentukSoal || '').toLowerCase()
      const count = parseInt(item.jumlah || item.JumlahSoal || 1)
      if (type.includes('pg') || type.includes('pilihan ganda')) pg += count
      else if (type.includes('isian')) isian += count
      else if (type.includes('uraian') || type.includes('essay')) uraian += count
    })

    config.value.pilganCount = pg
    config.value.isianCount = isian
    config.value.uraianCount = uraian
  }
}

const loading = ref(false)
const loadingMessage = ref('')
const showApiKeyModal = ref(false)
const results = ref(null)
const copied = ref(false)

// Pagination
const currentPage = ref(1)
const itemsPerPage = 10

// Computed untuk validasi minimal 1 soal
const hasValidQuestionCount = computed(() => {
  return config.value.pilganCount > 0 || config.value.isianCount > 0 || config.value.uraianCount > 0
})

// Computed untuk total soal
const totalQuestions = computed(() => {
  return (parseInt(config.value.pilganCount) || 0) +
    (parseInt(config.value.isianCount) || 0) +
    (parseInt(config.value.uraianCount) || 0)
})

const displayExamName = computed(() => {
  const name = config.value.examName
  const custom = config.value.examNameCustom
  if (name === 'Input Manual') {
    return custom || 'Input Manual'
  }
  return name || ''
})

// Computed untuk pagination
const paginatedResults = computed(() => {
  if (!results.value) return []
  const start = (currentPage.value - 1) * itemsPerPage
  const end = start + itemsPerPage
  return results.value.slice(start, end)
})

const totalPages = computed(() => {
  if (!results.value) return 0
  return Math.ceil(results.value.length / itemsPerPage)
})

const goToPage = (page) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
    // Scroll to top of results
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

onMounted(() => {
  const kHistory = JSON.parse(localStorage.getItem('kisi_history') || '[]')
  kisiHistory.value = kHistory

  // Restore draft
  const draft = localStorage.getItem('draft_buatsoal')
  if (draft) {
    try {
      const parsedDraft = JSON.parse(draft)
      config.value = { ...config.value, ...parsedDraft }
    } catch (e) {
      console.error('Failed to parse draft_buatsoal:', e)
    }
  }

  const historyId = route.query.id
  if (historyId) {
    const history = JSON.parse(localStorage.getItem('quiz_history') || '[]')
    const item = history.find(h => h.id === parseInt(historyId))
    if (item) {
      config.value = {
        curriculum: item.curriculum,
        subject: item.subject,
        grade: item.grade,
        topics: Array.isArray(item.topics) ? item.topics.map(t => typeof t === 'string' ? { text: t, grade: '4' } : { ...t }) : [{ text: item.subject, grade: '4' }],
        pilganCount: item.pilganCount || 0,
        pilganOptions: item.pilganOptions || 4,
        isianCount: item.isianCount || 0,
        uraianCount: item.uraianCount || 0,
        model: item.model,
        examName: item.examName || 'Asesmen Sumatif Akhir Semester Ganjil',
        examNameCustom: item.examNameCustom || '',
        includeWacana: item.includeWacana || false,
        includeGambar: item.includeGambar || false,
        gradePercentages: item.gradePercentages || { '4': 20, '5': 30, '6': 50 }
      }
      results.value = normalizeQuestions(item.results)
    }
  }
})

// Auto-save draft
watch(config, (newConfig) => {
  localStorage.setItem('draft_buatsoal', JSON.stringify(newConfig))
}, { deep: true })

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

const generateQuestions = async () => {
  const apiKey = localStorage.getItem('gemini_api_key')
  if (!apiKey) {
    showApiKeyModal.value = true
    return
  }

  if (!hasValidQuestionCount.value) {
    alert('Harap isi minimal 1 jenis soal (Pilihan Ganda, Isian, atau Uraian).')
    return
  }

  loading.value = true
  loadingMessage.value = 'Mempersiapkan data materi...'
  currentPage.value = 1 // Reset ke halaman 1

  try {
    const topicsString = config.value.topics
      .filter(t => t.text?.trim() !== '')
      .map(t => isUjianMadrasah.value ? `Kelas ${t.grade}: ${t.text.trim()}` : t.text.trim())
      .join(', ')

    // Build prompt berdasarkan tipe soal yang diminta dengan penomoran terpisah
    let sections = []
    let jsonStructureExamples = []

    if (config.value.pilganCount > 0) {
      const optionLabels = config.value.pilganOptions === 3 ? 'a, b, c' : 'a, b, c, d'
      sections.push(`
BAGIAN 1 - PILIHAN GANDA (${config.value.pilganCount} soal)
- Buat ${config.value.pilganCount} soal pilihan ganda dengan ${config.value.pilganOptions} opsi
- Setiap soal harus memiliki field "tipe": "pilgan"
- PENTING: Isi array "pilihan" HANYA dengan teks saja (TIDAK PERLU menyertakan label "a.", "b.", dsb.)`)

      const pilganExample = config.value.pilganOptions === 3
        ? '{ "tipe": "pilgan", "no": 1, "pertanyaan": "...", "pilihan": ["Opsi 1", "Opsi 2", "Opsi 3"], "kunci": "a", "penjelasan": "..." }'
        : '{ "tipe": "pilgan", "no": 1, "pertanyaan": "...", "pilihan": ["Opsi 1", "Opsi 2", "Opsi 3", "Opsi 4"], "kunci": "a", "penjelasan": "..." }'
      jsonStructureExamples.push(pilganExample)
    }

    if (config.value.isianCount > 0) {
      sections.push(`
BAGIAN 2 - ISIAN SINGKAT (${config.value.isianCount} soal)
- Buat ${config.value.isianCount} soal isian singkat (jawaban maksimal 2-3 kata atau satu kalimat pendek)
- Nomor urut: 1 sampai ${config.value.isianCount} (mulai dari 1 lagi)
- Setiap soal harus memiliki field "tipe": "isian"`)
      jsonStructureExamples.push('{ "tipe": "isian", "no": 1, "pertanyaan": "...", "jawaban_singkat": "...", "penjelasan": "..." }')
    }

    if (config.value.uraianCount > 0) {
      sections.push(`
BAGIAN 3 - URAIAN (${config.value.uraianCount} soal)
- Buat ${config.value.uraianCount} soal uraian (jawaban minimal 3-5 kalimat)
- Nomor urut: 1 sampai ${config.value.uraianCount} (mulai dari 1 lagi)
- Setiap soal harus memiliki field "tipe": "uraian"`)
      jsonStructureExamples.push('{ "tipe": "uraian", "no": 1, "pertanyaan": "...", "jawaban_referensi": "...", "penjelasan": "..." }')
    }

    let prompt = `Buatkan soal untuk jenjang MI (Madrasah Ibtida'iyah) Kelas ${config.value.grade} dengan Kurikulum ${config.value.curriculum} pada Mata Pelajaran ${config.value.subject}.

Materi yang harus dicakup: ${topicsString}
\n`

    if (activeTab.value === 'kisi' && selectedKisiIndex.value !== -1) {
      const selectedKisi = kisiHistory.value[selectedKisiIndex.value]
      prompt += `PENTING: Gunakan KISI-KISI berikut sebagai panduan utama. 
Buatlah soal yang sesuai dengan Materi, Indikator Soal, dan Level Kognitif yang tertera di kisi-kisi ini:
${JSON.stringify(selectedKisi.results)}
\n`
    }

    prompt += `${sections.join('\n')}

${isUjianMadrasah.value && activeGrades.value.length > 0 ? `PENTING UNTUK UJIAN MADRASAH:
Komposisi persentase jumlah soal berdasarkan kelas harus SESUAI ATAU MENDEKATI persentase berikut: ${activeGrades.value.map(g => `Kelas ${g} (${config.value.gradePercentages[g] || 0}%)`).join(', ')}.
Distribusikan persentase tersebut secara proporsional pada Pilihan Ganda, Isian, dan Uraian sesuai jumlah yang diminta.` : ''}

PENTING:
- Soal ditujukan untuk evaluasi semester, pastikan bobot soal sesuai dan mencakup materi secara merata
- SETIAP TIPE SOAL MEMILIKI PENOMORAN SENDIRI yang dimulai dari 1
- Contoh: PG nomor 1-10, Isian nomor 1-5, Uraian nomor 1-5
- Gunakan Bahasa Indonesia yang baik dan benar, sesuaikan untuk anak tingkat MI
- Urutkan hasil dalam array: semua soal pilgan dulu, lalu isian, lalu uraian
- Jika terdapat teks berbahasa Arab (khususnya untuk mapel agama), WAJIB menyertakan harakat/syakal/baris yang lengkap, sesuai, dan benar.
${config.value.includeWacana ? `
BAGIAN BACAAN PANJANG / WACANA:
KARENA OPSI WACANA DIAKTIFKAN, sesuaikan soal dengan menyertakan teks wacana bacaan panjang untuk menjawab beberapa soal sekaligus secara berurutan.
CARA MEMASUKKAN WACANA KEDALAM JSON:
1. JANGAN PERNAH membuat object JSON terpisah khusus untuk teks wacana.
2. Tuliskan teks wacana bacaan SELURUHNYA ke dalam string value "pertanyaan" HANYA PADA SOAL PERTAMA.
3. Berikan kalimat awalan: "Bacalah teks berikut untuk menjawab soal nomor [A] sampai [B]!" diikuti karakter enter literal string "\\n\\n" lalu teks wacananya keseluruhan, dan diikuti "\\n\\n" lagi, baru kemudian masukkan pertanyaan soal sebenarnya.
4. Pada soal-soal berikutnya yang mengacu pada wacana yang sama, Anda TIDAK PERLU lagi memasukkan wacananya.` : ''}
${config.value.includeGambar ? `
SOAL BERGAMBAR (ACUAN GAMBAR):
KARENA OPSI SOAL BERGAMBAR DIAKTIFKAN, buatlah beberapa soal yang membutuhkan gambar sebagai acuan utama pertanyaan.
CARA MEMASUKKAN GAMBAR:
1. Sisipkan penanda gambar langsung di dalam teks "pertanyaan" (jangan membuat field JSON baru).
2. Gunakan format kurung siku seperti ini: [Sisipkan gambar: deskripsi gambar selengkap mungkin]. 
3. Contoh: "Perhatikan gambar berikut! \\n[Sisipkan gambar: seekor burung elang sedang terbang]\\nApa fungsi dari bagian tubuh yang ditunjuk angka 1?"` : ''}

Format jawaban harus dalam JSON array dengan struktur:
[
 ${jsonStructureExamples.join(',\n ')}
]

PENTING: Berikan HANYA JSON array tanpa penjelasan tambahan, tanpa markdown code block, tanpa backtick.`

    const genAI = new GoogleGenAI({ apiKey })
    let success = false;
    let lastError = null;

    for (const modelInfo of geminiModels) {
      if (success) break;

      try {
        console.log(`Mencoba model ${modelInfo.label} (${modelInfo.value})...`);
        loadingMessage.value = `Menyusun soal menggunakan ${modelInfo.label}...`;
        const response = await genAI.models.generateContent({
          model: modelInfo.value,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            maxOutputTokens: 8192, // Mencegah teks terpotong di tengah jalan
            temperature: 0.7,
          }
        })
        const text = response.text

        // Cari bagian array JSON [ ... ] jika model masih menyertakan teks tambahan atau markdown
        const jsonMatch = text.match(/\[[\s\S]*\]/)
        const jsonToParse = jsonMatch ? jsonMatch[0] : text

        try {
          // Coba parse langsung
          const parsedResults = JSON.parse(jsonToParse)
          handleParsedResults(parsedResults, modelInfo)
          success = true
          break
        } catch (parseError) {
          console.warn(`Gagal parse JSON langsung dari ${modelInfo.label}, mencoba sanitasi...`, parseError)

          // Sanitasi untuk "Bad control character in string literal":
          // Mencari teks di dalam kutip dua dan mengganti literal newline/tab dengan escape sequence
          try {
            const sanitizedJson = jsonToParse.replace(/"((?:[^"\\]|\\.)*)"/g, (match, content) => {
              const cleanedContent = content
                .replace(/\n/g, '\\n')
                .replace(/\r/g, '\\r')
                .replace(/\t/g, '\\t');
              return `"${cleanedContent}"`;
            });

            const parsedResults = JSON.parse(sanitizedJson)
            handleParsedResults(parsedResults, modelInfo)
            success = true
            break
          } catch (sanitizedError) {
            throw new Error(`Format JSON dari ${modelInfo.label} tetap tidak valid setelah sanitasi: ${sanitizedError.message}`)
          }
        }
      } catch (error) {
        console.warn(`Gagal menggunakan model ${modelInfo.label}:`, error);
        lastError = error;
      }
    }

    if (!success) {
      throw lastError || new Error('Semua model Gemini gagal memproses permintaan, mungkin karena limit kuota atau error format. Silakan coba lagi nanti.');
    }
  } catch (error) {
    console.error(error)
    alert('Terjadi kesalahan: ' + error.message)
  } finally {
    loading.value = false
    if (results.value) {
      localStorage.removeItem('draft_buatsoal')
    }
  }
}

// Helper untuk menormalisasi data soal dari AI atau riwayat
const normalizeQuestions = (data) => {
  if (!Array.isArray(data)) return [];
  return data.map(q => {
    // Normalisasi tipe jika tidak ada
    if (!q.tipe) {
      if (q.pilihan || q.opsi) q.tipe = 'pilgan';
      else if (q.jawaban_singkat) q.tipe = 'isian';
      else if (q.jawaban_referensi) q.tipe = 'uraian';
      else q.tipe = 'pilgan'; // fallback
    }

    // Normalisasi field Pilihan (untuk PG)
    if (q.tipe === 'pilgan') {
      if (!q.pilihan && q.opsi) q.pilihan = q.opsi;
      if (!Array.isArray(q.pilihan)) q.pilihan = [];
      // Jika kunci ada di field 'jawaban', pindahkan ke 'kunci'
      if (!q.kunci && q.jawaban) q.kunci = q.jawaban;
    }

    // Normalisasi field Jawaban (untuk Isian & Uraian)
    if (q.tipe === 'isian') {
      if (!q.jawaban_singkat) {
        q.jawaban_singkat = q.kunci || q.jawaban || q.kunci_jawaban || '';
      }
    } else if (q.tipe === 'uraian') {
      if (!q.jawaban_referensi) {
        q.jawaban_referensi = q.jawaban_referensi || q.kunci || q.jawaban || q.jawaban_lengkap || q.kunci_jawaban || '';
      }
    }

    return q;
  });
}

// Helper untuk memproses hasil parse agar kode generateQuestions lebih rapi
const handleParsedResults = (parsedResults, modelInfo) => {
  const normalized = normalizeQuestions(parsedResults);

  // Sortir: pilgan dulu, lalu isian, lalu uraian
  const sorted = normalized.sort((a, b) => {
    const typeOrder = { pilgan: 1, isian: 2, uraian: 3 }
    const orderA = typeOrder[a.tipe] || 99
    const orderB = typeOrder[b.tipe] || 99
    if (orderA !== orderB) {
      return orderA - orderB
    }
    return (a.no || 0) - (b.no || 0)
  })

  results.value = sorted
  config.value.model = modelInfo.value
  saveToHistory(sorted)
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
      examName: config.value.examName,
      examNameCustom: config.value.examNameCustom,
      topics: [...config.value.topics],
      pilganCount: config.value.pilganCount,
      pilganOptions: config.value.pilganOptions,
      isianCount: config.value.isianCount,
      uraianCount: config.value.uraianCount,
      model: config.value.model,
      includeWacana: config.value.includeWacana,
      includeGambar: config.value.includeGambar,
      gradePercentages: { ...config.value.gradePercentages },
      results: data,
      count: totalQuestions.value
    }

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
    let templateName = '/template1.docx'
    const examNameLower = config.value.examName.toLowerCase()
    const customExamNameLower = config.value.examNameCustom.toLowerCase()

    // Support either exact 'Ujian Madrasah' or 'ujian amadrasah' as typed by the user or manual custom name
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
      getImage: function (tagValue) {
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
      getSize: function (img, tagValue) {
        if (!tagValue) return [324, 200];
        const parts = tagValue.split(',');
        const w = parseInt(parts[0], 10);
        const h = parseInt(parts[1], 10);
        if (!isNaN(w) && !isNaN(h)) {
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

    const mappedResults = results.value.map(q => {
      let pertanyaan_before = q.pertanyaan;
      let pertanyaan_after = '';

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
        options: q.pilihan ? q.pilihan.map((opt, idx) => {
          const cleanText = typeof opt === 'string'
            ? opt.trim().replace(/^[a-z0-9][\.\)\-\s]+\s*/i, '')
            : opt;
          return {
            huruf: String.fromCharCode(97 + idx),
            teks: cleanText
          };
        }) : [],
        is_mcq: q.tipe === 'pilgan',
        is_isian: q.tipe === 'isian',
        is_essay: q.tipe === 'uraian',
        has_gambar: !!q.gambar,
        gambar_base64: q.gambar ? `${q.gambarWidth || 324},${q.gambarHeight || 200},${q.gambar.split(',')[1]}` : '',
        penjelasan: q.penjelasan || ''
      }
    })

    const data = {
      type: displayExamName.value,
      thn_ajaran: getAcademicYear(),
      subject: config.value.subject,
      grade: config.value.grade,
      curriculum: config.value.curriculum,
      hari_tgl: formatIndonesianDate(downloadConfig.value.examDate),
      waktu: formatExamTime(downloadConfig.value.examStartTime, downloadConfig.value.examEndTime),
      total_questions: totalQuestions.value,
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
    showDownloadModal.value = false
  } catch (error) {
    console.error(error)
    alert('Gagal mendownload DOCX: ' + error.message)
  }
}

// Helper untuk mendapatkan badge tipe soal
const getTypeBadge = (question) => {
  if (question.tipe === 'pilgan' || question.pilihan) {
    return { text: 'PG', class: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30' }
  } else if (question.tipe === 'isian' || question.jawaban_singkat) {
    return { text: 'Isian', class: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30' }
  } else if (question.tipe === 'uraian' || question.jawaban_referensi) {
    return { text: 'Uraian', class: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30' }
  }
  return { text: '?', class: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/30' }
}

// Helper untuk mendapatkan section header
const getSectionHeader = (index) => {
  if (!results.value || index === 0) return null

  const currentType = results.value[index].tipe
  const prevType = results.value[index - 1].tipe

  if (currentType !== prevType) {
    if (currentType === 'isian') {
      return 'B. ISIAN SINGKAT'
    } else if (currentType === 'uraian') {
      return 'C. URAIAN'
    }
  }
  return null
}

const getFirstSectionHeader = () => {
  if (!results.value || results.value.length === 0) return null
  const firstType = results.value[0].tipe
  if (firstType === 'pilgan') return 'A. PILIHAN GANDA'
  if (firstType === 'isian') return 'B. ISIAN SINGKAT'
  if (firstType === 'uraian') return 'C. URAIAN'
  return null
}


</script>

<template>
  <div class="space-y-8 animate-in fade-in duration-500 pb-20">

    <div class="flex flex-col gap-8">
      <!-- Config Panel -->
      <div class="w-full space-y-6">
        <div class=" p-6 rounded-3xl border border-slate-300 dark:border-white/10 space-y-6">
          <!-- Tab Switcher -->
          <div class="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-white/10">
            <button @click="activeTab = 'manual'"
              :class="activeTab === 'manual' ? 'bg-white dark:bg-white/10 shadow-sm text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-gray-400 hover:text-slate-700 dark:hover:text-gray-200'"
              class="flex-1 py-2 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-2">
              <Plus :size="14" />
              Input Manual
            </button>
            <button @click="activeTab = 'kisi'"
              :class="activeTab === 'kisi' ? 'bg-white dark:bg-white/10 shadow-sm text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-gray-400 hover:text-slate-700 dark:hover:text-gray-200'"
              class="flex-1 py-2 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-2">
              <History :size="14" />
              Dari Kisi-kisi
            </button>
          </div>

          <div v-if="activeTab === 'kisi'" class="space-y-4">
            <div
              class="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-[10px] uppercase tracking-widest px-1">
              <FileSpreadsheet :size="14" />
              Pilih Riwayat Kisi-kisi
            </div>

            <div v-if="kisiHistory.length === 0"
              class="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-3">
              <Info :size="16" class="text-amber-500 shrink-0 mt-0.5" />
              <p class="text-xs text-amber-600 dark:text-amber-400 leading-relaxed font-medium">Belum ada riwayat
                kisi-kisi. Silakan buat kisi-kisi terlebih dahulu.</p>
            </div>

            <div v-else class="space-y-2 max-h-[220px] overflow-y-auto pr-2 custom-scrollbar">
              <button v-for="(history, index) in kisiHistory" :key="history.id" @click="selectKisi(index)"
                :class="selectedKisiIndex === index ? 'border-indigo-500 bg-indigo-500/5 ring-1 ring-indigo-500' : 'border-slate-300 dark:border-white/10 hover:border-indigo-500/50 hover:bg-slate-100 dark:hover:bg-white/5'"
                class="w-full text-left p-4 rounded-xl border transition-all">
                <div class="flex flex-col gap-0.5 mb-2">
                  <span class="text-sm font-bold text-slate-900 dark:text-white">{{ history.subject }}</span>
                  <span class="text-[10px] text-slate-500 dark:text-gray-400 font-medium">
                    {{ history.examName === 'Input Manual' ? history.examNameCustom || 'Input Manual' : history.examName }}
                  </span>
                  <span class="text-[9px] text-slate-400 dark:text-gray-500 font-medium mt-1">{{ new
                    Date(history.date).toLocaleDateString('id-ID') }}</span>
                </div>
                <div class="flex flex-wrap gap-2">
                  <span class="text-[10px] px-1.5 py-0.5 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-md font-bold uppercase">
                    {{ history.model ? (history.model === 'manual' ? 'Manual' : 'AI') : 'AI' }}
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

            <!-- Kisi-kisi Data Summary (Optional Info) -->
            <div v-if="selectedKisiIndex !== -1"
              class="p-4 bg-indigo-500/5 border border-indigo-500/20 rounded-2xl space-y-3 animate-in fade-in slide-in-from-top-2">
              <div
                class="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold text-[10px] uppercase tracking-widest">
                <Check :size="14" />
                Data Terdeteksi
              </div>
              <div class="grid grid-cols-2 gap-4">
                <div class="space-y-1">
                  <p class="text-[10px] text-slate-400 uppercase font-bold">Materi</p>
                  <p class="text-xs text-slate-700 dark:text-gray-300 font-medium">{{ config.topics.length }} materi
                    pokok</p>
                </div>
                <div class="space-y-1">
                  <p class="text-[10px] text-slate-400 uppercase font-bold">Komposisi Soal</p>
                  <p class="text-xs text-slate-700 dark:text-gray-300 font-medium">
                    {{ config.pilganCount }} PG, {{ config.isianCount }} Isian, {{ config.uraianCount }} Uraian
                  </p>
                </div>
              </div>
              <!-- Options specifically for generator from Kisi-kisi -->
              <div class="pt-2 border-t border-indigo-500/10 space-y-3">
                <div v-if="config.pilganCount > 0">
                  <label
                    class="text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-tight block mb-2">Jumlah
                    Opsi PG</label>
                  <SearchableSelect v-model="config.pilganOptions" :options="[
                    { value: 3, label: '3 Opsi (a,b,c)' },
                    { value: 4, label: '4 Opsi (a,b,c,d)' }
                  ]" placeholder="Opsi..." />
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div
                    class="flex items-center gap-2 p-2.5 bg-white dark:bg-white/5 border border-indigo-200 dark:border-white/10 rounded-xl transition-all hover:bg-indigo-50 dark:hover:bg-white/10">
                    <input type="checkbox" id="wacanaToggleKisi" v-model="config.includeWacana"
                      class="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-white dark:bg-slate-800 border-indigo-300 dark:border-indigo-500/30 cursor-pointer" />
                    <label for="wacanaToggleKisi"
                      class="flex items-center gap-0.5 cursor-pointer select-none flex-grow">
                      <span class="text-[10px] font-bold text-slate-700 dark:text-indigo-200">Soal Wacana</span>
                      <InputInfo title="Teks Wacana"
                        content="Aktifkan untuk menyertakan teks bacaan/paragraf panjang yang menjadi acuan untuk beberapa butir soal sekaligus." />
                    </label>
                  </div>

                  <div
                    class="flex items-center gap-2 p-2.5 bg-white dark:bg-white/5 border border-teal-200 dark:border-white/10 rounded-xl transition-all hover:bg-teal-50 dark:hover:bg-white/10">
                    <input type="checkbox" id="gambarToggleKisi" v-model="config.includeGambar"
                      class="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 bg-white dark:bg-slate-800 border-teal-300 dark:border-teal-500/30 cursor-pointer" />
                    <label for="gambarToggleKisi"
                      class="flex items-center gap-0.5 cursor-pointer select-none flex-grow">
                      <span class="text-[10px] font-bold text-slate-700 dark:text-teal-200">Bergambar</span>
                      <InputInfo title="Acuan Visual"
                        content="AI akan menyertakan instruksi penempatan gambar [Sisipkan gambar: ...] yang relevan dengan pertanyaan secara otomatis." />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Manual Configuration -->
          <div v-else class="space-y-6">

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <!-- drop down -->
              <div class="grid grid-cols-1 gap-6 self-start">
                <div class="space-y-2">
                  <label
                    class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                    Kurikulum
                    <InputInfo title="Kurikulum"
                      content="Pilih kurikulum yang digunakan di sekolah Anda (Merdeka atau K13) untuk menyesuaikan format soal." />
                  </label>
                  <SearchableSelect v-model="config.curriculum" :options="curricula" placeholder="Pilih kurikulum..." />
                </div>

                <div class="space-y-2">
                  <label
                    class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                    Nama Ujian
                    <InputInfo title="Nama Ujian"
                      content="Jenis asesmen atau ujian yang sedang dilaksanakan (misal: PAS, PAT, atau Sumatif Akhir)." />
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
                    <InputInfo title="Mata Pelajaran"
                      content="Pilih atau ketik mata pelajaran yang ingin dibuatkan soalnya." />
                  </label>
                  <SearchableSelect v-model="config.subject" :options="subjects"
                    placeholder="Cari atau pilih mata pelajaran..." />
                </div>

                <div v-if="!isUjianMadrasah" class="space-y-2">
                  <label
                    class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                    Kelas (MI)
                    <InputInfo title="Kelas"
                      content="Tingkat kelas Madrasah Ibtida'iyah (1-6) untuk menyesuaikan tingkat kesulitan bahasa AI." />
                  </label>
                  <SearchableSelect v-model="config.grade" :options="grades" placeholder="Pilih kelas..." />
                </div>
              </div>

              <!-- Topics Dynamic Input -->
              <div
                class="lg:col-span-2 space-y-4 p-4 bg-slate-100 dark:bg-slate-900/50 rounded-2xl border border-slate-300 dark:border-white/5">
                <div class="flex items-center justify-between mb-1">
                  <label
                    class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                    Daftar Materi Pokok
                    <InputInfo title="Materi Semester"
                      content="Masukkan poin-poin materi atau topik yang sudah diajarkan. Semakin spesifik materi, semakin akurat soal yang dihasilkan AI." />
                  </label>
                </div>

                <div
                  class="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start lg:max-h-[400px] overflow-y-auto p-1 custom-scrollbar">
                  <div v-for="(topic, index) in config.topics" :key="index"
                    class="flex flex-col gap-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 p-4 rounded-xl focus-within:ring-2 focus-within:ring-indigo-500/50 transition-all shadow-sm min-w-0">
                    <div
                      class="flex justify-between items-center border-b border-slate-100 dark:border-white/5 pb-2 mb-1">
                      <div class="flex items-center gap-2">
                        <span class="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Materi {{ index + 1
                          }}</span>
                        <select v-if="isUjianMadrasah" v-model="config.topics[index].grade"
                          class="text-[10px] bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-white/10 rounded-lg px-2 py-0.5 text-slate-600 dark:text-gray-300 font-bold outline-none cursor-pointer">
                          <option value="4">Kelas 4</option>
                          <option value="5">Kelas 5</option>
                          <option value="6">Kelas 6</option>
                        </select>
                      </div>
                      <button v-if="config.topics.length > 1" @click="removeTopic(index)"
                        class="text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition-colors shrink-0">
                        <Trash2 :size="14" />
                      </button>
                    </div>
                    <textarea ref="topicTextareas" v-model="config.topics[index].text"
                      placeholder="Tulis rincian materi di sini..."
                      class="w-full bg-transparent border-none outline-none text-sm text-slate-900 dark:text-white min-w-0 resize-none overflow-y-auto max-h-32 custom-scrollbar"
                      rows="1"
                      @input="(e) => { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px' }"
                      @vue:mounted="(vnode) => { if (vnode.el) { vnode.el.style.height = 'auto'; vnode.el.style.height = vnode.el.scrollHeight + 'px'; } }"
                      @vue:updated="(vnode) => { if (vnode.el) { vnode.el.style.height = 'auto'; vnode.el.style.height = vnode.el.scrollHeight + 'px'; } }"></textarea>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-3">
                  <button @click="addTopic"
                    class="flex items-center gap-1.5 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 rounded-xl transition-all shadow-sm text-xs font-bold uppercase tracking-wider w-fit">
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

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <!-- Fitur Tambahan (1/3 ruang) -->
              <div class="lg:col-span-1 flex flex-col gap-3">
                <div
                  class="flex items-center gap-2.5 p-3 bg-indigo-50 dark:bg-indigo-500/10 rounded-xl border border-indigo-200 dark:border-indigo-500/20 transition-all hover:bg-indigo-100/50 dark:hover:bg-indigo-500/20">
                  <input type="checkbox" id="wacanaToggle" v-model="config.includeWacana"
                    class="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-white dark:bg-slate-800 border-indigo-300 dark:border-indigo-500/30 cursor-pointer" />
                  <label for="wacanaToggle" class="flex items-center gap-1.5 cursor-pointer select-none flex-grow">
                    <span class="text-xs font-bold text-indigo-900 dark:text-indigo-200">Soal Wacana</span>
                    <span class="text-[9px] font-medium text-indigo-500/60 uppercase tracking-tighter">(Opsional)</span>
                    <InputInfo title="Teks Wacana"
                      content="Aktifkan untuk menyertakan teks bacaan/paragraf panjang yang menjadi acuan untuk beberapa butir soal sekaligus." />
                  </label>
                </div>

                <div
                  class="flex items-center gap-2.5 p-3 bg-teal-50 dark:bg-teal-500/10 rounded-xl border border-teal-200 dark:border-teal-500/20 transition-all hover:bg-teal-100/50 dark:hover:bg-teal-500/20">
                  <input type="checkbox" id="gambarToggle" v-model="config.includeGambar"
                    class="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 bg-white dark:bg-slate-800 border-teal-300 dark:border-teal-500/30 cursor-pointer" />
                  <label for="gambarToggle" class="flex items-center gap-1.5 cursor-pointer select-none flex-grow">
                    <span class="text-xs font-bold text-teal-900 dark:text-teal-200">Soal Bergambar</span>
                    <span class="text-[9px] font-medium text-teal-400/60 uppercase tracking-tighter">(Opsional)</span>
                    <InputInfo title="Acuan Visual"
                      content="AI akan menyertakan instruksi penempatan gambar [Sisipkan gambar: ...] yang relevan dengan pertanyaan secara otomatis." />
                  </label>
                </div>
              </div>

              <!-- Jumlah Soal (2/3 ruang) -->
              <div
                class="lg:col-span-2 space-y-4 p-4 bg-slate-100 dark:bg-slate-900/50 rounded-2xl border border-slate-300 dark:border-white/5">
                <div class="flex items-center justify-between mb-2">
                  <label
                    class="text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest flex items-center">
                    Komposisi Jumlah Soal
                    <InputInfo title="Jumlah Soal"
                      content="Tentukan berapa banyak soal yang ingin Anda hasilkan untuk setiap kategori (PG, Isian, atau Uraian)." />
                  </label>
                  <span v-if="totalQuestions > 0" class="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    Total: {{ totalQuestions }}
                  </span>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-4 gap-4 sm:gap-6">
                  <!-- Pilihan Ganda (50%) -->
                  <div class="md:col-span-2 space-y-2">
                    <div class="flex items-center justify-between">
                      <label
                        class="text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider">Pilihan
                        Ganda</label>
                      <span class="text-[10px] font-medium text-slate-400 dark:text-gray-500 uppercase">maks. 40</span>
                    </div>
                    <div class="flex flex-col sm:flex-row gap-2">
                      <input v-model.number="config.pilganCount" type="number" min="0" max="40" placeholder="0"
                        class="w-full sm:w-1/2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500/50 outline-none transition-all shadow-sm" />
                      <SearchableSelect v-model="config.pilganOptions"
                        :disabled="!config.pilganCount || config.pilganCount === 0" :options="[
                          { value: 3, label: '3 Opsi (a,b,c)' },
                          { value: 4, label: '4 Opsi (a,b,c,d)' }
                        ]" placeholder="Opsi..." class="w-full sm:flex-1" />
                    </div>
                  </div>

                  <!-- Isian Singkat (25%) -->
                  <div class="space-y-2">
                    <div class="flex items-center justify-between">
                      <label
                        class="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Isian</label>
                      <span class="text-[10px] font-medium text-slate-400 dark:text-gray-500 uppercase">maks. 10</span>
                    </div>
                    <input v-model.number="config.isianCount" type="number" min="0" max="10" placeholder="0"
                      class="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/50 outline-none transition-all shadow-sm" />
                  </div>

                  <!-- Uraian (25%) -->
                  <div class="space-y-2">
                    <div class="flex items-center justify-between">
                      <label
                        class="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Uraian</label>
                      <span class="text-[10px] font-medium text-slate-400 dark:text-gray-500 uppercase">maks. 10</span>
                    </div>
                    <input v-model.number="config.uraianCount" type="number" min="0" max="10" placeholder="0"
                      class="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all shadow-sm" />
                  </div>
                </div>
              </div>

            </div>

          </div>

          <div class="flex gap-3">
            <button @click="resetConfig"
              class="flex-1 bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-gray-300 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all border border-slate-300 dark:border-white/5 text-sm">
              <RotateCcw :size="16" />
              <span class="hidden md:inline">Reset</span>
            </button>
            <button @click="generateQuestions"
              :disabled="loading || !config.subject || config.topics.every(t => !t.text) || !hasValidQuestionCount || (isUjianMadrasah && !isPercentageValid)"
              class="flex-[2] bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 text-white py-4 px-6 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-sm group text-sm sm:text-base">
              <Loader2 v-if="loading" class="animate-spin" :size="20" />
              <Sparkles v-else class="group-hover:rotate-12 transition-transform" :size="20" />
              {{ loading ? 'Memproses...' : (isUjianMadrasah && !isPercentageValid ? 'Cek Persentase' : 'Buat Soal') }}
            </button>
          </div>

        </div>
      </div>

      <!-- Result Panel -->
      <div class="w-full space-y-6">
        <div v-if="!results && !loading"
          class="min-h-[400px] rounded-3xl border border-dashed border-slate-300 dark:border-white/10 flex flex-col items-center justify-center p-12 text-center">
          <div class="w-20 h-20 bg-slate-200 dark:bg-white/5 rounded-full flex items-center justify-center mb-6">
            <Sparkles :size="32" class="text-slate-400 dark:text-gray-600" />
          </div>
          <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">Belum ada soal dihasilkan</h3>
          <p class="text-slate-500 dark:text-gray-500 max-w-sm">Lengkapi data Kurikulum, Mapel, dan Materi di sebelah
            kiri untuk mulai membuat soal.</p>
        </div>

        <div v-if="loading"
          class="h-full min-h-[400px] rounded-3xl border border-slate-300 dark:border-white/10 flex flex-col items-center justify-center p-12 text-center">
          <div class="relative w-24 h-24 mb-8">
            <div class="absolute inset-0 rounded-full border-4 border-indigo-500/20"></div>
            <div class="absolute inset-0 rounded-full border-4 border-indigo-500 border-t-transparent animate-spin">
            </div>
            <div class="absolute inset-4 rounded-full bg-indigo-500/10 flex items-center justify-center">
              <BrainCircuit :size="32" class="text-indigo-400" />
            </div>
          </div>
          <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">AI sedang memproses...</h3>
          <p class="text-slate-500 dark:text-gray-500">{{ loadingMessage }}</p>
        </div>

        <div v-if="results && !loading" class="space-y-6">
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-4">
            <div>
              <h2 class="text-xl font-bold text-slate-900 dark:text-white">Hasil Soal {{ config.subject }}</h2>
              <p class="text-xs text-slate-500 dark:text-gray-400 font-medium mb-0.5">{{ displayExamName }}</p>
              <p class="text-xs text-slate-500 dark:text-gray-500">
                Kelas {{ config.grade }} MI • {{ config.curriculum }} • {{ totalQuestions }} soal
              </p>
            </div>
            <div class="flex gap-2 w-full sm:w-auto">
              <button @click="copyToClipboard"
                class="flex-1 sm:flex-initial flex items-center justify-center gap-2 p-3 rounded-xl text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors relative">
                <Copy v-if="!copied" :size="20" />
                <Check v-else :size="20" class="text-green-400" />
                <span class="text-xs font-bold">Salin JSON</span>
              </button>
              <button @click="showDownloadModal = true"
                class="flex-1 sm:flex-initial flex items-center justify-center gap-2 p-3 rounded-xl text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                <Download :size="20" />
                <span class="text-xs font-bold">Unduh DOCX</span>
              </button>
            </div>
          </div>

          <!-- Pagination Controls Top -->
          <div v-if="totalPages > 1" class="flex items-center justify-center gap-2 px-4">
            <button @click="goToPage(currentPage - 1)" :disabled="currentPage === 1"
              class="p-2 rounded-xl border border-slate-300 dark:border-white/5 disabled:opacity-30 hover:border-indigo-500/50 transition-colors">
              <ChevronLeft :size="20" class="text-slate-600 dark:text-gray-400" />
            </button>

            <div class="flex gap-1">
              <button v-for="page in totalPages" :key="page" @click="goToPage(page)"
                :class="currentPage === page ? 'bg-indigo-600 text-white' : ' text-slate-600 dark:text-gray-400 hover:border-indigo-500/50'"
                class="w-10 h-10 rounded-xl border border-slate-300 dark:border-white/5 font-semibold text-sm transition-all">
                {{ page }}
              </button>
            </div>

            <button @click="goToPage(currentPage + 1)" :disabled="currentPage === totalPages"
              class="p-2 rounded-xl border border-slate-300 dark:border-white/5 disabled:opacity-30 hover:border-indigo-500/50 transition-colors">
              <ChevronRight :size="20" class="text-slate-600 dark:text-gray-400" />
            </button>
          </div>

          <div class="space-y-4">
            <!-- Section Header for First Item on Page -->
            <div v-if="currentPage === 1 && getFirstSectionHeader()" class="px-4">
              <h3 class="text-lg font-bold text-slate-900 dark:text-white mb-2">{{ getFirstSectionHeader() }}</h3>
              <div class="h-1 w-20 bg-gradient-to-r from-indigo-600 to-violet-600 rounded-full"></div>
            </div>

            <div v-for="(q, index) in paginatedResults" :key="'q-' + q.tipe + '-' + q.no">
              <!-- Section Headers ketika ganti tipe -->
              <div v-if="getSectionHeader((currentPage - 1) * itemsPerPage + index)" class="px-4 mt-8 mb-4">
                <h3 class="text-lg font-bold text-slate-900 dark:text-white mb-2">{{ getSectionHeader((currentPage - 1)
                  * itemsPerPage + index) }}</h3>
                <div class="h-1 w-20 bg-gradient-to-r from-indigo-600 to-violet-600 rounded-full"></div>
              </div>

              <div
                class=" p-6 rounded-3xl border border-slate-300 dark:border-white/10 hover:border-indigo-500/50 dark:hover:border-white/20 transition-all">
                <div class="flex gap-4">
                  <div class="flex flex-col items-center gap-2 flex-shrink-0">
                    <span
                      class="w-10 h-10 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl flex items-center justify-center font-bold text-base">
                      {{ q.no }}
                    </span>
                    <span :class="getTypeBadge(q).class"
                      class="text-[10px] font-bold px-2 py-1 rounded-md uppercase border">
                      {{ getTypeBadge(q).text }}
                    </span>
                  </div>

                  <div class="space-y-4 flex-1 min-w-0">
                    <p
                      class="whitespace-pre-line text-slate-900 dark:text-white text-base sm:text-lg font-medium leading-relaxed font-arabic-ui text-left">
                      {{ q.pertanyaan }}</p>

                    <!-- Pilihan Ganda -->
                    <div v-if="q.pilihan" class="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div v-for="(opt, idx) in q.pilihan" :key="idx"
                        :class="String.fromCharCode(97 + idx) === q.kunci ? 'bg-green-500/10 border-green-500/30 text-green-600 dark:text-green-300' : 'bg-slate-100 dark:bg-white/5 border-slate-300 dark:border-white/5 text-slate-600 dark:text-gray-400'"
                        class="p-4 rounded-2xl border text-sm transition-colors font-arabic-ui text-left">
                        <span class="font-bold mr-2">{{ String.fromCharCode(97 + idx) }}.</span>
                        {{ typeof opt === 'string' ? opt.replace(/^[a-z]\.\s*/i, '') : opt }}
                      </div>
                    </div>

                    <!-- Isian Singkat -->
                    <div v-if="q.jawaban_singkat" class="p-4 bg-blue-500/10 border border-blue-500/30 rounded-2xl">
                      <p class="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase mb-2">Jawaban Singkat:</p>
                      <p class="text-sm font-semibold text-slate-700 dark:text-gray-300 font-arabic-ui text-left">{{
                        q.jawaban_singkat }}</p>
                    </div>

                    <!-- Uraian -->
                    <div v-if="q.jawaban_referensi"
                      class="p-4 bg-indigo-500/10 border border-indigo-500/30 rounded-2xl">
                      <p class="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase mb-2">Jawaban
                        Referensi:</p>
                      <p class="text-sm text-slate-700 dark:text-gray-300 leading-relaxed font-arabic-ui text-left">{{
                        q.jawaban_referensi }}</p>
                    </div>

                    <div v-if="q.penjelasan"
                      class="p-4 bg-slate-200 dark:bg-slate-900 rounded-2xl border border-slate-300 dark:border-white/5">
                      <p class="text-xs font-bold text-slate-500 dark:text-gray-500 uppercase mb-2">Penjelasan:</p>
                      <p
                        class="text-xs text-slate-500 dark:text-gray-400 italic leading-relaxed font-arabic-ui text-left">
                        {{ q.penjelasan }}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Pagination Controls Bottom -->
          <div v-if="totalPages > 1" class="flex items-center justify-center gap-2 px-4 pt-4">
            <button @click="goToPage(currentPage - 1)" :disabled="currentPage === 1"
              class="p-2 rounded-xl border border-slate-300 dark:border-white/5 disabled:opacity-30 hover:border-indigo-500/50 transition-colors">
              <ChevronLeft :size="20" class="text-slate-600 dark:text-gray-400" />
            </button>

            <span class="text-sm text-slate-600 dark:text-gray-400 font-medium px-4">
              Halaman {{ currentPage }} dari {{ totalPages }}
            </span>

            <button @click="goToPage(currentPage + 1)" :disabled="currentPage === totalPages"
              class="p-2 rounded-xl border border-slate-300 dark:border-white/5 disabled:opacity-30 hover:border-indigo-500/50 transition-colors">
              <ChevronRight :size="20" class="text-slate-600 dark:text-gray-400" />
            </button>
          </div>
        </div>
      </div>
    </div>
    <ApiKeyModal :show="showApiKeyModal" @close="showApiKeyModal = false" />
    <PercentageModal :show="showPercentageModal" :activeGrades="activeGrades" v-model="config.gradePercentages"
      @update:show="val => showPercentageModal = val" />

    <!-- Modal Konfigurasi Download -->
    <div v-if="showDownloadModal" class="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-slate-900/60 animate-in fade-in duration-300"
        @click="showDownloadModal = false"></div>
      <div
        class="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden animate-in zoom-in-95 duration-300">
        <div class="p-8 space-y-6">
          <div class="flex items-center justify-between">
            <div class="space-y-1">
              <h3 class="text-xl font-bold text-slate-900 dark:text-white">Konfigurasi Ujian</h3>
              <p class="text-xs text-slate-500 dark:text-gray-400">Lengkapi data untuk header soal di Word</p>
            </div>
            <button @click="showDownloadModal = false"
              class="p-2 hover:bg-slate-100 dark:hover:bg-white/5 rounded-full transition-colors">
              <X :size="20" class="text-slate-400" />
            </button>
          </div>

          <div class="space-y-4">
            <div class="space-y-2">
              <label class="text-[10px] font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Hari /
                Tanggal</label>
              <input v-model="downloadConfig.examDate" type="date"
                class="w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-white/5 rounded-2xl py-3 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
            </div>

            <div class="space-y-2">
              <label class="text-[10px] font-bold text-slate-500 dark:text-gray-400 uppercase tracking-widest">Waktu
                Ujian</label>
              <div class="flex items-center gap-2">
                <input v-model="downloadConfig.examStartTime" type="time"
                  class="flex-1 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-white/5 rounded-2xl py-3 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
                <span class="text-slate-400 text-xs font-bold">s/d</span>
                <input v-model="downloadConfig.examEndTime" type="time"
                  class="flex-1 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-white/5 rounded-2xl py-3 px-4 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all" />
              </div>
              <div v-if="downloadConfig.examStartTime && downloadConfig.examEndTime"
                class="mt-2 p-3 bg-indigo-500/5 rounded-xl border border-indigo-500/10">
                <div class="flex justify-between items-center text-[10px]">
                  <span class="text-slate-500 dark:text-gray-400 font-medium uppercase tracking-tighter">Durasi
                    Terhitung:</span>
                  <span class="text-indigo-600 dark:text-indigo-400 font-black">{{
                    formatExamTime(downloadConfig.examStartTime, downloadConfig.examEndTime).split('(')[1].replace(')',
                    '') }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="pt-4 flex flex-col gap-3">
            <button @click="downloadAsDocx"
              :disabled="!downloadConfig.examDate || !downloadConfig.examStartTime || !downloadConfig.examEndTime"
              class="w-full py-4 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 text-white rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg active:scale-[0.98]">
              <Download :size="18" />
              Unduh Sekarang
            </button>
            <button @click="showDownloadModal = false"
              class="w-full py-3 text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-gray-200 transition-colors uppercase tracking-widest">
              Batal
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>