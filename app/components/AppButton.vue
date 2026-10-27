<script setup lang="ts">
import { computed, type Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { Loader2 } from 'lucide-vue-next'

export type ButtonVariant = 'primary' | 'secondary' | 'emerald' | 'soft-indigo' | 'ghost' | 'danger'
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg'

interface Props {
  text?: string
  label?: string
  title?: string
  variant?: ButtonVariant
  size?: ButtonSize
  type?: 'button' | 'submit' | 'reset'
  disabled?: boolean
  loading?: boolean
  loadingText?: string
  icon?: Component | null
  iconRight?: Component | null
  iconClass?: any
  iconRightClass?: any
  iconSize?: number
  block?: boolean
  to?: RouteLocationRaw
}

const props = withDefaults(defineProps<Props>(), {
  text: '',
  label: '',
  title: undefined,
  variant: 'secondary',
  size: 'md',
  type: 'button',
  disabled: false,
  loading: false,
  loadingText: '',
  icon: null,
  iconRight: null,
  iconClass: '',
  iconRightClass: '',
  block: false,
  to: undefined
})

const displayText = computed(() => {
  if (props.loading && props.loadingText) {
    return props.loadingText
  }
  return props.label || props.text
})

const computedTitle = computed(() => {
  if (props.title !== undefined) {
    return props.title
  }
  return props.label || props.text || undefined
})

const variantClass = computed<string>(() => {
  const map: Record<ButtonVariant, string> = {
    primary: 'btn-primary',
    secondary: 'btn-secondary',
    emerald: 'btn-emerald',
    'soft-indigo': 'btn-soft-indigo',
    ghost: 'btn-ghost',
    danger: 'btn-danger'
  }
  return map[props.variant] || 'btn-secondary'
})

const sizeClass = computed<string>(() => {
  const map: Record<ButtonSize, string> = {
    xs: 'btn-xs',
    sm: 'btn-sm',
    md: 'btn-md',
    lg: 'btn-lg'
  }
  return map[props.size] || 'btn-md'
})

const computedIconSize = computed<number>(() => {
  if (props.iconSize) return props.iconSize
  switch (props.size) {
    case 'xs': return 13
    case 'sm': return 15
    case 'lg': return 18
    default: return 16
  }
})
</script>

<template>
  <router-link v-if="to && !disabled" :to="to" :title="computedTitle" class="btn" :class="[
    variantClass,
    sizeClass,
    { 'w-full': block, 'pointer-events-none opacity-50': loading }
  ]">
    <!-- Left Icon / Loader -->
    <slot name="icon">
      <Loader2 v-if="loading" :size="computedIconSize" class="animate-spin shrink-0" />
      <component :is="icon" v-else-if="icon" :size="computedIconSize" :class="['shrink-0', iconClass]" />
    </slot>

    <!-- Button Text / Default Slot -->
    <slot>{{ displayText }}</slot>

    <!-- Right Icon -->
    <slot name="icon-right">
      <component :is="iconRight" v-if="iconRight" :size="computedIconSize" :class="['shrink-0', iconRightClass]" />
    </slot>
  </router-link>

  <button v-else :type="type" :disabled="disabled || loading" :title="computedTitle" class="btn" :class="[
    variantClass,
    sizeClass,
    { 'w-full': block }
  ]">
    <!-- Left Icon / Loader -->
    <slot name="icon">
      <Loader2 v-if="loading" :size="computedIconSize" class="animate-spin shrink-0" />
      <component :is="icon" v-else-if="icon" :size="computedIconSize" :class="['shrink-0', iconClass]" />
    </slot>

    <!-- Button Text / Default Slot -->
    <slot>{{ displayText }}</slot>

    <!-- Right Icon -->
    <slot name="icon-right">
      <component :is="iconRight" v-if="iconRight" :size="computedIconSize" :class="['shrink-0', iconRightClass]" />
    </slot>
  </button>
</template>
