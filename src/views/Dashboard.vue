<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { Brain, ListChecks, History, Calendar } from 'lucide-vue-next'

const router = useRouter()
const historyList = ref([])

onMounted(() => {
  const savedHistory = localStorage.getItem('quiz_history')
  if (savedHistory) {
    historyList.value = JSON.parse(savedHistory)
  }
})

const viewHistory = (id) => {
  router.push({ path: '/generate', query: { id } })
}

const stats = computed(() => [
  { 
    label: 'Riwayat Tersimpan', 
    value: historyList.value.length.toString(), 
    icon: ListChecks, 
    color: 'text-blue-400', 
    bg: 'bg-blue-400/10' 
  },
  { 
    label: 'Materi Terakhir', 
    value: historyList.value.length > 0 ? historyList.value[0].subject : '-', 
    icon: Brain, 
    color: 'text-purple-400', 
    bg: 'bg-purple-400/10' 
  },
  { 
    label: 'Sesi Terakhir', 
    value: historyList.value.length > 0 ? formatDate(historyList.value[0].date) : '-', 
    icon: History, 
    color: 'text-indigo-400', 
    bg: 'bg-indigo-400/10' 
  },
])

const formatDate = (dateString) => {
  const date = new Date(dateString)
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}
</script>

<template>
  <div class="space-y-8 animate-in fade-in duration-700">
    <div>
      <h1 class="text-3xl font-bold text-slate-900 dark:text-white mb-2">Selamat Datang Pisikidibi</h1>
      <p class="text-slate-500 dark:text-gray-400">Piaq soil kinci kisi-kisi dibinti kicirdisin piaan (Pisikidibi)</p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div v-for="stat in stats" :key="stat.label" class="glass p-6 rounded-3xl border border-slate-300 dark:border-white/10 hover:border-indigo-500/50 transition-all group shadow-sm dark:shadow-none">
        <div class="flex items-center justify-between mb-4">
          <div :class="['p-3 rounded-2xl', stat.bg, stat.color]">
            <component :is="stat.icon" :size="24" />
          </div>
        </div>
        <p class="text-slate-500 dark:text-gray-400 text-sm mb-1 font-medium">{{ stat.label }}</p>
        <p class="text-2xl font-bold text-slate-900 dark:text-white">{{ stat.value }}</p>
      </div>
    </div>

    <div class="glass p-8 rounded-3xl border border-slate-300 dark:border-white/10 shadow-sm dark:shadow-none">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">Aktivitas Terakhir</h2>
        <span class="text-xs text-slate-400 dark:text-gray-500 uppercase tracking-widest font-bold">Limit 10 Terakhir</span>
      </div>

      <div v-if="historyList.length === 0" class="py-12 text-center">
        <div class="w-16 h-16 bg-slate-100 dark:bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4">
          <History :size="24" class="text-slate-400 dark:text-gray-600" />
        </div>
        <p class="text-slate-500 dark:text-gray-500">Belum ada riwayat pembuatan soal.</p>
        <router-link to="/generate" class="text-indigo-600 dark:text-indigo-400 hover:underline text-sm mt-2 inline-block">Mulai buat soal sekarang &rarr;</router-link>
      </div>

      <div v-else class="space-y-4">
        <div 
          v-for="(item, index) in historyList" 
          :key="item.id" 
          @click="viewHistory(item.id)"
          class="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-2xl hover:bg-slate-50 dark:hover:bg-white/5 transition-colors group border border-transparent hover:border-slate-300 dark:hover:border-white/5 cursor-pointer"
        >
          <div class="flex items-center gap-4 w-full sm:w-auto">
            <div class="w-10 h-10 sm:w-12 sm:h-12 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl flex items-center justify-center font-bold flex-shrink-0">
              {{ index + 1 }}
            </div>
            <div class="flex-1 min-w-0">
              <h3 class="text-slate-900 dark:text-white font-medium truncate">{{ item.subject }} - Kelas {{ item.grade }}</h3>
              <p class="text-xs sm:text-sm text-slate-500 dark:text-gray-400 truncate">{{ item.count }} Soal • {{ item.type }} • {{ item.model }}</p>
            </div>
          </div>
          <div class="flex flex-row sm:flex-col justify-between items-center sm:items-end w-full sm:w-auto mt-2 sm:mt-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-white/5">
            <div class="flex items-center gap-1 text-[10px] sm:text-xs text-slate-400 dark:text-gray-500 mb-0 sm:mb-1">
              <Calendar :size="12" />
              {{ formatDate(item.date) }}
            </div>
            <span class="text-[10px] bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-gray-400 px-2 py-0.5 rounded border border-slate-300 dark:border-white/5 whitespace-nowrap">{{ item.curriculum }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
