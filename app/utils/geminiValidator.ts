export interface GeminiValidationResult {
  valid: boolean
  message?: string
}

/**
 * Validasi API Key Google Gemini secara format dan riil ke server Google API.
 * Digunakan untuk mencegah user/guru salah memasukkan token sebelum disimpan ke database.
 */
export async function validateGeminiApiKey(apiKey: string): Promise<GeminiValidationResult> {
  const trimmed = (apiKey || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')

  if (!trimmed) {
    return {
      valid: false,
      message: 'API Key tidak boleh kosong.'
    }
  }

  // Validasi format dasar Google API Key:
  // - Format standar/legacy: diawali 'AIza' (contoh: AIzaSy...)
  // - Format otorisasi baru Google AI Studio: diawali 'AQ.' (contoh: AQ.Ab...)
  const isLikelyGeminiKey = trimmed.startsWith('AIza') || trimmed.startsWith('AQ.') || trimmed.startsWith('AQ')
  if (!isLikelyGeminiKey) {
    return {
      valid: false,
      message: 'Format tidak valid. API Key Google Gemini umumnya diawali dengan "AIzaSy..." atau "AQ.Ab..."'
    }
  }

  if (trimmed.length < 30) {
    return {
      valid: false,
      message: 'Panjang API Key terlalu pendek (panjang standar minimal 30 karakter).'
    }
  }

  // Cek langsung ke endpoint resmi Google Generative Language
  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 12000) // Timeout 12 detik

    // Header 'x-goog-api-key' wajib digunakan untuk format otorisasi baru (AQ.)
    // dan juga didukung penuh oleh Google untuk format legacy (AIza).
    // Untuk format legacy (AIza), parameter URL ?key= juga disertakan untuk kompatibilitas maksimal.
    const url = trimmed.startsWith('AIza')
      ? `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(trimmed)}`
      : 'https://generativelanguage.googleapis.com/v1beta/models'

    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'x-goog-api-key': trimmed
      },
      signal: controller.signal
    })

    clearTimeout(timeoutId)

    if (res.ok) {
      const data = await res.json()
      if (data && (Array.isArray(data.models) || data.models)) {
        return { valid: true }
      }
      return {
        valid: false,
        message: 'Respon dari Google tidak memiliki daftar model Gemini yang sesuai.'
      }
    }

    // Parsing pesan error dari response Google
    let rawError = ''
    try {
      const errJson = await res.json()
      rawError = errJson?.error?.message || ''
    } catch {
      rawError = `${res.status} ${res.statusText}`
    }

    const lower = rawError.toLowerCase()

    if (
      res.status === 400 || 
      res.status === 401 || 
      lower.includes('api key not valid') || 
      lower.includes('invalid_argument') || 
      lower.includes('unauthenticated') ||
      lower.includes('access_token_type_unsupported')
    ) {
      return {
        valid: false,
        message: 'API Key Google Gemini tidak valid atau salah ketik. Pastikan seluruh string disalin dengan benar dari Google AI Studio.'
      }
    }

    if (lower.includes('api key expired')) {
      return {
        valid: false,
        message: 'API Key Google Gemini sudah kadaluarsa (expired). Silakan buat API Key baru di Google AI Studio.'
      }
    }

    if (res.status === 403 || lower.includes('permission_denied') || lower.includes('has not been used in project')) {
      return {
        valid: false,
        message: 'Akses ditolak: Generative Language API belum diaktifkan pada proyek Google Anda atau izin tidak mencukupi.'
      }
    }

    if (res.status === 429 || lower.includes('quota') || lower.includes('resource_exhausted')) {
      // Kuota habis membuktikan bahwa key tersebut terdaftar & valid di Google
      return {
        valid: true,
        message: 'API Key valid (kuota permintaan saat ini sedang mencapai limit).'
      }
    }

    return {
      valid: false,
      message: rawError || `Gagal verifikasi dari Google (Kode HTTP ${res.status})`
    }
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return {
        valid: false,
        message: 'Koneksi ke server Google timeout. Silakan periksa jaringan internet Anda.'
      }
    }

    // Fallback: Jika fetch terhambat (misal adblocker browser), coba dengan @google/genai SDK
    try {
      const { GoogleGenAI } = await import('@google/genai')
      const ai = new GoogleGenAI({ apiKey: trimmed })
      try {
        await ai.models.get({ model: 'gemini-2.5-flash' })
      } catch {
        await ai.models.get({ model: 'gemini-2.0-flash' })
      }
      return { valid: true }
    } catch (sdkErr: any) {
      const sdkMsg = (sdkErr?.message || '').toLowerCase()
      if (
        sdkMsg.includes('api key not valid') || 
        sdkMsg.includes('invalid api key') || 
        sdkMsg.includes('unauthenticated') || 
        sdkMsg.includes('401')
      ) {
        return {
          valid: false,
          message: 'API Key Google Gemini tidak valid atau salah ketik.'
        }
      }
      if (sdkMsg.includes('quota') || sdkMsg.includes('resource_exhausted') || sdkMsg.includes('429')) {
        return {
          valid: true,
          message: 'API Key valid (kuota permintaan saat ini sedang mencapai limit).'
        }
      }
      return {
        valid: false,
        message: `Tidak dapat memverifikasi API Key ke Google: ${sdkErr?.message || err?.message || 'Koneksi gagal'}`
      }
    }
  }
}

