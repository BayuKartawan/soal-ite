<script setup>
import { computed } from 'vue'
import { X, AlertCircle } from 'lucide-vue-next'

const props = defineProps({
  show: Boolean,
  activeGrades: {
    type: Array,
    default: () => []
  },
  modelValue: {
    type: Object,
    default: () => ({ '4': 20, '5': 30, '6': 50 })
  }
})

const emit = defineEmits(['update:show', 'update:modelValue', 'save'])

const close = () => {
  emit('update:show', false)
}

const updatePercentage = (grade, value) => {
  const numValue = parseInt(value) || 0
  emit('update:modelValue', {
    ...props.modelValue,
    [grade]: numValue
  })
}

const totalPercentage = computed(() => {
  return props.activeGrades.reduce((acc, grade) => {
    return acc + (parseInt(props.modelValue[grade]) || 0)
  }, 0)
})

const isTotalValid = computed(() => {
  return totalPercentage.value === 100
})

const saveAndClose = () => {
  if (isTotalValid.value) {
    emit('save')
    close()
  }
}
</script>

<template>
  <div v-if="show" class="fixed inset-0 z-70 flex items-center justify-center bg-slate-900/60 animate-in fade-in duration-200">
    <div class="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl border border-slate-300 dark:border-white/10 shadow-2xl p-6 relative">
      <button @click="close" class="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white bg-slate-100 dark:bg-slate-800 rounded-xl transition-colors">
        <X :size="20" />
      </button>

      <div class="space-y-6 mt-2">
        <div class="space-y-2">
          <h3 class="text-xl font-bold text-slate-900 dark:text-white">Atur Persentase Kelas</h3>
          <p class="text-sm text-slate-500 dark:text-gray-400">Total persentase soal untuk kelas yang dipilih harus 100%.</p>
        </div>

        <div v-if="activeGrades.length === 0" class="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-start gap-3">
            <AlertCircle :size="18" class="text-amber-500 shrink-0 mt-0.5" />
            <p class="text-xs text-amber-600 dark:text-amber-400 leading-relaxed font-medium">Belum ada kelas yang dipilih di materi pokok. Tambahkan materi dan pilih kelas terlebih dahulu.</p>
        </div>

        <div v-else class="space-y-4">
          <div v-for="grade in activeGrades" :key="grade" class="flex items-center gap-4">
            <label class="font-bold text-sm text-slate-700 dark:text-gray-300 w-20">Kelas {{ grade }}</label>
            <div class="flex-1 flex items-center relative">
              <input 
                :value="modelValue[grade]" 
                @input="updatePercentage(grade, $event.target.value)"
                type="number" 
                min="0" 
                max="100" 
                class="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-xl py-2 pl-4 pr-10 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all shadow-sm"
              />
              <span class="absolute right-4 text-slate-400 font-bold">%</span>
            </div>
          </div>
          
          <div class="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-slate-800/50 mt-2">
            <span class="font-bold text-sm text-slate-700 dark:text-gray-300">Total Persentase</span>
            <span :class="isTotalValid ? 'text-green-600 dark:text-green-400' : 'text-red-500'" class="font-black text-lg">
              {{ totalPercentage }}%
            </span>
          </div>

          <div v-if="!isTotalValid" class="text-xs text-red-500 font-medium flex items-center gap-1.5">
            <AlertCircle :size="14" />
            Total harus tepat 100%
          </div>

          <button 
            @click="saveAndClose"
            :disabled="!isTotalValid"
            class="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:hover:bg-indigo-600 text-white py-3 rounded-xl font-bold transition-all mt-4"
          >
            Simpan Persentase
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
