<script setup lang="ts">
import { 
  Home, 
  FolderOpen, 
  ListChecks, 
  Settings 
} from 'lucide-vue-next'
import { useRoute } from 'vue-router'
import type { Component } from 'vue'

interface NavItem {
  name: string
  path: string
  icon: Component
  isAi?: boolean
}

const route = useRoute()

const navItems: NavItem[] = [
  { name: 'Beranda', path: '/', icon: Home },
  { name: 'Direktori', path: '/direktori', icon: FolderOpen },
  { name: 'Pengaturan', path: '/pengaturan', icon: Settings },
]

const isActive = (path: string): boolean => {
  if (path === '/direktori') {
    return route.path.startsWith('/direktori') || 
           route.path === '/soal-ai' || 
           route.path === '/soal-manual' ||
           route.path === '/buat-soal' || 
           route.path === '/input-manual' ||
           route.path === '/kisi-kisi' ||
           route.path === '/lembar-jawaban' ||
           route.path === '/print-soal' ||
           route.path === '/rekap-jawaban'
  }
  if (path === '/pengaturan') return route.path.startsWith('/pengaturan')
  return route.path === path
}
</script>

<template>
  <nav v-if="!route.meta?.hideMobileNav" class="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200 dark:border-white/10 px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))] shadow-lg shadow-black/5 print:hidden">
    <div class="grid grid-cols-3 gap-1 items-center max-w-sm mx-auto">
      <NuxtLink
        v-for="item in navItems"
        :key="item.path"
        :to="item.path"
        class="flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-all duration-200 relative group active:scale-95"
        :class="isActive(item.path) 
          ? 'text-indigo-600 dark:text-indigo-400 font-bold' 
          : 'text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white'"
      >
        <!-- Active Background Pill -->
        <div 
          v-if="isActive(item.path)" 
          class="absolute inset-0 bg-indigo-50 dark:bg-indigo-500/10 rounded-2xl -z-10 animate-in fade-in zoom-in-95 duration-200 border border-indigo-100 dark:border-indigo-500/20"
        ></div>

        <div class="relative">
          <component 
            :is="item.icon" 
            :size="20" 
            :class="isActive(item.path) ? 'stroke-[2.5]' : 'stroke-2'" 
          />
          <span 
            v-if="item.isAi" 
            class="absolute -top-1 -right-2 text-[8px] font-black px-1 rounded-sm uppercase tracking-tighter"
            :class="isActive(item.path) ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-gray-400'"
          >
            AI
          </span>
        </div>

        <span class="text-[10px] tracking-tight mt-1 truncate max-w-17.5">
          {{ item.name }}
        </span>
      </NuxtLink>
    </div>
  </nav>
</template>
