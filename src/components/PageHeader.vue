<script setup lang="ts">
import { computed, type Component } from 'vue'
import { ChevronLeft } from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import type { BreadcrumbItem } from './Breadcrumb.vue'

interface Props {
  title: string
  subtitle?: string
  description?: string
  icon?: Component | null
  iconGradient?: string
  backTo?: string
  backLabel?: string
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
  badge: '',
  badgeColor: 'indigo',
  breadcrumbs: () => []
})

const route = useRoute()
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
</script>

<template>
  <div class="page-header bg-white dark:bg-slate-900/60 border border-slate-300 dark:border-white/10 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 shadow-xs transition-all">
    <!-- Navigation (Breadcrumb or Back Button) -->
    <div
      v-if="hasBreadcrumbs || backTo || $slots.navigation"
      class="pb-2.5 sm:pb-3.5 mb-2.5 sm:mb-3.5 border-b border-slate-100 dark:border-white/5 flex items-center justify-center sm:justify-between w-full"
    >
      <slot name="navigation">
        <Breadcrumb v-if="hasBreadcrumbs" :items="breadcrumbs" />
        <div v-else-if="backTo" class="w-full flex items-center justify-between sm:justify-start">
          <router-link
            :to="backTo"
            class="btn btn-secondary btn-xs group text-slate-600 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            <ChevronLeft :size="14" class="transition-transform group-hover:-translate-x-0.5" />
            <span>{{ backLabel }}</span>
          </router-link>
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
