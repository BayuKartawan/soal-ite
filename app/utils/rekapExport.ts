import * as XLSX from 'xlsx'
import type { ScanData } from '../types/rekap'
import type { QuizHistoryItem } from '~/types/quiz'

export const formatExamTitle = (quiz?: QuizHistoryItem | null): string => {
  if (!quiz) return 'Soal Tanpa Judul'
  const parts: string[] = []
  if (quiz.subject) parts.push(quiz.subject)
  if (quiz.grade) parts.push(`Kelas ${quiz.grade}`)
  const exam = quiz.examName === 'Input Manual' ? quiz.examNameCustom : quiz.examName
  if (exam) parts.push(exam)
  return parts.join(' - ') || 'Soal Tanpa Judul'
}

export const downloadDetailExcel = (
  results: ScanData,
  currentQuiz?: QuizHistoryItem | null
): void => {
  const { siswa, hasil, ringkasan } = results

  const data: (string | number)[][] = [
    ['REKAP HASIL UJIAN SISWA'],
    ['Soal Ujian', currentQuiz ? formatExamTitle(currentQuiz) : '-'],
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

  hasil.forEach((item) => {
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

export const downloadAllHistoryExcel = (
  listToExport: ScanData[],
  defaultSubject = 'Siswa'
): void => {
  if (listToExport.length === 0) return

  const data: (string | number)[][] = [
    [
      'Waktu Rekap',
      'Nama Siswa',
      'Nomor/NIS',
      'Mata Pelajaran',
      'Soal Terhubung',
      'Skor (%)',
      'Benar',
      'Salah',
      'Total Soal'
    ]
  ]

  listToExport.forEach((h) => {
    data.push([
      h.date
        ? new Date(h.date).toLocaleString('id-ID')
        : new Date(Number(h.id) || Date.now()).toLocaleString('id-ID'),
      h.siswa.nama,
      h.siswa.nomor || '-',
      h.siswa.mapel,
      h.quizTitle || '-',
      h.ringkasan.nilai_persentase,
      h.ringkasan.benar,
      h.ringkasan.salah,
      h.ringkasan.total_soal
    ])
  })

  const worksheet = XLSX.utils.aoa_to_sheet(data)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Rekap Keseluruhan')
  XLSX.writeFile(workbook, `Rekap_Nilai_${defaultSubject.replace(/\s+/g, '_')}.xlsx`)
}
