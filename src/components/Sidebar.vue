<script setup>
import { 
 LayoutDashboard, 
 FilePlus, 
 ClipboardList, 
 Settings, 
 LogOut, 
 ListChecks,
 ChevronLeft,
 ChevronRight,
 FileSpreadsheet,
 PenLine,
 IdCard,
 Contact
} from 'lucide-vue-next'
import { useRouter, useRoute } from 'vue-router'
import { ref, onMounted, onUnmounted } from 'vue'

const router = useRouter()
const route = useRoute()

const navItems = [
  { name: 'Beranda', path: '/', icon: LayoutDashboard },
  { name: 'Kisi-kisi', path: '/kisi-kisi', icon: FileSpreadsheet, isAi: true },
  { name: 'Buat Soal', path: '/buat-soal', icon: FilePlus, isAi: true },
  { name: 'Soal Manual', path: '/input-manual', icon: PenLine },
  { name: 'Lembar Jawaban', path: '/lembar-jawaban', icon: ClipboardList },
  { name: 'Rekap Jawaban', path: '/rekap-jawaban', icon: ListChecks, isAi: true },
  { name: 'Kartu Ujian', path: '/kartu-ujian', icon: Contact },
  { name: 'Pengaturan', path: '/pengaturan', icon: Settings },
]

const isActive = (path) => route.path === path

const props = defineProps({
 isOpen: {
 type: Boolean,
 default: false
 },
 isCollapsed: {
 type: Boolean,
 default: false
 }
})

const emit = defineEmits(['close', 'toggle-collapse'])

const handleNavClick = () => {
 if (window.innerWidth < 1024) {
 emit('close')
 }
}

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

const appName = import.meta.env.VITE_APP_NAME || 'Pisiki'
const appVersion = import.meta.env.VITE_APP_VERSION || '1.0'
</script>

<template>
  <aside 
  class="h-screen bg-white dark:bg-slate-900 border-r border-slate-300 dark:border-slate-800 flex flex-col fixed left-0 top-0 z-[60] transition-all duration-300 ease-in-out print:hidden"
  :class="[
  isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
  isCollapsed ? 'w-20' : 'w-64'
  ]"
  >
 <div class="p-6 flex items-center justify-between overflow-hidden">
 <div class="flex items-center gap-3 min-w-max">

 <h1 
 v-show="!isCollapsed"
 class="text-xl font-bold bg-gradient-to-r from-slate-900 to-slate-500 dark:from-white dark:to-gray-400 bg-clip-text text-transparent transition-opacity duration-300"
 >
 {{ appName }} {{ appVersion }}
 </h1>
 </div>
 
 <button 
 @click="$emit('toggle-collapse')"
 class="hidden lg:flex p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors"
 >
 <ChevronLeft v-if="!isCollapsed" :size="18" />
 <ChevronRight v-else :size="18" />
 </button>
 </div>

 <nav class="flex-1 px-3 space-y-2 mt-4 overflow-x-hidden">
 <router-link
 v-for="item in navItems"
 :key="item.path"
 :to="item.path"
 @click="handleNavClick"
 class="flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 group border"
  :class="[
  isActive(item.path) 
  ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' 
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
 </router-link>
 </nav>

 <div class="p-4 border-t border-slate-300 dark:border-white/5 overflow-hidden">
  <div 
  class="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 transition-all duration-300"
  :class="isCollapsed ? 'p-2' : 'p-4'"
  >
 <template v-if="!isCollapsed">
 <p class="text-xs text-slate-500 dark:text-gray-400 mb-2 uppercase tracking-wider font-bold">Status API</p>
 <div class="flex items-center gap-2">
 <div class="w-2 h-2 rounded-full" :class="hasApiKey ? 'bg-green-500' : 'bg-red-500'"></div>
 <span class="text-sm text-slate-700 dark:text-gray-300 font-medium whitespace-nowrap">{{ hasApiKey ? 'Terhubung' : 'Belum Dikonfigurasi' }}</span>
 </div>
 </template>
 <template v-else>
 <div class="flex justify-center">
 <div class="w-2.5 h-2.5 rounded-full" :class="hasApiKey ? 'bg-green-500' : 'bg-red-500'"></div>
 </div>
 </template>
 </div>
 </div>
 </aside>
</template>
