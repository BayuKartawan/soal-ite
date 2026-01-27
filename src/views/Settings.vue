<script setup>
import { ref, onMounted } from 'vue'
import { Save, Key, ShieldCheck, Eye, EyeOff } from 'lucide-vue-next'

const apiKey = ref('')
const showKey = ref(false)
const saved = ref(false)

onMounted(() => {
  apiKey.value = localStorage.getItem('gemini_api_key') || ''
})

const saveSettings = () => {
  localStorage.setItem('gemini_api_key', apiKey.value)
  saved.value = true
  setTimeout(() => (saved.value = false), 3000)
}
</script>

<template>
  <div class="max-w-2xl animate-in slide-in-from-bottom-4 duration-500">
    <div class="mb-8">
      <h1 class="text-3xl font-bold text-white mb-2">Pengaturan</h1>
      <p class="text-gray-400">Konfigurasi API Key dan preferensi aplikasi Anda.</p>
    </div>

    <div class="glass p-8 rounded-3xl border border-white/10 space-y-8">
      <div class="space-y-4">
        <label class="flex items-center gap-2 text-sm font-bold text-gray-300 uppercase tracking-wider">
          <Key :size="16" />
          Gemini API Key
        </label>
        <div class="relative">
          <input
            :type="showKey ? 'text' : 'password'"
            v-model="apiKey"
            placeholder="Tempelkan API key Anda di sini..."
            class="w-full bg-slate-900/50 border border-white/10 rounded-2xl py-4 px-6 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
          />
          <button 
            @click="showKey = !showKey"
            class="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white transition-colors"
          >
            <Eye v-if="!showKey" :size="20" />
            <EyeOff v-else :size="20" />
          </button>
        </div>
        <p class="text-xs text-gray-500">
          API Key Anda disimpan secara lokal di browser. <a href="https://aistudio.google.com/app/apikey" target="_blank" class="text-indigo-400 hover:underline">Dapatkan API Key disini</a>.
        </p>
      </div>

      <div class="flex items-center justify-between pt-4 border-t border-white/5">
        <div class="flex items-center gap-2 text-green-400" v-if="saved">
          <ShieldCheck :size="16" />
          <span class="text-sm font-medium">Pengaturan disimpan!</span>
        </div>
        <div v-else></div>
        
        <button
          @click="saveSettings"
          class="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-3 rounded-xl font-bold transition-all shadow-lg shadow-indigo-600/20 active:scale-95"
        >
          <Save :size="18" />
          Simpan
        </button>
      </div>
    </div>
  </div>
</template>
