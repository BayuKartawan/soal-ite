<script setup>
import { LayoutDashboard, FilePlus, ClipboardList, Settings, LogOut, ListChecks } from 'lucide-vue-next'
import { useRouter, useRoute } from 'vue-router'

const router = useRouter()
const route = useRoute()

const navItems = [
  { name: 'Beranda', path: '/', icon: LayoutDashboard },
  { name: 'Buat Soal', path: '/generate', icon: FilePlus },
  { name: 'Lembar Jawaban', path: '/answer-sheet', icon: ClipboardList },
  { name: 'Rekap Jawaban', path: '/rekap-jawaban', icon: ListChecks },
  { name: 'Pengaturan', path: '/settings', icon: Settings },
]

const isActive = (path) => route.path === path

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['close'])

const handleNavClick = () => {
  if (window.innerWidth < 1024) {
    emit('close')
  }
}

import { ref, onMounted, onUnmounted } from 'vue'
const hasApiKey = ref(false)

const checkApiKey = () => {
  hasApiKey.value = !!localStorage.getItem('gemini_api_key')
}

onMounted(() => {
  checkApiKey()
  window.addEventListener('storage', checkApiKey)
})

onUnmounted(() => {
  window.removeEventListener('storage', checkApiKey)
})
</script>

<template>
  <aside 
    class="w-64 h-screen glass border-r border-white/10 flex flex-col fixed left-0 top-0 z-50 transition-transform duration-300 ease-in-out"
    :class="isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'"
  >
    <div class="p-8 flex items-center gap-3">
      <div class="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
        <span class="text-white font-bold text-xl">S</span>
      </div>
      <h1 class="text-xl font-bold bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">Soal-ITe</h1>
    </div>

    <nav class="flex-1 px-4 space-y-2 mt-4">
      <router-link
        v-for="item in navItems"
        :key="item.path"
        :to="item.path"
        @click="handleNavClick"
        class="flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group"
        :class="isActive(item.path) 
          ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' 
          : 'text-gray-400 hover:text-white hover:bg-white/5'"
      >
        <component :is="item.icon" :size="20" :class="isActive(item.path) ? 'text-indigo-400' : 'group-hover:scale-110 transition-transform'" />
        <span class="font-medium">{{ item.name }}</span>
      </router-link>
    </nav>

    <div class="p-4 border-t border-white/5">
      <div class="p-4 glass rounded-2xl bg-white/5 border border-white/10">
        <p class="text-xs text-gray-400 mb-2 uppercase tracking-wider font-bold">Status API</p>
        <div class="flex items-center gap-2">
          <div class="w-2 h-2 rounded-full" :class="hasApiKey ? 'bg-green-500' : 'bg-red-500'"></div>
          <span class="text-sm text-gray-300 font-medium">{{ hasApiKey ? 'Terhubung' : 'Belum Dikonfigurasi' }}</span>
        </div>
      </div>
    </div>
  </aside>
</template>
