import { ref, computed } from 'vue'
import type { ScanData } from '../types/rekap'
import type { QuizHistoryItem } from '~/types/quiz'
import { formatExamTitle } from '../utils/rekapExport'
import { d1Client } from '~/services/d1Client'

export const cleanKeyLetter = (val: any): string => {
  if (!val) return ''
  const str = String(val).trim()
  const match = str.match(/^([a-eA-E])\b/i)
  if (match) return match[1].toLowerCase()
  return str.charAt(0).toLowerCase()
}

export function useRekapHistory() {
  const scanHistory = ref<ScanData[]>([])
  const filterCurrentQuizOnly = ref<boolean>(true)

  const loadScanHistory = async (): Promise<void> => {
    try {
      const scans = await d1Client.getScans()
      if (Array.isArray(scans) && scans.length > 0) {
        scanHistory.value = scans.map((s: any) => ({
          id: s.id,
          date: s.created_at || s.date || new Date().toISOString(),
          quizId: s.quiz_id || s.quizId,
          quizTitle: s.quiz_title || s.quizTitle,
          siswa: {
            nama: s.student_name || s.studentName || s.siswa?.nama || '',
            nomor: s.student_number || s.studentNumber || s.siswa?.nomor || '',
            mapel: s.student_mapel || s.studentMapel || s.siswa?.mapel || ''
          },
          hasil: Array.isArray(s.results) ? s.results : (typeof s.results === 'string' ? JSON.parse(s.results || '[]') : []),
          ringkasan: {
            total_soal: s.total_soal ?? s.ringkasan?.total_soal ?? 0,
            benar: s.benar ?? s.ringkasan?.benar ?? 0,
            salah: s.salah ?? s.ringkasan?.salah ?? 0,
            nilai_persentase: s.nilai_persentase ?? s.ringkasan?.nilai_persentase ?? 0
          }
        }))
        return
      }
    } catch (e) {
      console.warn('Gagal load scan history dari D1:', e)
    }

    try {
      if (typeof localStorage !== 'undefined') {
        scanHistory.value = JSON.parse(localStorage.getItem('scan_history') || '[]')
      }
    } catch {
      scanHistory.value = []
    }
  }

  const saveToHistory = (
    data: ScanData,
    currentQuiz?: QuizHistoryItem | null
  ): ScanData => {
    const historyEntry: ScanData = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      date: new Date().toISOString(),
      quizId: currentQuiz?.id || null,
      quizTitle: currentQuiz ? formatExamTitle(currentQuiz) : '',
      ...data
    }
    scanHistory.value = [historyEntry, ...scanHistory.value].slice(0, 30)
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('scan_history', JSON.stringify(scanHistory.value))
    }

    // Simpan langsung ke Cloudflare D1
    const d1Payload = {
      id: String(historyEntry.id),
      quiz_id: historyEntry.quizId ? String(historyEntry.quizId) : undefined,
      quiz_title: historyEntry.quizTitle,
      student_name: historyEntry.siswa?.nama,
      student_number: historyEntry.siswa?.nomor,
      student_mapel: historyEntry.siswa?.mapel,
      total_soal: historyEntry.ringkasan?.total_soal,
      benar: historyEntry.ringkasan?.benar,
      salah: historyEntry.ringkasan?.salah,
      nilai_persentase: historyEntry.ringkasan?.nilai_persentase,
      results: historyEntry.hasil
    }
    d1Client.saveScan(d1Payload).catch(e => console.warn('Gagal simpan scan ke D1:', e))

    return historyEntry
  }

  const recalculateScanData = (data: ScanData): ScanData => {
    let correct = 0
    let wrong = 0

    data.hasil.forEach((item) => {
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

    const total = data.hasil.length || 1
    data.ringkasan.benar = correct
    data.ringkasan.salah = wrong
    data.ringkasan.total_soal = total
    data.ringkasan.nilai_persentase = Math.round((correct / total) * 100)

    const index = scanHistory.value.findIndex((h) => h.id === data.id)
    if (index !== -1) {
      scanHistory.value[index] = { ...data }
    } else {
      data.id = data.id || Date.now()
      scanHistory.value = [data, ...scanHistory.value].slice(0, 30)
    }

    localStorage.setItem('scan_history', JSON.stringify(scanHistory.value))
    return data
  }

  const deleteHistoryItem = (id: number | string): void => {
    scanHistory.value = scanHistory.value.filter((h) => h.id !== id)
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('scan_history', JSON.stringify(scanHistory.value))
    }
    d1Client.deleteScan(id).catch(e => console.warn('Gagal hapus scan di D1:', e))
  }

  const clearAllHistory = (selectedQuizId?: string | number | null): void => {
    if (filterCurrentQuizOnly.value && selectedQuizId) {
      scanHistory.value = scanHistory.value.filter(
        (h) => h.quizId?.toString() !== selectedQuizId.toString()
      )
    } else {
      scanHistory.value = []
    }
    localStorage.setItem('scan_history', JSON.stringify(scanHistory.value))
  }

  const getFilteredHistory = (selectedQuizId?: string | number | null) => {
    return computed<ScanData[]>(() => {
      if (filterCurrentQuizOnly.value && selectedQuizId) {
        return scanHistory.value.filter(
          (h) => h.quizId && h.quizId.toString() === selectedQuizId.toString()
        )
      }
      return scanHistory.value
    })
  }

  return {
    scanHistory,
    filterCurrentQuizOnly,
    loadScanHistory,
    saveToHistory,
    recalculateScanData,
    deleteHistoryItem,
    clearAllHistory,
    getFilteredHistory
  }
}
