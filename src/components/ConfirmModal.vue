<script setup lang="ts">
import { X, AlertTriangle, ArrowRight } from 'lucide-vue-next'
import { ref } from 'vue'

const isVisible = ref<boolean>(false)
const title = ref<string>('')
const message = ref<string>('')
const confirmText = ref<string>('Lanjutkan')
const cancelText = ref<string>('Batal')
let resolvePromise: ((value: boolean) => void) | null = null

const show = (t: string, m: string, cText: string = 'Lanjutkan', caText: string = 'Batal'): Promise<boolean> => {
  title.value = t
  message.value = m
  confirmText.value = cText
  cancelText.value = caText
  isVisible.value = true
  return new Promise<boolean>((resolve) => {
    resolvePromise = resolve
  })
}

const confirm = (): void => {
  isVisible.value = false
  if (resolvePromise) resolvePromise(true)
}

const cancel = (): void => {
  isVisible.value = false
  if (resolvePromise) resolvePromise(false)
}

// Expose the show method so parent components can call it via ref
defineExpose({ show })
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
 <div v-if="isVisible" class="fixed inset-0 z-[100] flex items-center justify-center p-4">
 <!-- Backdrop -->
 <div class="absolute inset-0 bg-slate-900/60 opacity-95" @click="cancel"></div>
 
 <!-- Modal Content -->
 <div class="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-[32px] border border-slate-300 dark:border-white/10 shadow-sm overflow-hidden animate-in zoom-in duration-300">
 <div class="p-8">
 <div class="flex flex-col items-center text-center">
 <div class="w-20 h-20 bg-rose-600 rounded-full flex items-center justify-center mb-6 shadow-lg shadow-rose-500/20">
 <AlertTriangle :size="40" class="text-white" />
 </div>
 
 <h3 class="text-2xl font-bold text-slate-900 dark:text-white mb-3 tracking-tight">{{ title }}</h3>
 <p class="text-slate-500 dark:text-gray-400 mb-8 leading-relaxed">
 {{ message }}
 </p>
 
 <div class="flex flex-col w-full gap-3">
 <button 
 @click="confirm"
 class="w-full bg-rose-600 hover:bg-rose-500 text-white py-4 px-6 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-sm "
 >
 {{ confirmText }}
 <ArrowRight :size="18" />
 </button>
 <button 
 @click="cancel"
 class="w-full bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-gray-300 py-4 px-6 rounded-2xl font-bold transition-all"
 >
 {{ cancelText }}
 </button>
 </div>
 </div>
 </div>
 
 <button 
 @click="cancel"
 class="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
 >
 <X :size="20" />
 </button>
 </div>
 </div>
 </Transition>
 </Teleport>
</template>



