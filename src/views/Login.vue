<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../auth'
import PatternLock from '../components/PatternLock.vue'
import { ShieldCheck, Lock, ChevronRight } from 'lucide-vue-next'

const router = useRouter()
const { login } = useAuth()
const error = ref('')
const patternLock = ref(null)

// Hardcoded pattern: 0-1-2-5-8 (Top row then right side)
const REQUIRED_PATTERN = [0, 1, 2, 5, 8]

const handleComplete = (pattern) => {
  if (JSON.stringify(pattern) === JSON.stringify(REQUIRED_PATTERN)) {
    login()
    router.push('/')
  } else {
    error.value = 'Pola salah, silakan coba lagi.'
    patternLock.value?.reset()
    setTimeout(() => {
      error.value = ''
    }, 3000)
  }
}

const appName = import.meta.env.VITE_APP_NAME || 'Pisiki'
</script>

<template>
  <div class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-50 dark:bg-slate-950 overflow-hidden">
    <!-- Background Decor -->
    <div class="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/10 dark:bg-indigo-500/5 blur-[120px] rounded-full -z-10 animate-pulse"></div>
    <div class="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-violet-500/10 dark:bg-violet-500/5 blur-[120px] rounded-full -z-10 animate-pulse" style="animation-delay: 2s"></div>

    <div class="w-full max-w-md px-6 py-12 flex flex-col items-center text-center">
      <!-- Logo/Icon -->
      <div class="w-20 h-20 bg-indigo-600 rounded-3xl flex items-center justify-center shadow-2xl shadow-indigo-500/40 mb-8 animate-bounce-subtle">
        <Lock :size="40" class="text-white" />
      </div>

      <h1 class="text-3xl font-black text-slate-900 dark:text-white mb-2 tracking-tight">
        Selamat Datang
      </h1>
      <p class="text-slate-500 dark:text-slate-400 mb-12 max-w-[280px]">
        Silakan gambar pola keamanan Anda untuk masuk ke <span class="text-indigo-600 font-bold">{{ appName }}</span>
      </p>

      <!-- Pattern Lock Component -->
      <PatternLock 
        ref="patternLock"
        @complete="handleComplete" 
      />

      <!-- Error Message -->
      <div 
        class="mt-8 min-h-[24px] transition-all duration-300 transform"
        :class="error ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'"
      >
        <p class="text-red-500 font-medium flex items-center gap-2">
          <span>{{ error }}</span>
        </p>
      </div>

      <div class="mt-auto pt-12 flex flex-col items-center gap-4 text-slate-400 dark:text-slate-600">
        <div class="flex items-center gap-2 text-sm">
          <ShieldCheck :size="16" />
          <span>Sistem Keamanan Terenkripsi</span>
        </div>
        <p class="text-xs">Petunjuk: Buat pola huruf 'L' terbalik (Atas & Kanan)</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
@keyframes bounce-subtle {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-10px); }
}
.animate-bounce-subtle {
  animation: bounce-subtle 3s ease-in-out infinite;
}
</style>
