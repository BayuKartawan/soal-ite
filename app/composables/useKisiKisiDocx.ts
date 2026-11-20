import { ref } from 'vue'
import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import { saveAs } from 'file-saver'
import { useCommonData } from './useCommonData'
import { useNotification } from './useNotification'
import { useDocxTemplates } from './useDocxTemplates'
import { useAuth } from './useAuth'
import { d1Client } from '~/services/d1Client'
import type { KisiResultItem } from '../types/kisiKisi'
import type { QuizHistoryItem } from '~/types/quiz'

export function useKisiKisiDocx() {
  const { getAcademicYear } = useCommonData()
  const { notify } = useNotification()
  const { getTemplateArrayBuffer } = useDocxTemplates()
  const { user } = useAuth()
  const isDownloading = ref<boolean>(false)

  const downloadDocx = async (
    selectedQuiz: QuizHistoryItem | null,
    results: KisiResultItem[] | null,
    displayExamName: string
  ): Promise<void> => {
    if (!results || !selectedQuiz || isDownloading.value) return

    isDownloading.value = true
    try {
      const subject = selectedQuiz.subject
      const grade = selectedQuiz.grade
      const curriculum = selectedQuiz.curriculum || 'Kurikulum Merdeka'

      const gNum = parseInt(String(grade || ''), 10)
      const fase = gNum <= 2 ? 'Fase A' : gNum <= 4 ? 'Fase B' : 'Fase C'
      const displayGrade = curriculum.toLowerCase().includes('merdeka') && fase
        ? `${grade} (${fase})`
        : grade

      // 1. Tentukan Nama Guru Pembuat Soal/Kisi-kisi Asli
      // Prioritaskan nama pembuat dokumen soal / kisi-kisi asli
      let teacherName =
        selectedQuiz.creator_name ||
        selectedQuiz.creatorName ||
        selectedQuiz.nama_guru ||
        selectedQuiz.guru ||
        selectedQuiz.teacher_name ||
        selectedQuiz.kisiKisi?.creator_name ||
        selectedQuiz.kisiKisi?.creatorName ||
        selectedQuiz.author ||
        ''

      // Jika belum ditemukan di objek memori, ambil langsung dari database Cloudflare D1
      if (!teacherName && selectedQuiz.id) {
        try {
          const d1Quiz = await d1Client.getQuizById(selectedQuiz.id)
          if (d1Quiz?.creator_name) {
            teacherName = d1Quiz.creator_name
            selectedQuiz.creator_name = d1Quiz.creator_name
          }
        } catch {}

        if (!teacherName) {
          try {
            const d1KisiList = await d1Client.getKisiKisi(selectedQuiz.id)
            if (Array.isArray(d1KisiList) && d1KisiList[0]?.creator_name) {
              teacherName = d1KisiList[0].creator_name
              selectedQuiz.creator_name = d1KisiList[0].creator_name
            }
          } catch {}
        }
      }

      // Fallback: Jika pembuat belum terdata, HANYA gunakan user login jika BUKAN role admin
      if (!teacherName) {
        if (user.value?.role !== 'admin') {
          teacherName = user.value?.display_name || user.value?.name || user.value?.username || ''
        } else {
          // Jika admin yang unduh, jangan cantumkan nama admin sebagai pembuat soal guru lain
          teacherName = selectedQuiz.creator_username || selectedQuiz.creatorUsername || ''
        }
      }

      // 2. Ambil file template (.docx) dengan forceRefresh agar selalu mendapatkan template terbaru dari database/R2
      const content = await getTemplateArrayBuffer('template-kisi', true)

      const zip = new PizZip(content)

      const doc = new Docxtemplater(zip, {
        paragraphLoop: true,
        linebreaks: true,
      })

      const data = {
        type: displayExamName,
        thn_ajaran: getAcademicYear(),
        subject: subject,
        grade: displayGrade,
        curriculum: curriculum,
        nama_guru: teacherName,
        guru: teacherName,
        penyusun: teacherName,
        author: teacherName,
        results: results.map(item => ({
          no: item.no,
          materi: item.materi || item.Materi,
          indikator: item.indikator || item.IndikatorSoal,
          level: item.level || item.LevelKognitif,
          bentuk: item.bentuk || item.BentukSoal,
          no_soal: item.no_soal || item.NomorSoal,
          jumlah: item.jumlah || item.JumlahSoal || 1
        }))
      }

      doc.render(data)

      const out = doc.getZip().generate({
        type: 'blob',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      })

      const safeAcademicYear = getAcademicYear().replace(/\//g, '-')
      saveAs(out, `kisi-kisi_${subject}_${grade}_${displayExamName}_${safeAcademicYear}.docx`)
      notify('Dokumen kisi-kisi (.docx) berhasil diunduh!', 'success')
    } catch (error: any) {
      console.error(error)
      notify('Gagal mendownload DOCX: ' + (error?.message || 'Error tidak diketahui'), 'error')
    } finally {
      isDownloading.value = false
    }
  }

  return {
    isDownloading,
    downloadDocx
  }
}
