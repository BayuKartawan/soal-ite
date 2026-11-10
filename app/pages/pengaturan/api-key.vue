<script setup lang="ts">
definePageMeta({
  name: 'API Key Gemini'
})

import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '~/composables/useAuth'
import { useNotification } from '~/composables/useNotification'
import { 
  Key, Eye, EyeOff, ExternalLink, Check,
  Plus, Trash2, ArrowUp, ArrowDown, Layers,
  AlertCircle, CheckCircle2, RefreshCw, Loader2, X, Copy,
  Info
} from 'lucide-vue-next'
import { 
  loadApiKeys, 
  saveApiKeysToD1, 
  resetApiKeysState,
  currentApiKeys 
} from '~/composables/useCommonData'
import { d1Client } from '~/services/d1Client'
import { validateGeminiApiKey } from '~/utils/geminiValidator'
import ConfirmModal from '~/components/ConfirmModal.vue'

interface KeyEntry {
  value: string
  show?: boolean
  status?: 'idle' | 'validating' | 'valid' | 'invalid'
  errorMessage?: string
}

const router = useRouter()
const { notify } = useNotification()
const { user } = useAuth()

const isAdmin = computed<boolean>(() => {
  const role = user.value?.role?.toLowerCase()
  const uname = user.value?.username?.toLowerCase()
  return role === 'admin' || uname === 'admin'
})

const apiKeys = ref<KeyEntry[]>([])
const showAddModal = ref<boolean>(false)
const newKeyValue = ref<string>('')
const isValidatingNewKey = ref<boolean>(false)
const validatingProgressText = ref<string>('')
const addKeyErrorMessage = ref<string>('')
const isSaving = ref<boolean>(false)
const saveAsGlobal = ref<boolean>(false)
const isUsingGlobal = ref<boolean>(false)
const confirmModal = ref<any>(null)
const copiedIndex = ref<number | null>(null)

// Fungsi normalisasi key (membersihkan spasi, tanda kutip, dan karakter tak terlihat)
const normalizeKey = (k: string): string => {
  return (k || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
}

onMounted(async () => {
  try {
    const details = await d1Client.getSettingDetails<any>('gemini_api_key')
    if (details && details.value) {
      const isGlobal = !!details.is_global
      isUsingGlobal.value = isGlobal && !isAdmin.value
      saveAsGlobal.value = isGlobal && isAdmin.value

      // Jika user adalah guru dan key berasal dari fallback global sekolah:
      // Jangan ekspos plaintext key sekolah ke form pribadi guru!
      if (isGlobal && !isAdmin.value) {
        apiKeys.value = []
      } else {
        const raw = details.value
        const remoteKeys: any[] = Array.isArray(raw) ? raw : [raw]
        const seen = new Set<string>()
        const cleanList: string[] = []

        // Bersihkan dan deduplikasi jika ada key ganda dari database lama
        for (const k of remoteKeys) {
          const str = normalizeKey(typeof k === 'string' ? k : k?.key || '')
          if (str && !seen.has(str)) {
            seen.add(str)
            cleanList.push(str)
          }
        }

        apiKeys.value = cleanList.map((val) => ({
          value: val,
          show: false,
          status: 'valid',
          errorMessage: ''
        }))
      }
    } else {
      apiKeys.value = []
      isUsingGlobal.value = false
    }
  } catch (e) {
    console.warn('Gagal memuat API Key dari D1:', e)
  }
})

// Simpan otomatis daftar API Key ke Cloudflare D1
const autoSaveKeys = async (): Promise<boolean> => {
  isSaving.value = true
  try {
    const validKeys = apiKeys.value.map(k => normalizeKey(k.value)).filter(Boolean)
    if (validKeys.length > 0) {
      await saveApiKeysToD1(validKeys, isAdmin.value && saveAsGlobal.value)
    } else {
      await d1Client.deleteSetting('gemini_api_key', isAdmin.value && saveAsGlobal.value)
      resetApiKeysState()
    }
    return true
  } catch (err: any) {
    console.error('Gagal menyimpan API Key ke Cloudflare D1:', err)
    notify(`Gagal menyimpan perubahan ke database: ${err.message}`, 'error')
    return false
  } finally {
    isSaving.value = false
  }
}

const openAddModal = (): void => {
  newKeyValue.value = ''
  addKeyErrorMessage.value = ''
  validatingProgressText.value = ''
  showAddModal.value = true
}

const closeAddModal = (): void => {
  if (isValidatingNewKey.value) return
  showAddModal.value = false
  newKeyValue.value = ''
  addKeyErrorMessage.value = ''
  validatingProgressText.value = ''
}

// Tambah API Key: verifikasi duplikasi dan validitas ke Google, lalu otomatis simpan ke database
const addKey = async (): Promise<void> => {
  const raw = newKeyValue.value.trim()
  if (!raw) {
    addKeyErrorMessage.value = 'Masukkan minimal 1 API Key Google Gemini terlebih dahulu'
    return
  }

  // Ekstrak dan normalisasi setiap baris/kandidat API Key
  const candidates = raw
    .split(/[\r\n,;]+/)
    .map(k => normalizeKey(k))
    .filter(Boolean)

  if (candidates.length === 0) {
    addKeyErrorMessage.value = 'Tidak ada string API Key yang valid ditemukan'
    return
  }

  // 1. Cek duplikasi di dalam inputan itu sendiri
  const uniqueCandidates: string[] = []
  let internalDuplicateCount = 0
  for (const k of candidates) {
    if (uniqueCandidates.includes(k)) {
      internalDuplicateCount++
    } else {
      uniqueCandidates.push(k)
    }
  }

  // 2. Cek duplikasi terhadap API Key yang sudah tersimpan sebelumnya
  const existingKeysNormalized = apiKeys.value.map(item => normalizeKey(item.value))
  const duplicateWithExisting: { key: string; index: number }[] = []
  const newUniqueKeys: string[] = []

  for (const k of uniqueCandidates) {
    const foundIdx = existingKeysNormalized.indexOf(k)
    if (foundIdx !== -1) {
      duplicateWithExisting.push({ key: k, index: foundIdx })
    } else {
      newUniqueKeys.push(k)
    }
  }

  // Kasus A: User memasukkan 1 key dan key tersebut sudah ada dalam daftar
  if (candidates.length === 1 && duplicateWithExisting.length > 0) {
    const num = duplicateWithExisting[0].index + 1
    addKeyErrorMessage.value = `API Key ganda terdeteksi! Key ini sudah terdaftar sebagai Key #${num}. Untuk cadangan rolling kuota, gunakan API Key dari akun Google yang berbeda.`
    return
  }

  // Kasus B: Semua key yang dimasukkan sudah ada dalam daftar
  if (newUniqueKeys.length === 0) {
    const listNames = duplicateWithExisting.map(d => `Key #${d.index + 1}`).join(', ')
    addKeyErrorMessage.value = `Semua API Key yang dimasukkan sudah terdaftar sebelumnya (${listNames}). Tidak dapat menambahkan key yang sama.`
    return
  }

  isValidatingNewKey.value = true
  addKeyErrorMessage.value = ''

  // 2.5 Cek duplikasi lintas pengguna dan setting global di database Cloudflare D1
  try {
    validatingProgressText.value = 'Memeriksa duplikasi di database...'
    const crossCheck = await d1Client.checkDuplicateApiKey(newUniqueKeys, isAdmin.value && saveAsGlobal.value)
    if (crossCheck && crossCheck.isDuplicate) {
      addKeyErrorMessage.value = crossCheck.message || 'API Key ini sudah digunakan oleh akun pengguna lain di sistem sekolah.'
      isValidatingNewKey.value = false
      return
    }
  } catch (crossErr) {
    console.warn('Gagal cek duplikasi database:', crossErr)
  }

  // 3. Verifikasi setiap API Key baru ke server resmi Google
  try {
    const validKeysToAdd: string[] = []
    const invalidErrors: string[] = []

    for (let i = 0; i < newUniqueKeys.length; i++) {
      const k = newUniqueKeys[i]
      if (newUniqueKeys.length > 1) {
        validatingProgressText.value = `Memverifikasi key ke-${i + 1} dari ${newUniqueKeys.length}...`
      } else {
        validatingProgressText.value = 'Memverifikasi API Key ke Google...'
      }

      const validation = await validateGeminiApiKey(k)
      if (validation.valid) {
        validKeysToAdd.push(k)
      } else {
        const keySnippet = k.length > 12 ? `${k.substring(0, 10)}...` : k
        invalidErrors.push(`Key "${keySnippet}": ${validation.message || 'Tidak valid'}`)
      }
    }

    // Jika tidak ada satu pun key yang lolos verifikasi Google
    if (validKeysToAdd.length === 0) {
      addKeyErrorMessage.value = invalidErrors.join(' | ') || 'Semua API Key tidak lolos verifikasi Google.'
      return
    }

    // Gabungkan key lama dan key baru yang lolos verifikasi
    const currentList = apiKeys.value.map(k => normalizeKey(k.value))
    const mergedList = [...currentList, ...validKeysToAdd]

    // 1. Simpan ke database Cloudflare D1 terlebih dahulu
    validatingProgressText.value = 'Menyimpan ke database...'
    await saveApiKeysToD1(mergedList, isAdmin.value && saveAsGlobal.value)

    // 2. Berhasil simpan ke database, perbarui state tampilan lokal
    for (const k of validKeysToAdd) {
      apiKeys.value.push({
        value: k,
        show: false,
        status: 'valid',
        errorMessage: ''
      })
    }

    showAddModal.value = false
    newKeyValue.value = ''
    addKeyErrorMessage.value = ''

    // Notifikasi sukses informatif
    let notifyMsg = `${validKeysToAdd.length} API Key baru lolos verifikasi dan berhasil tersimpan di database!`
    if (duplicateWithExisting.length > 0) {
      notifyMsg += ` (${duplicateWithExisting.length} key ganda dilewati karena sudah ada).`
    }
    if (internalDuplicateCount > 0) {
      notifyMsg += ` (${internalDuplicateCount} duplikat input dilewati).`
    }
    if (invalidErrors.length > 0) {
      notifyMsg += ` (${invalidErrors.length} key dilewati karena tidak valid).`
    }
    notify(notifyMsg, 'success')
  } catch (err: any) {
    addKeyErrorMessage.value = `Gagal menyimpan ke database: ${err.message}`
  } finally {
    isValidatingNewKey.value = false
    validatingProgressText.value = ''
  }
}

// Uji / verifikasi ulang API Key secara manual
const testKey = async (index: number): Promise<void> => {
  const item = apiKeys.value[index]
  if (!item || !item.value.trim()) {
    notify('API Key kosong, tidak dapat diverifikasi', 'warning')
    return
  }

  item.status = 'validating'
  item.errorMessage = ''

  try {
    const result = await validateGeminiApiKey(item.value)
    if (result.valid) {
      item.status = 'valid'
      item.errorMessage = ''
      notify(`API Key #${index + 1} valid dan siap digunakan!`, 'success')
    } else {
      item.status = 'invalid'
      item.errorMessage = result.message || 'API Key tidak valid'
      notify(`API Key #${index + 1} tidak valid: ${item.errorMessage}`, 'error')
    }
  } catch (err: any) {
    item.status = 'invalid'
    item.errorMessage = err.message || 'Gagal verifikasi'
    notify(`Gagal memverifikasi API Key #${index + 1}: ${err.message}`, 'error')
  }
}

// Hapus API Key dengan dialog verifikasi/konfirmasi
const removeKey = async (index: number): Promise<void> => {
  const item = apiKeys.value[index]
  if (!item) return

  const confirmed = await confirmModal.value?.show(
    `Hapus API Key #${index + 1}?`,
    `Apakah Anda yakin ingin menghapus API Key #${index + 1}? Tindakan ini akan langsung menghapus key dari database.`,
    'Hapus Key',
    'Batal'
  )

  if (!confirmed) return

  apiKeys.value.splice(index, 1)
  await autoSaveKeys()
  notify(`API Key #${index + 1} berhasil dihapus dari database`, 'info')
}

// Hapus semua key dengan konfirmasi
const clearAllKeys = async (): Promise<void> => {
  const confirmed = await confirmModal.value?.show(
    'Hapus Semua API Key?',
    'Apakah Anda yakin ingin menghapus SEMUA API Key yang tersimpan? Semua token akan dihapus permanen dari database.',
    'Hapus Semua',
    'Batal'
  )

  if (!confirmed) return

  try {
    await d1Client.deleteSetting('gemini_api_key', isAdmin.value && saveAsGlobal.value)
    apiKeys.value = []
    resetApiKeysState()
    notify('Semua API Key berhasil dihapus dari database', 'info')
  } catch (err: any) {
    notify(`Gagal menghapus API Key: ${err.message}`, 'error')
  }
}

// Naikkan prioritas (otomatis simpan urutan baru)
const moveKeyUp = async (index: number): Promise<void> => {
  if (index <= 0) return
  const temp = apiKeys.value[index]
  apiKeys.value[index] = apiKeys.value[index - 1]
  apiKeys.value[index - 1] = temp

  await autoSaveKeys()
  notify(`Urutan diperbarui: Key #${index} kini menjadi Key #${index + 1}`, 'info')
}

// Turunkan prioritas (otomatis simpan urutan baru)
const moveKeyDown = async (index: number): Promise<void> => {
  if (index >= apiKeys.value.length - 1) return
  const temp = apiKeys.value[index]
  apiKeys.value[index] = apiKeys.value[index + 1]
  apiKeys.value[index + 1] = temp

  await autoSaveKeys()
  notify(`Urutan diperbarui: Key #${index + 2} kini menjadi Key #${index + 1}`, 'info')
}

// Salin key ke clipboard
const copyKey = async (val: string, index: number): Promise<void> => {
  try {
    await navigator.clipboard.writeText(val)
    copiedIndex.value = index
    notify(`API Key #${index + 1} disalin ke clipboard`, 'info')
    setTimeout(() => {
      if (copiedIndex.value === index) copiedIndex.value = null
    }, 2000)
  } catch {
    notify('Gagal menyalin API Key', 'warning')
  }
}

// Toggle Simpan Global oleh Admin
const handleToggleGlobal = async (): Promise<void> => {
  if (apiKeys.value.length === 0) return
  const ok = await autoSaveKeys()
  if (ok) {
    notify(`Pengaturan diperbarui: Disimpan sebagai ${saveAsGlobal.value ? 'Global Sekolah' : 'Akun Pribadi'}`, 'success')
  }
}
</script>

<template>
  <div class="animate-in slide-in-from-bottom-4 duration-500 w-full max-w-5xl mx-auto space-y-6 sm:space-y-8 pb-28">
    <PageHeader
      title="API Key Gemini"
      description="Konfigurasi multi-token API Google Gemini untuk rolling otomatis saat limit kuota atau error"
      :icon="Key"
      icon-gradient="indigo"
      back-to="/pengaturan"
      back-label="Kembali ke Pengaturan"
    />

    <!-- Main Card -->
    <div class="p-4 sm:p-7 md:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xs shadow-xs space-y-6">
      
      <!-- Header dengan SATU-SATUNYA Tombol Tambah API Key -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-white/5">
        <div class="flex items-center gap-3">
          <div class="p-3 bg-indigo-500/10 rounded-2xl text-indigo-600 dark:text-indigo-400">
            <Key class="w-6 h-6" />
          </div>
          <div>
            <h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Daftar API Key Gemini (Auto-Rolling)</h2>
            <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
              Urutan <span class="font-bold text-slate-700 dark:text-slate-200">#1</span> adalah API Key utama. Jika kuota limit / 429, otomatis dialihkan ke key berikutnya.
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 self-start sm:self-auto">
          <span class="text-xs font-bold px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/40 shrink-0">
            {{ apiKeys.length }} Token Aktif
          </span>
          <!-- SATU-SATUNYA TOMBOL TAMBAH API KEY DI HALAMAN INI -->
          <button
            type="button"
            @click="openAddModal"
            class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer shrink-0"
          >
            <Plus :size="15" />
            <span>Tambah API Key</span>
          </button>
        </div>
      </div>

      <!-- Banner Menggunakan Global Key Sekolah -->
      <div v-if="isUsingGlobal" class="p-4 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-800/40 flex items-start gap-3">
        <div class="p-2 bg-indigo-500/10 rounded-xl text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5">
          <Layers class="w-5 h-5" />
        </div>
        <div class="space-y-1 text-xs">
          <div class="font-bold text-indigo-900 dark:text-indigo-200">
            Menggunakan Konfigurasi API Key Sekolah
          </div>
          <p class="text-indigo-700/80 dark:text-indigo-300/80 leading-relaxed">
            Administrator telah menyediakan API Key Gemini untuk sekolah. Anda sudah dapat langsung membuat soal dan kisi-kisi dengan AI tanpa perlu memasukkan key sendiri. 
            Jika Anda ingin menggunakan kuota API Key Google pribadi, silakan gunakan tombol <strong>Tambah API Key</strong> di atas.
          </p>
        </div>
      </div>

      <!-- Empty State (Ketika belum ada key) -->
      <div v-if="apiKeys.length === 0" class="p-8 sm:p-12 text-center rounded-3xl bg-slate-50 dark:bg-slate-950/40 border border-dashed border-slate-300 dark:border-white/10 space-y-3">
        <div class="w-14 h-14 mx-auto rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
          <Key class="w-7 h-7" />
        </div>
        <div class="space-y-1 max-w-md mx-auto">
          <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            Belum Ada API Key Pribadi
          </h3>
          <p class="text-xs text-slate-500 dark:text-gray-400 leading-relaxed">
            {{ isUsingGlobal 
              ? 'Anda saat ini menggunakan kuota API Key default sekolah. Klik tombol "Tambah API Key" di atas untuk menambahkan key pribadi.' 
              : 'Klik tombol "+ Tambah API Key" di atas untuk menambahkan API Key Google Gemini Anda. Key akan otomatis disimpan setelah lolos verifikasi.' }}
          </p>
        </div>
      </div>

      <!-- Keys List -->
      <div v-else class="space-y-3">
        <div
          v-for="(item, index) in apiKeys"
          :key="index"
          class="flex flex-col gap-2.5 p-3.5 sm:p-4 rounded-2xl border transition-all text-xs"
          :class="[
            item.status === 'invalid'
              ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20'
              : item.status === 'valid'
                ? 'border-emerald-300/70 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-950/10'
                : 'border-slate-200/80 dark:border-white/5 bg-slate-50/80 dark:bg-slate-950/40 hover:border-indigo-300 dark:hover:border-indigo-800/60'
          ]"
        >
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <!-- Badge Priority & Key Display -->
            <div class="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-1 min-w-0">
              <!-- Label Nomor Urut Otomatis -->
              <div class="flex items-center gap-1.5 shrink-0">
                <span
                  class="text-[11px] sm:text-xs font-bold px-2.5 py-1.5 rounded-xl shrink-0 flex items-center gap-1.5 shadow-2xs"
                  :class="index === 0
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                    : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20'"
                >
                  <span class="font-extrabold tracking-tight">Key #{{ index + 1 }}</span>
                  <span class="text-[10px] opacity-80 font-semibold uppercase tracking-wider">
                    ({{ index === 0 ? 'Utama' : 'Cadangan' }})
                  </span>
                </span>
              </div>

              <!-- Input Token API Key (Tersimpan & Terverifikasi) -->
              <div class="relative flex-1 min-w-50 w-full">
                <input
                  :type="item.show ? 'text' : 'password'"
                  :value="item.value"
                  readonly
                  placeholder="AIzaSy... atau AQ.Ab..."
                  class="w-full bg-white dark:bg-slate-900 border rounded-xl py-2 px-3 pr-16 text-xs sm:text-sm font-mono text-slate-800 dark:text-gray-100 outline-none select-all"
                  :class="[
                    item.status === 'invalid'
                      ? 'border-rose-400 dark:border-rose-500'
                      : item.status === 'valid'
                        ? 'border-emerald-400/80 dark:border-emerald-500/80'
                        : 'border-slate-200 dark:border-white/10'
                  ]"
                />
                <div class="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <button 
                    type="button"
                    @click="copyKey(item.value, index)"
                    class="p-1 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-white transition-colors cursor-pointer"
                    title="Salin API Key"
                  >
                    <Check v-if="copiedIndex === index" :size="14" class="text-emerald-500" />
                    <Copy v-else :size="14" />
                  </button>
                  <button 
                    type="button"
                    @click="item.show = !item.show"
                    class="p-1 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-white transition-colors cursor-pointer"
                    title="Tampilkan / sembunyikan key"
                  >
                    <Eye v-if="!item.show" :size="14" />
                    <EyeOff v-else :size="14" />
                  </button>
                </div>
              </div>

              <!-- Status Verifikasi Badge -->
              <div class="shrink-0">
                <span 
                  v-if="item.status === 'valid'" 
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20"
                >
                  <CheckCircle2 :size="13" />
                  <span>Aktif</span>
                </span>
                <span 
                  v-else-if="item.status === 'invalid'" 
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20"
                >
                  <AlertCircle :size="13" />
                  <span>Tidak Valid</span>
                </span>
                <span 
                  v-else-if="item.status === 'validating'" 
                  class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20"
                >
                  <Loader2 class="animate-spin" :size="13" />
                  <span>Memeriksa...</span>
                </span>
              </div>
            </div>

            <!-- Actions -->
            <div class="flex items-center justify-end gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/50 dark:border-white/5">
              <button
                type="button"
                @click="testKey(index)"
                :disabled="item.status === 'validating'"
                class="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 disabled:opacity-40 cursor-pointer transition-colors"
                title="Uji koneksi API Key ini ke Google"
              >
                <RefreshCw :size="15" :class="{ 'animate-spin': item.status === 'validating' }" />
              </button>
              <button
                type="button"
                @click="moveKeyUp(index)"
                :disabled="index === 0"
                class="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
                title="Naikkan urutan prioritas"
              >
                <ArrowUp :size="16" />
              </button>
              <button
                type="button"
                @click="moveKeyDown(index)"
                :disabled="index === apiKeys.length - 1"
                class="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
                title="Turunkan urutan prioritas"
              >
                <ArrowDown :size="16" />
              </button>
              <button
                type="button"
                @click="removeKey(index)"
                class="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer transition-colors"
                title="Hapus API Key ini"
              >
                <Trash2 :size="16" />
              </button>
            </div>
          </div>

          <!-- Pesan Error jika tidak valid -->
          <div v-if="item.status === 'invalid' && item.errorMessage" class="flex items-start gap-1.5 pt-1 text-[11px] text-rose-600 dark:text-rose-400 font-medium leading-relaxed pl-1">
            <AlertCircle :size="13" class="shrink-0 mt-0.5" />
            <span>{{ item.errorMessage }}</span>
          </div>
        </div>
      </div>

      <!-- Footer Info & Opsi Khusus Admin -->
      <div class="space-y-3 pt-2">
        <!-- Opsi Khusus Admin: Simpan Global -->
        <div v-if="isAdmin" class="flex items-center gap-2.5 p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/40 text-xs">
          <input 
            type="checkbox" 
            id="saveGlobalCheck" 
            v-model="saveAsGlobal" 
            @change="handleToggleGlobal"
            class="rounded text-indigo-600 cursor-pointer" 
          />
          <label for="saveGlobalCheck" class="text-indigo-900 dark:text-indigo-200 font-semibold cursor-pointer">
            Simpan sebagai konfigurasi default global sekolah (guru yang belum memiliki key dapat menggunakannya)
          </label>
        </div>

        <!-- Help Link & Hapus Semua -->
        <div class="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-1.5 text-slate-500 dark:text-gray-400">
            <span>Perlu API Key tambahan dari akun Google berbeda?</span>
            <a 
              href="https://aistudio.google.com/app/apikey" 
              target="_blank" 
              class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline inline-flex items-center gap-1"
            >
              Buat di Google AI Studio <ExternalLink :size="12" />
            </a>
          </div>

          <button
            v-if="apiKeys.length > 1"
            type="button"
            @click="clearAllKeys"
            class="text-xs text-rose-500 hover:text-rose-600 dark:hover:text-rose-400 font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Trash2 :size="13" />
            <span>Hapus Semua Key</span>
          </button>
        </div>
      </div>

    </div>

    <!-- Modal Tambah API Key Baru (Dengan Pemeriksaan Duplikasi Ketat & Verifikasi Google) -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-300 ease-out"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition duration-200 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div v-if="showAddModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <!-- Backdrop -->
          <div class="absolute inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity" @click="closeAddModal"></div>

          <!-- Modal Dialog Card -->
          <div class="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <!-- Modal Header -->
            <div class="p-6 pb-4 flex items-start justify-between gap-4 border-b border-slate-100 dark:border-white/5">
              <div class="flex items-center gap-3">
                <div class="p-3 bg-indigo-500/10 rounded-2xl text-indigo-600 dark:text-indigo-400">
                  <Key class="w-6 h-6" />
                </div>
                <div>
                  <h3 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Tambah API Key Gemini</h3>
                  <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                    Label nomor urut otomatis dibuat sistem (Key #{{ apiKeys.length + 1 }})
                  </p>
                </div>
              </div>
              <button
                type="button"
                @click="closeAddModal"
                class="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                <X :size="20" />
              </button>
            </div>

            <!-- Modal Body -->
            <div class="p-6 space-y-4">
              <!-- Panduan Pencegahan Key Ganda & Kuota -->
              <div class="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-800/40 text-xs text-indigo-900 dark:text-indigo-200 space-y-1">
                <div class="font-bold flex items-center gap-1.5 text-indigo-700 dark:text-indigo-300">
                  <Info :size="14" class="shrink-0" />
                  <span>Tips Auto-Rolling Multi-Token</span>
                </div>
                <p class="text-[11px] text-indigo-800/80 dark:text-indigo-300/80 leading-relaxed">
                  Untuk rolling otomatis saat limit kuota (429), pastikan setiap key berasal dari <strong>akun Google yang berbeda</strong> (Akun Gmail 1, Gmail 2, dst). Sistem akan mendeteksi dan mencegah penambahan API Key yang sama (ganda).
                </p>
              </div>

              <!-- Input Textarea (Bisa 1 key atau multi-key baris baru) -->
              <div class="space-y-1.5">
                <div class="flex items-center justify-between">
                  <label class="block text-xs font-bold text-slate-700 dark:text-gray-300">
                    Google Gemini API Key
                  </label>
                  <span class="text-[11px] text-slate-400 dark:text-gray-400">
                    Bisa menempel lebih dari 1 key (satu per baris)
                  </span>
                </div>
                <div class="relative">
                  <textarea
                    v-model="newKeyValue"
                    rows="3"
                    autofocus
                    placeholder="AIzaSy... atau AQ.Ab...&#10;AQ.Ab... (jika ada key cadangan kedua)"
                    class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-2xl py-3 px-4 text-xs sm:text-sm font-mono text-slate-900 dark:text-white outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all shadow-2xs resize-none"
                    :class="{ 'border-rose-400 dark:border-rose-500': addKeyErrorMessage }"
                    :disabled="isValidatingNewKey"
                  ></textarea>
                </div>
                <p class="text-[11px] text-slate-400 dark:text-gray-400">
                  Setiap key unik akan diverifikasi ke Google dan langsung otomatis disimpan ke database jika lolos.
                </p>
              </div>

              <!-- Error Alert jika duplikat atau tidak valid -->
              <div v-if="addKeyErrorMessage" class="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/40 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
                <AlertCircle :size="16" class="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <div class="space-y-0.5 leading-relaxed">
                  <div class="font-bold">Pemeriksaan Gagal</div>
                  <div class="wrap-break-word">{{ addKeyErrorMessage }}</div>
                </div>
              </div>

              <!-- Petunjuk Bantuan Google AI Studio -->
              <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-white/5 flex items-center justify-between text-xs">
                <span class="text-slate-500 dark:text-gray-400">Buat key dengan akun Google lain?</span>
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline inline-flex items-center gap-1"
                >
                  Buka Google AI Studio <ExternalLink :size="12" />
                </a>
              </div>
            </div>

            <!-- Modal Footer -->
            <div class="p-6 pt-3 pb-5 bg-slate-50/50 dark:bg-slate-950/30 border-t border-slate-100 dark:border-white/5 flex items-center justify-end gap-3">
              <button
                type="button"
                @click="closeAddModal"
                :disabled="isValidatingNewKey"
                class="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 dark:text-gray-300 font-semibold text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                @click="addKey"
                :disabled="isValidatingNewKey || !newKeyValue.trim()"
                class="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-xs active:scale-95 cursor-pointer"
              >
                <Loader2 v-if="isValidatingNewKey" class="animate-spin" :size="15" />
                <Check v-else :size="15" />
                <span>{{ isValidatingNewKey ? (validatingProgressText || 'Memverifikasi...') : 'Verifikasi & Simpan' }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Dialog Konfirmasi / Verifikasi Hapus API Key -->
    <ConfirmModal ref="confirmModal" />

  </div>
</template>
