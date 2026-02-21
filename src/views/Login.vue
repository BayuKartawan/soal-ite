<script setup>
import { useRouter } from 'vue-router'
import { useAuth } from '../auth'
import { 
  ShieldCheck, 
  Zap, 
  FileText, 
  BrainCircuit, 
  LayoutTemplate,
  CheckCircle2
} from 'lucide-vue-next'

const router = useRouter()
const { login } = useAuth()

const handleStart = () => {
  login()
  router.push('/')
}

const appName = import.meta.env.VITE_APP_NAME || 'Pisiki'
const appVersion = import.meta.env.VITE_APP_VERSION || '1.0'
</script>

<template>
  <div class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-50 dark:bg-slate-950 overflow-hidden font-sans">
    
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
    <div class="fixed top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/10 dark:bg-indigo-600/5 blur-[130px] rounded-full -z-10 animate-pulse-slow"></div>
    <div class="fixed bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-500/10 dark:bg-violet-600/5 blur-[130px] rounded-full -z-10 animate-pulse-slow" style="animation-delay: 3s"></div>

    <main class="relative z-10 w-full max-w-6xl px-4 md:px-6 flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-4 lg:gap-12">
      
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
          {{ appName }} <span class="text-indigo-600 dark:text-indigo-400">{{ appVersion }}</span>
        </h1>
        
        <p class="hidden lg:block text-slate-600 dark:text-slate-400 text-lg lg:text-xl max-w-xl leading-relaxed mb-8">
          Solusi cerdas pembuatan <span class="text-slate-900 dark:text-slate-200 font-semibold italic">kisi-kisi & soal</span> dengan integrasi 
          <span class="text-slate-900 dark:text-slate-200 font-semibold">AI Assistant</span> untuk koreksi jawaban otomatis dan pembuatan LJK instan.
        </p>

        <!-- Features Grid -->
        <div class="hidden lg:grid grid-cols-2 gap-6 w-full max-w-lg mb-0">
          <div class="flex items-center space-x-4 group p-2 rounded-xl transition-all">
            <div class="flex-shrink-0 w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-indigo-500 shadow-sm">
              <LayoutTemplate class="w-6 h-6" />
            </div>
            <div class="text-left">
              <h4 class="font-bold text-slate-800 dark:text-slate-200">Kisi-kisi & Soal</h4>
              <p class="text-xs text-slate-500">Template standar & kustom.</p>
            </div>
          </div>
          <div class="flex items-center space-x-4 group p-2 rounded-xl transition-all">
            <div class="flex-shrink-0 w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-violet-500 shadow-sm">
              <BrainCircuit class="w-6 h-6" />
            </div>
            <div class="text-left">
              <h4 class="font-bold text-slate-800 dark:text-slate-200">AI Correction</h4>
              <p class="text-xs text-slate-500">Koreksi otomatis AI.</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Start Button Card -->
      <div class="w-full lg:w-auto flex justify-center py-2 lg:py-0">
        <div class="w-full max-w-[360px] md:max-w-[400px] p-6 lg:p-10 rounded-[2.5rem] glass shadow-2xl relative overflow-hidden group">
          <!-- Inner Glow -->
          <div class="absolute -top-24 -right-24 w-48 h-48 bg-indigo-500/20 rounded-full blur-3xl group-hover:bg-indigo-500/30 transition-colors duration-500"></div>
          
          <div class="text-center mb-8 relative z-10">
            <div class="w-16 h-16 bg-indigo-600 rounded-2xl mx-auto mb-6 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <Zap class="text-white w-8 h-8 fill-current" />
            </div>
            <h3 class="text-2xl font-bold text-slate-900 dark:text-white mb-2">Siap Memulai?</h3>
            <p class="text-slate-500 dark:text-slate-400 text-sm px-2">Akses fitur premium secara gratis selama masa promosi.</p>
          </div>

          <button 
            @click="handleStart"
            class="w-full group/btn relative py-4 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-lg transition-all duration-300 shadow-xl shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:-translate-y-1 active:scale-95 flex items-center justify-center gap-3 overflow-hidden"
          >
            <!-- Shimmer effect -->
            <div class="absolute inset-0 translate-x-[-100%] group-hover/btn:animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>
            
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
        </div>
      </div>
    </main>

    <!-- Version Indicator (Mobile) -->
    <div class="fixed bottom-4 text-center w-full lg:hidden pointer-events-none opacity-50">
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

.glass {
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.3);
}

.dark .glass {
  background: rgba(15, 23, 42, 0.7);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.05);
}
</style>
