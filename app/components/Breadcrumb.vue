<script setup lang="ts">
import { computed, type Component } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronRight, FolderOpen, Home } from 'lucide-vue-next'

export interface BreadcrumbItem {
  label: string
  to?: string
  icon?: Component
}

interface Props {
  items?: BreadcrumbItem[]
}

const props = defineProps<Props>()
const route = useRoute()

const breadcrumbs = computed<BreadcrumbItem[]>(() => {
  if (props.items && props.items.length > 0) {
    return props.items
  }
  if (route.meta && Array.isArray(route.meta.breadcrumbs)) {
    return route.meta.breadcrumbs as BreadcrumbItem[]
  }
  return []
})

const getDefaultIcon = (item: BreadcrumbItem, index: number) => {
  if (item.icon) return item.icon
  if (item.label.toLowerCase().includes('direktori')) return FolderOpen
  if (item.label.toLowerCase().includes('beranda') || index === 0 && item.to === '/') return Home
  return null
}
</script>

<template>
  <nav
    v-if="breadcrumbs.length > 0"
    aria-label="Breadcrumb"
    class="flex items-center justify-start gap-1 sm:gap-1.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 overflow-x-auto py-0.5 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden w-full"
  >
    <template v-for="(item, index) in breadcrumbs" :key="index">
      <!-- Clickable ancestor link -->
      <router-link
        v-if="item.to && index < breadcrumbs.length - 1"
        :to="item.to"
        class="inline-flex items-center gap-1 sm:gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl font-medium text-slate-600 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50/70 dark:hover:bg-indigo-500/10 transition-all shrink-0 group border border-transparent hover:border-indigo-100 dark:hover:border-indigo-500/20"
      >
        <component
          :is="getDefaultIcon(item, index)"
          v-if="getDefaultIcon(item, index)"
          :size="13"
          class="text-slate-400 dark:text-gray-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors"
        />
        <span>{{ item.label }}</span>
      </router-link>

      <!-- Active current leaf -->
      <div
        v-else-if="index === breadcrumbs.length - 1"
        class="inline-flex items-center gap-1 sm:gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl font-semibold text-slate-900 dark:text-white bg-slate-100 dark:bg-white/5 border border-slate-200/60 dark:border-white/5 shrink-0"
      >
        <component
          :is="getDefaultIcon(item, index)"
          v-if="getDefaultIcon(item, index)"
          :size="13"
          class="text-indigo-600 dark:text-indigo-400"
        />
        <span>{{ item.label }}</span>
      </div>

      <!-- Plain ancestor without link -->
      <span
        v-else
        class="inline-flex items-center px-1.5 py-0.5 sm:px-2 sm:py-1 font-medium text-slate-600 dark:text-gray-300 shrink-0"
      >
        <span>{{ item.label }}</span>
      </span>

      <!-- Separator -->
      <ChevronRight
        v-if="index < breadcrumbs.length - 1"
        :size="12"
        class="text-slate-300 dark:text-gray-600 shrink-0"
      />
    </template>
  </nav>
</template>

<style scoped>
nav {
  -ms-overflow-style: none; /* IE and Edge */
  scrollbar-width: none; /* Firefox */
}
nav::-webkit-scrollbar {
  display: none; /* Chrome, Safari and Opera */
}
</style>
