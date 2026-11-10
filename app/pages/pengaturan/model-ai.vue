<script setup lang="ts">
definePageMeta({
  name: 'Model Gemini'
})

import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '~/composables/useAuth'
import { useNotification } from '~/composables/useNotification'
import { 
  Bot, Plus, Trash2, RotateCcw, ArrowUp, ArrowDown,
  Save, ShieldCheck, Check
} from 'lucide-vue-next'
import { 
  DEFAULT_GEMINI_MODELS,
  loadGeminiModels,
  saveGeminiModelsToD1,
  resetStoredGeminiModels,
  saveStoredGeminiModels,
  currentGeminiModels,
  type GeminiModelOption 
} from '~/composables/useCommonData'
import { d1Client } from '~/services/d1Client'

const router = useRouter()
const { notify } = useNotification()
const { user } = useAuth()

const isAdmin = computed<boolean>(() => {
  const role = user.value?.role?.toLowerCase()
  const uname = user.value?.username?.toLowerCase()
  return role === 'admin' || uname === 'admin'
})

const saveAsGlobal = ref<boolean>(true)
const geminiModels = ref<GeminiModelOption[]>([...DEFAULT_GEMINI_MODELS])
const newModelName = ref<string>('')
const newModelValue = ref<string>('')
const modelsSaved = ref<boolean>(false)
const modelsLoading = ref<boolean>(false)

const persistChanges = (): void => {
  saveStoredGeminiModels(geminiModels.value, isAdmin.value && saveAsGlobal.value)
}

const loadData = async (): Promise<void> => {
  modelsLoading.value = true
  try {
    const details = await d1Client.getSettingDetails<GeminiModelOption[]>('gemini_models')
    if (details && details.value && Array.isArray(details.value) && details.value.length > 0) {
      const validModels = details.value.filter(m => m && typeof m.value === 'string' && typeof m.label === 'string' && m.value.trim() !== '')
      if (validModels.length > 0) {
        saveAsGlobal.value = !!details.is_global && isAdmin.value
        geminiModels.value = validModels
        currentGeminiModels.value = validModels
        return
      }
    }

    const remoteModels = await loadGeminiModels()
    if (remoteModels && remoteModels.length > 0) {
      geminiModels.value = [...remoteModels]
    } else {
      geminiModels.value = [...DEFAULT_GEMINI_MODELS]
    }
  } catch {
    geminiModels.value = [...DEFAULT_GEMINI_MODELS]
  } finally {
    modelsLoading.value = false
  }
}

onMounted(() => {
  loadData()
})

const addCustomModel = (): void => {
  const name = newModelName.value.trim()
  const val = newModelValue.value.trim()
  if (!name || !val) {
    notify('Nama model dan Identifier tidak boleh kosong', 'warning')
    return
  }

  if (geminiModels.value.some(m => m.value.toLowerCase() === val.toLowerCase())) {
    notify(`Model dengan identifier "${val}" sudah ada dalam daftar`, 'warning')
    return
  }

  geminiModels.value.push({ label: name, value: val })
  newModelName.value = ''
  newModelValue.value = ''
  persistChanges()
  notify(`Model "${name}" berhasil ditambahkan!`, 'success')
}

const removeModel = (index: number): void => {
  if (geminiModels.value.length <= 1) {
    notify('Minimal harus ada 1 model Gemini dalam daftar', 'warning')
    return
  }
  const removed = geminiModels.value[index]
  geminiModels.value.splice(index, 1)
  persistChanges()
  notify(`Model "${removed.label}" dihapus`, 'info')
}

const moveModelUp = (index: number): void => {
  if (index <= 0) return
  const temp = geminiModels.value[index]
  geminiModels.value[index] = geminiModels.value[index - 1]
  geminiModels.value[index - 1] = temp
  persistChanges()
}

const moveModelDown = (index: number): void => {
  if (index >= geminiModels.value.length - 1) return
  const temp = geminiModels.value[index]
  geminiModels.value[index] = geminiModels.value[index + 1]
  geminiModels.value[index + 1] = temp
  persistChanges()
}

const saveModels = async (): Promise<void> => {
  const hasEmpty = geminiModels.value.some(m => !m.label.trim() || !m.value.trim())
  if (hasEmpty) {
    notify('Semua model harus memiliki Nama dan Identifier yang valid', 'warning')
    return
  }

  modelsLoading.value = true
  try {
    await saveGeminiModelsToD1(geminiModels.value, isAdmin.value && saveAsGlobal.value)
    modelsSaved.value = true
    notify(`Daftar model Gemini berhasil disimpan ke database Cloudflare D1 (${isAdmin.value && saveAsGlobal.value ? 'Global Sekolah' : 'Akun Pribadi'})!`, 'success')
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
  geminiModels.value = resetStoredGeminiModels(isAdmin.value && saveAsGlobal.value)
  notify('Daftar model dikembalikan ke pengaturan default', 'info')
}
</script>

<template>
  <div class="animate-in slide-in-from-bottom-4 duration-500 w-full max-w-5xl mx-auto space-y-6 sm:space-y-8 pb-28">
    <PageHeader
      title="Atur Model AI Gemini"
      description="Konfigurasi urutan prioritas model utama dan model cadangan otomatis saat kuota limit"
      :icon="Bot"
      icon-gradient="indigo"
      back-to="/pengaturan"
      back-label="Kembali ke Pengaturan"
    />

    <!-- Main Container -->
    <div class="p-4 sm:p-7 md:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xs shadow-xs space-y-6">
      
      <!-- Info Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-white/5">
        <div>
          <h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Daftar Model Aktif</h2>
          <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
            Model urutan <span class="font-bold text-slate-700 dark:text-slate-200">#1</span> adalah model utama yang selalu diprioritaskan.
          </p>
        </div>
        <span class="text-xs font-bold px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/40 shrink-0 self-start sm:self-auto">
          {{ geminiModels.length }} Model
        </span>
      </div>

      <!-- Model List (Responsive on Mobile & Desktop) -->
      <div class="space-y-3">
        <div
          v-for="(model, index) in geminiModels"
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
              v-model="model.label"
              type="text"
              placeholder="Nama Model"
              class="w-full sm:flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl py-2 px-3 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white outline-none focus:border-indigo-500"
              title="Nama tampilan model"
            />

            <input
              v-model="model.value"
              type="text"
              placeholder="Identifier API"
              class="w-full sm:flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl py-2 px-3 text-xs sm:text-sm font-mono text-slate-600 dark:text-gray-300 outline-none focus:border-indigo-500"
              title="Identifier resmi dari Google"
            />
          </div>

          <!-- Actions -->
          <div class="flex items-center justify-end gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/50 dark:border-white/5">
            <button
              type="button"
              @click="moveModelUp(index)"
              :disabled="index === 0"
              class="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
              title="Naikkan prioritas"
            >
              <ArrowUp :size="16" />
            </button>
            <button
              type="button"
              @click="moveModelDown(index)"
              :disabled="index === geminiModels.length - 1"
              class="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
              title="Turunkan prioritas"
            >
              <ArrowDown :size="16" />
            </button>
            <button
              type="button"
              @click="removeModel(index)"
              :disabled="geminiModels.length <= 1"
              class="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
              title="Hapus"
            >
              <Trash2 :size="16" />
            </button>
          </div>
        </div>
      </div>

      <!-- Add New Model Row (Responsive) -->
      <div class="pt-4 border-t border-slate-100 dark:border-white/5 space-y-2">
        <label class="block text-xs font-bold text-slate-700 dark:text-gray-300">
          Tambah Model Kustom
        </label>
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <input
            v-model="newModelName"
            type="text"
            placeholder="Nama Model (misal: Gemini 2.5 Flash)"
            class="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 px-3 text-xs sm:text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
          />
          <input
            v-model="newModelValue"
            type="text"
            placeholder="Identifier (gemini-...)"
            class="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl py-2.5 px-3 text-xs sm:text-sm font-mono text-slate-900 dark:text-white outline-none focus:border-indigo-500"
            @keydown.enter="addCustomModel"
          />
          <button
            type="button"
            @click="addCustomModel"
            class="px-5 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 shrink-0"
          >
            <Plus :size="15" />
            <span>Tambah</span>
          </button>
        </div>
      </div>

      <!-- Opsi Khusus Admin: Simpan Global -->
      <div v-if="isAdmin" class="flex items-center gap-2.5 p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/40 text-xs">
        <input type="checkbox" id="saveGlobalModels" v-model="saveAsGlobal" class="rounded text-indigo-600 cursor-pointer" />
        <label for="saveGlobalModels" class="text-indigo-900 dark:text-indigo-200 font-semibold cursor-pointer">
          Simpan sebagai konfigurasi global sekolah (diterapkan untuk semua guru)
        </label>
      </div>

      <!-- Footer Actions (Responsive) -->
      <div class="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-white/5">
        <button
          type="button"
          @click="resetModels"
          class="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer transition-colors py-2"
        >
          <RotateCcw :size="13" />
          <span>Reset ke Default</span>
        </button>

        <div class="flex items-center justify-end gap-3">
          <div v-if="modelsSaved" class="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 text-xs font-semibold animate-in fade-in">
            <ShieldCheck :size="15" />
            <span>Tersimpan!</span>
          </div>
          <button
            type="button"
            @click="saveModels"
            :disabled="modelsLoading"
            class="w-full sm:w-auto flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-6 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all shadow-xs active:scale-95 cursor-pointer"
          >
            <Save v-if="!modelsLoading" :size="15" />
            <div v-else class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            <span>{{ modelsLoading ? 'Menyimpan...' : 'Simpan Perubahan' }}</span>
          </button>
        </div>
      </div>

    </div>
  </div>
</template>
