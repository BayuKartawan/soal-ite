<script setup>
import { ref, onMounted } from 'vue'
import { Save, Key, ShieldCheck, Eye, EyeOff, Sun, Moon, Laptop, Palette } from 'lucide-vue-next'

const apiKey = ref('')
const showKey = ref(false)
const saved = ref(false)
const currentTheme = ref(localStorage.getItem('theme') || 'system')

onMounted(() => {
  apiKey.value = localStorage.getItem('gemini_api_key') || ''
})

const themes = [
  { id: 'light', name: 'Terang', icon: Sun },
  { id: 'dark', name: 'Gelap', icon: Moon },
  { id: 'system', name: 'Sistem', icon: Laptop }
]

const saveSettings = () => {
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

  saved.value = true
  setTimeout(() => (saved.value = false), 3000)
}
</script>

<template>
  <div class="max-w-2xl animate-in slide-in-from-bottom-4 duration-500">
    <div class="mb-8">
      <h1 class="text-3xl font-bold text-slate-900 dark:text-white mb-2">Pengaturan</h1>
      <p class="text-slate-500 dark:text-gray-400">Konfigurasi API Key dan preferensi aplikasi Anda.</p>
    </div>

    <div class="space-y-6">
      <!-- API Key Section -->
      <div class="glass p-6 md:p-8 rounded-3xl border border-slate-300 dark:border-white/10">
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
            API Key Anda disimpan secara lokal di browser. <a href="https://aistudio.google.com/app/apikey" target="_blank" class="text-indigo-600 dark:text-indigo-400 hover:underline">Dapatkan API Key disini</a>.
          </p>
        </div>
      </div>

      <!-- Theme Section -->
      <div class="glass p-6 md:p-8 rounded-3xl border border-slate-300 dark:border-white/10">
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

      <!-- Action Bar -->
      <div class="glass p-4 rounded-2xl border border-slate-300 dark:border-white/10 flex items-center justify-between sticky bottom-4 z-10 shadow-xl backdrop-blur-xl">
        <div class="flex items-center gap-2 text-green-600 dark:text-green-400" v-if="saved">
          <ShieldCheck :size="16" />
          <span class="text-sm font-medium">Pengaturan berhasil disimpan!</span>
        </div>
        <div v-else>
            <span class="text-sm text-slate-500 dark:text-gray-400 hidden sm:inline">Perubahan disimpan secara lokal.</span>
        </div>
        
        <button
          @click="saveSettings"
          class="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-3 rounded-xl font-bold transition-all shadow-lg shadow-indigo-600/20 active:scale-95"
        >
          <Save :size="18" />
          Simpan Perubahan
        </button>
      </div>
    </div>
  </div>
</template>
