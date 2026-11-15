<script setup lang="ts">
definePageMeta({
  name: 'Template DOCX'
})

import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useNotification } from '~/composables/useNotification'
import AppButton from '~/components/AppButton.vue'
import { 
  FileText, Upload, Download, Edit3, 
  Copy, Check, 
  Search, Tag, Sparkles, ListChecks,
  ChevronRight, ChevronLeft
} from 'lucide-vue-next'
import { 
  useDocxTemplates, 
  FIXED_DOCX_TEMPLATES,
  type DocxTemplateItem,
  type DocxPlaceholderItem 
} from '~/composables/useDocxTemplates'
import { r2Client } from '~/services/r2Client'

const route = useRoute()
const router = useRouter()
const { notify } = useNotification()
const {
  loading,
  loadingPlaceholders,
  currentTemplates,
  currentPlaceholders,
  loadTemplates,
  saveTemplates,
  uploadTemplateFile,
  loadPlaceholders
} = useDocxTemplates()

// Sub-Menu Template Aktif: null = Halaman Menu Utama (3 Kartu), string = Sub-Menu Detail Template Terpilih
const selectedTemplateId = ref<string | null>(null)

// State Modal Edit Info Template
const showEditTemplateModal = ref<boolean>(false)
const templateForm = ref({
  id: '',
  label: '',
  description: ''
})

// State Upload Ulang File Template
const isUploading = ref<boolean>(false)
const fileInputRef = ref<HTMLInputElement | null>(null)

// State Referensi Placeholder Tag (Read-Only Copy)
const copiedTag = ref<string | null>(null)
const tagSearchQuery = ref<string>('')

// 3 Template Tetap Sesuai Menu Aplikasi
const activeTemplate = computed<DocxTemplateItem>(() => {
  const currentId = selectedTemplateId.value || 'template1'
  const found = currentTemplates.value.find(t => t.id === currentId)
  return found || FIXED_DOCX_TEMPLATES.find(t => t.id === currentId) || FIXED_DOCX_TEMPLATES[0]
})

// Hitung jumlah tag terdaftar per template
const getTemplateTagCount = (tplId: string): number => {
  return currentPlaceholders.value.filter(t => t.template_id === tplId).length
}

// Tag Khusus Template yang sedang aktif
const activeTemplateTags = computed(() => {
  if (!selectedTemplateId.value) return []
  let list = currentPlaceholders.value.filter(t => t.template_id === selectedTemplateId.value)

  if (tagSearchQuery.value.trim()) {
    const q = tagSearchQuery.value.toLowerCase().trim()
    list = list.filter(t => 
      t.tag.toLowerCase().includes(q) ||
      t.label.toLowerCase().includes(q)
    )
  }

  return list
})

const getTemplateIcon = (id: string) => {
  if (id === 'template-kisi') return ListChecks
  if (id === 'template-um') return Sparkles
  return FileText
}

// Buka sub-menu detail template
const openTemplate = async (id: string): Promise<void> => {
  selectedTemplateId.value = id
  tagSearchQuery.value = ''
  router.push({ query: { template: id } })
  const existing = currentPlaceholders.value.filter(t => t.template_id === id)
  if (existing.length === 0) {
    await loadPlaceholders(id)
  }
}

// Kembali ke menu 3 pilihan template
const backToList = (): void => {
  selectedTemplateId.value = null
  tagSearchQuery.value = ''
  router.push({ query: {} })
}

// Sinkronkan state dengan query parameter URL
watch(
  () => route.query.template,
  async (newVal) => {
    if (typeof newVal === 'string' && newVal) {
      selectedTemplateId.value = newVal
      const existing = currentPlaceholders.value.filter(t => t.template_id === newVal)
      if (existing.length === 0) {
        await loadPlaceholders(newVal)
      }
    } else {
      selectedTemplateId.value = null
    }
  },
  { immediate: true }
)

onMounted(async () => {
  await Promise.all([
    loadTemplates(true),
    loadPlaceholders()
  ])
})

// ══════════════════════════════════════════════════
// ACTIONS: PLACEHOLDER TAGS (1-CLICK COPY)
// ══════════════════════════════════════════════════

// Salin tag ke clipboard
const copyTag = (tag: string): void => {
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    navigator.clipboard.writeText(tag)
    copiedTag.value = tag
    notify(`Tag ${tag} disalin ke clipboard!`, 'info')
    setTimeout(() => {
      if (copiedTag.value === tag) copiedTag.value = null
    }, 2000)
  }
}

// ══════════════════════════════════════════════════
// ACTIONS: FILE TEMPLATE R2 & D1
// ══════════════════════════════════════════════════

// Buka File Picker untuk Upload Ulang
const triggerUploadActiveTemplate = (): void => {
  if (fileInputRef.value) {
    fileInputRef.value.click()
  }
}

// Tangani Penggantian File DOCX ke R2
const handleFileChange = async (event: Event): Promise<void> => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  if (!file.name.endsWith('.docx')) {
    notify('Harap pilih file dengan format .docx (Microsoft Word).', 'warning')
    target.value = ''
    return
  }

  isUploading.value = true

  try {
    await uploadTemplateFile(selectedTemplateId.value, file)
    notify(`File template "${activeTemplate.value.label}" berhasil diunggah ke Cloudflare R2!`, 'success')
  } catch (err: any) {
    console.error('Gagal mengunggah file template ke R2:', err)
    notify(`Gagal mengunggah ke R2: ${err.message}`, 'error')
  } finally {
    isUploading.value = false
    target.value = ''
  }
}

// Download file template yang sedang aktif
const downloadActiveTemplate = (): void => {
  const item = activeTemplate.value
  const version = item.updatedAt ? new Date(item.updatedAt).getTime() : Date.now()
  const rawUrl = item.inR2 ? r2Client.getPublicUrl(item.r2Key) : (item.fallbackUrl || `/${item.id}.docx`)
  const url = `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}v=${version}`
  const link = document.createElement('a')
  link.href = url
  link.download = `${item.id}.docx`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  notify(`Mengunduh file template "${item.label}"...`, 'info')
}

// Buka Modal Edit Info Template
const openEditTemplateModal = (): void => {
  templateForm.value = {
    id: activeTemplate.value.id,
    label: activeTemplate.value.label,
    description: activeTemplate.value.description || ''
  }
  showEditTemplateModal.value = true
}

// Simpan Perubahan Info Template
const handleSaveEditTemplate = async (): Promise<void> => {
  if (!templateForm.value.label.trim()) {
    notify('Nama template wajib diisi.', 'warning')
    return
  }

  const idx = currentTemplates.value.findIndex(t => t.id === templateForm.value.id)
  if (idx !== -1) {
    currentTemplates.value[idx] = {
      ...currentTemplates.value[idx],
      label: templateForm.value.label.trim(),
      description: templateForm.value.description.trim(),
      updatedAt: new Date().toISOString()
    }

    await saveTemplates([...currentTemplates.value])
    await loadTemplates(true)
    showEditTemplateModal.value = false
    notify('Informasi template berhasil diperbarui!', 'success')
  }
}
</script>

<template>
  <div class="animate-in slide-in-from-bottom-4 duration-500 w-full max-w-5xl mx-auto space-y-6 pb-28">
    <!-- Header Page -->
    <PageHeader
      :title="selectedTemplateId ? activeTemplate.label : 'Template Dokumen Word'"
      :description="selectedTemplateId ? (activeTemplate.description || activeTemplate.targetMenu) : 'Kelola file template di Cloudflare R2 dan placeholder tag'"
      :icon="selectedTemplateId ? getTemplateIcon(activeTemplate.id) : FileText"
      icon-gradient="indigo"
      :show-back-button="!selectedTemplateId"
      back-to="/pengaturan"
      back-label="Kembali ke Pengaturan"
    >
      <template #navigation v-if="selectedTemplateId">
        <div class="flex items-center gap-2 sm:gap-3 w-full overflow-hidden">
          <button
            type="button"
            @click="backToList"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium text-slate-600 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/70 dark:hover:bg-indigo-500/10 border border-slate-200/80 dark:border-white/10 hover:border-indigo-200 dark:hover:border-indigo-500/30 transition-all shrink-0 cursor-pointer group"
            title="Kembali ke daftar template"
          >
            <ChevronLeft :size="14" class="transition-transform group-hover:-translate-x-0.5" />
            <span>Kembali ke Template</span>
          </button>
        </div>
      </template>
    </PageHeader>

    <!-- ═══════════════════════════════════════════════════════════════ -->
    <!-- VIEW 1: SUB-MENU 3 TEMPLATE (PILIHAN DOKUMEN)                   -->
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <div v-if="!selectedTemplateId" class="space-y-4">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          v-for="tpl in currentTemplates"
          :key="tpl.id"
          @click="openTemplate(tpl.id)"
          class="p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/70 hover:border-indigo-400 dark:hover:border-indigo-600 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col justify-between group space-y-4 shadow-2xs"
        >
          <div class="space-y-3">
            <!-- Icon & Target Menu Badge -->
            <div class="flex items-start justify-between gap-2">
              <div class="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-900/40 group-hover:bg-indigo-600 group-hover:text-white transition-all shrink-0">
                <component :is="getTemplateIcon(tpl.id)" :size="22" />
              </div>
              <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-900/40 truncate max-w-42.5">
                {{ tpl.targetMenu || 'Menu Utama' }}
              </span>
            </div>

            <!-- Title & Description -->
            <div class="space-y-1">
              <h3 class="text-sm font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                {{ tpl.label }}
              </h3>
              <p class="text-xs text-slate-500 dark:text-gray-400 leading-relaxed line-clamp-2">
                {{ tpl.description }}
              </p>
            </div>
          </div>

          <!-- Metadata & Action -->
          <div class="pt-3 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-xs">
            <span class="text-slate-400 dark:text-gray-500 text-[11px] font-mono truncate max-w-35">
              {{ tpl.r2Key }}
            </span>
            <div class="flex items-center gap-2 shrink-0">
              <span class="font-semibold text-slate-600 dark:text-slate-300 text-[11px]">
                {{ getTemplateTagCount(tpl.id) }} Tag
              </span>
              <ChevronRight :size="14" class="text-indigo-600 dark:text-indigo-400 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ═══════════════════════════════════════════════════════════════ -->
    <!-- VIEW 2: SUB-MENU DETAIL TEMPLATE TERPILIH                       -->
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <div v-else class="space-y-4">
      <!-- FILE TEMPLATE BAR (R2 & ACTIONS) -->
      <div class="p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/70 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <!-- Hidden File Input for Active Template -->
        <input
          ref="fileInputRef"
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          class="hidden"
          @change="handleFileChange"
        />

        <div class="flex items-center gap-3 min-w-0">
          <div class="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-900/40 shrink-0">
            <component :is="getTemplateIcon(activeTemplate.id)" :size="20" />
          </div>
          <div class="min-w-0 space-y-0.5">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-mono font-medium text-slate-700 dark:text-gray-200 truncate">
                {{ activeTemplate.r2Key }}
              </span>
              <span v-if="activeTemplate.updatedAt" class="text-[11px] text-slate-400 dark:text-gray-500">
                • Diperbarui: {{ new Date(activeTemplate.updatedAt).toLocaleDateString('id-ID') }}
              </span>
            </div>
            <p class="text-xs text-slate-500 dark:text-gray-400 truncate">
              {{ activeTemplate.description }}
            </p>
          </div>
        </div>

        <!-- Tombol Aksi Template -->
        <div class="flex items-center gap-2 shrink-0 self-end sm:self-center">
          <AppButton
            variant="primary"
            size="sm"
            :icon="Upload"
            :loading="isUploading"
            loading-text="Mengunggah..."
            label="Upload File"
            title="Upload file .docx baru ke Cloudflare R2"
            @click="triggerUploadActiveTemplate"
          />

          <AppButton
            variant="secondary"
            size="sm"
            :icon="Download"
            label="Unduh"
            title="Unduh file template .docx saat ini"
            @click="downloadActiveTemplate"
          />

          <AppButton
            variant="ghost"
            size="sm"
            :icon="Edit3"
            title="Edit Keterangan Template"
            @click="openEditTemplateModal"
          />
        </div>
      </div>

      <!-- DAFTAR PANDUAN TAG (READ-ONLY + 1-CLICK COPY) -->
      <div class="p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900/70 shadow-xs space-y-4">
        <!-- Toolbar Tag -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/5">
          <div class="space-y-0.5">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Tag :size="16" class="text-indigo-600 dark:text-indigo-400" />
              <span>Panduan Placeholder Tag</span>
              <span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                {{ activeTemplateTags.length }}
              </span>
            </h3>
            <p class="text-xs text-slate-400 dark:text-gray-500">
              Klik tag untuk menyalin teks dan tempelkan ke dokumen Word Anda.
            </p>
          </div>

          <!-- Search Tag -->
          <div class="relative w-full sm:w-60">
            <Search :size="13" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              v-model="tagSearchQuery"
              type="text"
              placeholder="Cari tag..."
              class="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <!-- Tag Grid: 1-Click Copy -->
        <div v-if="activeTemplateTags.length > 0" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <div
            v-for="item in activeTemplateTags"
            :key="item.id || item.tag"
            @click="copyTag(item.tag)"
            class="flex items-center justify-between p-3 rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/60 dark:bg-slate-950/30 hover:border-indigo-400 dark:hover:border-indigo-600 hover:bg-white dark:hover:bg-slate-900 transition-all group shadow-2xs gap-3 cursor-pointer"
            title="Klik untuk menyalin tag"
          >
            <div class="min-w-0 space-y-0.5">
              <div class="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 group-hover:underline flex items-center gap-1.5 truncate">
                <span>{{ item.tag }}</span>
                <span v-if="copiedTag === item.tag" class="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-0.5 shrink-0">
                  <Check :size="11" /> Disalin
                </span>
              </div>
              <span class="text-xs text-slate-600 dark:text-slate-300 block truncate">
                {{ item.label }}
              </span>
            </div>

            <div class="p-1.5 rounded-lg text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-950/50 transition-all shrink-0">
              <Copy :size="13" />
            </div>
          </div>
        </div>

        <div v-else class="text-center py-8">
          <p class="text-xs text-slate-400 dark:text-gray-500">
            Tidak ada placeholder tag yang cocok dengan pencarian.
          </p>
        </div>
      </div>
    </div>

    <!-- ═══════════════════════════════════════════════════════════════ -->
    <!-- MODAL EDIT INFORMASI TEMPLATE                                   -->
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <div
      v-if="showEditTemplateModal"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div class="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 border border-slate-200 dark:border-white/10 shadow-2xl space-y-5">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Edit3 :size="18" class="text-indigo-600 dark:text-indigo-400" />
            <span>Edit Informasi Template</span>
          </h3>
          <button
            type="button"
            @click="showEditTemplateModal = false"
            class="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div class="space-y-4 text-xs sm:text-sm">
          <div>
            <label class="block font-bold text-slate-700 dark:text-gray-300 mb-1.5">
              Nama Template
            </label>
            <input
              v-model="templateForm.label"
              type="text"
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 font-semibold"
            />
          </div>

          <div>
            <label class="block font-bold text-slate-700 dark:text-gray-300 mb-1.5">
              Keterangan / Fungsi
            </label>
            <textarea
              v-model="templateForm.description"
              rows="3"
              class="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            ></textarea>
          </div>
        </div>

        <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-white/5">
          <AppButton
            variant="ghost"
            size="sm"
            label="Batal"
            @click="showEditTemplateModal = false"
          />
          <AppButton
            variant="primary"
            size="sm"
            label="Simpan Perubahan"
            @click="handleSaveEditTemplate"
          />
        </div>
      </div>
    </div>

  </div>
</template>
