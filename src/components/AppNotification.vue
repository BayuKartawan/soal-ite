<script setup lang="ts">
import { computed } from 'vue'
import {
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  Info,
  X
} from 'lucide-vue-next'
import { useNotification } from '../composables/useNotification'

const { isVisible, message, type, dismiss } = useNotification()

const iconComponent = computed(() => {
  switch (type.value) {
    case 'success':
      return CheckCircle
    case 'error':
      return AlertCircle
    case 'warning':
      return AlertTriangle
    case 'info':
    default:
      return Info
  }
})

const badgeClass = computed(() => {
  switch (type.value) {
    case 'success':
      return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
    case 'error':
      return 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
    case 'warning':
      return 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
    case 'info':
    default:
      return 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
  }
})

const accentBorder = computed(() => {
  switch (type.value) {
    case 'success':
      return 'border-emerald-500/20 dark:border-emerald-500/30'
    case 'error':
      return 'border-rose-500/20 dark:border-rose-500/30'
    case 'warning':
      return 'border-amber-500/20 dark:border-amber-500/30'
    case 'info':
    default:
      return 'border-indigo-500/20 dark:border-indigo-500/30'
  }
})
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed top-5 left-1/2 -translate-x-1/2 z-300 pointer-events-none w-full max-w-sm sm:max-w-md px-4 flex justify-center"
      aria-live="polite"
    >
      <Transition
        enter-active-class="transition-all duration-300 cubic-bezier(0.16, 1, 0.3, 1)"
        enter-from-class="-translate-y-5 opacity-0 scale-95"
        enter-to-class="translate-y-0 opacity-100 scale-100"
        leave-active-class="transition-all duration-200 ease-in"
        leave-from-class="translate-y-0 opacity-100 scale-100"
        leave-to-class="-translate-y-3 opacity-0 scale-95"
      >
        <div
          v-if="isVisible"
          class="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border shadow-lg shadow-slate-900/5 dark:shadow-black/40 text-slate-800 dark:text-slate-100 select-none w-full sm:w-auto min-w-70"
          :class="accentBorder"
        >
          <!-- Status Icon Badge -->
          <div class="p-1.5 rounded-xl shrink-0 flex items-center justify-center" :class="badgeClass">
            <component :is="iconComponent" :size="18" class="stroke-[2.2]" />
          </div>

          <!-- Notification Message Text -->
          <p class="text-xs sm:text-sm font-semibold leading-snug flex-1 wrap-break-word">
            {{ message }}
          </p>

          <!-- Dismiss Button -->
          <button
            type="button"
            @click="dismiss"
            class="p-1 -mr-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
            title="Tutup nontifikasi"
            aria-label="Tutup"
          >
            <X :size="15" />
          </button>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
