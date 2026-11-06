<script setup lang="ts">
definePageMeta({
  name: 'API Key Gemini'
})

import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '~/composables/useAuth'
import { useNotification } from '~/composables/useNotification'
import { 
  Key, Eye, EyeOff, Save, ExternalLink, ShieldCheck, Check,
  Plus, Trash2, ArrowUp, ArrowDown, Layers, Info
} from 'lucide-vue-next'
import { 
  loadApiKeys, 
  saveApiKeysToD1, 
  currentApiKeys 
} from '~/composables/useCommonData'
import { d1Client } from '~/services/d1Client'

interface KeyEntry {
  value: string
  label?: string
  show?: boolean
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
const newKeyLabel = ref<string>('')
const saved = ref<boolean>(false)
const loading = ref<boolean>(false)
const saveAsGlobal = ref<boolean>(false)
const isUsingGlobal = ref<boolean>(false)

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
        apiKeys.value = remoteKeys.filter(Boolean).map((k, idx) => ({
          value: typeof k === 'string' ? k : k?.key || '',
          label: `Key #${idx + 1}`,
          show: false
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

const addKey = (): void => {
  const val = newKeyValue.value.trim()
  if (!val) {
    notify('Masukkan string API Key Google Gemini terlebih dahulu', 'warning')
    return
  }

  // Cek duplikasi
  if (apiKeys.value.some(k => k.value.trim() === val)) {
    notify('API Key ini sudah ada dalam daftar', 'warning')
    return
  }

  const label = newKeyLabel.value.trim() || `Key #${apiKeys.value.length + 1}`
  apiKeys.value.push({
    value: val,
    label,
    show: false
  })
  newKeyValue.value = ''
  newKeyLabel.value = ''
  notify(`API Key "${label}" berhasil ditambahkan ke daftar!`, 'success')
}

const removeKey = (index: number): void => {
  const removed = apiKeys.value[index]
  apiKeys.value.splice(index, 1)
  notify(`API Key "${removed.label || 'Key'}" dihapus dari daftar`, 'info')
}

const moveKeyUp = (index: number): void => {
  if (index <= 0) return
  const temp = apiKeys.value[index]
  apiKeys.value[index] = apiKeys.value[index - 1]
  apiKeys.value[index - 1] = temp
}

const moveKeyDown = (index: number): void => {
  if (index >= apiKeys.value.length - 1) return
  const temp = apiKeys.value[index]
  apiKeys.value[index] = apiKeys.value[index + 1]
  apiKeys.value[index + 1] = temp
}

const saveAllKeys = async (): Promise<void> => {
  const validKeys = apiKeys.value.map(k => k.value.trim()).filter(Boolean)
  if (validKeys.length === 0) {
    notify('Silakan masukkan minimal 1 API Key Gemini yang valid', 'warning')
    return
  }

  loading.value = true
  try {
    await saveApiKeysToD1(validKeys, isAdmin.value && saveAsGlobal.value)
    saved.value = true
    notify(`Berhasil menyimpan ${validKeys.length} API Key ke Cloudflare D1 (${isAdmin.value && saveAsGlobal.value ? 'Global Sekolah' : 'Akun Pribadi'})!`, 'success')
  } catch (err: any) {
    console.error('Gagal menyimpan API Key ke Cloudflare D1:', err)
    notify(`Gagal menyimpan ke Cloudflare D1: ${err.message}`, 'error')
  } finally {
    loading.value = false
  }

  setTimeout(() => {
    saved.value = false
  }, 2500)
}

const clearAllKeys = async (): Promise<void> => {
  if (!confirm('Apakah Anda yakin ingin menghapus semua API Key yang tersimpan?')) return
  loading.value = true
  try {
    await d1Client.deleteSetting('gemini_api_key', isAdmin.value && saveAsGlobal.value)
    apiKeys.value = []
    notify('Daftar API Key berhasil dihapus dari Cloudflare D1', 'info')
  } catch (err: any) {
    notify(`Gagal menghapus API Key: ${err.message}`, 'error')
  } finally {
    loading.value = false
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
      
      <!-- Header -->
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

        <span class="text-xs font-bold px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/40 shrink-0 self-start sm:self-auto">
          {{ apiKeys.length }} Token Aktif
        </span>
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
            Jika Anda ingin menggunakan kuota API Key Google pribadi, silakan tambahkan di formulir di bawah ini.
          </p>
        </div>
      </div>

      <!-- Empty State -->
      <div v-if="apiKeys.length === 0" class="p-6 text-center rounded-2xl bg-slate-50 dark:bg-slate-950/40 border border-dashed border-slate-300 dark:border-white/10 space-y-2">
        <p class="text-xs sm:text-sm text-slate-500 dark:text-gray-400">
          {{ isUsingGlobal 
            ? 'Belum ada API Key pribadi. Anda saat ini menggunakan kuota API Key default sekolah.' 
            : 'Belum ada API Key yang tersimpan. Tambahkan satu atau beberapa API Key di bawah ini.' }}
        </p>
      </div>

      <!-- Keys List -->
      <div v-else class="space-y-3">
        <div
          v-for="(item, index) in apiKeys"
          :key="index"
          class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 dark:border-white/5 bg-slate-50/80 dark:bg-slate-950/40 hover:border-indigo-300 dark:hover:border-indigo-800/60 transition-all text-xs"
        >
          <!-- Badge Priority & Inputs -->
          <div class="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
            <span
              class="text-[10px] sm:text-xs font-bold px-2 py-1 rounded-md shrink-0 uppercase tracking-wider self-start sm:self-auto"
              :class="index === 0
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-gray-400'"
            >
              #{{ index + 1 }} {{ index === 0 ? 'Utama' : 'Cadangan' }}
            </span>

            <input
              v-model="item.label"
              type="text"
              placeholder="Label (opsional)"
              class="w-full sm:w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl py-2 px-3 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-indigo-500 shrink-0"
              title="Nama atau label penanda key"
            />

            <div class="relative flex-1 min-w-0 w-full">
              <input
                :type="item.show ? 'text' : 'password'"
                v-model="item.value"
                placeholder="AIzaSy..."
                class="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl py-2 px-3 pr-10 text-xs sm:text-sm font-mono text-slate-700 dark:text-gray-200 outline-none focus:border-indigo-500"
              />
              <button 
                type="button"
                @click="item.show = !item.show"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600 dark:hover:text-white transition-colors cursor-pointer"
                title="Tampilkan / sembunyikan key"
              >
                <Eye v-if="!item.show" :size="15" />
                <EyeOff v-else :size="15" />
              </button>
            </div>
          </div>

          <!-- Actions -->
          <div class="flex items-center justify-end gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/50 dark:border-white/5">
            <button
              type="button"
              @click="moveKeyUp(index)"
              :disabled="index === 0"
              class="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
              title="Naikkan prioritas (jadikan utama)"
            >
              <ArrowUp :size="16" />
            </button>
            <button
              type="button"
              @click="moveKeyDown(index)"
              :disabled="index === apiKeys.length - 1"
              class="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
              title="Turunkan prioritas"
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
      </div>

      <!-- Add New Key Form -->
      <div class="pt-4 border-t border-slate-100 dark:border-white/5 space-y-2">
        <label class="block text-xs font-bold text-slate-700 dark:text-gray-300">
          Tambah API Key Baru
        </label>
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <input
            v-model="newKeyLabel"
            type="text"
            placeholder="Label (contoh: Akun Gmail 1)"
            class="w-full sm:w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 px-3 text-xs sm:text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500 shrink-0"
          />
          <input
            v-model="newKeyValue"
            type="text"
            placeholder="Tempel Google Gemini API Key (AIzaSy...)"
            class="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 px-3 text-xs sm:text-sm font-mono text-slate-900 dark:text-white outline-none focus:border-indigo-500"
            @keydown.enter="addKey"
          />
          <button
            type="button"
            @click="addKey"
            class="px-5 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 shrink-0"
          >
            <Plus :size="15" />
            <span>Tambah Key</span>
          </button>
        </div>
      </div>

      <!-- Opsi Khusus Admin: Simpan Global -->
      <div v-if="isAdmin" class="flex items-center gap-2.5 p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/40 text-xs">
        <input type="checkbox" id="saveGlobalCheck" v-model="saveAsGlobal" class="rounded text-indigo-600 cursor-pointer" />
        <label for="saveGlobalCheck" class="text-indigo-900 dark:text-indigo-200 font-semibold cursor-pointer">
          Simpan sebagai konfigurasi default global sekolah (guru yang belum memiliki key dapat menggunakannya)
        </label>
      </div>

      <!-- Help Link -->
      <div class="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <span class="text-slate-500 dark:text-gray-400">Perlu API Key tambahan dari akun Google berbeda?</span>
        <a 
          href="https://aistudio.google.com/app/apikey" 
          target="_blank" 
          class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline inline-flex items-center gap-1"
        >
          Buat Gratis di Google AI Studio <ExternalLink :size="12" />
        </a>
      </div>

      <!-- Action Button -->
      <div class="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-white/5">
        <div class="flex items-center gap-2">
          <div v-if="saved" class="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-semibold animate-in fade-in">
            <ShieldCheck :size="16" />
            <span>Daftar API Key berhasil disimpan!</span>
          </div>
          <button
            v-if="apiKeys.length > 0"
            type="button"
            @click="clearAllKeys"
            :disabled="loading"
            class="text-xs text-rose-500 hover:text-rose-600 dark:hover:text-rose-400 font-semibold flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
          >
            <Trash2 :size="14" />
            <span>Hapus Semua Key</span>
          </button>
        </div>

        <button
          @click="saveAllKeys"
          :disabled="loading"
          class="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-6 py-2.5 sm:py-3 rounded-xl font-bold text-xs sm:text-sm transition-all shadow-xs active:scale-95 cursor-pointer"
        >
          <Save v-if="!loading" :size="15" />
          <div v-else class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
          <span>{{ loading ? 'Menyimpan...' : 'Simpan Semua API Key' }}</span>
        </button>
      </div>

    </div>
  </div>
</template>
