<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../auth'
import { 
  Save, Key, ShieldCheck, Eye, EyeOff,
  ExternalLink, Settings, LogOut 
} from 'lucide-vue-next'

const apiKey = ref<string>('')
const showKey = ref<boolean>(false)
const saved = ref<boolean>(false)
const loading = ref<boolean>(false)

onMounted(() => {
  apiKey.value = localStorage.getItem('gemini_api_key') || ''
})

const saveApiKey = async (): Promise<void> => {
  if (!apiKey.value) return
  
  loading.value = true
  localStorage.setItem('gemini_api_key', apiKey.value)
  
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
  }, 2000)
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
      description="Konfigurasi API Key Google Gemini dan pengelolaan sesi akun"
      :icon="Settings"
      icon-gradient="slate"
      back-to="/"
      back-label="Kembali ke Beranda"
      class="mb-8"
    />

    <!-- Grid Layout -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <!-- API Key Section -->
      <div class="p-6 md:p-8 rounded-3xl border border-slate-300 dark:border-white/10 bg-white/50 dark:bg-slate-900/50 backdrop-blur-xs">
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
              class="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600 dark:hover:text-white transition-colors cursor-pointer"
            >
              <Eye v-if="!showKey" :size="20" />
              <EyeOff v-else :size="20" />
            </button>
          </div>
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p class="text-xs text-slate-500 dark:text-gray-500">
              API Key Anda disimpan secara lokal di browser. <a href="https://aistudio.google.com/app/apikey" target="_blank" class="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1">Dapatkan API Key disini <ExternalLink :size="12" /></a>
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

      <!-- Sesi Akun / Logout Section -->
      <div class="p-6 md:p-8 rounded-3xl border border-red-200 dark:border-red-500/20 bg-red-50/20 dark:bg-red-500/5">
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
