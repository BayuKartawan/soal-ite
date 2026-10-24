import { ref, computed } from 'vue'
import type { ScanData, QuizHistoryItem } from '../types/rekap'
import { formatExamTitle } from '../utils/rekapExport'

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

  const loadScanHistory = (): void => {
    try {
      scanHistory.value = JSON.parse(localStorage.getItem('scan_history') || '[]')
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
    localStorage.setItem('scan_history', JSON.stringify(scanHistory.value))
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
    localStorage.setItem('scan_history', JSON.stringify(scanHistory.value))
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
