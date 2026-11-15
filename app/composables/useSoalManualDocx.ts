import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import ImageModule from 'docxtemplater-image-module-free'
import { saveAs } from 'file-saver'
import { useCommonData } from './useCommonData'
import { useDocxTemplates } from './useDocxTemplates'
import { useAuth } from './useAuth'
import type { ManualConfig } from '../types/soalManual'
import type { QuestionItem } from '~/types/quiz'

export function useSoalManualDocx() {
  const { getAcademicYear } = useCommonData()
  const { getTemplateArrayBuffer } = useDocxTemplates()
  const { user } = useAuth()

  const formatIndonesianDate = (dateStr?: string): string => {
    if (!dateStr) return ''
    const date = new Date(dateStr)
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

    const dayName = days[date.getDay()]
    const day = date.getDate()
    const monthName = months[date.getMonth()]
    const year = date.getFullYear()

    return `${dayName}, ${day} ${monthName} ${year}`
  }

  const formatExamTime = (start?: string, end?: string): string => {
    if (!start || !end) return ''
    const [h1, m1] = start.split(':').map(Number)
    const [h2, m2] = end.split(':').map(Number)

    let totalMinutes = (h2 * 60 + m2) - (h1 * 60 + m1)
    if (totalMinutes < 0) totalMinutes += 24 * 60 // Handle overnight if any

    return `${start} - ${end} ( ${totalMinutes} Menit )`
  }

  const downloadAsDocx = async (
    config: ManualConfig,
    questions: QuestionItem[],
    displayExamName: string,
    showToast: (msg: string, type: 'success' | 'error' | 'info') => void,
    onMissingConfig?: () => void
  ): Promise<void> => {
    if (!config.examDate || !config.examStartTime || !config.examEndTime) {
      showToast('Harap lengkapi hari/tanggal dan waktu ujian di konfigurasi sebelum mengunduh.', 'error')
      if (onMissingConfig) onMissingConfig()
      return
    }

    try {
      let templateId = 'template1'
      const examNameLower = (config.examName || '').toLowerCase()
      const customExamNameLower = (config.examNameCustom || '').toLowerCase()

      if (
        examNameLower === 'ujian madrasah' ||
        examNameLower === 'ujian amadrasah' ||
        (config.examName === 'Input Manual' && (customExamNameLower === 'ujian madrasah' || customExamNameLower === 'ujian amadrasah'))
      ) {
        templateId = 'template-um'
      }

      const content = await getTemplateArrayBuffer(templateId, true)
      const zip = new PizZip(content)

      const imageOptions = {
        getImage: function (tagValue: string) {
          if (!tagValue) return null
          const parts = tagValue.split(',')
          const base64str = parts[2]
          if (!base64str) return null

          const binary_string = window.atob(base64str)
          const len = binary_string.length
          const bytes = new Uint8Array(len)
          for (let i = 0; i < len; i++) {
            bytes[i] = binary_string.charCodeAt(i)
          }
          return bytes.buffer
        },
        getSize: function (_img: any, tagValue: string) {
          if (!tagValue) return [324, 200]
          const parts = tagValue.split(',')
          const w = parseInt(parts[0], 10)
          const h = parseInt(parts[1], 10)
          if (!isNaN(w) && !isNaN(h)) {
            const targetW = 324
            const targetH = Math.round((h * targetW) / w)
            return [targetW, targetH]
          }
          return [324, 200]
        }
      }

      const doc = new Docxtemplater(zip, {
        paragraphLoop: true,
        linebreaks: true,
        modules: [new ImageModule(imageOptions)]
      })

      // Beri penomoran masing-masing tipe soal secara berurutan
      let noPilgan = 1
      let noIsian = 1
      let noUraian = 1

      // Filter per jenis
      const listPilgan = questions.filter(q => q.tipe === 'pilgan')
      const listIsian = questions.filter(q => q.tipe === 'isian')
      const listUraian = questions.filter(q => q.tipe === 'uraian')

      // Gabungkan dengan urutan: Pilgan, Isian, Uraian
      const sortedQuestions = [...listPilgan, ...listIsian, ...listUraian].map(q => {
        let no = 1
        if (q.tipe === 'pilgan') no = noPilgan++
        if (q.tipe === 'isian') no = noIsian++
        if (q.tipe === 'uraian') no = noUraian++
        return { ...q, no }
      })

      const mappedResults = sortedQuestions.map(q => {
        let pertanyaan_before = q.pertanyaan
        let pertanyaan_after = ''

        // Hanya hapus tag penanda gambar jika gambar benar-benar di-upload
        if (q.gambar) {
          const imageTagRegex = /\[(?:Sisipkan\s+)?(?:gambar\s+ilustrasi|gambar|ilustrasi|image|foto)(?::\s*[\s\S]*?)?\]|\[sisipgambar(?::\s*[\s\S]*?)?\]/i
          const match = q.pertanyaan.match(imageTagRegex)
          const sisipIndex = q.pertanyaan.toLowerCase().indexOf('sisipgambar')

          if (match) {
            const parts = q.pertanyaan.split(match[0])
            pertanyaan_before = parts[0] ? parts[0].trimEnd() : ''
            const afterText = parts[1] ? parts[1].trimStart() : ''
            pertanyaan_after = afterText ? '\n' + afterText : ''
          } else if (sisipIndex !== -1) {
            pertanyaan_before = q.pertanyaan.substring(0, sisipIndex).trimEnd()
            const afterText = q.pertanyaan.substring(sisipIndex + 'sisipgambar'.length).trimStart()
            pertanyaan_after = afterText ? '\n' + afterText : ''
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

      const totalQuestions = questions.length

      // 1. Tentukan Nama Guru Pembuat Soal
      let teacherName =
        (config as any).creator_name ||
        (config as any).creatorName ||
        (config as any).nama_guru ||
        (config as any).guru ||
        (config as any).teacher_name ||
        ''

      if (!teacherName && typeof window !== 'undefined') {
        try {
          const hist: any[] = JSON.parse(localStorage.getItem('quiz_history') || '[]')
          const found = hist.find(h => 
            h.subject === config.subject && 
            h.grade === config.grade &&
            (h.examName === config.examName || !h.examName)
          )
          if (found?.creator_name || found?.creatorName) {
            teacherName = found.creator_name || found.creatorName
          }
        } catch {}
      }

      if (!teacherName) {
        if (user.value?.role !== 'admin') {
          teacherName = user.value?.display_name || user.value?.name || user.value?.username || ''
        }
      }

      const data = {
        type: displayExamName,
        thn_ajaran: getAcademicYear(),
        subject: config.subject,
        grade: config.grade,
        curriculum: config.curriculum,
        nama_guru: teacherName,
        guru: teacherName,
        penyusun: teacherName,
        author: teacherName,
        hari_tgl: formatIndonesianDate(config.examDate),
        waktu: formatExamTime(config.examStartTime, config.examEndTime),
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
        type: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      })

      const safeAcademicYear = getAcademicYear().replace(/\//g, '-')
      saveAs(out, `soal_${config.subject}_${config.grade}_${displayExamName}_${safeAcademicYear}.docx`)
    } catch (error: any) {
      console.error(error)
      showToast('Gagal mendownload DOCX: ' + (error?.message || 'Error tidak diketahui'), 'error')
    }
  }

  return {
    formatIndonesianDate,
    formatExamTime,
    downloadAsDocx
  }
}
