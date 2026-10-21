<script setup lang="ts">
import { computed, type Component } from 'vue'
import { ChevronLeft } from 'lucide-vue-next'
import { useRoute, useRouter } from 'vue-router'
import type { BreadcrumbItem } from './Breadcrumb.vue'

interface Props {
  title: string
  subtitle?: string
  description?: string
  icon?: Component | null
  iconGradient?: string
  backTo?: string
  backLabel?: string
  showBackButton?: boolean
  badge?: string
  badgeColor?: string
  breadcrumbs?: BreadcrumbItem[]
}

const props = withDefaults(defineProps<Props>(), {
  subtitle: '',
  description: '',
  icon: null,
  iconGradient: 'indigo',
  backTo: '',
  backLabel: 'Kembali',
  showBackButton: undefined,
  badge: '',
  badgeColor: 'indigo',
  breadcrumbs: () => []
})

const route = useRoute()
const router = useRouter()

const shouldShowBackButton = computed<boolean>(() => {
  if (props.showBackButton !== undefined) return props.showBackButton
  return !!props.backTo
})

const hasBreadcrumbs = computed<boolean>(() => {
  if (props.breadcrumbs && props.breadcrumbs.length > 0) return true
  if (route && route.meta && Array.isArray(route.meta.breadcrumbs) && route.meta.breadcrumbs.length > 0) return true
  return false
})

const finalSubtitle = computed<string>(() => props.subtitle || props.description)

const gradientClass = computed<string>(() => {
  const map: Record<string, string> = {
    indigo: 'bg-indigo-600 text-white shadow-xs',
    violet: 'bg-indigo-600 text-white shadow-xs',
    purple: 'bg-indigo-600 text-white shadow-xs',
    emerald: 'bg-emerald-600 text-white shadow-xs',
    amber: 'bg-amber-600 text-white shadow-xs',
    cyan: 'bg-indigo-600 text-white shadow-xs',
    slate: 'bg-slate-700 text-white shadow-xs',
  }
  if (map[props.iconGradient]) {
    return map[props.iconGradient]
  }
  if (props.iconGradient.includes('from-')) {
    return `bg-linear-to-br ${props.iconGradient} shadow-xs`
  }
  return map.indigo
})

const badgeClass = computed<string>(() => {
  const map: Record<string, string> = {
    indigo: 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-200/80 dark:border-indigo-500/30',
    violet: 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-200/80 dark:border-indigo-500/30',
    emerald: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-500/30',
    amber: 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200/80 dark:border-amber-500/30',
    slate: 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-gray-300 border-slate-200 dark:border-white/10',
  }
  return map[props.badgeColor] || map.indigo
})

const handleBack = (): void => {
  if (window.history.state && window.history.state.back) {
    router.back()
  } else if (props.backTo) {
    router.push(props.backTo)
  } else {
    router.push('/direktori')
  }
}
</script>

<template>
  <div class="page-header bg-white dark:bg-slate-900/60 border border-slate-300 dark:border-white/10 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 shadow-xs transition-all">
    <!-- Navigation (Breadcrumb and/or Back Button) -->
    <div
      v-if="hasBreadcrumbs || shouldShowBackButton || $slots.navigation"
      class="pb-2.5 sm:pb-3.5 mb-2.5 sm:mb-3.5 border-b border-slate-100 dark:border-white/5 flex items-center justify-between w-full"
    >
      <slot name="navigation">
        <div class="flex items-center gap-2 sm:gap-3 w-full overflow-hidden">
          <!-- Back button navigating to previous page -->
          <button
            v-if="shouldShowBackButton"
            type="button"
            @click="handleBack"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium text-slate-600 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/70 dark:hover:bg-indigo-500/10 border border-slate-200/80 dark:border-white/10 hover:border-indigo-200 dark:hover:border-indigo-500/30 transition-all shrink-0 cursor-pointer group"
            :title="backLabel || 'Kembali ke halaman sebelumnya'"
          >
            <ChevronLeft :size="14" class="transition-transform group-hover:-translate-x-0.5" />
            <span>{{ backLabel || 'Kembali' }}</span>
          </button>

          <!-- Divider between back button and breadcrumb -->
          <div v-if="shouldShowBackButton && hasBreadcrumbs" class="h-3.5 w-px bg-slate-200 dark:bg-white/10 shrink-0"></div>

          <!-- Breadcrumb component -->
          <Breadcrumb v-if="hasBreadcrumbs" :items="breadcrumbs" class="flex-1 min-w-0 justify-start!" />
        </div>
      </slot>
    </div>

    <!-- Header Row -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
      <div class="min-w-0 flex-1 text-center sm:text-left">
        <h1 class="page-title text-base sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
          <slot name="title">{{ title }}</slot>
        </h1>
      </div>

      <!-- Actions Slot -->
      <div v-if="$slots.actions" class="w-full sm:w-auto shrink-0 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-white/5">
        <slot name="actions"></slot>
      </div>
    </div>

    <!-- Additional Bottom Content Slot -->
    <div v-if="$slots.default" class="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-slate-100 dark:border-white/5">
      <slot></slot>
    </div>
  </div>
</template>
