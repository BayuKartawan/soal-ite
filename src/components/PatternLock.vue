<script setup>
import { ref, onMounted, onUnmounted } from 'vue'

const emit = defineEmits(['complete', 'error'])

const dots = Array.from({ length: 9 }, (_, i) => ({
  id: i,
  x: (i % 3) * 100 + 50,
  y: Math.floor(i / 3) * 100 + 50
}))

const selectedDots = ref([])
const isDragging = ref(false)
const mousePos = ref({ x: 0, y: 0 })
const container = ref(null)

const getTouchPos = (e) => {
  const rect = container.value.getBoundingClientRect()
  const touch = e.touches[0]
  return {
    x: touch.clientX - rect.left,
    y: touch.clientY - rect.top
  }
}

const getMousePos = (e) => {
  const rect = container.value.getBoundingClientRect()
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  }
}

const checkDotCollision = (pos) => {
  const dotRadius = 30
  for (const dot of dots) {
    const dist = Math.hypot(dot.x - pos.x, dot.y - pos.y)
    if (dist < dotRadius) {
      if (!selectedDots.value.includes(dot.id)) {
        selectedDots.value.push(dot.id)
        // Add haptic feedback if available
        if (window.navigator && window.navigator.vibrate) {
          window.navigator.vibrate(20)
        }
      }
      return
    }
  }
}

const handleStart = (e) => {
  isDragging.value = true
  const pos = e.type.startsWith('touch') ? getTouchPos(e) : getMousePos(e)
  mousePos.value = pos
  selectedDots.value = []
  checkDotCollision(pos)
}

const handleMove = (e) => {
  if (!isDragging.value) return
  const pos = e.type.startsWith('touch') ? getTouchPos(e) : getMousePos(e)
  mousePos.value = pos
  checkDotCollision(pos)
}

const handleEnd = () => {
  if (!isDragging.value) return
  isDragging.value = false
  if (selectedDots.value.length > 0) {
    submitPattern()
  }
}

const submitPattern = () => {
  emit('complete', [...selectedDots.value])
}

// Support clicking one by one
const handleDotClick = (dotId) => {
  if (isDragging.value) return
  
  if (!selectedDots.value.includes(dotId)) {
    selectedDots.value.push(dotId)
    // Add haptic feedback if available
    if (window.navigator && window.navigator.vibrate) {
      window.navigator.vibrate(20)
    }
  }
}

const reset = () => {
  selectedDots.value = []
}

defineExpose({ reset })
</script>

<template>
  <div class="flex flex-col items-center gap-8">
    <div 
      ref="container"
      class="relative w-[300px] h-[300px] bg-white/5 dark:bg-slate-900/50 backdrop-blur-md rounded-3xl border border-white/10 shadow-2xl touch-none select-none cursor-crosshair overflow-hidden"
      @mousedown="handleStart"
      @touchstart.prevent="handleStart"
      @mousemove="handleMove"
      @touchmove.prevent="handleMove"
      @mouseup="handleEnd"
      @touchend="handleEnd"
    >
      <!-- Connection Lines -->
      <svg class="absolute inset-0 w-full h-full pointer-events-none">
        <path
          v-if="selectedDots.length > 0"
          :d="selectedDots.map((id, i) => {
            const dot = dots[id]
            return (i === 0 ? 'M' : 'L') + ` ${dot.x} ${dot.y}`
          }).join(' ')"
          fill="none"
          stroke="currentColor"
          stroke-width="5"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="text-indigo-500 drop-shadow-[0_0_8px_rgba(99,102,241,0.5)]"
        />
        <!-- Line to mouse/touch -->
        <line
          v-if="isDragging && selectedDots.length > 0"
          :x1="dots[selectedDots[selectedDots.length - 1]].x"
          :y1="dots[selectedDots[selectedDots.length - 1]].y"
          :x2="mousePos.x"
          :y2="mousePos.y"
          stroke="currentColor"
          stroke-width="5"
          stroke-linecap="round"
          class="text-indigo-500/50"
        />
      </svg>

      <!-- Dots -->
      <div 
        v-for="dot in dots" 
        :key="dot.id"
        class="absolute -translate-x-1/2 -translate-y-1/2 w-20 h-20 flex items-center justify-center transition-all duration-200"
        :style="{ left: dot.x + 'px', top: dot.y + 'px' }"
        @click="handleDotClick(dot.id)"
      >
        <div 
          class="w-4 h-4 rounded-full transition-all duration-300"
          :class="[
            selectedDots.includes(dot.id) 
              ? 'bg-indigo-500 scale-125 shadow-[0_0_15px_rgba(99,102,241,0.8)]' 
              : 'bg-slate-300 dark:bg-slate-700'
          ]"
        ></div>
        <!-- Outer circle on hover or selected -->
        <div 
          class="absolute inset-0 rounded-full border-2 transition-all duration-300"
          :class="[
            selectedDots.includes(dot.id)
              ? 'border-indigo-500/50 scale-100'
              : 'border-transparent group-hover:border-slate-300 dark:group-hover:border-slate-700 scale-50'
          ]"
        ></div>
      </div>
    </div>
    
    <div class="flex items-center gap-4">
      <button 
        v-if="selectedDots.length > 0"
        @click="reset"
        class="px-6 py-3 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-gray-300 rounded-xl font-bold transition-all active:scale-95"
      >
        Ulang
      </button>
      <button 
        v-if="!isDragging && selectedDots.length > 0"
        @click="submitPattern"
        class="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/25 transition-all active:scale-95 flex items-center gap-2"
      >
        <span>Masuk</span>
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
      </button>
    </div>
  </div>
</template>

<style scoped>
.cursor-crosshair {
  cursor: crosshair;
}
</style>
