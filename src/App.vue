<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import Sidebar from './components/Sidebar.vue'
import Navbar from './components/Navbar.vue'
import { useAuth } from './auth'
import { CheckCircle, AlertCircle, Info } from 'lucide-vue-next'

const { isAuthenticated, toast } = useAuth()
const isSidebarOpen = ref(false)
const isSidebarCollapsed = ref(localStorage.getItem('sidebar_collapsed') === 'true')
const theme = ref(localStorage.getItem('theme') || 'system')

const toggleSidebar = () => {
  isSidebarOpen.value = !isSidebarOpen.value
}

const toggleCollapse = () => {
  isSidebarCollapsed.value = !isSidebarCollapsed.value
  localStorage.setItem('sidebar_collapsed', isSidebarCollapsed.value)
}

const changeTheme = (newTheme) => {
  theme.value = newTheme
  localStorage.setItem('theme', newTheme)
  applyTheme()
}

const applyTheme = () => {
  const root = document.documentElement
  let effectiveTheme = theme.value

  if (theme.value === 'system') {
    effectiveTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }

  if (effectiveTheme === 'dark') {
    root.classList.add('dark')
  } else {
    root.classList.remove('dark')
  }
}

const route = useRoute()
const mainContent = ref(null)

watch(() => route.path, () => {
  if (mainContent.value) {
    mainContent.value.scrollTo({ top: 0, behavior: 'instant' })
  }
})

onMounted(() => {
  applyTheme()
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (theme.value === 'system') applyTheme()
  })
  window.addEventListener('storage', (e) => {
    if (e.key === 'theme') {
      theme.value = e.newValue || 'system'
      applyTheme()
    }
  })
})
</script>

<template>
  <div class="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50 relative overflow-hidden transition-colors duration-300">
    <!-- Sidebar -->
    <Sidebar 
      v-if="isAuthenticated"
      :is-open="isSidebarOpen" 
      :is-collapsed="isSidebarCollapsed"
      @close="isSidebarOpen = false" 
      @toggle-collapse="toggleCollapse"
    />

    <!-- Overlay for mobile -->
    <div 
      v-if="isSidebarOpen && isAuthenticated" 
      @click="isSidebarOpen = false"
      class="lg:hidden fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[55] transition-opacity print:hidden"
    ></div>

    <!-- Main Content Area -->
    <div 
      class="flex-1 flex flex-col h-screen transition-all duration-300 ease-in-out w-full max-w-full overflow-hidden print:ml-0 print:m-0 print:h-auto print:overflow-visible"
      :class="[
        isAuthenticated && isSidebarCollapsed ? 'lg:ml-20' : (isAuthenticated ? 'lg:ml-64' : ''),
        { 'opacity-50 lg:opacity-100 pointer-events-none lg:pointer-events-auto': isSidebarOpen && isAuthenticated }
      ]"
    >
      <Navbar 
        v-if="isAuthenticated"
        :is-sidebar-open="isSidebarOpen" 
        @toggle-sidebar="toggleSidebar"
      />

      <main 
        ref="mainContent"
        class="flex-1 overflow-y-auto print:overflow-visible"
        :class="isAuthenticated ? 'p-4 md:p-8 lg:p-12 print:p-0' : ''"
      >
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>

    <!-- Background Decorative Elements -->
    <div class="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/10 dark:bg-indigo-500/5 blur-[120px] rounded-full -z-10 animate-pulse"></div>
    <div class="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-violet-500/10 dark:bg-violet-500/5 blur-[120px] rounded-full -z-10 animate-pulse" style="animation-delay: 2s"></div>

    <!-- Global Toast Notifications -->
    <transition name="toast">
      <div 
        v-if="toast.show" 
        class="fixed top-6 right-6 z-[200] flex items-center gap-3 px-6 py-4 rounded-2xl glass shadow-2xl border border-slate-300 dark:border-white/10 max-w-sm"
      >
        <div 
          class="p-2 rounded-xl"
          :class="{
            'bg-green-500/10 text-green-600 dark:text-green-400': toast.type === 'success',
            'bg-red-500/10 text-red-600 dark:text-red-400': toast.type === 'error',
            'bg-blue-500/10 text-blue-600 dark:text-blue-400': toast.type === 'info',
          }"
        >
          <CheckCircle v-if="toast.type === 'success'" :size="20" />
          <AlertCircle v-else-if="toast.type === 'error'" :size="20" />
          <Info v-else :size="20" />
        </div>
        <p class="text-sm font-bold text-slate-700 dark:text-gray-200">{{ toast.message }}</p>
      </div>
    </transition>
  </div>
</template>

<style>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(40px) scale(0.9);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(20px) scale(0.95);
}
.fade-enter-active,
.fade-leave-active {
  transition: all 0.3s ease;
}

.fade-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>
