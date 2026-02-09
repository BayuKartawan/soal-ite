<script setup>
import { Menu, X, LogOut } from 'lucide-vue-next'
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '../auth'

const appName = import.meta.env.VITE_APP_NAME

const props = defineProps({
  isSidebarOpen: Boolean
})

const emit = defineEmits(['toggle-sidebar'])

const { logout } = useAuth()
const router = useRouter()

const handleLogout = () => {
  logout()
  router.push('/login')
}

const route = useRoute()
const pageTitle = computed(() => {
  return route.name || appName
})
</script>

<template>
  <nav class="h-16 glass border-b border-slate-300 dark:border-white/10 flex items-center justify-between px-5 sticky top-0 z-40 transition-colors">
    <div class="flex items-center gap-2 shrink-0">
      <button 
        @click="$emit('toggle-sidebar')"
        class="lg:hidden p-2 -ml-2 text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/5 rounded-lg transition-colors"
      >
        <Menu v-if="!isSidebarOpen" :size="24" />
        <X v-else :size="24" />
      </button>
    </div>

    <!-- Page Title (Desktop & Mobile) -->
    <h1 class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-sm md:text-lg font-bold text-slate-900 dark:text-white whitespace-nowrap max-w-[150px] md:max-w-none truncate">{{ pageTitle }}</h1>

    <div class="flex items-center gap-1 shrink-0">
      <!-- Logout Button -->
      <button 
        @click="handleLogout"
        class="flex items-center gap-2 px-3 py-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-all font-bold text-sm"
      >
        <LogOut :size="20" />
        <span class="hidden sm:inline">Keluar</span>
      </button>
    </div>
  </nav>
</template>
