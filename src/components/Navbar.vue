<script setup>
import { Menu, X, LogOut, CheckCircle, AlertCircle, Info } from 'lucide-vue-next'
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
const showLogoutConfirm = ref(false)

const handleLogout = () => {
  showLogoutConfirm.value = false
  logout()
  router.push('/login')
}

const route = useRoute()
const pageTitle = computed(() => {
  return route.name || appName
})
</script>

<template>
  <nav class="h-16 glass border-b border-slate-300 dark:border-white/10 flex items-center justify-between px-5 sticky top-0 z-50 transition-colors print:hidden">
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
        @click="showLogoutConfirm = true"
        class="flex items-center gap-2 px-3 py-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-all font-bold text-sm"
      >
        <LogOut :size="20" />
        <span class="hidden sm:inline">Keluar</span>
      </button>
    </div>

    <!-- Logout Confirmation Dialog -->
    <Teleport to="body">
      <div v-if="showLogoutConfirm" class="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <div 
          class="absolute inset-0 bg-slate-950/40 backdrop-blur-md"
          @click="showLogoutConfirm = false"
        ></div>
        <div 
          class="glass bg-white/80 dark:bg-slate-900/80 border border-slate-300 dark:border-white/10 rounded-3xl p-8 max-w-sm w-full relative z-[110] shadow-2xl animate-in fade-in zoom-in duration-300"
        >
          <div class="flex flex-col items-center text-center">
            <div class="p-4 bg-red-500/10 rounded-2xl mb-6">
              <LogOut class="text-red-600 dark:text-red-400" :size="32" />
            </div>
            <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">Konfirmasi Keluar</h3>
            <p class="text-slate-500 dark:text-gray-400 mb-8">
              Apakah Anda yakin ingin keluar dari aplikasi? Anda perlu masuk kembali untuk mengakses fitur.
            </p>
            <div class="flex gap-3 w-full">
              <button 
                @click="showLogoutConfirm = false"
                class="flex-1 px-6 py-3 rounded-xl bg-slate-200 dark:bg-white/5 border border-slate-300 dark:border-white/10 text-slate-700 dark:text-gray-300 font-bold hover:bg-slate-300 dark:hover:bg-white/10 transition-all active:scale-95"
              >
                Batal
              </button>
              <button 
                @click="handleLogout"
                class="flex-1 px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold transition-all shadow-lg shadow-red-600/20 active:scale-95"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </nav>
</template>
