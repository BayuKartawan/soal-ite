<script setup>
import { ref, watch, onMounted, onUnmounted, computed } from 'vue'
import { Check, ChevronDown, Search, X } from 'lucide-vue-next'

const props = defineProps({
  modelValue: {
    type: [String, Number],
    default: ''
  },
  options: {
    type: Array,
    required: true
  },
  placeholder: {
    type: String,
    default: 'Pilih...'
  },
  label: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['update:modelValue'])

const isOpen = ref(false)
const searchQuery = ref('')
const filteredOptions = ref([])
const dropdownRef = ref(null)

const getLabel = (option) => {
  if (typeof option === 'string') return option
  return option.label || option.value
}

const getValue = (option) => {
  if (typeof option === 'string') return option
  return option.value
}

const selectedLabel = computed(() => {
  const selected = props.options.find(opt => getValue(opt) === props.modelValue)
  return selected ? getLabel(selected) : ''
})

const toggleDropdown = () => {
  isOpen.value = !isOpen.value
  if (isOpen.value) {
    searchQuery.value = ''
    filteredOptions.value = props.options
  }
}

const selectOption = (option) => {
  emit('update:modelValue', getValue(option))
  isOpen.value = false
}

const clearSelection = (e) => {
  e.stopPropagation()
  emit('update:modelValue', '')
}

watch(searchQuery, (newQuery) => {
  if (!newQuery) {
    filteredOptions.value = props.options
    return
  }
  const query = newQuery.toLowerCase()
  filteredOptions.value = props.options.filter(opt => {
    const label = getLabel(opt).toLowerCase()
    return label.includes(query)
  })
})

watch(() => props.options, (newOptions) => {
  filteredOptions.value = newOptions
}, { deep: true })

const handleClickOutside = (event) => {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target)) {
    isOpen.value = false
  }
}

const dropdownStyle = ref({})

const updateDropdownPosition = () => {
  if (dropdownRef.value && isOpen.value) {
    const rect = dropdownRef.value.getBoundingClientRect()
    const padding = 20
    const windowHeight = window.innerHeight
    
    // Calculate space below
    const spaceBelow = windowHeight - rect.bottom - padding
    const spaceAbove = rect.top - padding
    
    let maxHeight = 240 // Default max height
    let top = rect.bottom + 8
    
    if (spaceBelow < 200 && spaceAbove > spaceBelow) {
      // If space below is tight but space above is better, maybe open upwards?
      // For now, let's just cap the height to available space below or above.
      maxHeight = Math.min(240, spaceBelow)
      top = rect.bottom + 8
    } else {
      maxHeight = Math.min(240, spaceBelow)
      top = rect.bottom + 8
    }

    dropdownStyle.value = {
      top: `${top}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
      maxHeight: `${maxHeight}px`,
      display: 'flex',
      flexDirection: 'column'
    }
  }
}

watch(isOpen, (newVal) => {
  if (newVal) {
    updateDropdownPosition()
    window.addEventListener('scroll', updateDropdownPosition, { capture: true, passive: true })
    window.addEventListener('resize', updateDropdownPosition)
  } else {
    window.removeEventListener('scroll', updateDropdownPosition, true)
    window.removeEventListener('resize', updateDropdownPosition)
  }
})

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  filteredOptions.value = props.options
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  window.removeEventListener('scroll', updateDropdownPosition, true)
  window.removeEventListener('resize', updateDropdownPosition)
})
</script>

<template>
  <div class="relative w-full" ref="dropdownRef">
    <div 
      @click="toggleDropdown"
      class="w-full bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white flex items-center justify-between cursor-pointer hover:border-indigo-500/50 transition-all focus:ring-2 focus:ring-indigo-500"
    >
      <span v-if="modelValue" class="truncate">{{ selectedLabel }}</span>
      <span v-else class="text-slate-500 dark:text-gray-500 truncate">{{ placeholder }}</span>
      
      <div class="flex items-center gap-2">
        <X 
          v-if="modelValue" 
          :size="16" 
          @click="clearSelection"
          class="text-slate-400 hover:text-rose-500 transition-colors"
        />
        <ChevronDown 
          :size="18" 
          :class="{'rotate-180': isOpen}"
          class="text-slate-400 transition-transform duration-200" 
        />
      </div>
    </div>

    <!-- Dropdown Menu -->
    <Teleport to="body">
      <div 
        v-if="isOpen"
        :style="dropdownStyle"
        class="fixed z-[100] bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200"
      >
        <div class="p-2 border-b border-slate-300 dark:border-white/10">
          <div class="relative">
            <Search :size="16" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              v-model="searchQuery"
              type="text"
              placeholder="Cari..."
              class="w-full bg-slate-100 dark:bg-slate-800 border-none rounded-lg py-2 pl-10 pr-4 text-sm text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-indigo-500"
              @click.stop
            />
          </div>
        </div>
        
        <div v-if="filteredOptions.length > 0" class="flex-1 overflow-y-auto custom-scrollbar">
          <div 
            v-for="option in filteredOptions" 
            :key="getValue(option)"
            @click="selectOption(option)"
            class="px-4 py-2.5 text-sm cursor-pointer flex items-center justify-between hover:bg-indigo-500/10 transition-colors"
            :class="{'bg-indigo-500/5 text-indigo-600 dark:text-indigo-400 font-bold': modelValue === getValue(option), 'text-slate-600 dark:text-gray-300': modelValue !== getValue(option)}"
          >
            <span>{{ getLabel(option) }}</span>
            <Check v-if="modelValue === getValue(option)" :size="16" />
          </div>
        </div>
          
        <div v-if="filteredOptions.length === 0" class="px-4 py-8 text-center text-sm text-slate-500">
          Tidak ada hasil ditemukan
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(99, 102, 241, 0.2);
  border-radius: 10px;
}
</style>
