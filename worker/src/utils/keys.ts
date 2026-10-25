/**
 * Utility: Generate unique key untuk R2 storage
 */

/**
 * Buat key path untuk file soal/quiz
 * Contoh: quiz/1698765432100/data.json
 */
export function quizKey(quizId: string | number, filename: string = 'data.json'): string {
  return `quiz/${quizId}/${filename}`
}

/**
 * Buat key path untuk gambar soal
 * Contoh: quiz/1698765432100/images/soal-1.png
 */
export function quizImageKey(quizId: string | number, imageName: string): string {
  return `quiz/${quizId}/images/${imageName}`
}

/**
 * Buat key path untuk kisi-kisi
 * Contoh: kisi-kisi/1698765432100/data.json
 */
export function kisiKisiKey(quizId: string | number, filename: string = 'data.json'): string {
  return `kisi-kisi/${quizId}/${filename}`
}

/**
 * Buat key path untuk scan/rekap jawaban
 * Contoh: rekap/1698765432100/scan-1.json
 */
export function rekapKey(scanId: string | number, filename: string = 'data.json'): string {
  return `rekap/${scanId}/${filename}`
}

/**
 * Buat key path untuk gambar scan LJK
 * Contoh: rekap/1698765432100/images/ljk-scan.png
 */
export function rekapImageKey(scanId: string | number, imageName: string): string {
  return `rekap/${scanId}/images/${imageName}`
}

/**
 * Buat key path untuk file export (DOCX, dll)
 * Contoh: exports/soal-matematika-kelas-6.docx
 */
export function exportKey(filename: string): string {
  return `exports/${filename}`
}

/**
 * Buat key path untuk file umum / arbitrary
 * Contoh: files/template.docx
 */
export function fileKey(folder: string, filename: string): string {
  return `${folder}/${filename}`
}

/**
 * Extract extension dari filename
 */
export function getExtension(filename: string): string {
  const parts = filename.split('.')
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : ''
}

/**
 * Tentukan content-type berdasarkan extension
 */
export function inferContentType(filename: string): string {
  const ext = getExtension(filename)
  const mimeMap: Record<string, string> = {
    'json': 'application/json',
    'png': 'image/png',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'gif': 'image/gif',
    'webp': 'image/webp',
    'svg': 'image/svg+xml',
    'pdf': 'application/pdf',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'txt': 'text/plain',
    'html': 'text/html',
    'css': 'text/css',
    'js': 'application/javascript',
  }
  return mimeMap[ext] || 'application/octet-stream'
}
