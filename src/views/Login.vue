<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../auth'
import PatternLock from '../components/PatternLock.vue'

const router = useRouter()
const { login, showToast } = useAuth()
const error = ref('')
const patternLock = ref(null)

// Hardcoded pattern: 0-1-2-5-8 (Top row then right side)
const REQUIRED_PATTERN = [0, 1, 2, 5, 8]

const handleComplete = (pattern) => {
  if (JSON.stringify(pattern) === JSON.stringify(REQUIRED_PATTERN)) {
    // Pattern benar - otomatis masuk
    login()
    router.push('/')
  } else {
    // Pattern salah - otomatis reset dan tampilkan error
    error.value = 'Pola salah, silakan coba lagi.'
    showToast('Login gagal! Pola yang Anda masukkan salah.', 'error')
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

      <h1 class="text-3xl font-black text-slate-900 dark:text-white mb-2 tracking-tight">
        PISIKI 1.0
      </h1>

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
        <p class="text-red-500 font-medium flex items-center justify-center gap-2">
          <span>{{ error }}</span>
        </p>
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