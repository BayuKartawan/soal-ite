<script setup lang="ts">
import type { Component } from 'vue'

interface Props {
  title: string
  subtitle?: string
  description?: string
  icon?: Component | null
  badge?: string
}

withDefaults(defineProps<Props>(), {
  subtitle: '',
  description: '',
  icon: null,
  badge: ''
})
</script>

<template>
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
    <div class="flex items-center gap-3">
      <div v-if="icon" class="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
        <component :is="icon" :size="20" />
      </div>
      <div>
        <h2 class="section-title text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <span><slot name="title">{{ title }}</slot></span>
          <span
            v-if="badge"
            class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20 uppercase tracking-wider"
          >
            {{ badge }}
          </span>
        </h2>
        <p v-if="subtitle || description" class="section-subtitle text-xs text-slate-500 dark:text-gray-400 mt-0.5">
          <slot name="subtitle">{{ subtitle || description }}</slot>
        </p>
      </div>
    </div>
    <div v-if="$slots.actions" class="flex items-center gap-2 shrink-0">
      <slot name="actions"></slot>
    </div>
  </div>
</template>
