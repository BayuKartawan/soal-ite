<script setup>
import { AlertCircle, ArrowRight, X } from 'lucide-vue-next'
import { useRouter } from 'vue-router'

const props = defineProps({
  show: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['close'])
const router = useRouter()

const goToSettings = () => {
  router.push('/pengaturan')
  emit('close')
}
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-200 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div v-if="show" class="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <!-- Backdrop -->
        <div class="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" @click="$emit('close')"></div>
        
        <!-- Modal Content -->
        <div class="relative w-full max-w-md glass bg-white dark:bg-slate-900 rounded-[32px] border border-slate-300 dark:border-white/10 shadow-2xl overflow-hidden animate-in zoom-in duration-300">
          <div class="p-8">
            <div class="flex flex-col items-center text-center">
              <div class="w-20 h-20 bg-amber-500/10 rounded-full flex items-center justify-center mb-6 border border-amber-500/20">
                <AlertCircle :size="40" class="text-amber-500" />
              </div>
              
              <h3 class="text-2xl font-bold text-slate-900 dark:text-white mb-3 tracking-tight">API Key Belum Terhubung</h3>
              <p class="text-slate-500 dark:text-gray-400 mb-8 leading-relaxed">
                Anda perlu menghubungkan API Key Gemini di halaman Pengaturan untuk mulai menggunakan fitur AI ini secara gratis.
              </p>
              
              <div class="flex flex-col w-full gap-3">
                <button 
                  @click="goToSettings"
                  class="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-4 px-6 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-600/20"
                >
                  Isi API Key Sekarang
                  <ArrowRight :size="18" />
                </button>
                <button 
                  @click="$emit('close')"
                  class="w-full bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-gray-300 py-4 px-6 rounded-2xl font-bold transition-all"
                >
                  Nanti Saja
                </button>
              </div>
            </div>
          </div>
          
          <button 
            @click="$emit('close')"
            class="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <X :size="20" />
          </button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.glass {
  backdrop-filter: blur(20px);
}
</style>
