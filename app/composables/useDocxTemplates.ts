import { ref } from 'vue'
import { d1Client } from '~/services/d1Client'
import { r2Client } from '~/services/r2Client'
import { cachedFetchArrayBuffer, clearAllApiCache, invalidateCache } from '~/utils/apiCache'

export interface DocxTemplateItem {
  id: string
  label: string
  r2Key: string
  fallbackUrl?: string
  description?: string
  targetMenu?: string
  updatedAt?: string
  sizeBytes?: number
  inR2?: boolean
}

export interface DocxPlaceholderItem {
  id?: number
  template_id?: string
  tag: string
  label: string
  desc?: string
  description?: string
  category: 'identitas' | 'soal' | 'kisi' | 'custom' | string
  sort_order?: number
  sortOrder?: number
  is_system?: number
  created_at?: string
  updated_at?: string
}

export type TemplateTagGuide = DocxPlaceholderItem

// ══════════════════════════════════════════════════
// 3 TEMPLATE TETAP SESUAI FITUR / MENU APLIKASI
// ══════════════════════════════════════════════════
export const FIXED_DOCX_TEMPLATES: DocxTemplateItem[] = [
  {
    id: 'template1',
    label: 'Template Naskah Soal (Standar)',
    r2Key: 'templates/template1.docx',
    fallbackUrl: '/template1.docx',
    targetMenu: 'Menu Soal (AI) & Soal (Manual)',
    description: 'Digunakan otomatis untuk unduh naskah soal penilaian harian, sumatif, dan ujian umum.'
  },
  {
    id: 'template-um',
    label: 'Template Naskah Ujian Madrasah (UM)',
    r2Key: 'templates/template-um.docx',
    fallbackUrl: '/template-um.docx',
    targetMenu: 'Menu Soal (Pilihan Ujian Madrasah)',
    description: 'Digunakan otomatis saat memilih asesmen format Ujian Madrasah (UM) pada naskah soal.'
  },
  {
    id: 'template-kisi',
    label: 'Template Kisi-Kisi Asesmen',
    r2Key: 'templates/template-kisi.docx',
    fallbackUrl: '/template-kisi.docx',
    targetMenu: 'Menu Kisi-Kisi',
    description: 'Digunakan otomatis untuk unduh matriks spesifikasi asesmen, sebaran materi, dan level kognitif.'
  }
]

export const DEFAULT_DOCX_TEMPLATES: DocxTemplateItem[] = [...FIXED_DOCX_TEMPLATES]

// ─── Default Placeholders per Template ───

export const DEFAULT_TAGS_TEMPLATE1: DocxPlaceholderItem[] = [
  // Identitas Naskah Soal
  { template_id: 'template1', tag: '{type}', label: 'Nama / Jenis Asesmen', sort_order: 1 },
  { template_id: 'template1', tag: '{thn_ajaran}', label: 'Tahun Pelajaran', sort_order: 2 },
  { template_id: 'template1', tag: '{subject}', label: 'Mata Pelajaran', sort_order: 3 },
  { template_id: 'template1', tag: '{grade}', label: 'Kelas & Fase', sort_order: 4 },
  { template_id: 'template1', tag: '{hari_tgl}', label: 'Hari & Tanggal', sort_order: 5 },
  { template_id: 'template1', tag: '{waktu}', label: 'Alokasi Waktu', sort_order: 6 },
  { template_id: 'template1', tag: '{nama_guru}', label: 'Nama Guru / Pengampu', sort_order: 7 },

  // Bagian Soal (Pilihan Ganda, Isian, Uraian)
  { template_id: 'template1', tag: '{#has_pilgan}...{/has_pilgan}', label: 'Kondisi Ada Pilgan', sort_order: 8 },
  { template_id: 'template1', tag: '{#soal_pilgan}...{/soal_pilgan}', label: 'Loop Soal Pilihan Ganda', sort_order: 9 },
  { template_id: 'template1', tag: '{#has_isian}...{/has_isian}', label: 'Kondisi Ada Isian', sort_order: 10 },
  { template_id: 'template1', tag: '{#soal_isian}...{/soal_isian}', label: 'Loop Soal Isian', sort_order: 11 },
  { template_id: 'template1', tag: '{#has_uraian}...{/has_uraian}', label: 'Kondisi Ada Uraian', sort_order: 12 },
  { template_id: 'template1', tag: '{#soal_uraian}...{/soal_uraian}', label: 'Loop Soal Uraian', sort_order: 13 },

  // Butir Soal & Stimulus Gambar
  { template_id: 'template1', tag: '{no}', label: 'Nomor Soal', sort_order: 14 },
  { template_id: 'template1', tag: '{pertanyaan_before}', label: 'Teks Soal (Sebelum Gambar)', sort_order: 15 },
  { template_id: 'template1', tag: '{#has_gambar}...{/has_gambar}', label: 'Kondisi Ada Gambar', sort_order: 16 },
  { template_id: 'template1', tag: '{%gambar_base64}', label: 'Gambar Soal Otomatis', sort_order: 17 },
  { template_id: 'template1', tag: '{pertanyaan_after}', label: 'Teks Soal (Sesudah Gambar)', sort_order: 18 },
  { template_id: 'template1', tag: '{#options} ({huruf}) {teks} {/options}', label: 'Loop Pilihan Jawaban', sort_order: 19 },
  { template_id: 'template1', tag: '{kunci}', label: 'Kunci Jawaban', sort_order: 20 },
  { template_id: 'template1', tag: '{penjelasan}', label: 'Pembahasan / Pedoman', sort_order: 21 }
]

export const DEFAULT_TAGS_TEMPLATE_UM: DocxPlaceholderItem[] = [
  // Identitas Ujian Madrasah
  { template_id: 'template-um', tag: '{type}', label: 'Nama Asesmen (UM)', sort_order: 1 },
  { template_id: 'template-um', tag: '{thn_ajaran}', label: 'Tahun Pelajaran', sort_order: 2 },
  { template_id: 'template-um', tag: '{subject}', label: 'Mata Pelajaran', sort_order: 3 },
  { template_id: 'template-um', tag: '{grade}', label: 'Tingkat Kelas / Jenjang', sort_order: 4 },
  { template_id: 'template-um', tag: '{hari_tgl}', label: 'Hari & Tanggal', sort_order: 5 },
  { template_id: 'template-um', tag: '{waktu}', label: 'Alokasi Waktu', sort_order: 6 },
  { template_id: 'template-um', tag: '{nama_guru}', label: 'Nama Guru / Pengampu', sort_order: 7 },
  { template_id: 'template-um', tag: '{total_questions}', label: 'Total Soal', sort_order: 8 },
  { template_id: 'template-um', tag: '{pg_count}', label: 'Jumlah Pilihan Ganda', sort_order: 9 },
  { template_id: 'template-um', tag: '{isian_count}', label: 'Jumlah Isian', sort_order: 10 },
  { template_id: 'template-um', tag: '{uraian_count}', label: 'Jumlah Uraian', sort_order: 11 },

  // Bagian Soal (Pilihan Ganda, Isian, Uraian)
  { template_id: 'template-um', tag: '{#has_pilgan}...{/has_pilgan}', label: 'Kondisi Ada Pilgan', sort_order: 12 },
  { template_id: 'template-um', tag: '{#soal_pilgan}...{/soal_pilgan}', label: 'Loop Soal Pilihan Ganda', sort_order: 13 },
  { template_id: 'template-um', tag: '{#has_isian}...{/has_isian}', label: 'Kondisi Ada Isian', sort_order: 14 },
  { template_id: 'template-um', tag: '{#soal_isian}...{/soal_isian}', label: 'Loop Soal Isian', sort_order: 15 },
  { template_id: 'template-um', tag: '{#has_uraian}...{/has_uraian}', label: 'Kondisi Ada Uraian', sort_order: 16 },
  { template_id: 'template-um', tag: '{#soal_uraian}...{/soal_uraian}', label: 'Loop Soal Uraian', sort_order: 17 },

  // Butir Soal & Stimulus Gambar
  { template_id: 'template-um', tag: '{no}', label: 'Nomor Soal', sort_order: 18 },
  { template_id: 'template-um', tag: '{pertanyaan_before}', label: 'Teks Soal (Sebelum Gambar)', sort_order: 19 },
  { template_id: 'template-um', tag: '{#has_gambar}...{/has_gambar}', label: 'Kondisi Ada Gambar', sort_order: 20 },
  { template_id: 'template-um', tag: '{%gambar_base64}', label: 'Gambar Soal Otomatis', sort_order: 21 },
  { template_id: 'template-um', tag: '{pertanyaan_after}', label: 'Teks Soal (Sesudah Gambar)', sort_order: 22 },
  { template_id: 'template-um', tag: '{#options} ({huruf}) {teks} {/options}', label: 'Loop Pilihan Jawaban', sort_order: 23 },
  { template_id: 'template-um', tag: '{kunci}', label: 'Kunci Jawaban', sort_order: 24 },
  { template_id: 'template-um', tag: '{penjelasan}', label: 'Pembahasan / Pedoman', sort_order: 25 }
]

export const DEFAULT_TAGS_TEMPLATE_KISI: DocxPlaceholderItem[] = [
  // Identitas Kisi-Kisi
  { template_id: 'template-kisi', tag: '{type}', label: 'Nama Asesmen / Ujian', sort_order: 1 },
  { template_id: 'template-kisi', tag: '{thn_ajaran}', label: 'Tahun Pelajaran', sort_order: 2 },
  { template_id: 'template-kisi', tag: '{subject}', label: 'Mata Pelajaran', sort_order: 3 },
  { template_id: 'template-kisi', tag: '{grade}', label: 'Kelas & Fase', sort_order: 4 },
  { template_id: 'template-kisi', tag: '{curriculum}', label: 'Kurikulum', sort_order: 5 },
  { template_id: 'template-kisi', tag: '{nama_guru}', label: 'Nama Guru / Penyusun', sort_order: 6 },

  // Tabel Matriks Kisi-Kisi
  { template_id: 'template-kisi', tag: '{#results}...{/results}', label: 'Loop Matriks Baris Kisi', sort_order: 7 },
  { template_id: 'template-kisi', tag: '{no}', label: 'Nomor Baris', sort_order: 8 },
  { template_id: 'template-kisi', tag: '{materi}', label: 'Lingkup Materi', sort_order: 9 },
  { template_id: 'template-kisi', tag: '{indikator}', label: 'Indikator Soal', sort_order: 10 },
  { template_id: 'template-kisi', tag: '{level}', label: 'Level Kognitif', sort_order: 11 },
  { template_id: 'template-kisi', tag: '{bentuk}', label: 'Bentuk Soal', sort_order: 12 },
  { template_id: 'template-kisi', tag: '{no_soal}', label: 'Nomor Butir Soal', sort_order: 13 },
  { template_id: 'template-kisi', tag: '{jumlah}', label: 'Jumlah Butir', sort_order: 14 }
]

export const DOCX_TAGS_GUIDE: DocxPlaceholderItem[] = [
  ...DEFAULT_TAGS_TEMPLATE1,
  ...DEFAULT_TAGS_TEMPLATE_UM,
  ...DEFAULT_TAGS_TEMPLATE_KISI
]

export const currentTemplates = ref<DocxTemplateItem[]>([...FIXED_DOCX_TEMPLATES])
export const currentPlaceholders = ref<DocxPlaceholderItem[]>([...DOCX_TAGS_GUIDE])

export function useDocxTemplates() {
  const loading = ref<boolean>(false)
  const loadingPlaceholders = ref<boolean>(false)

  /**
   * Muat 3 template dari Cloudflare D1
   */
  const loadTemplates = async (forceRefresh: boolean = false): Promise<DocxTemplateItem[]> => {
    loading.value = true
    try {
      const stored = await d1Client.getDocxTemplates({ forceRefresh })
      if (stored && Array.isArray(stored) && stored.length > 0) {
        currentTemplates.value = FIXED_DOCX_TEMPLATES.map(fixed => {
          const match = stored.find((s: any) => s.id === fixed.id)
          return {
            ...fixed,
            label: match?.label || fixed.label,
            description: match?.description || fixed.description,
            r2Key: match?.r2_key || match?.r2Key || fixed.r2Key,
            sizeBytes: match?.size_bytes || match?.sizeBytes || 0,
            updatedAt: match?.updated_at || match?.updatedAt
          }
        })
      } else {
        currentTemplates.value = [...FIXED_DOCX_TEMPLATES]
        for (const item of FIXED_DOCX_TEMPLATES) {
          await d1Client.saveDocxTemplate(item).catch(() => {})
        }
      }
    } catch (e) {
      console.warn('Gagal memuat template dari D1, menggunakan konfigurasi default', e)
      currentTemplates.value = [...FIXED_DOCX_TEMPLATES]
    } finally {
      loading.value = false
    }

    checkAllTemplatesInR2()
    return currentTemplates.value
  }

  /**
   * Cek status apakah file template sudah tersimpan di R2
   */
  const checkAllTemplatesInR2 = async (): Promise<void> => {
    for (const t of currentTemplates.value) {
      if (t.r2Key) {
        try {
          const exists = await r2Client.exists(t.r2Key)
          t.inR2 = exists
        } catch {
          t.inR2 = false
        }
      }
    }
  }

  /**
   * Simpan perubahan metadata template ke Cloudflare D1
   */
  const saveTemplates = async (templates: DocxTemplateItem[]): Promise<void> => {
    currentTemplates.value = templates
    for (const item of templates) {
      await d1Client.saveDocxTemplate(item).catch(() => {})
    }
    await d1Client.saveSetting('docx_templates', templates, true)
    invalidateCache('/api/db/docx')
    invalidateCache('/docx')
    invalidateCache('templates')
    clearAllApiCache()
  }

  /**
   * Upload ulang file template docx di Cloudflare R2
   */
  const uploadTemplateFile = async (
    templateId: string, 
    file: File
  ): Promise<{ success: boolean; url: string }> => {
    const idx = currentTemplates.value.findIndex(t => t.id === templateId)
    if (idx === -1) {
      throw new Error(`Template "${templateId}" tidak ditemukan.`)
    }

    const targetTemplate = currentTemplates.value[idx]
    const key = targetTemplate.r2Key || `templates/${templateId}.docx`

    // Upload file ke Cloudflare R2
    const res = await r2Client.uploadFile(
      key,
      file,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      {
        templateId,
        label: targetTemplate.label,
        originalName: file.name
      }
    )

    if (!res.success) {
      throw new Error(res.error || 'Gagal mengupload file ke Cloudflare R2.')
    }

    // Update metadata template
    targetTemplate.updatedAt = new Date().toISOString()
    targetTemplate.sizeBytes = file.size
    targetTemplate.inR2 = true
    targetTemplate.r2Key = key

    await d1Client.saveDocxTemplate(targetTemplate).catch(() => {})
    await saveTemplates([...currentTemplates.value])

    clearAllApiCache()
    await loadTemplates(true)

    return {
      success: true,
      url: `${r2Client.getPublicUrl(key)}?v=${new Date(targetTemplate.updatedAt).getTime()}`
    }
  }

  /**
   * Ambil ArrayBuffer file template untuk diproses oleh Docxtemplater & PizZip.
   */
  const getTemplateArrayBuffer = async (
    templateIdOrType: string,
    forceRefresh: boolean = false
  ): Promise<ArrayBuffer> => {
    // Selalu sinkronkan metadata dari D1 jika forceRefresh atau belum ada updatedAt dari D1
    const hasLoadedFromDb = currentTemplates.value.some(t => !!t.updatedAt)
    if (!hasLoadedFromDb || forceRefresh) {
      await loadTemplates(forceRefresh).catch(() => {})
    }

    let match = currentTemplates.value.find(t => t.id === templateIdOrType)
    if (!match) {
      const searchKey = templateIdOrType.toLowerCase().replace(/^\//, '').replace(/\.docx$/, '')
      match = currentTemplates.value.find(t => 
        t.id.toLowerCase().includes(searchKey) || 
        t.r2Key.toLowerCase().includes(searchKey) ||
        (t.fallbackUrl && t.fallbackUrl.toLowerCase().includes(searchKey))
      )
    }

    // Jika template belum memiliki updatedAt (masih default lokal), coba refresh sekali dari database D1
    if (!match?.updatedAt && !forceRefresh) {
      await loadTemplates(true).catch(() => {})
      match = currentTemplates.value.find(t => t.id === (match?.id || templateIdOrType)) || match
    }

    // Gunakan timestamp updatedAt sebagai cache-buster unik agar perubahan di database langsung mengunduh file baru
    const versionParam = match?.updatedAt 
      ? `?v=${new Date(match.updatedAt).getTime()}` 
      : `?v=${Date.now()}`
    const fallbackUrl = match?.fallbackUrl || (templateIdOrType.startsWith('/') ? templateIdOrType : `/${templateIdOrType}`)

    // 1. Coba ambil dari R2 via public URL jika file terdaftar
    if (match?.r2Key) {
      try {
        const r2Url = `${r2Client.getPublicUrl(match.r2Key)}${versionParam}`
        const buffer = await cachedFetchArrayBuffer(r2Url, { forceRefresh })
        if (buffer && buffer.byteLength > 100) {
          return buffer
        }
      } catch (r2Error) {
        console.warn(`Template "${match.label}" belum ada di R2 atau gagal dimuat, menggunakan fallback lokal (${fallbackUrl}):`, r2Error)
      }
    }

    // 2. Fallback ke file statis di folder public (jika file masih tersedia saat transisi)
    try {
      const fallbackUrlWithVersion = `${fallbackUrl}${versionParam}`
      const fallbackBuffer = await cachedFetchArrayBuffer(fallbackUrlWithVersion, { forceRefresh })
      if (fallbackBuffer && fallbackBuffer.byteLength > 100) {
        return fallbackBuffer
      }
    } catch {
      // Abaikan jika file di public/ sudah dihapus
    }

    throw new Error(
      `File template "${match?.label || templateIdOrType}" belum ditemukan di Cloudflare R2 (${match?.r2Key || 'templates/...'}). ` +
      `Silakan unggah file template (.docx) terlebih dahulu melalui menu Pengaturan > Template DOCX.`
    )
  }

  // ══════════════════════════════════════════════════
  // PLACEHOLDER TAGS PER TEMPLATE (CRUD D1 DATABASE)
  // ══════════════════════════════════════════════════

  const getDefaultsForTemplate = (tplId: string): DocxPlaceholderItem[] => {
    if (tplId === 'template-kisi') return [...DEFAULT_TAGS_TEMPLATE_KISI]
    if (tplId === 'template-um') return [...DEFAULT_TAGS_TEMPLATE_UM]
    return [...DEFAULT_TAGS_TEMPLATE1]
  }

  /**
   * Muat daftar tag placeholder (statis / hardcoded sebagai referensi 1-click copy)
   */
  const loadPlaceholders = async (templateId?: string): Promise<DocxPlaceholderItem[]> => {
    if (templateId) {
      const defaults = getDefaultsForTemplate(templateId)
      currentPlaceholders.value = [
        ...currentPlaceholders.value.filter(t => t.template_id !== templateId),
        ...defaults
      ]
    } else {
      currentPlaceholders.value = [...DOCX_TAGS_GUIDE]
    }
    return currentPlaceholders.value
  }

  /**
   * (Deprecated: Tag kini statis, fungsi di bawah dipertahankan untuk backward compatibility)
   */
  const savePlaceholder = async (_item: DocxPlaceholderItem): Promise<void> => {}
  const deletePlaceholder = async (_id: number | string, _templateId?: string): Promise<void> => {}
  const resetPlaceholders = async (templateId?: string): Promise<void> => {
    await loadPlaceholders(templateId)
  }

  return {
    loading,
    loadingPlaceholders,
    currentTemplates,
    currentPlaceholders,
    loadTemplates,
    saveTemplates,
    uploadTemplateFile,
    getTemplateArrayBuffer,
    checkAllTemplatesInR2,
    loadPlaceholders,
    savePlaceholder,
    deletePlaceholder,
    resetPlaceholders
  }
}
