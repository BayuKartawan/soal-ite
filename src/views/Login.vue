<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuth } from '../auth'
import { 
  ShieldCheck, 
  Zap, 
  BrainCircuit, 
  LayoutTemplate,
  Github,
  Globe
} from 'lucide-vue-next'

const router = useRouter()
const { login } = useAuth()

const handleStart = (): void => {
  login()
  router.push('/')
}

const appName = 'sopoqtes'
const appVersion = '1.0.0'
</script>

<template>
  <div class="fixed inset-0 z-100 flex items-center justify-center bg-slate-50 dark:bg-slate-950 overflow-y-auto font-sans py-8 lg:py-0">
  
    <!-- Animated SVG Background Pattern -->
    <div class="absolute inset-0 pointer-events-none">
      <svg class="absolute w-[200%] h-[200%] top-[-50%] left-[-50%] opacity-[0.05] dark:opacity-[0.08] text-slate-900 dark:text-indigo-400 animate-subtle-drift" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <defs>
          <pattern id="dots" x="0" y="0" width="10" height="10" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.5" fill="currentColor" />
          </pattern>
          <pattern id="grid-pattern" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" stroke-width="0.1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid-pattern)" />
        <rect width="100%" height="100%" fill="url(#dots)" />
      </svg>
    </div>

    <!-- Background Glow Decor -->
    <div class="fixed top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/10 dark:bg-indigo-600/5 opacity-50 rounded-full -z-10 animate-pulse-slow"></div>
    <div class="fixed bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-500/10 dark:bg-violet-600/5 opacity-50 rounded-full -z-10 animate-pulse-slow" style="animation-delay: 3s"></div>

    <main class="relative z-10 w-full max-w-6xl px-4 md:px-6 flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-6 lg:gap-12 my-auto">
      
      <!-- Info Section (Desktop) / Minimal Branding (Mobile) -->
      <div class="w-full lg:w-1/2 flex flex-col items-center lg:items-start text-center lg:text-left pt-4 lg:pt-0">
        <!-- Badge -->
        <div class="inline-flex lg:flex items-center space-x-2 px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] md:text-xs font-bold uppercase tracking-widest mb-3 lg:mb-8 border border-indigo-500/20">
          <span class="relative flex h-2 w-2">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
            <span class="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
          </span>
          <span class="hidden sm:inline">PROMO TERBATAS: AKSES GRATIS</span>
          <span class="sm:hidden">FREE ACCESS</span>
        </div>

        <h1 class="text-3xl md:text-5xl lg:text-6xl font-black text-slate-900 dark:text-white mb-2 lg:mb-6 tracking-tight leading-tight">
          {{ appName }}
        </h1>
      
        <p class="hidden lg:block text-slate-600 dark:text-slate-400 text-lg lg:text-xl max-w-xl leading-relaxed mb-8">
          Solusi cerdas pembuatan <span class="text-slate-900 dark:text-slate-200 font-semibold italic">kisi-kisi & soal</span> dengan integrasi 
          <span class="text-slate-900 dark:text-slate-200 font-semibold">AI Assistant</span> untuk koreksi jawaban otomatis dan pembuatan LJK instan.
        </p>

        <!-- Features Grid -->
        <div class="hidden lg:grid grid-cols-2 gap-6 w-full max-w-lg mb-0">
          <div class="flex items-center space-x-4 group p-2 rounded-xl transition-all">
            <div class="shrink-0 w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-indigo-500 shadow-xs">
              <LayoutTemplate class="w-6 h-6" />
            </div>
            <div class="text-left">
              <h4 class="font-bold text-slate-800 dark:text-slate-200">Kisi-kisi & Soal</h4>
              <p class="text-xs text-slate-500">Template standar & kustom.</p>
            </div>
          </div>
          <div class="flex items-center space-x-4 group p-2 rounded-xl transition-all">
            <div class="shrink-0 w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-violet-500 shadow-xs">
              <BrainCircuit class="w-6 h-6" />
            </div>
            <div class="text-left">
              <h4 class="font-bold text-slate-800 dark:text-slate-200">AI Correction</h4>
              <p class="text-xs text-slate-500">Koreksi otomatis AI.</p>
            </div>
          </div>
        </div>

        <!-- Creator Section (Desktop) -->
        <div class="hidden lg:flex items-center justify-between gap-4 p-4 mt-8 w-full max-w-lg rounded-2xl bg-white/70 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 backdrop-blur-xs shadow-xs">
          <div class="flex items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl bg-linear-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-lg font-bold shadow-xs shrink-0">
              BK
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h3 class="text-sm font-bold text-slate-900 dark:text-white">Bayu Kartawan</h3>
                <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20">Pembuat</span>
              </div>
              <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">SAYA AKAN LAWAN!!!</p>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <a 
              href="#" 
              class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700/60 text-slate-700 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-white transition-all text-xs font-semibold cursor-pointer"
            >
              <Github :size="14" />
              <span>GitHub</span>
            </a>
            <a 
              href="#" 
              class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700/60 text-slate-700 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-white transition-all text-xs font-semibold cursor-pointer"
            >
              <Globe :size="14" />
              <span>Website</span>
            </a>
          </div>
        </div>
      </div>

      <!-- Start Button Card -->
      <div class="w-full lg:w-auto flex justify-center py-2 lg:py-0">
        <div class="w-full max-w-90 md:max-w-100 p-6 lg:p-10 rounded-[2.5rem] shadow-sm relative overflow-hidden group bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80">
          <!-- Inner Glow -->
          <div class="absolute -top-24 -right-24 w-48 h-48 bg-indigo-500/20 rounded-full opacity-50 group-hover:bg-indigo-500/30 transition-colors duration-500"></div>
          
          <div class="text-center mb-8 relative z-10">
            <div class="w-16 h-16 bg-indigo-600 rounded-2xl mx-auto mb-6 flex items-center justify-center shadow-sm">
              <Zap class="text-white w-8 h-8 fill-current" />
            </div>
            <h3 class="text-2xl font-bold text-slate-900 dark:text-white mb-2">Siap Memulai?</h3>
            <p class="text-slate-500 dark:text-slate-400 text-sm px-2">Akses fitur premium secara gratis selama masa promosi.</p>
          </div>

          <button 
            @click="handleStart"
            class="w-full group/btn relative py-4 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-lg transition-all duration-300 shadow-sm hover:-translate-y-1 active:scale-95 flex items-center justify-center gap-3 overflow-hidden cursor-pointer"
          >
            <!-- Shimmer effect -->
            <div class="absolute inset-0 -translate-x-full group-hover/btn:animate-[shimmer_1.5s_infinite] bg-linear-to-r from-transparent via-white/20 to-transparent"></div>
            
            <span>Mulai Sekarang</span>
            <ShieldCheck class="w-5 h-5" />
          </button>

          <p class="mt-6 text-center text-[10px] text-slate-400 dark:text-slate-500 font-medium tracking-wide">
            TIDAK PERLU LOGIN &bull; SEKALI KLIK LANGSUNG KERJA
          </p>

          <div class="mt-8 pt-6 border-t border-slate-200/60 dark:border-slate-800/60 text-center">
            <p class="text-[10px] text-slate-400 uppercase tracking-widest font-semibold flex items-center justify-center gap-2">
              <span class="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
              Server Status: Online
            </p>
          </div>

          <!-- Mobile Creator info -->
          <div class="lg:hidden mt-6 pt-5 border-t border-slate-200/60 dark:border-slate-800/60 flex flex-col items-center text-center">
            <div class="flex items-center gap-2.5 mb-2">
              <div class="w-8 h-8 rounded-xl bg-linear-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-xs font-bold shadow-xs">
                BK
              </div>
              <div class="text-left">
                <div class="flex items-center gap-1.5">
                  <span class="text-xs font-bold text-slate-900 dark:text-white">Bayu Kartawan</span>
                  <span class="text-[9px] font-semibold px-1.5 py-0.2 rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20">Pembuat</span>
                </div>
                <p class="text-[10px] text-slate-500 dark:text-gray-400">SAYA AKAN LAWAN!!!</p>
              </div>
            </div>
            <div class="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <a href="#" class="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-white transition-colors">
                <Github :size="12" /> GitHub
              </a>
              <span>&bull;</span>
              <a href="#" class="inline-flex items-center gap-1 hover:text-indigo-600 dark:hover:text-white transition-colors">
                <Globe :size="12" /> Website
              </a>
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- Version Indicator (Mobile) -->
    <div class="fixed bottom-2 text-center w-full lg:hidden pointer-events-none opacity-50">
      <p class="text-[8px] text-slate-400 uppercase tracking-widest font-bold">{{ appName }} v{{ appVersion }}-PRO</p>
    </div>

  </div>
</template>

<style scoped>
@keyframes subtle-drift {
  0% { transform: translate(0, 0) rotate(0deg); }
  25% { transform: translate(2%, 1%) rotate(0.5deg); }
  50% { transform: translate(1%, 2%) rotate(0deg); }
  75% { transform: translate(-1%, 1%) rotate(-0.5deg); }
  100% { transform: translate(0, 0) rotate(0deg); }
}

@keyframes pulse-slow {
  0%, 100% { opacity: 0.3; transform: scale(1); }
  50% { opacity: 0.6; transform: scale(1.1); }
}

@keyframes shimmer {
  from { transform: translateX(-100%); }
  to { transform: translateX(100%); }
}

.animate-subtle-drift {
  animation: subtle-drift 30s ease-in-out infinite;
}

.animate-pulse-slow {
  animation: pulse-slow 10s ease-in-out infinite;
}

</style>
