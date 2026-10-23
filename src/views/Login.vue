<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuth } from '../auth'
import { Zap, ArrowRight, ArrowLeft, ShieldCheck } from 'lucide-vue-next'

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
  <div class="fixed inset-0 z-100 flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-8 overflow-y-auto select-none">
    <!-- Subtle Background Glow -->
    <div class="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
      <div class="w-72 h-72 sm:w-96 sm:h-96 bg-indigo-500/10 dark:bg-indigo-600/10 rounded-full blur-3xl"></div>
    </div>

    <!-- Minimalist Login Card -->
    <div class="relative z-10 w-full max-w-sm sm:max-w-md p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl shadow-slate-200/40 dark:shadow-none text-center">
      
      <!-- Back to Landing Page -->
      <div class="flex items-center justify-start mb-6">
        <button
          type="button"
          @click="router.push('/')"
          class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 transition-colors cursor-pointer"
        >
          <ArrowLeft :size="14" />
          <span>Kembali ke Beranda</span>
        </button>
      </div>

      <!-- App Emblem / Icon -->
      <div class="w-14 h-14 sm:w-16 sm:h-16 mx-auto mb-4 rounded-2xl bg-indigo-600 dark:bg-indigo-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25">
        <Zap :size="28" class="fill-current text-white" />
      </div>

      <!-- Heading -->
      <h1 class="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
        Masuk ke <span class="bg-linear-to-r from-indigo-600 to-purple-600 dark:from-indigo-400 dark:to-purple-300 bg-clip-text text-transparent">{{ appName }}</span>
      </h1>
      <p class="mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
        Akses instan platform pembuatan soal, kisi-kisi standar, dan lembar jawaban.
      </p>

      <!-- Action Button -->
      <div class="mt-6 sm:mt-8 space-y-3">
        <button
          type="button"
          @click="handleStart"
          class="btn btn-lg btn-primary w-full py-3.5 text-sm sm:text-base font-bold shadow-md shadow-indigo-600/20 active:scale-98 transition-all cursor-pointer"
        >
          <span>Mulai Sekarang</span>
          <ArrowRight :size="18" />
        </button>

        <div class="flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
          <ShieldCheck :size="14" class="text-emerald-500" />
          <span>Akses instan &bull; Gratis selama masa promosi</span>
        </div>
      </div>

      <!-- Minimal Creator & Version Footer -->
      <div class="mt-8 pt-5 border-t border-slate-100 dark:border-slate-800/80 text-center">
        <p class="text-[11px] text-slate-400 dark:text-slate-500">
          Dikembangkan oleh <span class="font-semibold text-slate-600 dark:text-slate-300">Bayu Kartawan</span> &bull; v{{ appVersion }}
        </p>
      </div>

    </div>
  </div>
</template>
