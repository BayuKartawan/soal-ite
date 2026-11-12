<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, computed, type CSSProperties } from 'vue'
import { Check, ChevronDown, Search, X } from 'lucide-vue-next'

export interface SelectOptionObject {
  label?: string
  value?: string | number
  [key: string]: any
}

export type SelectOption = string | number | SelectOptionObject

interface Props {
  modelValue?: string | number
  options: SelectOption[]
  placeholder?: string
  label?: string
  clearable?: boolean
  customClass?: string
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  placeholder: 'Pilih...',
  label: '',
  clearable: true,
  customClass: ''
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | number): void
}>()

const isOpen = ref<boolean>(false)
const searchQuery = ref<string>('')
const filteredOptions = ref<SelectOption[]>([])
const dropdownRef = ref<HTMLElement | null>(null)
const menuRef = ref<HTMLElement | null>(null)

const getLabel = (option: SelectOption): string => {
  if (typeof option === 'string' || typeof option === 'number') return String(option)
  return String(option.label || option.value || '')
}

const getValue = (option: SelectOption): string | number => {
  if (typeof option === 'string' || typeof option === 'number') return option
  return option.value !== undefined ? option.value : ''
}

const isSelected = (option: SelectOption): boolean => {
  return String(getValue(option)) === String(props.modelValue)
}

const selectedLabel = computed<string>(() => {
  const selected = props.options.find(opt => String(getValue(opt)) === String(props.modelValue))
  return selected ? getLabel(selected) : ''
})

const toggleDropdown = (): void => {
  isOpen.value = !isOpen.value
  if (isOpen.value) {
    searchQuery.value = ''
    filteredOptions.value = props.options
  }
}

const selectOption = (option: SelectOption): void => {
  emit('update:modelValue', getValue(option))
  isOpen.value = false
}

const clearSelection = (e: MouseEvent): void => {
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

const handleClickOutside = (event: MouseEvent): void => {
  const target = event.target as Node | null
  const isInsideTrigger = dropdownRef.value && dropdownRef.value.contains(target)
  const isInsideMenu = menuRef.value && menuRef.value.contains(target)
  if (!isInsideTrigger && !isInsideMenu) {
    isOpen.value = false
  }
}

const dropdownStyle = ref<CSSProperties>({})

const updateDropdownPosition = (): void => {
  if (dropdownRef.value && isOpen.value) {
    const rect = dropdownRef.value.getBoundingClientRect()
    const padding = 20
    const windowHeight = window.innerHeight
    const windowWidth = window.innerWidth
    
    // Calculate space below
    const spaceBelow = windowHeight - rect.bottom - padding
    const spaceAbove = rect.top - padding
    
    let maxHeight = 240
    const calculatedLeft = Math.max(8, Math.min(rect.left, windowWidth - rect.width - 8))
    
    if (spaceBelow < 180 && spaceAbove > spaceBelow) {
      maxHeight = Math.min(240, spaceAbove)
      dropdownStyle.value = {
        bottom: `${windowHeight - rect.top + 8}px`,
        left: `${calculatedLeft}px`,
        width: `${rect.width}px`,
        maxHeight: `${maxHeight}px`,
        display: 'flex',
        flexDirection: 'column'
      }
    } else {
      maxHeight = Math.min(240, spaceBelow)
      dropdownStyle.value = {
        top: `${rect.bottom + 8}px`,
        left: `${calculatedLeft}px`,
        width: `${rect.width}px`,
        maxHeight: `${maxHeight}px`,
        display: 'flex',
        flexDirection: 'column'
      }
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
      :class="[
        'w-full flex items-center justify-between cursor-pointer transition-all focus:ring-2 focus:ring-indigo-500',
        customClass || 'bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-white/5 rounded-xl py-2 px-4 text-sm text-slate-900 dark:text-white hover:border-indigo-500/50'
      ]"
    >
      <div class="flex items-center gap-2 min-w-0 flex-1 mr-2">
        <slot name="prefix"></slot>
        <span v-if="modelValue !== undefined && modelValue !== ''" class="truncate">{{ selectedLabel }}</span>
        <span v-else class="text-slate-500 dark:text-gray-500 truncate">{{ placeholder }}</span>
      </div>
      
      <div class="flex items-center gap-1.5 shrink-0">
        <X 
          v-if="clearable && modelValue !== undefined && modelValue !== ''" 
          :size="15" 
          @click="clearSelection"
          class="text-slate-400 hover:text-rose-500 transition-colors"
        />
        <ChevronDown 
          :size="16" 
          :class="{'rotate-180': isOpen}"
          class="text-slate-400 transition-transform duration-200" 
        />
      </div>
    </div>

    <!-- Dropdown Menu -->
    <Teleport to="body">
      <div 
        v-if="isOpen"
        ref="menuRef"
        :style="dropdownStyle"
        class="fixed z-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200"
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
            :class="{'bg-indigo-500/5 text-indigo-600 dark:text-indigo-400 font-bold': isSelected(option), 'text-slate-600 dark:text-gray-300': !isSelected(option)}"
          >
            <span>{{ getLabel(option) }}</span>
            <Check v-if="isSelected(option)" :size="16" />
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
