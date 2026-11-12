import { ref } from 'vue'
import { GoogleGenAI } from '@google/genai'
import type { ScanData } from '../types/rekap'
import type { QuizHistoryItem } from '~/types/quiz'
import { fileToGenerativePart } from '../utils/imageCompressor'
import { cleanKeyLetter } from './useRekapHistory'
import { loadApiKeys, loadApiKey, loadGeminiModels, currentGeminiModels } from './useCommonData'

export function useRekapAI(geminiModels: { value: string; label: string }[]) {
  const loading = ref<boolean>(false)
  const loadingMessage = ref<string>('')

  const analyzeStudentLJK = async (
    files: File[],
    currentQuiz: QuizHistoryItem,
    answerKeyString: string,
    keyMap: Record<number, string>,
    totalQuestions: number,
    onSaveItem: (item: ScanData) => void
  ): Promise<ScanData> => {
    const keys = await loadApiKeys()
    if (!keys || keys.length === 0) {
      throw new Error('API_KEY_MISSING')
    }

    let activeModels = geminiModels && geminiModels.length > 0 ? geminiModels : currentGeminiModels.value
    if (!activeModels || activeModels.length === 0) {
      activeModels = await loadGeminiModels()
    }
    if (!activeModels || activeModels.length === 0) {
      throw new Error('NO_AI_MODEL')
    }

    loading.value = true
    let lastResult: ScanData | null = null

    try {
      for (let i = 0; i < files.length; i++) {
        const currentFile = files[i]
        loadingMessage.value = `Menyiapkan lembar jawaban ${i + 1} dari ${files.length}...`

        const imagePart = await fileToGenerativePart(currentFile)

        const prompt = `
Analisis gambar lembar jawaban siswa ini dengan sangat teliti.

KONTEKS:
Mata Pelajaran: "${currentQuiz.subject || 'Umum'}".
Kelas: "${currentQuiz.grade || '-'}".
Ujian: "${currentQuiz.examNameCustom || currentQuiz.examName || '-'}".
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

        let success = false
        let lastError: any = null

        for (let kIdx = 0; kIdx < keys.length; kIdx++) {
          if (success) break
          const currentKey = keys[kIdx]
          const keyIndicator = keys.length > 1 ? ` (Key #${kIdx + 1})` : ''
          const genAI = new GoogleGenAI({ apiKey: currentKey })

          for (const modelInfo of activeModels) {
            if (success) break

            try {
              loadingMessage.value = `Gambar ${i + 1}/${files.length}: Memproses dengan AI (${modelInfo.label})${keyIndicator}...`
              const response = await genAI.models.generateContent({
                model: modelInfo.value,
                contents: [
                  {
                    role: 'user',
                    parts: [{ text: prompt }, imagePart]
                  }
                ],
                config: {
                  responseMimeType: 'application/json'
                }
              })

              const text = response.text || ''
              const resultObj: ScanData = JSON.parse(text)

              // Fallback / sanitize student info with connected quiz metadata
              if (resultObj.siswa) {
                if (
                  !resultObj.siswa.mapel ||
                  resultObj.siswa.mapel === 'string' ||
                  resultObj.siswa.mapel.trim() === ''
                ) {
                  resultObj.siswa.mapel = currentQuiz.subject || 'Umum'
                }
                if (!resultObj.siswa.nama || resultObj.siswa.nama === 'string') {
                  resultObj.siswa.nama = `Siswa Lembar ${i + 1}`
                }
              }

              // Strict Client-Side Key Verification against connected quiz answer key
              let correctCount = 0
              let wrongCount = 0

              if (Array.isArray(resultObj.hasil)) {
                resultObj.hasil.forEach((item) => {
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

              onSaveItem(resultObj)
              lastResult = resultObj
              success = true
              break
            } catch (error) {
              console.warn(`Gagal menggunakan model ${modelInfo.label}${keyIndicator}:`, error)
              lastError = error
            }
          }
        }

        if (!success) {
          throw lastError || new Error(`Gagal memproses gambar ke-${i + 1}. Silakan coba lagi nanti.`)
        }

        if (i < files.length - 1) {
          loadingMessage.value = `Jeda aman kuota AI (2 detik)...`
          await new Promise((resolve) => setTimeout(resolve, 2000))
        }
      }

      if (!lastResult) {
        throw new Error('Tidak ada hasil yang didapatkan dari AI.')
      }

      return lastResult
    } finally {
      loading.value = false
    }
  }

  return {
    loading,
    loadingMessage,
    analyzeStudentLJK
  }
}
