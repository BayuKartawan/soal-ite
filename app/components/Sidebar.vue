<script setup lang="ts">
import { 
  Home, 
  FilePlus, 
  ClipboardList, 
  Settings, 
  LogOut, 
  ListChecks,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  PenLine,
  FolderOpen,
  Heart
} from 'lucide-vue-next'
import { useRouter, useRoute } from 'vue-router'
import { ref, computed, type Component } from 'vue'

interface NavItem {
  name: string
  path: string
  icon: Component
  isAi?: boolean
}

const router = useRouter()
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

interface Props {
  isOpen?: boolean
  isCollapsed?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  isOpen: false,
  isCollapsed: false
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'toggle-collapse'): void
}>()

const handleNavClick = (): void => {
  if (window.innerWidth < 1024) {
    emit('close')
  }
}

const appName = 'sopoqtes'
</script>

<template>
  <aside 
    class="hidden lg:flex h-screen bg-white dark:bg-slate-900 border-r border-slate-300 dark:border-slate-800 flex-col fixed left-0 top-0 z-60 transition-all duration-300 ease-in-out print:hidden"
    :class="isCollapsed ? 'w-20' : 'w-64'"
  >
    <div class="p-6 flex items-center justify-between overflow-hidden">
      <div class="flex items-center gap-3 min-w-max">
        <h1 
          v-show="!isCollapsed"
          class="text-xl font-bold text-slate-900 dark:text-white transition-opacity duration-300"
        >
          {{ appName }}
        </h1>
      </div>
      
      <button 
        @click="$emit('toggle-collapse')"
        class="hidden lg:flex p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
        :title="isCollapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'"
      >
        <ChevronLeft v-if="!isCollapsed" :size="18" />
        <ChevronRight v-else :size="18" />
      </button>
    </div>

    <nav class="flex-1 px-3 space-y-2 mt-4 overflow-x-hidden">
      <NuxtLink
        v-for="item in navItems"
        :key="item.path"
        :to="item.path"
        @click="handleNavClick"
        class="flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 group border cursor-pointer"
        :class="[
          isActive(item.path) 
            ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 font-semibold' 
            : 'text-slate-600 dark:text-gray-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border-transparent',
          isCollapsed ? 'justify-center' : ''
        ]"
      >
        <component 
          :is="item.icon" 
          :size="20" 
          :class="[
            isActive(item.path) ? 'text-indigo-600 dark:text-indigo-400' : 'group-hover:scale-110 transition-transform',
            'shrink-0'
          ]" 
        />
        <span 
          v-show="!isCollapsed"
          class="font-medium whitespace-nowrap transition-opacity duration-300 inline-flex items-start"
        >
          {{ item.name }}
          <span 
            v-if="item.isAi" 
            class="ml-1 -mt-1 text-[7px] px-1 rounded-sm font-bold transition-all duration-200"
            :class="[
              isActive(item.path)
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-500 group-hover:bg-slate-950 dark:group-hover:bg-white group-hover:text-white dark:group-hover:text-slate-900'
            ]"
          >
            AI
          </span>
        </span>
      </NuxtLink>
    </nav>

    <!-- Footer Sidebar: Info Pembuat -->
    <div class="p-4 border-t border-slate-200 dark:border-white/5 overflow-hidden">
      <div v-if="!isCollapsed" class="flex flex-col items-center justify-center text-center gap-0.5 py-1 select-none">
        <span class="text-[11px] text-slate-400 dark:text-gray-400">
          Dibuat oleh
        </span>
        <span class="text-xs font-semibold text-slate-700 dark:text-gray-200 flex items-center justify-center gap-1">
          <span class="font-bold text-slate-800 dark:text-white">Bayu Kartawan</span>
          <span class="text-[11px] font-normal text-slate-400 dark:text-gray-400">dengan</span>
          <Heart :size="12" class="text-rose-500 fill-rose-500 shrink-0 inline-block animate-pulse" />
        </span>
      </div>
      <div v-else class="flex justify-center py-2" title="Dibuat oleh Bayu Kartawan dengan ❤️">
        <Heart :size="16" class="text-rose-500 fill-rose-500 shrink-0 animate-pulse" />
      </div>
    </div>
  </aside>
</template>
