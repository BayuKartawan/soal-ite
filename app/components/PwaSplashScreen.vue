<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'

const props = withDefaults(defineProps<{
  duration?: number
}>(), {
  duration: undefined
})

const runtimeConfig = useRuntimeConfig()
const appConfig = useAppConfig()

// Ambil durasi splash screen dari props, runtimeConfig, appConfig, atau fallback default 2000ms
const splashDuration = computed(() => {
  if (props.duration !== undefined && props.duration > 0) {
    return props.duration
  }
  const configDuration = Number(runtimeConfig.public?.pwaSplashDuration)
  if (!isNaN(configDuration) && configDuration > 0) {
    return configDuration
  }
  const appConfigDuration = Number((appConfig as any)?.pwa?.splashDuration)
  if (!isNaN(appConfigDuration) && appConfigDuration > 0) {
    return appConfigDuration
  }
  return 2000
})

const isVisible = ref<boolean>(false)
const isFading = ref<boolean>(false)
const isPwaMode = ref<boolean>(false)
const loadingProgress = ref<number>(0)

onMounted(() => {
  if (typeof window === 'undefined') return

  // Deteksi apakah sedang berjalan di mode PWA (Standalone, WebApp terpasang, atau param ?source=pwa / ?splash=1)
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches
  const isNavStandalone = (window.navigator as any).standalone === true
  const isAndroidApp = document.referrer.includes('android-app://')
  const urlParams = new URLSearchParams(window.location.search)
  const hasPwaParam = urlParams.get('source') === 'pwa' || 
                       urlParams.get('pwa') === '1' || 
                       urlParams.get('splash') === '1'

  const alreadyShown = sessionStorage.getItem('pwa_splash_shown') === 'true'

  // Tampilkan splash screen saat dalam mode PWA (atau saat dipanggil dengan parameter uji coba)
  if ((isStandalone || isNavStandalone || isAndroidApp || hasPwaParam) && !alreadyShown) {
    isPwaMode.value = true
    isVisible.value = true

    // Cek apakah ada parameter durasi khusus di URL (?duration=3000) untuk pengujian fleksibel
    const customParamDuration = urlParams.get('duration') ? Number(urlParams.get('duration')) : null
    const duration = Math.max(500, (customParamDuration && !isNaN(customParamDuration) && customParamDuration > 0)
      ? customParamDuration
      : splashDuration.value
    )

    // Animasikan progress bar secara dinamis dan responsif sesuai durasi splash screen
    const stepInterval = 40 // ms
    const totalSteps = Math.max(1, Math.floor((duration * 0.85) / stepInterval))
    const increment = 90 / totalSteps

    const progressInterval = setInterval(() => {
      if (loadingProgress.value < 90) {
        loadingProgress.value = Math.min(90, Math.round(loadingProgress.value + increment))
      }
    }, stepInterval)

    // Tutup splash screen setelah durasi tercapai
    setTimeout(() => {
      clearInterval(progressInterval)
      loadingProgress.value = 100

      setTimeout(() => {
        isFading.value = true
        sessionStorage.setItem('pwa_splash_shown', 'true')

        setTimeout(() => {
          isVisible.value = false
        }, 500)
      }, 150)
    }, duration)
  }
})
</script>

<template>
  <div
    v-if="isVisible"
    class="fixed inset-0 z-99999 flex flex-col items-center justify-between p-6 sm:p-8 bg-[#030712] text-white select-none overflow-hidden transition-all duration-500 ease-out"
    :class="[
      isFading ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
    ]"
  >
    <!-- Ambient Radial Glow Backdrop -->
    <div class="absolute top-[-15%] left-1/2 -translate-x-1/2 w-125 h-125 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none"></div>
    <div class="absolute bottom-[-15%] left-1/2 -translate-x-1/2 w-100 h-100 bg-violet-600/15 rounded-full blur-3xl pointer-events-none"></div>

    <!-- Top Spacer for balanced layout -->
    <div class="w-full h-8"></div>

    <!-- Center Content -->
    <div class="flex flex-col items-center text-center max-w-sm px-4 z-10">
      <!-- Logo Container with Glowing Ring -->
      <div class="relative mb-6">
        <div class="absolute -inset-2 bg-linear-to-r from-indigo-500 to-violet-600 rounded-3xl blur-xl opacity-50 animate-pulse"></div>
        <div class="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl p-3 bg-slate-900/90 border border-white/10 shadow-2xl backdrop-blur-md flex items-center justify-center">
          <img
            src="/pwa-192x192.png"
            alt="Logo SopoqTes"
            class="w-full h-full object-contain filter drop-shadow-md"
          />
        </div>
      </div>

      <!-- App Name -->
      <h1 class="text-2xl sm:text-3xl font-black tracking-wider text-transparent bg-clip-text bg-linear-to-r from-white via-indigo-100 to-indigo-300">
        SopoqTes
      </h1>

      <!-- Subtitle -->
      <p class="text-xs sm:text-sm text-slate-400 font-medium mt-1.5 tracking-wide">
        Platform Pembuat Soal AI & Asesmen Mandiri
      </p>

      <!-- Loading Progress Bar -->
      <div class="w-48 sm:w-56 mt-8 space-y-2">
        <div class="h-1.5 w-full bg-slate-800/80 rounded-full overflow-hidden border border-white/5">
          <div
            class="h-full bg-linear-to-r from-indigo-500 via-indigo-400 to-violet-500 rounded-full transition-all duration-300 ease-out"
            :style="{ width: `${loadingProgress}%` }"
          ></div>
        </div>
        <div class="flex items-center justify-between text-[11px] text-slate-500">
          <span>Memuat aplikasi...</span>
          <span class="font-mono">{{ loadingProgress }}%</span>
        </div>
      </div>
    </div>

    <!-- Bottom Footer -->
    <div class="text-center pb-2 z-10">
      <p class="text-[11px] text-slate-500 tracking-wide flex items-center justify-center gap-1">
        <span>dibuat dengan</span>
        <span class="text-rose-500 animate-pulse">❤️</span>
        <span>oleh bayu kartawan</span>
      </p>
    </div>
  </div>
</template>

