<script setup>
import { ref } from 'vue'
import Sidebar from './components/Sidebar.vue'
import { Menu, X } from 'lucide-vue-next'

const isSidebarOpen = ref(false)

const toggleSidebar = () => {
  isSidebarOpen.value = !isSidebarOpen.value
}
</script>

<template>
  <div class="flex min-h-screen bg-slate-950 text-slate-50 relative overflow-x-hidden">
    <!-- Mobile Toggle Button -->
    <button 
      @click="toggleSidebar"
      class="lg:hidden fixed top-4 right-4 z-[60] p-3 bg-indigo-500 rounded-xl shadow-lg shadow-indigo-500/20 hover:bg-indigo-600 transition-colors"
    >
      <Menu v-if="!isSidebarOpen" :size="24" />
      <X v-else :size="24" />
    </button>

    <!-- Sidebar -->
    <Sidebar :is-open="isSidebarOpen" @close="isSidebarOpen = false" />

    <!-- Overlay for mobile -->
    <div 
      v-if="isSidebarOpen" 
      @click="isSidebarOpen = false"
      class="lg:hidden fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-40 transition-opacity"
    ></div>

    <!-- Main Content -->
    <main 
      class="flex-1 lg:ml-64 p-4 md:p-8 lg:p-12 overflow-y-auto min-h-screen"
      :class="{ 'opacity-50 lg:opacity-100 pointer-events-none lg:pointer-events-auto': isSidebarOpen }"
    >
      <router-view v-slot="{ Component }">
        <transition name="fade" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>

    <!-- Background Decorative Elements -->
    <div class="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/10 blur-[120px] rounded-full -z-10 animate-pulse"></div>
    <div class="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-violet-500/10 blur-[120px] rounded-full -z-10 animate-pulse" style="animation-delay: 2s"></div>
  </div>
</template>

<style>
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
