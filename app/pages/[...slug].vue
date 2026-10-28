<script setup lang="ts">
definePageMeta({
  name: 'NotFound',
  hideMobileNav: true
})

import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { Home, ArrowLeft } from 'lucide-vue-next'
import { useAuth } from '~/composables/useAuth'

const router = useRouter()
const route = useRoute()
const { isAuthenticated } = useAuth()

const currentPath = computed(() => route.path)
const homePath = computed(() => (isAuthenticated.value ? '/' : '/login'))
const homeLabel = computed(() => (isAuthenticated.value ? 'Beranda' : 'Login'))

const goBack = (): void => {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.push(homePath.value)
  }
}

const goHome = (): void => {
  router.push(homePath.value)
}
</script>

<template>
  <div class="flex-1 w-full flex flex-col items-center justify-center text-center px-4 py-8 sm:py-12 max-w-sm sm:max-w-md mx-auto my-auto select-none">
    <!-- Minimalist Typographic 404 -->
    <div class="relative">
      <span class="text-7xl sm:text-8xl font-black tracking-tight bg-linear-to-b from-indigo-500/80 to-indigo-800/20 dark:from-indigo-400/80 dark:to-slate-800 bg-clip-text text-transparent select-none leading-none">
        404
      </span>
    </div>

    <!-- Title & Description -->
    <div class="mt-3 mb-6 space-y-1.5 w-full">
      <h1 class="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
        Halaman Tidak Ditemukan
      </h1>
      <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
        Halaman yang Anda tuju tidak tersedia atau alamat salah.
      </p>

      <!-- URL Path Chip -->
      <div v-if="currentPath" class="pt-1.5">
        <span class="inline-block px-2.5 py-1 text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-900/80 rounded-lg border border-slate-200 dark:border-slate-800 max-w-65 sm:max-w-xs truncate align-middle">
          {{ currentPath }}
        </span>
      </div>
    </div>

    <!-- Responsive Action Buttons (Stacked on mobile, side-by-side on desktop) -->
    <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 w-full sm:w-auto">
      <button
        type="button"
        @click="goBack"
        class="btn btn-md btn-secondary w-full sm:w-auto justify-center cursor-pointer"
      >
        <ArrowLeft :size="16" />
        <span>Kembali</span>
      </button>

      <button
        type="button"
        @click="goHome"
        class="btn btn-md btn-primary w-full sm:w-auto justify-center cursor-pointer"
      >
        <Home :size="16" />
        <span>Ke {{ homeLabel }}</span>
      </button>
    </div>
  </div>
</template>
