<script setup>
import { ref } from 'vue'
import { HelpCircle, Info, ArrowRight } from 'lucide-vue-next'
import { useRouter } from 'vue-router'

const props = defineProps({
  title: {
    type: String,
    required: true
  },
  content: {
    type: String,
    required: true
  },
  actionText: {
    type: String,
    default: ''
  },
  actionPath: {
    type: String,
    default: ''
  }
})

const isOpen = ref(false)
const router = useRouter()

const openModal = () => {
  isOpen.value = true
}

const closeModal = () => {
  isOpen.value = false
}

const handleAction = () => {
  if (props.actionPath) {
    router.push(props.actionPath)
    closeModal()
  }
}
</script>

<template>
  <div class="inline-flex items-center ml-1.5 self-center">
    <!-- Trigger Button -->
    <button 
      type="button" 
      @click="openModal"
      class="text-slate-400 hover:text-indigo-500 hover:bg-indigo-500/10 p-0.5 rounded-full transition-all cursor-help focus:outline-none focus:ring-2 focus:ring-indigo-500/20 active:scale-90"
      :aria-label="'Informasi tentang ' + title"
    >
      <HelpCircle :size="14" />
    </button>

    <!-- Modal Portal -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-300 ease-out"
        enter-from-class="opacity-0 scale-95"
        enter-to-class="opacity-100 scale-100"
        leave-active-class="transition duration-200 ease-in"
        leave-from-class="opacity-100 scale-100"
        leave-to-class="opacity-0 scale-95"
      >
        <div v-if="isOpen" class="fixed inset-0 z-[210] flex items-center justify-center p-4 sm:p-6">
          <!-- Backdrop with Backdrop Blur -->
          <div 
            class="absolute inset-0 bg-slate-900/60 backdrop-blur-md transition-opacity" 
            @click="closeModal"
          ></div>
          
          <!-- Modal Card -->
          <div class="relative w-full max-w-sm glass bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-300 dark:border-white/10 shadow-2xl overflow-hidden animate-in zoom-in duration-300">
            <!-- Decorative Glow Background -->
            <div class="absolute -top-12 -right-12 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl"></div>
            <div class="absolute -bottom-12 -left-12 w-32 h-32 bg-violet-500/10 rounded-full blur-2xl"></div>

            <div class="p-8 relative z-10">
              <div class="flex flex-col items-center text-center">
                <!-- Icon Container -->
                <div class="w-16 h-16 bg-gradient-to-br from-indigo-500/20 to-violet-500/20 rounded-2xl flex items-center justify-center mb-6 shadow-inner border border-white/20">
                  <div class="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center shadow-lg">
                    <Info :size="20" class="text-indigo-600 dark:text-indigo-400" />
                  </div>
                </div>
                
                <h3 class="text-xl font-black text-slate-900 dark:text-white mb-2 tracking-tight">{{ title }}</h3>
                <div class="h-1 w-10 bg-indigo-500 rounded-full mb-4 opacity-50"></div>
                
                <p class="text-slate-600 dark:text-gray-400 leading-relaxed text-sm font-medium mb-6">
                  {{ content }}
                </p>

                <!-- Slot for extra content (like the model info table) -->
                <slot name="extra"></slot>
                
                <div class="flex flex-col w-full gap-3 mt-2">
                  <button 
                    v-if="actionText && actionPath"
                    @click="handleAction"
                    class="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-3 px-6 rounded-2xl font-bold transition-all shadow-lg active:scale-[0.98] flex items-center justify-center gap-2 text-sm"
                  >
                    {{ actionText }}
                    <ArrowRight :size="16" />
                  </button>
                  <button 
                    @click="closeModal"
                    class="w-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 py-3.5 px-6 rounded-2xl font-bold transition-all shadow-lg active:scale-[0.98] text-sm"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.glass {
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}

.dark .glass {
  background: rgba(15, 23, 42, 0.85);
}

@keyframes zoom-in {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}

.animate-in {
  animation: zoom-in 0.3s ease-out;
}
</style>
