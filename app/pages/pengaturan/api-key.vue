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
  AlertCircle, CheckCircle2, RefreshCw, Loader2, Copy,
  Sparkles
} from 'lucide-vue-next'
import { 
  saveApiKeysToD1, 
  resetApiKeysState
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
const newKeyValue = ref<string>('')
const isMultiLine = ref<boolean>(false)
const isValidatingNewKey = ref<boolean>(false)
const validatingProgressText = ref<string>('')
const addKeyErrorMessage = ref<string>('')
const isSaving = ref<boolean>(false)
const saveAsGlobal = ref<boolean>(false)
const isUsingGlobal = ref<boolean>(false)
const confirmModal = ref<any>(null)
const copiedIndex = ref<number | null>(null)

// Bersihkan spasi, tanda kutip, dan karakter tak terlihat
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

      // Jika user guru dan key berasal dari sekolah: sembunyikan plaintext dari form pribadi
      if (isGlobal && !isAdmin.value) {
        apiKeys.value = []
      } else {
        const raw = details.value
        const remoteKeys: any[] = Array.isArray(raw) ? raw : [raw]
        const seen = new Set<string>()
        const cleanList: string[] = []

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
    console.error('Gagal menyimpan API Key:', err)
    notify(`Gagal menyimpan ke database: ${err.message}`, 'error')
    return false
  } finally {
    isSaving.value = false
  }
}

// Tambah API Key langsung: verifikasi Google lalu simpan
const addKey = async (): Promise<void> => {
  const raw = newKeyValue.value.trim()
  if (!raw) {
    addKeyErrorMessage.value = 'Silakan tempel API Key Gemini Anda terlebih dahulu'
    return
  }

  // Ekstrak dan normalisasi setiap baris/kandidat API Key
  const candidates = raw
    .split(/[\r\n,;]+/)
    .map(k => normalizeKey(k))
    .filter(Boolean)

  if (candidates.length === 0) {
    addKeyErrorMessage.value = 'Format API Key tidak valid'
    return
  }

  // Cek duplikasi input sendiri
  const uniqueCandidates: string[] = []
  let internalDuplicateCount = 0
  for (const k of candidates) {
    if (uniqueCandidates.includes(k)) {
      internalDuplicateCount++
    } else {
      uniqueCandidates.push(k)
    }
  }

  // Cek duplikasi dengan key yang sudah tersimpan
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

  if (candidates.length === 1 && duplicateWithExisting.length > 0) {
    const num = duplicateWithExisting[0].index + 1
    addKeyErrorMessage.value = `API Key ini sudah terdaftar sebagai Key #${num}. Untuk cadangan kuota, gunakan akun Google lain.`
    return
  }

  if (newUniqueKeys.length === 0) {
    addKeyErrorMessage.value = 'API Key yang dimasukkan sudah ada dalam daftar.'
    return
  }

  isValidatingNewKey.value = true
  addKeyErrorMessage.value = ''

  // Cek duplikasi di database sekolah
  try {
    validatingProgressText.value = 'Memeriksa duplikasi...'
    const crossCheck = await d1Client.checkDuplicateApiKey(newUniqueKeys, isAdmin.value && saveAsGlobal.value)
    if (crossCheck && crossCheck.isDuplicate) {
      addKeyErrorMessage.value = crossCheck.message || 'API Key ini sudah digunakan oleh akun lain.'
      isValidatingNewKey.value = false
      return
    }
  } catch (crossErr) {
    console.warn('Gagal cek duplikasi database:', crossErr)
  }

  // Verifikasi ke server Google
  try {
    const validKeysToAdd: string[] = []
    const invalidErrors: string[] = []

    for (let i = 0; i < newUniqueKeys.length; i++) {
      const k = newUniqueKeys[i]
      validatingProgressText.value = newUniqueKeys.length > 1
        ? `Memverifikasi ${i + 1}/${newUniqueKeys.length}...`
        : 'Memverifikasi ke Google...'

      const validation = await validateGeminiApiKey(k)
      if (validation.valid) {
        validKeysToAdd.push(k)
      } else {
        const snippet = k.length > 12 ? `${k.substring(0, 10)}...` : k
        invalidErrors.push(`Key "${snippet}": ${validation.message || 'Tidak valid'}`)
      }
    }

    if (validKeysToAdd.length === 0) {
      addKeyErrorMessage.value = invalidErrors.join(' | ') || 'API Key tidak valid menurut server Google.'
      return
    }

    // Gabungkan dan simpan ke database
    validatingProgressText.value = 'Menyimpan...'
    const currentList = apiKeys.value.map(k => normalizeKey(k.value))
    const mergedList = [...currentList, ...validKeysToAdd]
    await saveApiKeysToD1(mergedList, isAdmin.value && saveAsGlobal.value)

    for (const k of validKeysToAdd) {
      apiKeys.value.push({
        value: k,
        show: false,
        status: 'valid',
        errorMessage: ''
      })
    }

    newKeyValue.value = ''
    addKeyErrorMessage.value = ''
    isMultiLine.value = false
    notify(`${validKeysToAdd.length} API Key berhasil disimpan dan aktif!`, 'success')
  } catch (err: any) {
    addKeyErrorMessage.value = `Gagal menyimpan: ${err.message}`
  } finally {
    isValidatingNewKey.value = false
    validatingProgressText.value = ''
  }
}

// Uji koneksi key ke Google
const testKey = async (index: number): Promise<void> => {
  const item = apiKeys.value[index]
  if (!item || !item.value.trim()) return

  item.status = 'validating'
  item.errorMessage = ''

  try {
    const result = await validateGeminiApiKey(item.value)
    if (result.valid) {
      item.status = 'valid'
      item.errorMessage = ''
      notify(`Key #${index + 1} valid dan siap digunakan!`, 'success')
    } else {
      item.status = 'invalid'
      item.errorMessage = result.message || 'API Key tidak valid'
      notify(`Key #${index + 1} tidak valid: ${item.errorMessage}`, 'error')
    }
  } catch (err: any) {
    item.status = 'invalid'
    item.errorMessage = err.message || 'Gagal verifikasi'
    notify(`Key #${index + 1} error: ${err.message}`, 'error')
  }
}

// Hapus satu key
const removeKey = async (index: number): Promise<void> => {
  const item = apiKeys.value[index]
  if (!item) return

  const confirmed = await confirmModal.value?.show(
    `Hapus Key #${index + 1}?`,
    `Apakah Anda yakin ingin menghapus API Key #${index + 1}?`,
    'Hapus Key',
    'Batal'
  )

  if (!confirmed) return

  apiKeys.value.splice(index, 1)
  await autoSaveKeys()
  notify(`Key #${index + 1} berhasil dihapus`, 'info')
}

// Hapus semua key
const clearAllKeys = async (): Promise<void> => {
  const confirmed = await confirmModal.value?.show(
    'Hapus Semua API Key?',
    'Semua token API Key yang tersimpan akan dihapus permanen.',
    'Hapus Semua',
    'Batal'
  )

  if (!confirmed) return

  try {
    await d1Client.deleteSetting('gemini_api_key', isAdmin.value && saveAsGlobal.value)
    apiKeys.value = []
    resetApiKeysState()
    notify('Semua API Key berhasil dihapus', 'info')
  } catch (err: any) {
    notify(`Gagal menghapus: ${err.message}`, 'error')
  }
}

// Naikkan prioritas
const moveKeyUp = async (index: number): Promise<void> => {
  if (index <= 0) return
  const temp = apiKeys.value[index]
  apiKeys.value[index] = apiKeys.value[index - 1]
  apiKeys.value[index - 1] = temp

  await autoSaveKeys()
  notify(`Urutan diperbarui: Key #${index} jadi Key #${index + 1}`, 'info')
}

// Turunkan prioritas
const moveKeyDown = async (index: number): Promise<void> => {
  if (index >= apiKeys.value.length - 1) return
  const temp = apiKeys.value[index]
  apiKeys.value[index] = apiKeys.value[index + 1]
  apiKeys.value[index + 1] = temp

  await autoSaveKeys()
  notify(`Urutan diperbarui: Key #${index + 2} jadi Key #${index + 1}`, 'info')
}

// Salin key ke clipboard
const copyKey = async (val: string, index: number): Promise<void> => {
  try {
    await navigator.clipboard.writeText(val)
    copiedIndex.value = index
    notify(`Key #${index + 1} disalin ke clipboard`, 'info')
    setTimeout(() => {
      if (copiedIndex.value === index) copiedIndex.value = null
    }, 2000)
  } catch {
    notify('Gagal menyalin key', 'warning')
  }
}

// Toggle simpan global sekolah (Admin)
const handleToggleGlobal = async (): Promise<void> => {
  if (apiKeys.value.length === 0) return
  const ok = await autoSaveKeys()
  if (ok) {
    notify(`Disimpan sebagai ${saveAsGlobal.value ? 'Key Sekolah (Global)' : 'Key Pribadi'}`, 'success')
  }
}
</script>

<template>
  <div class="animate-in slide-in-from-bottom-4 duration-300 w-full max-w-4xl mx-auto space-y-5 pb-24 px-1 sm:px-0">
    <PageHeader
      title="API Key Gemini"
      description="Kelola API Key Google Gemini untuk pembuatan soal dan kisi-kisi dengan AI"
      :icon="Key"
      icon-gradient="indigo"
      back-to="/pengaturan"
      back-label="Kembali ke Pengaturan"
    />

    <!-- ══════════════════════════════════════════════════════════ -->
    <!-- 1. PANDUAN CEPAT: 3 LANGKAH DAPATKAN KEY (GRATIS)          -->
    <!-- ══════════════════════════════════════════════════════════ -->
    <div class="p-3.5 sm:p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded-md bg-indigo-600 text-white font-bold text-[10px] tracking-wide uppercase">
              Gratis
            </span>
            <h3 class="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
              Cara Mendapatkan API Key Google Gemini
            </h3>
          </div>
          <p class="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300">
            1. Buka Google AI Studio &bull; 2. Klik <strong>Create API Key</strong> &bull; 3. Salin lalu tempel di bawah
          </p>
        </div>
        <a
          href="https://aistudio.google.com/app/apikey"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-colors shrink-0 shadow-xs"
        >
          <span>Buka Google AI Studio</span>
          <ExternalLink :size="13" />
        </a>
      </div>
    </div>

    <!-- ══════════════════════════════════════════════════════════ -->
    <!-- 2. FORM TAMBAH API KEY LANGSUNG (INTUITIF & TANPA MODAL)   -->
    <!-- ══════════════════════════════════════════════════════════ -->
    <div class="p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xs shadow-xs space-y-4">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <div class="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Plus :size="16" />
          </div>
          <h2 class="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
            Tambah API Key Baru
          </h2>
        </div>
        <button
          type="button"
          @click="isMultiLine = !isMultiLine"
          class="text-[11px] text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
        >
          {{ isMultiLine ? 'Mode satu baris' : 'Mode multi-baris' }}
        </button>
      </div>

      <!-- Input Field: Single Line atau Multi Line -->
      <div class="space-y-2">
        <div class="flex flex-col sm:flex-row gap-2">
          <div class="relative flex-1">
            <textarea
              v-if="isMultiLine"
              v-model="newKeyValue"
              rows="3"
              placeholder="Tempel satu atau beberapa key (satu per baris)&#10;Contoh:&#10;AIzaSy...&#10;AIzaSy..."
              class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 px-3 text-xs sm:text-sm font-mono text-slate-900 dark:text-white outline-none focus:border-indigo-500 transition-colors shadow-2xs resize-none"
              :class="{ 'border-rose-400 dark:border-rose-500': addKeyErrorMessage }"
              :disabled="isValidatingNewKey"
            ></textarea>

            <input
              v-else
              v-model="newKeyValue"
              type="text"
              placeholder="Tempel API Key di sini (contoh: AIzaSy...)"
              @keydown.enter.prevent="addKey"
              :disabled="isValidatingNewKey"
              class="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 px-3.5 text-xs sm:text-sm font-mono text-slate-900 dark:text-white outline-none focus:border-indigo-500 transition-colors shadow-2xs"
              :class="{ 'border-rose-400 dark:border-rose-500': addKeyErrorMessage }"
            />
          </div>

          <button
            type="button"
            @click="addKey"
            :disabled="isValidatingNewKey || !newKeyValue.trim()"
            class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-xs active:scale-95 cursor-pointer shrink-0"
          >
            <Loader2 v-if="isValidatingNewKey" class="animate-spin" :size="15" />
            <Plus v-else :size="15" />
            <span>{{ isValidatingNewKey ? (validatingProgressText || 'Memeriksa...') : 'Simpan Key' }}</span>
          </button>
        </div>

        <!-- Alert Error jika Key Tidak Valid / Duplikat -->
        <div v-if="addKeyErrorMessage" class="flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400 font-medium pt-0.5">
          <AlertCircle :size="14" class="shrink-0 mt-0.5" />
          <span>{{ addKeyErrorMessage }}</span>
        </div>
      </div>
    </div>

    <!-- ══════════════════════════════════════════════════════════ -->
    <!-- 3. DAFTAR API KEY TERSIMPAN (MINIMALIST & AUTO-ROLLING)    -->
    <!-- ══════════════════════════════════════════════════════════ -->
    <div class="p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xs shadow-xs space-y-4">
      <div class="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/5">
        <div>
          <h2 class="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
            Daftar Key Aktif
          </h2>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Key #1 digunakan sebagai utama. Jika limit kuota, otomatis dialihkan ke key berikutnya.
          </p>
        </div>
        <span class="text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/40 shrink-0">
          {{ apiKeys.length }} Key
        </span>
      </div>

      <!-- Banner jika User Menggunakan Key Default Sekolah -->
      <div v-if="isUsingGlobal" class="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/50 dark:border-indigo-800/30 flex items-start gap-2.5 text-xs">
        <Layers :size="16" class="text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
        <div class="text-indigo-900 dark:text-indigo-200 leading-relaxed text-[11px] sm:text-xs">
          <strong>Menggunakan Key Sekolah:</strong> Anda sudah dapat membuat soal tanpa perlu key sendiri. Tambahkan key pada form di atas jika ingin menggunakan kuota pribadi.
        </div>
      </div>

      <!-- Empty State -->
      <div v-if="apiKeys.length === 0" class="py-8 text-center space-y-2">
        <div class="w-10 h-10 mx-auto rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
          <Key :size="20" />
        </div>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          {{ isUsingGlobal ? 'Belum ada key pribadi yang ditambahkan.' : 'Belum ada API Key tersimpan. Silakan tambahkan pada kolom di atas.' }}
        </p>
      </div>

      <!-- List Key Cards -->
      <div v-else class="space-y-2.5">
        <div
          v-for="(item, index) in apiKeys"
          :key="index"
          class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl border transition-all text-xs"
          :class="[
            item.status === 'invalid'
              ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20'
              : item.status === 'valid'
                ? 'border-emerald-300/60 dark:border-emerald-900/40 bg-emerald-50/20 dark:bg-emerald-950/10'
                : 'border-slate-200/80 dark:border-white/5 bg-slate-50/60 dark:bg-slate-950/30'
          ]"
        >
          <!-- Priority Label & Key Display -->
          <div class="flex items-center gap-2 flex-1 min-w-0">
            <!-- Label Nomor Urut -->
            <span
              class="text-[10px] sm:text-[11px] font-bold px-2 py-1 rounded-lg shrink-0"
              :class="index === 0
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20'"
            >
              Key #{{ index + 1 }} {{ index === 0 ? '(Utama)' : '(Cadangan)' }}
            </span>

            <!-- Masked Input -->
            <div class="relative flex-1 min-w-40">
              <input
                :type="item.show ? 'text' : 'password'"
                :value="item.value"
                readonly
                class="w-full bg-white dark:bg-slate-900 border rounded-lg py-1.5 px-2.5 pr-14 text-xs font-mono text-slate-800 dark:text-gray-100 outline-none select-all"
                :class="item.status === 'invalid' ? 'border-rose-300' : 'border-slate-200 dark:border-white/10'"
              />
              <div class="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                <button 
                  type="button"
                  @click="copyKey(item.value, index)"
                  class="p-1 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-white transition-colors cursor-pointer"
                  title="Salin Key"
                >
                  <Check v-if="copiedIndex === index" :size="13" class="text-emerald-500" />
                  <Copy v-else :size="13" />
                </button>
                <button 
                  type="button"
                  @click="item.show = !item.show"
                  class="p-1 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-white transition-colors cursor-pointer"
                  title="Tampilkan / Sembunyikan"
                >
                  <Eye v-if="!item.show" :size="13" />
                  <EyeOff v-else :size="13" />
                </button>
              </div>
            </div>

            <!-- Status Badge -->
            <div class="shrink-0 hidden xs:block">
              <span 
                v-if="item.status === 'valid'" 
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              >
                <CheckCircle2 :size="11" />
                <span>Aktif</span>
              </span>
              <span 
                v-else-if="item.status === 'invalid'" 
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400"
              >
                <AlertCircle :size="11" />
                <span>Error</span>
              </span>
              <span 
                v-else-if="item.status === 'validating'" 
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400"
              >
                <Loader2 class="animate-spin" :size="11" />
                <span>Cek...</span>
              </span>
            </div>
          </div>

          <!-- Actions: Test, Up, Down, Delete -->
          <div class="flex items-center justify-end gap-1 shrink-0">
            <button
              type="button"
              @click="testKey(index)"
              :disabled="item.status === 'validating'"
              class="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 disabled:opacity-40 cursor-pointer transition-colors"
              title="Uji koneksi ke Google"
            >
              <RefreshCw :size="14" :class="{ 'animate-spin': item.status === 'validating' }" />
            </button>
            <button
              type="button"
              @click="moveKeyUp(index)"
              :disabled="index === 0"
              class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 disabled:opacity-20 cursor-pointer transition-colors"
              title="Naikkan prioritas"
            >
              <ArrowUp :size="14" />
            </button>
            <button
              type="button"
              @click="moveKeyDown(index)"
              :disabled="index === apiKeys.length - 1"
              class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 disabled:opacity-20 cursor-pointer transition-colors"
              title="Turunkan prioritas"
            >
              <ArrowDown :size="14" />
            </button>
            <button
              type="button"
              @click="removeKey(index)"
              class="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer transition-colors"
              title="Hapus key ini"
            >
              <Trash2 :size="14" />
            </button>
          </div>
        </div>
      </div>

      <!-- Footer Info & Opsi Admin -->
      <div class="pt-2 space-y-2 border-t border-slate-100 dark:border-white/5">
        <!-- Opsi Admin: Simpan Global -->
        <div v-if="isAdmin" class="flex items-center gap-2 text-xs">
          <input 
            type="checkbox" 
            id="saveGlobalCheck" 
            v-model="saveAsGlobal" 
            @change="handleToggleGlobal"
            class="rounded text-indigo-600 cursor-pointer" 
          />
          <label for="saveGlobalCheck" class="text-slate-700 dark:text-slate-300 font-medium cursor-pointer">
            Jadikan sebagai API Key default sekolah (dapat digunakan oleh semua guru)
          </label>
        </div>

        <!-- Tombol Hapus Semua -->
        <div v-if="apiKeys.length > 1" class="flex justify-end pt-1">
          <button
            type="button"
            @click="clearAllKeys"
            class="text-xs text-rose-500 hover:text-rose-600 font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Trash2 :size="12" />
            <span>Hapus Semua Key</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Dialog Konfirmasi Hapus -->
    <ConfirmModal ref="confirmModal" />
  </div>
</template>
