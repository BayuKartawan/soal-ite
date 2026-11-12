import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import { saveAs } from 'file-saver'
import { useCommonData } from './useCommonData'
import { useNotification } from './useNotification'
import { useDocxTemplates } from './useDocxTemplates'
import { useAuth } from './useAuth'
import type { KisiResultItem } from '../types/kisiKisi'
import type { QuizHistoryItem } from '~/types/quiz'

export function useKisiKisiDocx() {
  const { getAcademicYear } = useCommonData()
  const { notify } = useNotification()
  const { getTemplateArrayBuffer } = useDocxTemplates()
  const { user } = useAuth()

  const downloadDocx = async (
    selectedQuiz: QuizHistoryItem | null,
    results: KisiResultItem[] | null,
    displayExamName: string
  ): Promise<void> => {
    if (!results || !selectedQuiz) return

    try {
      const subject = selectedQuiz.subject
      const grade = selectedQuiz.grade
      const curriculum = selectedQuiz.curriculum || 'Kurikulum Merdeka'

      const gNum = parseInt(String(grade || ''), 10)
      const fase = gNum <= 2 ? 'Fase A' : gNum <= 4 ? 'Fase B' : 'Fase C'
      const displayGrade = curriculum.toLowerCase().includes('merdeka') && fase
        ? `${grade} (${fase})`
        : grade

      const teacherName = user.value?.name || user.value?.display_name || user.value?.username || ''

      const content = await getTemplateArrayBuffer('template-kisi')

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
    }
  }

  return {
    downloadDocx
  }
}
