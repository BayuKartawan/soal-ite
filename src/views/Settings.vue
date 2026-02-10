<script setup>
import { ref, onMounted } from 'vue'
import { 
  Save, Key, ShieldCheck, Eye, EyeOff, Sun, Moon, 
  Laptop, Palette, Info, User, Github, Globe, ExternalLink 
} from 'lucide-vue-next'

const appName = import.meta.env.VITE_APP_NAME || 'Pisiki'
const appVersion = import.meta.env.VITE_APP_VERSION || '1.0'

const apiKey = ref('')
const showKey = ref(false)
const saved = ref(false)
const loading = ref(false)
const currentTheme = ref(localStorage.getItem('theme') || 'system')

onMounted(() => {
  apiKey.value = localStorage.getItem('gemini_api_key') || ''
})

const themes = [
  { id: 'light', name: 'Terang', icon: Sun },
  { id: 'dark', name: 'Gelap', icon: Moon },
  { id: 'system', name: 'Sistem', icon: Laptop }
]

const saveSettings = async () => {
  loading.value = true
  localStorage.setItem('gemini_api_key', apiKey.value)
  localStorage.setItem('theme', currentTheme.value)
  
  // Trigger theme change globally
  const root = document.documentElement
  let effectiveTheme = currentTheme.value
  if (currentTheme.value === 'system') {
    effectiveTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  
  if (effectiveTheme === 'dark') {
    root.classList.add('dark')
  } else {
    root.classList.remove('dark')
  }

  // Post API Key to Cloud (Google Sheets via Apps Script)
  const scriptUrl = import.meta.env.VITE_APPS_SCRIPT_URL
  if (scriptUrl) {
    try {
      await fetch(scriptUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ apiKey: apiKey.value })
      })
    } catch (error) {
      console.error('Error posting API Key to cloud:', error)
    }
  }

  saved.value = true
  loading.value = false
  setTimeout(() => {
    saved.value = false
    window.location.reload()
  }, 1000)
}
</script>

<template>
  <div class="animate-in slide-in-from-bottom-4 duration-500">
    <div class="mb-8">
      <h1 class="text-3xl font-bold text-slate-900 dark:text-white mb-2">Pengaturan</h1>
      <p class="text-slate-500 dark:text-gray-400">Konfigurasi API Key, preferensi aplikasi, dan informasi sistem.</p>
    </div>

    <!-- Masonry-like Grid Layout -->
    <div class="columns-1 lg:columns-2 gap-6 space-y-6">
      <!-- API Key Section -->
      <div class="break-inside-avoid glass p-6 md:p-8 rounded-3xl border border-slate-300 dark:border-white/10 mb-6">
        <div class="mb-6 flex items-center gap-3 border-b border-slate-300 dark:border-white/10 pb-4">
          <div class="p-2 bg-indigo-500/10 rounded-lg">
            <Key class="text-indigo-600 dark:text-indigo-400" :size="24" />
          </div>
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">API Configuration</h2>
            <p class="text-sm text-slate-500 dark:text-gray-400">Manage your external service connections</p>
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
              class="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600 dark:hover:text-white transition-colors"
            >
              <Eye v-if="!showKey" :size="20" />
              <EyeOff v-else :size="20" />
            </button>
          </div>
          <p class="text-xs text-slate-500 dark:text-gray-500">
            API Key Anda disimpan secara lokal di browser. <a href="https://aistudio.google.com/app/apikey" target="_blank" class="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1">Dapatkan API Key disini <ExternalLink :size="12" /></a>
          </p>
        </div>
      </div>

      <!-- Theme Section -->
      <div class="break-inside-avoid glass p-6 md:p-8 rounded-3xl border border-slate-300 dark:border-white/10 mb-6">
        <div class="mb-6 flex items-center gap-3 border-b border-slate-300 dark:border-white/10 pb-4">
          <div class="p-2 bg-purple-500/10 rounded-lg">
            <Palette class="text-purple-600 dark:text-purple-400" :size="24" />
          </div>
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">Tampilan Aplikasi</h2>
            <p class="text-sm text-slate-500 dark:text-gray-400">Sesuaikan tema sesuai preferensi Anda</p>
          </div>
        </div>

        <div class="space-y-4">
          <label class="block text-sm font-bold text-slate-700 dark:text-gray-300">
            Pilih Tema
          </label>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button 
              v-for="t in themes" 
              :key="t.id"
              @click="currentTheme = t.id"
              class="flex items-center gap-3 px-4 py-3 rounded-2xl border transition-all"
              :class="currentTheme === t.id 
                ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/20' 
                : 'bg-slate-200 dark:bg-white/5 border-slate-300 dark:border-white/10 text-slate-600 dark:text-gray-400 hover:border-indigo-400'"
            >
              <component :is="t.icon" :size="18" />
              <span class="font-bold text-sm">{{ t.name }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- About App Section -->
      <div class="break-inside-avoid glass p-6 md:p-8 rounded-3xl border border-slate-300 dark:border-white/10 mb-6">
        <div class="mb-6 flex items-center gap-3 border-b border-slate-300 dark:border-white/10 pb-4">
          <div class="p-2 bg-blue-500/10 rounded-lg">
            <Info class="text-blue-600 dark:text-blue-400" :size="24" />
          </div>
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">Tentang Aplikasi</h2>
            <p class="text-sm text-slate-500 dark:text-gray-400">Informasi detail mengenai sistem</p>
          </div>
        </div>

        <div class="space-y-4">
          <div class="flex items-center justify-between py-2 border-b border-slate-100 dark:border-white/5">
            <span class="text-sm text-slate-500 dark:text-gray-400">Nama Aplikasi</span>
            <span class="text-sm font-bold text-slate-900 dark:text-white">{{ appName }}</span>
          </div>
          <div class="flex items-center justify-between py-2 border-b border-slate-100 dark:border-white/5">
            <span class="text-sm text-slate-500 dark:text-gray-400">Versi</span>
            <span class="text-sm font-bold text-indigo-600 dark:text-indigo-400">v{{ appVersion }}</span>
          </div>
          <div class="flex flex-col gap-1">
            <span class="text-sm text-slate-500 dark:text-gray-400 font-bold mb-1">Deskripsi</span>
            <p class="text-sm text-slate-700 dark:text-gray-300 leading-relaxed">
              {{ appName }} adalah platform cerdas yang memanfaatkan kecerdasan buatan untuk membantu guru dan pengajar dalam membuat kisi-kisi dan butir soal ujian secara otomatis dan efisien.
            </p>
          </div>
        </div>
      </div>

      <!-- Creator Section -->
      <div class="break-inside-avoid glass p-6 md:p-8 rounded-3xl border border-slate-300 dark:border-white/10 mb-6">
        <div class="mb-6 flex items-center gap-3 border-b border-slate-300 dark:border-white/10 pb-4">
          <div class="p-2 bg-emerald-500/10 rounded-lg">
            <User class="text-emerald-600 dark:text-emerald-400" :size="24" />
          </div>
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white">Pembuat</h2>
            <p class="text-sm text-slate-500 dark:text-gray-400">Informasi pengembang aplikasi</p>
          </div>
        </div>

        <div class="flex items-center gap-4 mb-6">
          <div class="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg">
            BK
          </div>
          <div>
            <h3 class="text-lg font-bold text-slate-900 dark:text-white">Bayu Kartawan</h3>
            <p class="text-sm text-slate-500 dark:text-gray-400">Fullstack Web Developer</p>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <a href="#" class="flex items-center gap-2 p-3 rounded-xl bg-slate-200 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-slate-700 dark:text-gray-300 hover:border-indigo-500 transition-all text-sm font-medium">
            <Github :size="16" />
            GitHub
          </a>
          <a href="#" class="flex items-center gap-2 p-3 rounded-xl bg-slate-200 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-slate-700 dark:text-gray-300 hover:border-indigo-500 transition-all text-sm font-medium">
            <Globe :size="16" />
            Website
          </a>
        </div>
      </div>
    </div>

    <!-- Padding for Action Bar -->
    <div class="h-20 sm:h-24"></div>

    <!-- Action Bar -->
    <div class="max-w-4xl mx-auto fixed bottom-6 left-6 right-6 lg:left-80 z-20">
      <div class="glass p-4 rounded-2xl border border-slate-300 dark:border-white/10 flex items-center justify-between shadow-2xl backdrop-blur-xl">
        <div class="flex items-center gap-2 text-green-600 dark:text-green-400 px-4" v-if="saved">
          <ShieldCheck :size="16" />
          <span class="text-sm font-medium">Pengaturan berhasil disimpan!</span>
        </div>
        <div v-else class="px-4">
            <span class="text-sm text-slate-500 dark:text-gray-400 hidden sm:inline">Perubahan disimpan secara lokal.</span>
        </div>
        
        <button
          @click="saveSettings"
          :disabled="loading"
          class="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white px-8 py-3 rounded-xl font-bold transition-all shadow-lg shadow-indigo-600/20 active:scale-95 whitespace-nowrap"
        >
          <Save v-if="!loading" :size="18" />
          <div v-else class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
          {{ loading ? 'Menyimpan...' : 'Simpan Perubahan' }}
        </button>
      </div>
    </div>
  </div>
</template>
