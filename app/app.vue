<script setup>
import { ref, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import Sidebar from './components/Sidebar.vue'
import MobileNavbar from './components/MobileNavbar.vue'
import AppNotification from './components/AppNotification.vue'
import PageSkeleton from './components/PageSkeleton.vue'
import { usePageLoading } from './composables/usePageLoading'
import { useAuth } from '~/composables/useAuth'
import { loadApiKey, loadGeminiModels } from './composables/useCommonData'

onMounted(() => {
  loadApiKey()
  loadGeminiModels()
})

const { isAuthenticated } = useAuth()
const { isPageLoading } = usePageLoading()
const isSidebarOpen = ref(false)
const isSidebarCollapsed = ref(typeof window !== 'undefined' ? localStorage.getItem('sidebar_collapsed') === 'true' : false)

const toggleSidebar = () => {
  isSidebarOpen.value = !isSidebarOpen.value
}

const toggleCollapse = () => {
  isSidebarCollapsed.value = !isSidebarCollapsed.value
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('sidebar_collapsed', String(isSidebarCollapsed.value))
  }
}

const route = useRoute()
const mainContent = ref(null)

watch(() => route.path, () => {
  if (mainContent.value) {
    mainContent.value.scrollTo({ top: 0, behavior: 'instant' })
  }
})
</script>

<template>
  <div
    class="flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50 relative overflow-hidden transition-colors duration-300 print:h-auto print:overflow-visible print:block">
    <!-- Top Progress Indicator on route change -->
    <NuxtLoadingIndicator color="#4f46e5" :height="3" :duration="2000" :throttle="0" />

    <!-- Sidebar -->
    <Sidebar v-if="isAuthenticated" :is-open="isSidebarOpen" :is-collapsed="isSidebarCollapsed"
      @close="isSidebarOpen = false" @toggle-collapse="toggleCollapse" />

    <!-- Overlay for mobile -->
    <div v-if="isSidebarOpen && isAuthenticated" @click="isSidebarOpen = false"
      class="lg:hidden fixed inset-0 bg-slate-950/60 opacity-95 z-55 transition-opacity print:hidden"></div>

    <!-- Main Content Area -->
    <div
      class="flex-1 flex flex-col h-screen transition-all duration-300 ease-in-out w-full max-w-full overflow-hidden print:ml-0 print:m-0 print:h-auto print:overflow-visible"
      :class="[
        isAuthenticated && isSidebarCollapsed ? 'lg:ml-20' : (isAuthenticated ? 'lg:ml-64' : ''),
        { 'opacity-50 lg:opacity-100 pointer-events-none lg:pointer-events-auto': isSidebarOpen && isAuthenticated }
      ]">

      <main ref="mainContent" class="flex-1 overflow-y-auto print:overflow-visible flex flex-col relative"
        :class="isAuthenticated ? (route.meta?.noPadding ? 'p-0 print:p-0' : (route.meta?.hideMobileNav ? 'p-2 pb-6 md:p-8 lg:p-12 print:p-0' : 'p-2 pb-24 md:p-8 lg:p-12 print:p-0')) : ''">
        <!-- Skeleton Overlay saat memuat / pindah halaman -->
        <transition name="fade">
          <div 
            v-if="isPageLoading" 
            class="absolute inset-0 z-30 bg-slate-50 dark:bg-slate-950 overflow-y-auto pointer-events-none print:hidden"
            :class="isAuthenticated ? (route.meta?.noPadding ? 'p-0' : (route.meta?.hideMobileNav ? 'p-2 pb-6 md:p-8 lg:p-12' : 'p-2 pb-24 md:p-8 lg:p-12')) : ''"
          >
            <PageSkeleton :is-auth="isAuthenticated" />
          </div>
        </transition>

        <NuxtPage />
      </main>
    </div>

    <!-- Bottom Navigation Bar for Mobile -->
    <MobileNavbar v-if="isAuthenticated && !route.meta?.hideMobileNav" />

    <!-- Background Decorative Elements -->
    <div
      class="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/10 dark:bg-indigo-500/5 opacity-50 rounded-full -z-10 animate-pulse">
    </div>
    <div
      class="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-violet-500/10 dark:bg-violet-500/5 opacity-50 rounded-full -z-10 animate-pulse"
      style="animation-delay: 2s"></div>

    <!-- Global Notification Toast -->
    <AppNotification />

    <!-- PWA Mode Splash Screen -->
    <PwaSplashScreen />
  </div>
</template>

<style>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
