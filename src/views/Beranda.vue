<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { FileText } from 'lucide-vue-next'
import ApiKeyModal from '../components/ApiKeyModal.vue'

const router = useRouter()
const appName = 'sopoqtes'
const showApiKeyModal = ref<boolean>(false)

const checkApiKey = (): boolean => {
  const key = localStorage.getItem('gemini_api_key')
  return !!(key && key.trim())
}

const navigateToBuatSoal = (): void => {
  if (!checkApiKey()) {
    showApiKeyModal.value = true
    return
  }
  router.push('/direktori/soal-ai')
}
</script>

<template>
  <div class="relative isolate flex-1 w-full flex flex-col items-center justify-center text-center px-4 py-6 max-w-xl mx-auto my-auto select-none">
    <!-- Gemini Ambient Blurred Glow Shapes (Soft Contrast Aura) -->
    <div class="absolute inset-0 -z-10 pointer-events-none flex items-center justify-center overflow-visible">
      <div class="relative w-80 h-72 sm:w-lg sm:h-80">
        <!-- Sky / Blue / Indigo Glow (Cool Accent) -->
        <div class="absolute -top-12 -left-12 w-72 h-72 sm:w-96 sm:h-96 bg-linear-to-tr from-sky-400/25 via-blue-500/20 to-indigo-600/15 dark:from-sky-500/15 dark:via-blue-600/15 dark:to-indigo-600/10 rounded-full blur-3xl"></div>
        <!-- Violet / Pink / Rose Glow (Warm Accent) -->
        <div class="absolute -bottom-10 -right-10 w-72 h-72 sm:w-96 sm:h-96 bg-linear-to-bl from-purple-500/25 via-pink-400/20 to-rose-300/15 dark:from-purple-600/15 dark:via-pink-500/15 dark:to-rose-400/10 rounded-full blur-3xl"></div>
        <!-- Center Diffused Light Aura -->
        <div class="absolute inset-6 bg-linear-to-r from-blue-300/15 via-indigo-300/15 to-purple-300/15 dark:from-blue-500/10 dark:via-indigo-500/10 dark:to-purple-500/10 rounded-full blur-2xl"></div>
      </div>
    </div>

    <!-- Content (Heading & Button) -->
    <div class="relative z-10 flex flex-col items-center">
      <!-- Welcome Heading (High-Contrast Dual Tone) -->
      <div class="space-y-1.5 mb-8">
        <h1 class="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight leading-tight">
          <span class="text-slate-900 dark:text-slate-50">Selamat Datang di </span>
          <span class="bg-linear-to-r from-indigo-600 via-purple-600 to-rose-500 dark:from-indigo-400 dark:via-purple-300 dark:to-pink-400 bg-clip-text text-transparent font-black">
            {{ appName }}
          </span>
        </h1>
        <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium tracking-wide">
          oleh bayu kartawan
        </p>
      </div>

      <!-- Action Button: Buat Soal (Distinct Solid Contrast) -->
      <div>
        <button
          @click="navigateToBuatSoal"
          class="group inline-flex items-center gap-2.5 px-8 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-bold text-sm sm:text-base shadow-lg shadow-indigo-600/25 hover:shadow-indigo-600/35 border border-indigo-500/50 hover:border-indigo-400 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 cursor-pointer"
        >
          <FileText :size="18" class="text-indigo-200 group-hover:scale-110 transition-transform duration-200" />
          <span>Buat Soal</span>
        </button>
      </div>
    </div>

    <!-- ApiKeyModal -->
    <ApiKeyModal :show="showApiKeyModal" @close="showApiKeyModal = false" />
  </div>
</template>
