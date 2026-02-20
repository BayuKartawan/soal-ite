<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { History, Calendar, PlayCircle, Trash2, AlertTriangle, FilePlus, School, ListChecks, FileSpreadsheet } from 'lucide-vue-next'

const router = useRouter()
const historyList = ref([])
const appName = import.meta.env.VITE_APP_NAME || 'Pisiki'

onMounted(() => {
  const savedQuizHistory = JSON.parse(localStorage.getItem('quiz_history') || '[]')
  const savedKisiHistory = JSON.parse(localStorage.getItem('kisi_history') || '[]')
  
  // Tag each with its type if not already tagged
  const quizH = savedQuizHistory.map(item => ({ ...item, activityType: 'Soal' }))
  const kisiH = savedKisiHistory.map(item => ({ ...item, activityType: 'Kisi-kisi' }))
  
  // Merge and sort by date descending
  historyList.value = [...quizH, ...kisiH].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10)
})


const isVideoPlaying = ref(false)
const videoThumbnail = 'https://img.youtube.com/vi/HZGtnhqeL04/maxresdefault.jpg'


const viewHistory = (item) => {
  if (item.activityType === 'Kisi-kisi' || item.type === 'Kisi-kisi') {
    router.push({ path: '/kisi-kisi', query: { id: item.id } })
  } else {
    router.push({ path: '/buat-soal', query: { id: item.id } })
  }
}



const formatDate = (dateString) => {
  const date = new Date(dateString)
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

const getExamDisplayName = (item) => {
  if (item.examName === 'Input Manual') {
    return item.examNameCustom || 'Ujian Manual'
  }
  return item.examName || 'Latihan/Assessment'
}

const deleteItem = (e, item) => {
  e.stopPropagation()
  const storageKey = (item.activityType === 'Kisi-kisi' || item.type === 'Kisi-kisi') ? 'kisi_history' : 'quiz_history'
  
  // Filter local historyList
  historyList.value = historyList.value.filter(h => h.id !== item.id)
  
  // Filter localStorage
  const history = JSON.parse(localStorage.getItem(storageKey) || '[]')
  const updated = history.filter(h => h.id !== item.id)
  localStorage.setItem(storageKey, JSON.stringify(updated))
}

const clearAllHistory = () => {
  if (confirm('Apakah Anda yakin ingin menghapus semua riwayat (Soal & Kisi-kisi)? Tindakan ini tidak dapat dibatalkan.')) {
    historyList.value = []
    localStorage.removeItem('quiz_history')
    localStorage.removeItem('kisi_history')
  }
}
</script>

<template>
  <div class="space-y-8 animate-in fade-in duration-700">
    <div>
      <h1 class="text-3xl font-bold text-slate-900 dark:text-white mb-2">Selamat Datang di {{ appName }}</h1>
      <p class="text-slate-500 dark:text-gray-400">Solusi cerdas pembuatan kisi-kisi dan soal ujian otomatis ({{ appName }}).</p>
    </div>



    <div class="glass p-8 rounded-3xl border border-slate-300 dark:border-white/10 shadow-sm dark:shadow-none">
      <div class="flex items-center justify-between mb-6">
        <div class="flex items-center gap-4">
          <h2 class="text-xl font-bold text-slate-900 dark:text-white">Aktivitas Terakhir</h2>
          <span v-if="historyList.length > 0" class="text-xs text-slate-400 dark:text-gray-500 uppercase tracking-widest font-bold">Limit 10 Terakhir</span>
        </div>
        <button 
          v-if="historyList.length > 0"
          @click="clearAllHistory"
          class="flex items-center gap-2 px-4 py-2 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-all border border-red-200 dark:border-red-500/20"
        >
          <AlertTriangle :size="14" />
          Hapus Semua
        </button>
      </div>

      <div v-if="historyList.length === 0" class="py-12 text-center">
        <div class="w-16 h-16 bg-slate-100 dark:bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4">
          <History :size="24" class="text-slate-400 dark:text-gray-600" />
        </div>
        <p class="text-slate-500 dark:text-gray-500">Belum ada riwayat pembuatan soal.</p>
        <router-link to="/buat-soal" class="text-indigo-600 dark:text-indigo-400 hover:underline text-sm mt-2 inline-block">Mulai buat soal sekarang &rarr;</router-link>
      </div>

      <div v-else class="grid grid-cols-1 gap-4">
        <div 
          v-for="(item, index) in historyList" 
          :key="item.id" 
          @click="viewHistory(item)"
          class="group relative flex flex-col md:flex-row md:items-center gap-4 p-5 rounded-[24px] bg-white dark:bg-slate-900/40 hover:bg-slate-50 dark:hover:bg-indigo-500/5 border border-slate-200 dark:border-white/5 hover:border-indigo-500/30 dark:hover:border-indigo-500/30 transition-all cursor-pointer shadow-sm hover:shadow-xl hover:-translate-y-1"
        >
          <!-- Type Indicator Strip -->
          <div 
            class="absolute left-0 top-6 bottom-6 w-1 rounded-r-full"
            :class="item.activityType === 'Kisi-kisi' || item.type === 'Kisi-kisi' ? 'bg-amber-500' : 'bg-indigo-500'"
          ></div>

          <!-- Icon/Number -->
          <div class="flex-shrink-0 flex items-center gap-4">
            <div 
              class="w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg transition-transform group-hover:scale-110"
              :class="item.activityType === 'Kisi-kisi' || item.type === 'Kisi-kisi' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'"
            >
              <FileSpreadsheet v-if="item.activityType === 'Kisi-kisi' || item.type === 'Kisi-kisi'" :size="20" />
              <FilePlus v-else :size="20" />
            </div>
            
            <div class="md:hidden flex-1">
              <span 
                :class="item.activityType === 'Kisi-kisi' || item.type === 'Kisi-kisi' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' : 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20'" 
                class="text-[10px] uppercase font-black px-2 py-0.5 rounded-lg border tracking-wider mb-1 inline-block"
              >
                {{ item.activityType || item.type }}
              </span>
              <h3 class="text-slate-900 dark:text-slate-100 font-bold truncate leading-tight">{{ item.subject }}</h3>
              <p class="text-[10px] text-slate-500 dark:text-gray-400 mt-0.5 truncate">{{ getExamDisplayName(item) }}</p>
            </div>
          </div>

          <!-- Desktop Content -->
          <div class="flex-1 min-w-0">
            <div class="hidden md:flex items-center gap-3 mb-1.5">
              <span 
                :class="item.activityType === 'Kisi-kisi' || item.type === 'Kisi-kisi' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20'" 
                class="text-[10px] uppercase font-bold px-2.5 py-1 rounded-full border tracking-wide"
              >
                {{ item.activityType || item.type }}
              </span>
              <h3 class="text-lg font-bold text-slate-900 dark:text-white truncate">
                {{ item.subject }}
              </h3>
              <p class="text-xs text-slate-500 dark:text-indigo-400 font-medium -mt-1 mb-1 truncate">
                {{ getExamDisplayName(item) }}
              </p>
            </div>
            
            <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div class="flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-white/5 rounded-lg border border-slate-200 dark:border-white/5">
                <School :size="12" class="text-slate-400" />
                <span class="text-xs font-bold text-slate-600 dark:text-slate-400">Kelas {{ item.grade }}</span>
              </div>
              <div class="flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-white/5 rounded-lg border border-slate-200 dark:border-white/5">
                <ListChecks :size="12" class="text-slate-400" />
                <span class="text-xs font-bold text-slate-600 dark:text-slate-400">{{ item.count }} Item</span>
              </div>
              <div class="flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
                <Calendar :size="12" />
                <span class="text-xs font-medium">{{ formatDate(item.date) }}</span>
              </div>
            </div>
          </div>

          <!-- Actions -->
          <div class="flex items-center justify-between md:justify-end gap-3 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-white/5">
            <div class="px-3 py-1 bg-slate-100 dark:bg-white/5 rounded-full border border-slate-200 dark:border-white/10 text-[10px] font-bold text-slate-500 dark:text-slate-400">
              {{ item.model }}
            </div>
            <button 
              @click.stop="deleteItem($event, item)"
              title="Hapus riwayat"
              class="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-all"
            >
              <Trash2 :size="18" />
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="glass p-8 rounded-3xl border border-slate-300 dark:border-white/10 shadow-sm dark:shadow-none">
      <div class="flex items-center gap-3 mb-6">
        <div class="p-2 bg-red-500/10 text-red-500 rounded-xl">
          <PlayCircle :size="24" />
        </div>
        <h2 class="text-xl font-bold text-slate-900 dark:text-white">Tutorial Pemakaian</h2>
      </div>
      <div class="aspect-video rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-slate-900/50 relative group cursor-pointer" @click="isVideoPlaying = true">
        <template v-if="!isVideoPlaying">
          <img 
            :src="videoThumbnail" 
            alt="Video Tutorial Thumbnail" 
            class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div class="absolute inset-0 bg-slate-900/80 flex items-center justify-center transition-colors group-hover:bg-slate-900/40">
            <div class="w-20 h-20 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center border border-white/30 transform transition-all duration-300 group-hover:scale-110 group-hover:bg-white/40">
              <PlayCircle :size="48" class="text-white fill-white/20" />
            </div>
          </div>
          <div class="absolute bottom-4 left-6 right-6">
            <p class="text-white font-medium text-lg drop-shadow-md">Tonton Tutorial Penggunaan</p>
            <p class="text-white/80 text-sm">Pelajari cara lengkap membuat kisi-kisi dan soal otomatis</p>
          </div>
        </template>
        <iframe 
          v-else
          width="100%" 
          height="100%" 
          src="https://www.youtube.com/embed/HZGtnhqeL04?si=X6hvzbUfLT2kmaR1&autoplay=1" 
          title="YouTube video player" 
          frameborder="0" 
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" 
          referrerpolicy="strict-origin-when-cross-origin"
          allowfullscreen
          class="w-full h-full"
        ></iframe>
      </div>
    </div>
  </div>
</template>
