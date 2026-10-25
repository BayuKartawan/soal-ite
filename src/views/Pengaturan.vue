<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../auth'
import { useNotification } from '../composables/useNotification'
import { 
  Save, Key, ShieldCheck, Eye, EyeOff,
  ExternalLink, Settings, LogOut,
  Bot, Plus, Trash2, RotateCcw, ArrowUp, ArrowDown,
  Info, Check, Database, RefreshCw, CheckCircle2, XCircle, CloudUpload
} from 'lucide-vue-next'
import { d1Client } from '../api/d1Client'
import { 
  loadApiKey,
  saveApiKeyToD1,
  loadGeminiModels,
  saveGeminiModelsToD1,
  getStoredGeminiModels, 
  saveStoredGeminiModels, 
  resetStoredGeminiModels, 
  SUGGESTED_GEMINI_MODELS,
  type GeminiModelOption 
} from '../composables/useCommonData'

const apiKey = ref<string>('')
const showKey = ref<boolean>(false)
const saved = ref<boolean>(false)
const loading = ref<boolean>(false)
const { notify } = useNotification()

// Cloudflare Worker & D1 Database
const workerUrl = import.meta.env.VITE_WORKER_URL || 'http://127.0.0.1:8787'
const dbStatus = ref<'idle' | 'checking' | 'connected' | 'error'>('idle')
const dbStatusMsg = ref<string>('')
const syncing = ref<boolean>(false)

const testDbConnection = async (): Promise<void> => {
  dbStatus.value = 'checking'
  dbStatusMsg.value = 'Memeriksa koneksi ke worker...'
  try {
    const res: any = await d1Client.health()
    if (res && res.status === 'connected') {
      dbStatus.value = 'connected'
      dbStatusMsg.value = `Terhubung ke D1 Database (${res.database || 'sopoqtes'})`
    } else {
      dbStatus.value = 'error'
      dbStatusMsg.value = res?.error || 'Database D1 belum aktif'
    }
  } catch (err: any) {
    dbStatus.value = 'error'
    dbStatusMsg.value = err.message || 'Worker tidak merespons di ' + workerUrl
  }
}

const syncDataToD1 = async (): Promise<void> => {
  syncing.value = true
  try {
    const res = await d1Client.syncFromLocalStorage()
    notify(`Berhasil menyinkronkan ${res.totalSynced} data ke Cloudflare D1`, 'success')
    await testDbConnection()
  } catch (err: any) {
    notify(`Gagal sinkronisasi: ${err.message}`, 'error')
  } finally {
    syncing.value = false
  }
}

// Model Gemini Settings
const geminiModels = ref<GeminiModelOption[]>([])
const newModelName = ref<string>('')
const newModelValue = ref<string>('')
const modelsSaved = ref<boolean>(false)
const modelsLoading = ref<boolean>(false)

onMounted(async () => {
  // Ambil API Key dari Cloudflare D1
  try {
    const remoteKey = await loadApiKey()
    if (remoteKey) {
      apiKey.value = remoteKey
    }
  } catch (e) {
    console.warn('Gagal memuat API Key dari D1:', e)
  }

  // Ambil Model Gemini dari Cloudflare D1
  try {
    const remoteModels = await loadGeminiModels()
    if (remoteModels && remoteModels.length > 0) {
      geminiModels.value = remoteModels
    } else {
      geminiModels.value = getStoredGeminiModels()
    }
  } catch {
    geminiModels.value = getStoredGeminiModels()
  }

  testDbConnection()
})

const saveApiKey = async (): Promise<void> => {
  if (!apiKey.value.trim()) {
    notify('Silakan masukkan API Key Gemini terlebih dahulu', 'warning')
    return
  }
  
  loading.value = true
  const cleanKey = apiKey.value.trim()

  // 1. Simpan ke database Cloudflare D1
  try {
    await saveApiKeyToD1(cleanKey)
    saved.value = true
    notify('API Key berhasil disimpan ke database Cloudflare D1!', 'success')
  } catch (err: any) {
    console.error('Gagal menyimpan API Key ke Cloudflare D1:', err)
    notify(`Gagal menyimpan ke Cloudflare D1: ${err.message}`, 'error')
  }
  
  // 2. Post API Key ke Cloud (Google Sheets via Apps Script jika ada)
  const scriptUrl = import.meta.env.VITE_APPS_SCRIPT_URL
  if (scriptUrl) {
    try {
      await fetch(scriptUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ apiKey: cleanKey })
      })
    } catch (error) {
      console.error('Error posting API Key to cloud:', error)
    }
  }

  loading.value = false
  setTimeout(() => {
    saved.value = false
  }, 2000)
}

const addCustomModel = (): void => {
  const name = newModelName.value.trim()
  const val = newModelValue.value.trim()

  if (!name || !val) {
    notify('Harap isi Nama Model dan Identifier Model', 'warning')
    return
  }

  // Check if identifier already exists
  if (geminiModels.value.some(m => m.value.toLowerCase() === val.toLowerCase())) {
    notify(`Model dengan identifier "${val}" sudah ada dalam daftar`, 'warning')
    return
  }

  geminiModels.value.push({ label: name, value: val })
  newModelName.value = ''
  newModelValue.value = ''
  saveStoredGeminiModels(geminiModels.value)
  notify(`Model "${name}" berhasil ditambahkan!`, 'success')
}

const addPresetModel = (preset: GeminiModelOption): void => {
  if (geminiModels.value.some(m => m.value.toLowerCase() === preset.value.toLowerCase())) {
    notify(`Model "${preset.label}" sudah ada dalam daftar`, 'info')
    return
  }
  geminiModels.value.push({ label: preset.label, value: preset.value })
  saveStoredGeminiModels(geminiModels.value)
  notify(`Model "${preset.label}" berhasil ditambahkan!`, 'success')
}

const removeModel = (index: number): void => {
  if (geminiModels.value.length <= 1) {
    notify('Minimal harus ada 1 model Gemini dalam daftar', 'warning')
    return
  }
  const removed = geminiModels.value[index]
  geminiModels.value.splice(index, 1)
  saveStoredGeminiModels(geminiModels.value)
  notify(`Model "${removed.label}" dihapus`, 'info')
}

const moveModelUp = (index: number): void => {
  if (index <= 0) return
  const temp = geminiModels.value[index]
  geminiModels.value[index] = geminiModels.value[index - 1]
  geminiModels.value[index - 1] = temp
  saveStoredGeminiModels(geminiModels.value)
}

const moveModelDown = (index: number): void => {
  if (index >= geminiModels.value.length - 1) return
  const temp = geminiModels.value[index]
  geminiModels.value[index] = geminiModels.value[index + 1]
  geminiModels.value[index + 1] = temp
  saveStoredGeminiModels(geminiModels.value)
}

const saveModels = async (): Promise<void> => {
  const hasEmpty = geminiModels.value.some(m => !m.label.trim() || !m.value.trim())
  if (hasEmpty) {
    notify('Semua model harus memiliki Nama dan Identifier yang valid', 'warning')
    return
  }

  modelsLoading.value = true
  try {
    await saveGeminiModelsToD1(geminiModels.value)
    modelsSaved.value = true
    notify('Daftar model Gemini berhasil disimpan ke database Cloudflare D1!', 'success')
  } catch (err: any) {
    console.error('Gagal menyimpan daftar model ke Cloudflare D1:', err)
    notify(`Gagal menyimpan ke Cloudflare D1: ${err.message}`, 'error')
  } finally {
    modelsLoading.value = false
  }
  setTimeout(() => {
    modelsSaved.value = false
  }, 2000)
}

const resetModels = (): void => {
  geminiModels.value = resetStoredGeminiModels()
  notify('Daftar model dikembalikan ke pengaturan default', 'info')
}

const { logout } = useAuth()
const router = useRouter()
const showLogoutConfirm = ref<boolean>(false)

const handleLogout = (): void => {
  showLogoutConfirm.value = false
  logout()
  router.push('/login')
}
</script>

<template>
  <div class="animate-in slide-in-from-bottom-4 duration-500">
    <PageHeader
      title="Pengaturan"
      description="Konfigurasi API Key Google Gemini, manajemen model AI, dan sesi akun"
      :icon="Settings"
      icon-gradient="slate"
      back-to="/"
      back-label="Kembali ke Beranda"
      class="mb-8"
    />

    <!-- Grid Layout -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <!-- 1. API Key Section (Order 1) -->
      <div class="order-1 p-6 md:p-8 rounded-3xl border border-slate-300 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xs">
        <div class="mb-6 flex items-center gap-3 border-b border-slate-300 dark:border-white/10 pb-4">
          <div class="p-2 bg-indigo-500/10 rounded-lg">
            <Key class="text-indigo-600 dark:text-indigo-400" :size="24" />
          </div>
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">API Configuration</h2>
            <p class="text-sm text-slate-500 dark:text-gray-400">Kelola koneksi API Key Google Gemini</p>
          </div>
        </div>
        
        <div class="space-y-4">
          <label class="block text-sm font-bold text-slate-700 dark:text-gray-300">
            Gemini API Key
          </label>
          <div class="relative">
            <input
              :type="showKey ? 'text' : 'password'"
              v-model="apiKey"
              placeholder="Tempelkan API key Anda di sini..."
              class="w-full bg-slate-200 dark:bg-slate-900/50 border border-slate-300 dark:border-white/10 rounded-2xl py-4 px-6 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
            />
            <button 
              @click="showKey = !showKey"
              class="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600 dark:hover:text-white transition-colors cursor-pointer"
            >
              <Eye v-if="!showKey" :size="20" />
              <EyeOff v-else :size="20" />
            </button>
          </div>
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p class="text-xs text-slate-500 dark:text-gray-500">
              API Key Anda tersimpan aman di database Cloudflare D1. <a href="https://aistudio.google.com/app/apikey" target="_blank" class="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1">Dapatkan API Key disini <ExternalLink :size="12" /></a>
            </p>
            <button
              @click="saveApiKey"
              :disabled="loading"
              class="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-2.5 rounded-xl font-bold transition-all shadow-sm active:scale-95 whitespace-nowrap text-sm cursor-pointer"
            >
              <Save v-if="!loading" :size="16" />
              <div v-else class="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              {{ loading ? 'Menyimpan...' : 'Simpan API Key' }}
            </button>
          </div>
          
          <div v-if="saved" class="flex items-center gap-2 text-green-600 dark:text-green-400 mt-2 animate-in fade-in slide-in-from-top-2">
            <ShieldCheck :size="14" />
            <span class="text-xs font-medium">API Key berhasil disimpan!</span>
          </div>
        </div>
      </div>

      <!-- Cloudflare D1 & Worker Section (Order 1) -->
      <div class="order-1 p-6 md:p-8 rounded-3xl border border-slate-300 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xs">
        <div class="mb-6 flex items-center justify-between border-b border-slate-300 dark:border-white/10 pb-4">
          <div class="flex items-center gap-3">
            <div class="p-2 bg-amber-500/10 rounded-lg">
              <Database class="text-amber-600 dark:text-amber-400" :size="24" />
            </div>
            <div>
              <h2 class="text-lg font-bold text-slate-900 dark:text-white">Cloudflare D1 & Worker</h2>
              <p class="text-sm text-slate-500 dark:text-gray-400">Status koneksi API backend & database Cloudflare D1</p>
            </div>
          </div>
          <span 
            class="text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5"
            :class="{
              'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20': dbStatus === 'connected',
              'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20': dbStatus === 'error',
              'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20': dbStatus === 'checking' || dbStatus === 'idle'
            }"
          >
            <CheckCircle2 v-if="dbStatus === 'connected'" :size="13" />
            <XCircle v-else-if="dbStatus === 'error'" :size="13" />
            <RefreshCw v-else class="animate-spin" :size="13" />
            <span>{{ dbStatus === 'connected' ? 'Terhubung' : (dbStatus === 'error' ? 'Offline' : 'Memeriksa') }}</span>
          </span>
        </div>

        <div class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-1">
              Worker URL (.env)
            </label>
            <div class="p-3 bg-slate-100 dark:bg-slate-950/60 rounded-xl font-mono text-xs text-slate-700 dark:text-gray-300 border border-slate-200 dark:border-white/5 break-all">
              {{ workerUrl }}
            </div>
            <p class="text-xs text-slate-500 dark:text-gray-400 mt-1.5">
              {{ dbStatusMsg || 'Periksa status worker via tombol di bawah.' }}
            </p>
          </div>

          <div class="pt-2 flex flex-wrap gap-2.5">
            <button
              @click="testDbConnection"
              :disabled="dbStatus === 'checking'"
              class="flex items-center gap-2 bg-slate-200 hover:bg-slate-300 dark:bg-white/10 dark:hover:bg-white/15 text-slate-800 dark:text-white px-4 py-2 rounded-xl font-bold text-xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw :size="14" :class="{ 'animate-spin': dbStatus === 'checking' }" />
              <span>Cek Koneksi</span>
            </button>

            <button
              @click="syncDataToD1"
              :disabled="syncing"
              class="flex items-center gap-2 bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-xl font-bold text-xs transition-all shadow-sm active:scale-95 cursor-pointer disabled:opacity-50"
            >
              <CloudUpload v-if="!syncing" :size="14" />
              <div v-else class="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              <span>{{ syncing ? 'Menyinkronkan...' : 'Migrasi Data ke Cloudflare D1' }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 2. Konfigurasi Model AI Gemini (Order 2 on mobile, spans 2 rows on lg) -->
      <div class="order-2 lg:row-span-2 p-6 md:p-8 rounded-3xl border border-slate-300 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xs">
        <div class="mb-6 flex items-center justify-between border-b border-slate-300 dark:border-white/10 pb-4">
          <div class="flex items-center gap-3">
            <div class="p-2 bg-indigo-500/10 rounded-lg">
              <Bot class="text-indigo-600 dark:text-indigo-400" :size="24" />
            </div>
            <div>
              <h2 class="text-lg font-bold text-slate-900 dark:text-white">Model AI Gemini</h2>
              <p class="text-sm text-slate-500 dark:text-gray-400">Kelola daftar dan urutan prioritas fallback model</p>
            </div>
          </div>
          <span class="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0">
            {{ geminiModels.length }} Model
          </span>
        </div>

        <!-- Info Card -->
        <div class="mb-5 p-3.5 rounded-2xl bg-indigo-50/60 dark:bg-indigo-500/10 border border-indigo-200/80 dark:border-indigo-500/20 flex items-start gap-2.5">
          <Info :size="18" class="text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
          <p class="text-xs text-indigo-900/80 dark:text-indigo-200/90 leading-relaxed">
            Sistem mencoba model dari urutan teratas (<span class="font-bold">#1 Utama</span>). Jika batas kuota atau rate limit tercapai, sistem secara otomatis beralih ke model berikutnya sebagai cadangan (fallback).
          </p>
        </div>

        <!-- Model List -->
        <div class="space-y-3">
          <div
            v-for="(model, index) in geminiModels"
            :key="index"
            class="p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-white/5 bg-slate-100/70 dark:bg-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all hover:border-indigo-400/30"
          >
            <!-- Badge & Inputs -->
            <div class="flex items-start sm:items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
              <!-- Priority Badge -->
              <span
                class="text-[10px] font-bold px-2 py-1 rounded-lg shrink-0 mt-1 sm:mt-0 tracking-wider uppercase"
                :class="index === 0
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                  : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-gray-400'"
              >
                #{{ index + 1 }} {{ index === 0 ? 'Utama' : 'Cadangan' }}
              </span>

              <!-- Label and Value inputs -->
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-w-0">
                <input
                  v-model="model.label"
                  type="text"
                  placeholder="Nama Model"
                  class="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-xl py-1.5 px-3 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                  title="Nama tampilan model"
                />
                <input
                  v-model="model.value"
                  type="text"
                  placeholder="Identifier API (contoh: gemini-2.5-flash)"
                  class="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-xl py-1.5 px-3 text-xs font-mono text-slate-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                  title="ID resmi model Gemini dari Google"
                />
              </div>
            </div>

            <!-- Action buttons: Up, Down, Delete -->
            <div class="flex items-center justify-end gap-1 shrink-0 self-end sm:self-center border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-200 dark:border-white/5 w-full sm:w-auto">
              <button
                type="button"
                @click="moveModelUp(index)"
                :disabled="index === 0"
                title="Naikkan prioritas (geser ke atas)"
                class="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 disabled:opacity-25 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed transition-all"
              >
                <ArrowUp :size="16" />
              </button>
              <button
                type="button"
                @click="moveModelDown(index)"
                :disabled="index === geminiModels.length - 1"
                title="Turunkan prioritas (geser ke bawah)"
                class="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 disabled:opacity-25 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed transition-all"
              >
                <ArrowDown :size="16" />
              </button>
              <button
                type="button"
                @click="removeModel(index)"
                :disabled="geminiModels.length <= 1"
                title="Hapus model dari daftar"
                class="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-25 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed transition-all"
              >
                <Trash2 :size="16" />
              </button>
            </div>
          </div>
        </div>

        <!-- Tambah Model Baru Form -->
        <div class="mt-5 p-4 rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
          <div class="flex items-center gap-2">
            <Plus :size="16" class="text-indigo-600 dark:text-indigo-400" />
            <span class="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">Tambah Model Baru</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label class="text-[11px] font-semibold text-slate-500 dark:text-gray-400 mb-1 block">Nama Model</label>
              <input
                v-model="newModelName"
                type="text"
                placeholder="misal: Gemini 2.5 Pro"
                class="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-xl py-2 px-3 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
              />
            </div>
            <div>
              <label class="text-[11px] font-semibold text-slate-500 dark:text-gray-400 mb-1 block">Identifier API</label>
              <input
                v-model="newModelValue"
                type="text"
                placeholder="misal: gemini-2.5-pro"
                class="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-xl py-2 px-3 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                @keydown.enter="addCustomModel"
              />
            </div>
          </div>

          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <p class="text-[11px] text-slate-500 dark:text-gray-400">
              Ketik nama model dan ID API resmi dari Google AI Studio.
            </p>
            <button
              type="button"
              @click="addCustomModel"
              class="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Plus :size="14" />
              <span>Tambah ke Daftar</span>
            </button>
          </div>
        </div>

        <!-- Rekomendasi Model Cepat -->
        <div class="mt-5 space-y-2">
          <label class="text-[11px] font-bold text-slate-500 dark:text-gray-400 uppercase tracking-wider block">
            Rekomendasi Cepat:
          </label>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="preset in SUGGESTED_GEMINI_MODELS"
              :key="preset.value"
              type="button"
              @click="addPresetModel(preset)"
              class="text-[11px] px-2.5 py-1 rounded-lg border transition-all flex items-center gap-1 cursor-pointer font-medium"
              :class="geminiModels.some(m => m.value.toLowerCase() === preset.value.toLowerCase())
                ? 'bg-slate-200/70 dark:bg-white/5 border-slate-300 dark:border-white/10 text-slate-400 dark:text-gray-500 cursor-not-allowed opacity-60'
                : 'bg-white dark:bg-slate-800/80 border-slate-300 dark:border-white/10 text-slate-700 dark:text-gray-300 hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-500/10'"
              :disabled="geminiModels.some(m => m.value.toLowerCase() === preset.value.toLowerCase())"
              :title="geminiModels.some(m => m.value.toLowerCase() === preset.value.toLowerCase()) ? 'Model ini sudah ada dalam daftar' : `Klik untuk menambahkan ${preset.label}`"
            >
              <Check v-if="geminiModels.some(m => m.value.toLowerCase() === preset.value.toLowerCase())" :size="12" class="text-emerald-500" />
              <Plus v-else :size="12" />
              <span>{{ preset.label }}</span>
            </button>
          </div>
        </div>

        <!-- Simpan & Reset Actions -->
        <div class="flex flex-wrap items-center justify-between gap-3 pt-6 border-t border-slate-200 dark:border-white/10 mt-6">
          <button
            type="button"
            @click="resetModels"
            class="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-white px-3 py-2 rounded-xl hover:bg-slate-200/50 dark:hover:bg-white/5 transition-all cursor-pointer"
            title="Kembalikan daftar ke susunan model bawaan"
          >
            <RotateCcw :size="14" />
            <span>Kembalikan Default</span>
          </button>

          <div class="flex items-center gap-2">
            <div v-if="modelsSaved" class="flex items-center gap-1.5 text-green-600 dark:text-green-400 text-xs font-medium animate-in fade-in">
              <ShieldCheck :size="14" />
              <span>Tersimpan!</span>
            </div>
            <button
              type="button"
              @click="saveModels"
              :disabled="modelsLoading"
              class="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-5 py-2.5 rounded-xl font-bold transition-all shadow-sm active:scale-95 text-xs sm:text-sm cursor-pointer"
            >
              <Save v-if="!modelsLoading" :size="16" />
              <div v-else class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              <span>{{ modelsLoading ? 'Menyimpan...' : 'Simpan Model' }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 3. Sesi Akun / Logout Section (Order 3) -->
      <div class="order-3 p-6 md:p-8 rounded-3xl border border-red-200 dark:border-red-500/20 bg-red-50/20 dark:bg-red-500/5">
        <div class="mb-6 flex items-center gap-3 border-b border-red-100 dark:border-red-500/10 pb-4">
          <div class="p-2 bg-red-500/10 rounded-lg">
            <LogOut class="text-red-600 dark:text-red-400" :size="24" />
          </div>
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">Sesi Akun</h2>
            <p class="text-sm text-slate-500 dark:text-gray-400">Kelola status sesi login Anda</p>
          </div>
        </div>

        <div class="space-y-4">
          <p class="text-sm text-slate-600 dark:text-gray-300 leading-relaxed">
            Keluar dari aplikasi jika Anda telah selesai bekerja atau menggunakan perangkat bersama. Anda perlu login kembali untuk mengakses fitur.
          </p>

          <div>
            <button
              @click="showLogoutConfirm = true"
              class="flex items-center justify-center gap-2 bg-red-600 hover:bg-red-500 text-white px-6 py-2.5 rounded-xl font-bold transition-all shadow-sm active:scale-95 text-sm cursor-pointer"
            >
              <LogOut :size="18" />
              <span>Keluar dari Aplikasi</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Logout Confirmation Dialog -->
    <Teleport to="body">
      <div v-if="showLogoutConfirm" class="fixed inset-0 z-100 flex items-center justify-center p-4">
        <div 
          class="absolute inset-0 bg-slate-950/40 opacity-95"
          @click="showLogoutConfirm = false"
        ></div>
        <div 
          class="bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-3xl p-8 max-w-sm w-full relative z-110 shadow-sm animate-in fade-in zoom-in duration-300"
        >
          <div class="flex flex-col items-center text-center">
            <div class="p-4 bg-red-600 rounded-2xl mb-6 shadow-lg shadow-red-500/20">
              <LogOut class="text-white" :size="32" />
            </div>
            <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">Konfirmasi Keluar</h3>
            <p class="text-slate-500 dark:text-gray-400 mb-8 text-sm leading-relaxed">
              Apakah Anda yakin ingin keluar dari aplikasi? Anda perlu masuk kembali untuk mengakses fitur.
            </p>
            <div class="flex gap-3 w-full">
              <button 
                @click="showLogoutConfirm = false"
                class="flex-1 px-6 py-3 rounded-xl bg-slate-200 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-slate-700 dark:text-gray-300 font-bold hover:bg-slate-300 dark:hover:bg-white/10 transition-all active:scale-95 cursor-pointer text-sm"
              >
                Batal
              </button>
              <button 
                @click="handleLogout"
                class="flex-1 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer text-sm"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
