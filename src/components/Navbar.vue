<script setup>
import { Menu, X, Sun, Moon, Laptop } from 'lucide-vue-next'
import { ref, onMounted, computed } from 'vue'
import { useRoute } from 'vue-router'

const props = defineProps({
  isSidebarOpen: Boolean,
  theme: String
})

const emit = defineEmits(['toggle-sidebar', 'change-theme'])

const showThemeMenu = ref(false)

const themes = [
  { id: 'light', name: 'Terang', icon: Sun },
  { id: 'dark', name: 'Gelap', icon: Moon },
  { id: 'system', name: 'Sistem', icon: Laptop }
]

const selectTheme = (themeId) => {
  emit('change-theme', themeId)
  showThemeMenu.value = false
}

const route = useRoute()
const pageTitle = computed(() => {
  return route.name || 'Soal-ITe'
})
</script>

<template>
  <nav class="h-16 glass border-b border-slate-300 dark:border-white/10 flex items-center justify-between px-4 md:px-8 sticky top-0 z-40 transition-colors">
    <div class="flex items-center gap-4">
      <button 
        @click="$emit('toggle-sidebar')"
        class="lg:hidden p-2 text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/5 rounded-lg transition-colors"
      >
        <Menu v-if="!isSidebarOpen" :size="24" />
        <X v-else :size="24" />
      </button>
      
      <h2 class="text-lg font-bold text-slate-900 dark:text-white md:hidden bg-gradient-to-r from-slate-900 to-slate-500 dark:from-white dark:to-gray-400 bg-clip-text text-transparent">Soal-ITe</h2>
    </div>

    <!-- Page Title (Desktop) -->
    <h1 class="hidden md:block absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-lg font-bold text-slate-900 dark:text-white">{{ pageTitle }}</h1>

    <div class="flex items-center gap-4">
      <!-- Theme Switcher -->
      <div class="relative">
        <button 
          @click="showThemeMenu = !showThemeMenu"
          class="p-2 text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/5 rounded-lg transition-colors flex items-center gap-2"
        >
          <component :is="themes.find(t => t.id === theme)?.icon || Laptop" :size="20" />
          <span class="hidden sm:inline text-sm font-bold">Tema</span>
        </button>

        <div v-if="showThemeMenu" 
          class="absolute right-0 mt-2 w-40 glass border border-slate-300 dark:border-white/10 rounded-xl overflow-hidden shadow-xl animate-in fade-in zoom-in-95 duration-200"
        >
          <button 
            v-for="t in themes" 
            :key="t.id"
            @click="selectTheme(t.id)"
            class="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors"
            :class="theme === t.id 
              ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10' 
              : 'text-slate-600 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'"
          >
            <component :is="t.icon" :size="16" />
            {{ t.name }}
          </button>
        </div>
      </div>
    </div>
  </nav>
</template>
