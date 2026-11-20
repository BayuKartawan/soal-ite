<script setup lang="ts">
definePageMeta({
  name: 'Direktori'
})

import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { 
  FolderOpen, FileText, FileSpreadsheet, Sparkles, Trash2, Search, 
  Filter, Plus, Clock, ChevronLeft, ChevronRight, MoreVertical, 
  PenLine, Download, FilePlus,
  ClipboardList, ChevronDown, ListChecks, User
} from 'lucide-vue-next'
import ConfirmModal from '../../components/ConfirmModal.vue'
import ApiKeyModal from '../../components/ApiKeyModal.vue'
import SearchableSelect from '../../components/SearchableSelect.vue'
import { useNotification } from '../../composables/useNotification'
import { useAuth } from '~/composables/useAuth'
import { d1Client } from '~/services/d1Client'

interface HistoryItem {
  id: string | number
  subject?: string
  examName?: string
  examNameCustom?: string
  grade?: string
  curriculum?: string
  count?: number
  results?: any[]
  date: string
  model?: string
  creatorName?: string
  creatorUsername?: string
  userId?: number
  [key: string]: any
}

interface DirectoryFile {
  id: string | number
  type: 'manual' | 'ai' | 'kisi'
  icon: any
  title: string
  subtitle: string
  grade?: string
  curriculum?: string
  academicYear?: string
  count: number
  date: string
  model?: string
  storageKey: 'quiz_history' | 'kisi_history'
  badge: string
  badgeClass: string
  iconClass: string
  hasKisiKisi?: boolean
  creatorName?: string
  userId?: number
}

interface ToastState {
  show: boolean
  message: string
  type: 'success' | 'error' | 'info'
}

import { currentApiKey, loadApiKey } from '../../composables/useCommonData'

const router = useRouter()
const confirmModal = ref<any>(null)
const showApiKeyModal = ref<boolean>(false)

const checkApiKey = async (): Promise<boolean> => {
  const key = currentApiKey.value || await loadApiKey()
  return !!(key && key.trim())
}

const handleCreateSoalAi = async (): Promise<void> => {
  showCreateDropdown.value = false
  const hasKey = await checkApiKey()
  if (!hasKey) {
    showApiKeyModal.value = true
    return
  }
  router.push('/direktori/soal-ai')
}

const searchQuery = ref<string>('')
const sortBy = ref<'newest' | 'oldest' | 'name'>('newest') // 'newest', 'oldest', 'name'
const sortOptions = [
  { label: 'Terbaru', value: 'newest' },
  { label: 'Terlama', value: 'oldest' },
  { label: 'Nama A-Z', value: 'name' }
]
const showCreateDropdown = ref<boolean>(false)
const activeMenu = ref<{ file: DirectoryFile; top: number; right: number } | null>(null)

const { user } = useAuth()
const isAdmin = computed<boolean>(() => {
  const role = user.value?.role?.toLowerCase()
  const uname = user.value?.username?.toLowerCase()
  return role === 'admin' || uname === 'admin'
})
const selectedTeacherFilter = ref<string>('all')

const quizHistory = ref<HistoryItem[]>([])
const kisiHistory = ref<HistoryItem[]>([])
const { showToast, notify } = useNotification()

const isLoadingData = ref<boolean>(true)

const loadData = async (forceRefresh: boolean = false): Promise<void> => {
  isLoadingData.value = true
  try {
    const [quizzes, kisi] = await Promise.all([
      d1Client.getQuizzes(undefined, { forceRefresh }),
      d1Client.getKisiKisi(undefined, undefined, { forceRefresh })
    ])

    quizHistory.value = (quizzes || []).map((q: any) => ({
      ...q,
      examName: q.exam_name || q.examName,
      examNameCustom: q.exam_name_custom || q.examNameCustom,
      date: q.created_at || q.date || new Date().toISOString(),
      count: q.total_count ?? q.count ?? (q.results ? q.results.length : 0),
      creatorName: q.creator_name || q.creator_username,
      userId: q.user_id
    }))

    kisiHistory.value = (kisi || []).map((k: any) => ({
      ...k,
      examName: k.exam_name || k.examName,
      examNameCustom: k.exam_name_custom || k.examNameCustom,
      date: k.created_at || k.date || new Date().toISOString(),
      count: k.total_soal ?? k.count ?? (k.results ? k.results.length : 0),
      creatorName: k.creator_name || k.creator_username,
      userId: k.user_id
    }))
  } catch (err: any) {
    console.error('Gagal mengambil data dari Cloudflare D1:', err)
  } finally {
    isLoadingData.value = false
  }
}

const toggleMenu = (file: DirectoryFile, event: MouseEvent): void => {
  event.stopPropagation()
  if (activeMenu.value?.file.id === file.id) {
    activeMenu.value = null
    return
  }
  const button = (event.currentTarget as HTMLElement) || (event.target as HTMLElement).closest('button')
  if (!button) return
  const rect = button.getBoundingClientRect()
  
  const menuHeight = 240
  const spaceBelow = window.innerHeight - rect.bottom
  const openUpward = spaceBelow < menuHeight && rect.top > menuHeight

  activeMenu.value = {
    file,
    top: Math.round(openUpward ? Math.max(10, rect.top - menuHeight) : rect.bottom + 6),
    right: Math.round(Math.max(16, window.innerWidth - rect.right))
  }
}

const closeMenu = (): void => {
  activeMenu.value = null
}

const handleOpenFile = (file: DirectoryFile): void => {
  closeMenu()
  openFile(file)
}

const openKisiKisi = (file: DirectoryFile): void => {
  closeMenu()
  router.push({ path: '/direktori/kisi-kisi', query: { quizId: file.id } })
}

const openLembarJawaban = (file: DirectoryFile): void => {
  closeMenu()
  router.push({ path: '/direktori/lembar-jawaban', query: { id: file.id } })
}

const openRekapJawaban = (file: DirectoryFile): void => {
  closeMenu()
  router.push({ path: '/direktori/rekap-jawaban', query: { quizId: file.id } })
}

const handleDelete = (file: DirectoryFile): void => {
  closeMenu()
  deleteFile(file)
}

const handleOutsideClick = (e: MouseEvent): void => {
  const target = e.target as HTMLElement | null
  if (target && !target.closest('#create-dropdown-container')) {
    showCreateDropdown.value = false
  }
}

const handleKeydown = (e: KeyboardEvent): void => {
  if (e.key === 'Escape') {
    closeMenu()
    showCreateDropdown.value = false
  }
}

onMounted(() => {
  loadData()
  window.addEventListener('storage', loadData)
  document.addEventListener('click', handleOutsideClick)
  document.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('storage', loadData)
  document.removeEventListener('click', handleOutsideClick)
  document.removeEventListener('keydown', handleKeydown)
})

/**
 * Ambil singkatan zona waktu perangkat pengguna (WIB, WITA, WIT, atau GMT offset)
 */
const getTimezoneLabel = (): string => {
  try {
    const offset = -new Date().getTimezoneOffset()
    if (offset === 420) return 'WIB'
    if (offset === 480) return 'WITA'
    if (offset === 540) return 'WIT'
    const hours = offset / 60
    return hours >= 0 ? `GMT+${hours}` : `GMT${hours}`
  } catch {
    return ''
  }
}

/**
 * Konversi string tanggal/waktu dari database SQLite D1 ke objek Date lokal pengguna yang tepat.
 * SQLite datetime('now') menghasilkan format 'YYYY-MM-DD HH:MM:SS' dalam UTC tanpa akhiran 'Z'.
 * Jika diparsing langsung oleh new Date(), JavaScript memperlakukannya sebagai waktu lokal (bukan UTC),
 * sehingga jam yang tampil salah (mengikuti angka UTC server mentah).
 * Dengan menambahkan 'Z', browser mengonversinya secara otomatis ke zona waktu lokal tempat pengguna berada.
 */
const parseToLocalDate = (dateStr?: string | number | Date): Date | null => {
  if (!dateStr) return null
  if (dateStr instanceof Date) return isNaN(dateStr.getTime()) ? null : dateStr
  if (typeof dateStr === 'number') {
    const d = new Date(dateStr)
    return isNaN(d.getTime()) ? null : d
  }
  let str = String(dateStr).trim()
  if (!str) return null

  // Jika format SQLite 'YYYY-MM-DD HH:MM:SS' atau 'YYYY-MM-DDTHH:MM:SS' tanpa penanda zona waktu
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(str)) {
    str = str.replace(' ', 'T') + 'Z'
  }

  const d = new Date(str)
  return isNaN(d.getTime()) ? null : d
}

const getAcademicYear = (dateStr?: string, storedYear?: string): string => {
  if (storedYear) return storedYear
  const d = parseToLocalDate(dateStr)
  if (!d) return '-'
  const year = d.getFullYear()
  const month = d.getMonth() + 1
  const startYear = month >= 7 ? year : year - 1
  return `${startYear}/${startYear + 1}`
}

// Combine all files into a unified list
const allFiles = computed<DirectoryFile[]>(() => {
  const files: DirectoryFile[] = []

  const checkHasKisiKisi = (item: HistoryItem): boolean => {
    if (item.kisiKisi && Array.isArray(item.kisiKisi.results) && item.kisiKisi.results.length > 0) {
      return true
    }
    return kisiHistory.value.some(k => 
      (k.quizId && k.quizId.toString() === item.id.toString()) ||
      (k.id && k.id.toString() === item.id.toString()) ||
      (k.subject === item.subject && k.grade === item.grade && (k.examName === item.examName || !k.examName))
    )
  }

  // Add quiz history (AI + manual)
  quizHistory.value.forEach(item => {
    const isManual = item.model === 'manual'
    files.push({
      id: item.id,
      type: isManual ? 'manual' : 'ai',
      icon: isManual ? PenLine : Sparkles,
      title: item.subject || 'Tanpa Judul',
      subtitle: item.examName === 'Input Manual' ? (item.examNameCustom || 'Input Manual') : (item.examName || ''),
      grade: item.grade,
      curriculum: item.curriculum,
      academicYear: getAcademicYear(item.date, item.academicYear || item.thn_ajaran),
      count: item.count || (item.results ? item.results.length : 0),
      date: item.date,
      model: item.model,
      storageKey: 'quiz_history',
      badge: isManual ? 'Manual' : 'AI',
      badgeClass: isManual 
        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' 
        : 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
      iconClass: isManual
        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
        : 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
      hasKisiKisi: checkHasKisiKisi(item),
      creatorName: item.creatorName,
      userId: item.userId
    })
  })

  return files
})

const teacherList = computed(() => {
  const teachers = new Map<string, string>()
  allFiles.value.forEach(f => {
    if (f.userId) {
      teachers.set(String(f.userId), f.creatorName || `Guru ID: ${f.userId}`)
    }
  })
  return Array.from(teachers.entries()).map(([id, name]) => ({ id, name }))
})

const teacherFilterOptions = computed(() => [
  { label: `Semua Guru (${allFiles.value.length})`, value: 'all' },
  ...teacherList.value.map(t => {
    const count = allFiles.value.filter(f => String(f.userId) === String(t.id)).length
    return {
      label: `${t.name} (${count})`,
      value: String(t.id)
    }
  })
])

const filteredFiles = computed<DirectoryFile[]>(() => {
  let result = [...allFiles.value]

  // Filter Guru spesifik (untuk Admin)
  if (isAdmin.value && selectedTeacherFilter.value && selectedTeacherFilter.value !== 'all') {
    result = result.filter(f => String(f.userId) === String(selectedTeacherFilter.value))
  }

  // Search
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase()
    result = result.filter(f => 
      f.title.toLowerCase().includes(q) || 
      f.subtitle.toLowerCase().includes(q) ||
      f.curriculum?.toLowerCase().includes(q) ||
      f.academicYear?.toLowerCase().includes(q) ||
      f.creatorName?.toLowerCase().includes(q)
    )
  }

  // Sort
  if (sortBy.value === 'newest') {
    result.sort((a, b) => {
      const timeA = parseToLocalDate(b.date)?.getTime() || 0
      const timeB = parseToLocalDate(a.date)?.getTime() || 0
      return timeA - timeB
    })
  } else if (sortBy.value === 'oldest') {
    result.sort((a, b) => {
      const timeA = parseToLocalDate(a.date)?.getTime() || 0
      const timeB = parseToLocalDate(b.date)?.getTime() || 0
      return timeA - timeB
    })
  } else if (sortBy.value === 'name') {
    result.sort((a, b) => a.title.localeCompare(b.title))
  }

  return result
})

const itemsPerPage = ref<number>(20)
const currentPage = ref<number>(1)
const tableTopRef = ref<HTMLElement | null>(null)

const totalPages = computed<number>(() => {
  return Math.ceil(filteredFiles.value.length / itemsPerPage.value) || 1
})

const paginatedFiles = computed<DirectoryFile[]>(() => {
  const start = (currentPage.value - 1) * itemsPerPage.value
  return filteredFiles.value.slice(start, start + itemsPerPage.value)
})

const visiblePages = computed<(number | string)[]>(() => {
  const total = totalPages.value
  const current = currentPage.value
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, '...', total]
  }
  if (current >= total - 3) {
    return [1, '...', total - 4, total - 3, total - 2, total - 1, total]
  }
  return [1, '...', current - 1, current, current + 1, '...', total]
})

const goToPage = async (page: number): Promise<void> => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
    await nextTick()
    if (tableTopRef.value) {
      tableTopRef.value.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}

watch([searchQuery, sortBy, selectedTeacherFilter], () => {
  currentPage.value = 1
})

watch(totalPages, (newTotal) => {
  if (currentPage.value > newTotal) {
    currentPage.value = Math.max(1, newTotal)
  }
})

const formatDate = (dateStr?: string): string => {
  const d = parseToLocalDate(dateStr)
  if (!d) return '-'
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

const formatTime = (dateStr?: string, includeTz: boolean = true): string => {
  const d = parseToLocalDate(dateStr)
  if (!d) return '-'
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  const tz = includeTz ? getTimezoneLabel() : ''
  return tz ? `${hours}:${minutes} ${tz}` : `${hours}:${minutes}`
}

const openFile = (file: DirectoryFile): void => {
  if (file.type === 'kisi') {
    // Navigate to kisi-kisi view with the history id
    router.push({ path: '/direktori/kisi-kisi', query: { id: file.id } })
  } else if (file.type === 'manual') {
    // Navigate to soal-manual view with the history id
    router.push({ path: '/direktori/soal-manual', query: { id: file.id } })
  } else {
    // Navigate to soal-ai view with the history id (konfigurasi lengkap dengan materi)
    if (!checkApiKey()) {
      showApiKeyModal.value = true
      return
    }
    router.push({ path: '/direktori/soal-ai', query: { id: file.id } })
  }
}

const deleteFile = async (file: DirectoryFile): Promise<void> => {
  const result = await confirmModal.value.show(
    'Hapus File',
    `Apakah Anda yakin ingin menghapus "${file.title}" (${file.badge})? Data yang dihapus tidak dapat dikembalikan.`,
    'Ya, Hapus',
    'Batal'
  )
  if (!result) return

  try {
    if (file.storageKey === 'quiz_history') {
      await d1Client.deleteQuiz(file.id)
    } else if (file.storageKey === 'kisi_history') {
      await d1Client.deleteKisiKisi(file.id)
    }
  } catch (err) {
    console.warn('Gagal menghapus di D1:', err)
  }

  // Bersihkan juga dari localStorage jika ada data lama
  try {
    if (typeof localStorage !== 'undefined') {
      const qh = JSON.parse(localStorage.getItem('quiz_history') || '[]')
      localStorage.setItem('quiz_history', JSON.stringify(qh.filter((h: any) => h.id.toString() !== file.id.toString())))
      const kh = JSON.parse(localStorage.getItem('kisi_history') || '[]')
      localStorage.setItem('kisi_history', JSON.stringify(kh.filter((h: any) => h.id.toString() !== file.id.toString())))
    }
  } catch {}

  await loadData()
  showToast('File berhasil dihapus dari database!', 'success')
}

const navigateToBuatSoal = (): void => {
  router.push('/direktori/soal-ai')
}
</script>

<template>
  <div class="space-y-8 animate-in fade-in duration-500 pb-20">

    <!-- Action & Search Toolbar -->
    <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
      <!-- Search Input -->
      <div class="relative flex-1 flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-xs focus-within:ring-2 focus-within:ring-indigo-500/50 focus-within:border-indigo-500/50 transition-all">
        <Search :size="18" class="absolute left-4 text-slate-400 pointer-events-none" />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Cari soal atau kisi-kisi..."
          class="w-full bg-transparent py-3 pl-11 pr-4 text-sm text-slate-900 dark:text-white outline-none placeholder:text-slate-400"
        />
      </div>

      <!-- Filter Guru (Khusus Mode Admin) -->
      <div v-if="isAdmin && teacherList.length > 0" class="w-full sm:w-56 shrink-0">
        <SearchableSelect
          v-model="selectedTeacherFilter"
          :options="teacherFilterOptions"
          placeholder="Filter Guru..."
          :clearable="false"
          custom-class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl py-3 px-4 text-sm text-slate-700 dark:text-gray-300 shadow-xs hover:border-indigo-500/50 font-medium"
        >
          <template #prefix>
            <User :size="15" class="text-slate-400 shrink-0" />
          </template>
        </SearchableSelect>
      </div>

      <!-- Filter / Sort Dropdown -->
      <div class="w-full sm:w-48 shrink-0">
        <SearchableSelect
          v-model="sortBy"
          :options="sortOptions"
          placeholder="Urutkan..."
          :clearable="false"
          custom-class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl py-3 px-4 text-sm text-slate-700 dark:text-gray-300 shadow-xs hover:border-indigo-500/50 font-medium"
        >
          <template #prefix>
            <Filter :size="15" class="text-slate-400 shrink-0" />
          </template>
        </SearchableSelect>
      </div>

      <!-- Buat Dokumen Button (Dropdown) -->
      <div id="create-dropdown-container" class="relative shrink-0">
        <button
          @click.stop="showCreateDropdown = !showCreateDropdown"
          class="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 bg-linear-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-2xl font-bold transition-all shadow-lg shadow-indigo-500/20 hover:shadow-indigo-500/40 active:scale-[0.97] text-sm cursor-pointer whitespace-nowrap"
        >
          <Plus :size="18" />
          <span>Buat Dokumen</span>
          <ChevronDown :size="16" class="transition-transform duration-200" :class="showCreateDropdown ? 'rotate-180' : ''" />
        </button>

        <!-- Dropdown Menu -->
        <Transition
          enter-active-class="transition duration-200 ease-out"
          enter-from-class="opacity-0 scale-95 -translate-y-2"
          enter-to-class="opacity-100 scale-100 translate-y-0"
          leave-active-class="transition duration-150 ease-in"
          leave-from-class="opacity-100 scale-100 translate-y-0"
          leave-to-class="opacity-0 scale-95 -translate-y-2"
        >
          <div
            v-if="showCreateDropdown"
            class="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-white/10 p-2 z-50 space-y-1"
          >
            <button
              type="button"
              @click="handleCreateSoalAi"
              class="w-full text-left flex items-center gap-3 p-2.5 rounded-xl hover:bg-violet-50 dark:hover:bg-violet-500/10 transition-colors group cursor-pointer"
            >
              <div class="p-2 bg-violet-500/10 text-violet-600 dark:text-violet-400 rounded-lg group-hover:scale-110 transition-transform">
                <Sparkles :size="16" />
              </div>
              <div>
                <div class="text-xs font-bold text-slate-900 dark:text-white">Soal (AI)</div>
                <div class="text-[10px] text-slate-500 dark:text-gray-400">Generate soal otomatis</div>
              </div>
            </button>

            <router-link
              to="/direktori/soal-manual"
              @click="showCreateDropdown = false"
              class="flex items-center gap-3 p-2.5 rounded-xl hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors group"
            >
              <div class="p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg group-hover:scale-110 transition-transform">
                <PenLine :size="16" />
              </div>
              <div>
                <div class="text-xs font-bold text-slate-900 dark:text-white">Soal Manual</div>
                <div class="text-[10px] text-slate-500 dark:text-gray-400">Tulis soal secara manual</div>
              </div>
            </router-link>

            <router-link
              to="/direktori/lembar-jawaban"
              @click="showCreateDropdown = false"
              class="flex items-center gap-3 p-2.5 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-colors group"
            >
              <div class="p-2 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-lg group-hover:scale-110 transition-transform">
                <ClipboardList :size="16" />
              </div>
              <div>
                <div class="text-xs font-bold text-slate-900 dark:text-white">Lembar Jawaban</div>
                <div class="text-[10px] text-slate-500 dark:text-gray-400">Format LJK cetak F4/A4</div>
              </div>
            </router-link>
          </div>
        </Transition>
      </div>
    </div>

    <!-- Skeleton Loader saat memuat data dari Cloudflare D1 -->
    <div v-if="isLoadingData" class="space-y-4">
      <!-- Desktop Table View Skeleton -->
      <div class="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl overflow-hidden shadow-xs">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm border-collapse">
            <thead>
              <tr class="bg-slate-50/80 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-xs font-bold uppercase text-slate-500 dark:text-gray-400 tracking-wider">
                <th class="py-4 px-4 text-center w-12">No</th>
                <th class="py-4 px-5">Mata Pelajaran</th>
                <th class="py-4 px-4 text-center w-24">Kelas</th>
                <th class="py-4 px-4 text-center w-32">Tahun Ajaran</th>
                <th class="py-4 px-5">Ujian</th>
                <th v-if="isAdmin" class="py-4 px-4 text-center w-36">Pembuat</th>
                <th class="py-4 px-5 w-40">Tanggal Dibuat</th>
                <th class="py-4 px-4 text-center w-28">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-white/5">
              <tr v-for="i in 6" :key="'skeleton-' + i" class="animate-pulse">
                <!-- No -->
                <td class="py-4 px-4 text-center">
                  <div class="h-3 w-4 bg-slate-200 dark:bg-slate-800 rounded mx-auto"></div>
                </td>

                <!-- Mapel -->
                <td class="py-4 px-5">
                  <div class="space-y-1.5">
                    <div
                      class="h-4 bg-slate-200 dark:bg-slate-800 rounded-lg"
                      :style="{ width: i % 3 === 0 ? '55%' : (i % 2 === 0 ? '75%' : '65%') }"
                    ></div>
                  </div>
                </td>

                <!-- Kelas -->
                <td class="py-4 px-4 text-center">
                  <div class="h-6 w-16 bg-slate-200 dark:bg-slate-800 rounded-lg mx-auto"></div>
                </td>

                <!-- Tahun Ajaran -->
                <td class="py-4 px-4 text-center">
                  <div class="h-6 w-20 bg-slate-200 dark:bg-slate-800 rounded-lg mx-auto"></div>
                </td>

                <!-- Ujian -->
                <td class="py-4 px-5">
                  <div
                    class="h-3.5 bg-slate-200 dark:bg-slate-800 rounded-md"
                    :style="{ width: i % 2 === 0 ? '50%' : '65%' }"
                  ></div>
                </td>

                <!-- Pembuat (Khusus Admin) -->
                <td v-if="isAdmin" class="py-4 px-4 text-center">
                  <div class="h-6 w-24 bg-slate-200 dark:bg-slate-800 rounded-lg mx-auto"></div>
                </td>

                <!-- Tanggal Dibuat -->
                <td class="py-4 px-5">
                  <div class="space-y-1.5">
                    <div class="h-3 w-24 bg-slate-200 dark:bg-slate-800 rounded"></div>
                    <div class="h-2.5 w-14 bg-slate-200 dark:bg-slate-800 rounded"></div>
                  </div>
                </td>

                <!-- Aksi Button -->
                <td class="py-4 px-4 text-center">
                  <div class="h-7 w-16 bg-slate-200 dark:bg-slate-800 rounded-xl mx-auto"></div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Mobile Skeleton Card View -->
      <div class="md:hidden space-y-2.5">
        <div
          v-for="i in 5"
          :key="'mobile-skeleton-' + i"
          class="p-3.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 shadow-xs space-y-3 animate-pulse"
        >
          <div class="flex items-start justify-between gap-2.5">
            <div class="min-w-0 flex-1 space-y-2">
              <div class="flex items-center gap-2">
                <div
                  class="h-4 bg-slate-200 dark:bg-slate-800 rounded-md"
                  :style="{ width: i % 2 === 0 ? '55%' : '70%' }"
                ></div>
                <div class="h-4 w-14 bg-slate-200 dark:bg-slate-800 rounded-md shrink-0"></div>
              </div>
              <div class="h-3 w-1/3 bg-slate-200 dark:bg-slate-800 rounded"></div>
              <div v-if="isAdmin" class="h-3 w-1/4 bg-slate-200 dark:bg-slate-800 rounded"></div>
            </div>
            <div class="h-7 w-14 bg-slate-200 dark:bg-slate-800 rounded-xl shrink-0"></div>
          </div>
          <div class="pt-2 border-t border-slate-100 dark:border-white/5 flex items-center justify-between">
            <div class="h-3 w-28 bg-slate-200 dark:bg-slate-800 rounded"></div>
            <div class="h-4 w-16 bg-slate-200 dark:bg-slate-800 rounded"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- File List -->
    <div v-else-if="filteredFiles.length > 0" ref="tableTopRef" class="space-y-4 scroll-mt-6">
      <!-- Desktop Table View (Wide Screen) -->
      <div class="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-3xl overflow-hidden shadow-xs">
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm border-collapse">
            <thead>
              <tr class="bg-slate-50/80 dark:bg-white/5 border-b border-slate-200 dark:border-white/10 text-xs font-bold uppercase text-slate-500 dark:text-gray-400 tracking-wider">
                <th class="py-4 px-4 text-center w-12">No</th>
                <th class="py-4 px-5">Mata Pelajaran</th>
                <th class="py-4 px-4 text-center w-24">Kelas</th>
                <th class="py-4 px-4 text-center w-32">Tahun Ajaran</th>
                <th class="py-4 px-5">Ujian</th>
                <th v-if="isAdmin" class="py-4 px-4 text-center w-36">Pembuat</th>
                <th class="py-4 px-5 w-40">Tanggal Dibuat</th>
                <th class="py-4 px-4 text-center w-28">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-white/5">
              <tr v-for="(file, idx) in paginatedFiles" :key="file.type + '-' + file.id"
                @click="openFile(file)"
                class="hover:bg-slate-50/80 dark:hover:bg-white/5 transition-colors cursor-pointer group">
                <!-- No -->
                <td class="py-3.5 px-4 text-center font-bold text-slate-400 dark:text-gray-500 text-xs">
                  {{ (currentPage - 1) * itemsPerPage + idx + 1 }}
                </td>

                <!-- Mapel -->
                <td class="py-3.5 px-5">
                  <span class="font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors block truncate">
                    {{ file.title }}
                  </span>
                </td>

                <!-- Kelas -->
                <td class="py-3.5 px-4 text-center">
                  <span class="inline-flex px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300">
                    {{ file.grade ? 'Kelas ' + file.grade : '-' }}
                  </span>
                </td>

                <!-- Tahun Ajaran -->
                <td class="py-3.5 px-4 text-center">
                  <span class="inline-flex px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300 whitespace-nowrap">
                    {{ file.academicYear }}
                  </span>
                </td>

                <!-- Ujian -->
                <td class="py-3.5 px-5">
                  <span class="font-medium text-slate-700 dark:text-gray-300 truncate max-w-xs block text-xs">
                    {{ file.subtitle || '-' }}
                  </span>
                </td>

                <!-- Pembuat (Khusus Admin) -->
                <td v-if="isAdmin" class="py-3.5 px-4 text-center">
                  <span class="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/40 truncate max-w-32">
                    {{ file.creatorName || (file.userId ? 'Guru #' + file.userId : 'Sistem') }}
                  </span>
                </td>

                <!-- Tanggal Dibuat -->
                <td class="py-3.5 px-5">
                  <div class="flex flex-col whitespace-nowrap">
                    <span class="text-xs font-semibold text-slate-700 dark:text-gray-300">
                      {{ formatDate(file.date) }}
                    </span>
                    <span class="text-[11px] text-slate-400 dark:text-gray-500 flex items-center gap-1 mt-0.5">
                      <Clock :size="11" class="text-slate-400 shrink-0" />
                      <span>{{ formatTime(file.date) }}</span>
                    </span>
                  </div>
                </td>

                <!-- Aksi Button -->
                <td class="py-3.5 px-4 text-center" @click.stop>
                  <button
                    @click.stop="toggleMenu(file, $event)"
                    class="action-menu-trigger inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-indigo-50 dark:bg-white/10 dark:hover:bg-indigo-500/20 text-slate-700 dark:text-gray-200 hover:text-indigo-600 dark:hover:text-indigo-300 border border-slate-200 dark:border-white/10 hover:border-indigo-300 dark:hover:border-indigo-500/40 transition-all cursor-pointer shadow-2xs active:scale-95 group-hover:border-slate-300 dark:group-hover:border-white/20"
                    :class="activeMenu?.file.id === file.id ? 'bg-indigo-600! text-white! border-indigo-600! shadow-md shadow-indigo-500/20' : ''"
                    title="Menu Opsi Dokumen"
                  >
                    <MoreVertical :size="14" :class="activeMenu?.file.id === file.id ? 'text-white' : 'text-slate-500 dark:text-gray-400'" />
                    <span>Opsi</span>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Mobile Card View (Minimalist & Space-saving) -->
      <div class="md:hidden space-y-2.5">
        <div
          v-for="(file, idx) in paginatedFiles"
          :key="file.type + '-' + file.id"
          @click="openFile(file)"
          class="p-3.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 hover:border-indigo-500/30 transition-all cursor-pointer shadow-xs active:scale-[0.99] space-y-2.5"
        >
          <!-- Card Header -->
          <div class="flex items-start justify-between gap-2.5">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <h3 class="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {{ file.title }}
                </h3>
                <span v-if="file.grade" class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-gray-300 shrink-0">
                  Kelas {{ file.grade }}
                </span>
              </div>
              <p v-if="file.subtitle" class="text-xs text-slate-500 dark:text-gray-400 truncate mt-0.5">
                {{ file.subtitle }}
              </p>
              <div v-if="isAdmin && (file.creatorName || file.userId)" class="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                <User :size="12" class="shrink-0" />
                <span class="truncate">Guru: {{ file.creatorName || ('ID #' + file.userId) }}</span>
              </div>
            </div>

            <!-- Trigger Button -->
            <button
              @click.stop="toggleMenu(file, $event)"
              class="action-menu-trigger inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-indigo-50 dark:bg-white/10 dark:hover:bg-indigo-500/20 text-slate-700 dark:text-gray-200 hover:text-indigo-600 dark:hover:text-indigo-300 border border-slate-200 dark:border-white/10 hover:border-indigo-300 transition-all shrink-0 cursor-pointer active:scale-95 shadow-2xs"
              :class="activeMenu?.file.id === file.id ? 'bg-indigo-600! text-white! border-indigo-600!' : ''"
              aria-label="Menu Opsi"
            >
              <MoreVertical :size="14" :class="activeMenu?.file.id === file.id ? 'text-white' : 'text-slate-500 dark:text-gray-400'" />
              <span>Opsi</span>
            </button>
          </div>

          <!-- Card Footer -->
          <div class="pt-2 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] text-slate-400 dark:text-gray-500">
            <div class="flex items-center gap-1.5">
              <Clock :size="12" class="text-slate-400 shrink-0" />
              <span>{{ formatDate(file.date) }}, {{ formatTime(file.date) }}</span>
            </div>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-gray-300 shrink-0">
              TA {{ file.academicYear }}
            </span>
          </div>
        </div>
      </div>

      <!-- Pagination Controls (Max 20 list per page) -->
      <div
        v-if="filteredFiles.length > 0"
        class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs"
      >
        <!-- Info Dokumen -->
        <div class="text-xs text-slate-500 dark:text-gray-400 font-medium text-center sm:text-left">
          Menampilkan <span class="font-bold text-slate-700 dark:text-gray-200">{{ (currentPage - 1) * itemsPerPage + 1 }}</span>
          sampai <span class="font-bold text-slate-700 dark:text-gray-200">{{ Math.min(currentPage * itemsPerPage, filteredFiles.length) }}</span>
          dari <span class="font-bold text-slate-700 dark:text-gray-200">{{ filteredFiles.length }}</span> dokumen
        </div>

        <!-- Navigation Buttons -->
        <div v-if="totalPages > 1" class="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            @click="goToPage(currentPage - 1)"
            :disabled="currentPage === 1"
            class="p-2 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center justify-center active:scale-95 shadow-2xs"
            title="Halaman sebelumnya"
          >
            <ChevronLeft :size="16" />
          </button>

          <div class="flex items-center gap-1">
            <template v-for="(p, pIdx) in visiblePages" :key="pIdx">
              <span
                v-if="p === '...'"
                class="w-8 h-8 flex items-center justify-center text-xs font-bold text-slate-400 dark:text-gray-500 select-none"
              >
                ...
              </span>
              <button
                v-else
                type="button"
                @click="goToPage(Number(p))"
                :class="currentPage === p
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-500/20'
                  : 'text-slate-600 dark:text-gray-300 border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-slate-800'"
                class="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold border transition-all cursor-pointer active:scale-95"
              >
                {{ p }}
              </button>
            </template>
          </div>

          <button
            type="button"
            @click="goToPage(currentPage + 1)"
            :disabled="currentPage === totalPages"
            class="p-2 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center justify-center active:scale-95 shadow-2xs"
            title="Halaman berikutnya"
          >
            <ChevronRight :size="16" />
          </button>
        </div>
      </div>
    </div>

    <!-- Empty State -->
    <div v-else class="min-h-100 rounded-3xl border border-dashed border-slate-300 dark:border-white/10 flex flex-col items-center justify-center p-12 text-center">
      <div class="w-20 h-20 bg-slate-100 dark:bg-white/5 rounded-full flex items-center justify-center mb-6">
        <FolderOpen :size="32" class="text-slate-300 dark:text-gray-600" />
      </div>
      <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">
        {{ searchQuery ? 'Tidak ada hasil ditemukan' : 'Belum ada file' }}
      </h3>
      <p class="text-slate-500 dark:text-gray-500 max-w-sm mb-6">
        {{ searchQuery ? 'Coba ubah kata kunci pencarian Anda.' : 'Mulai buat soal dengan AI atau manual untuk melihat daftar file di sini.' }}
      </p>
      <div v-if="!searchQuery" class="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl w-full">
        <button
          type="button"
          @click="handleCreateSoalAi"
          class="flex items-center gap-2.5 p-3.5 bg-violet-50 dark:bg-violet-950/30 hover:bg-violet-100 dark:hover:bg-violet-900/40 text-violet-700 dark:text-violet-300 rounded-2xl font-bold transition-all text-xs border border-violet-200 dark:border-violet-800/40 active:scale-[0.98] cursor-pointer text-left"
        >
          <Sparkles :size="16" class="shrink-0" />
          <span>Soal (AI)</span>
        </button>
        <router-link to="/direktori/soal-manual"
          class="flex items-center gap-2.5 p-3.5 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 rounded-2xl font-bold transition-all text-xs border border-emerald-200 dark:border-emerald-800/40 active:scale-[0.98]">
          <PenLine :size="16" class="shrink-0" />
          <span>Soal Manual</span>
        </router-link>
        <router-link to="/direktori/lembar-jawaban"
          class="flex items-center gap-2.5 p-3.5 bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-2xl font-bold transition-all text-xs border border-blue-200 dark:border-blue-800/40 active:scale-[0.98]">
          <ClipboardList :size="16" class="shrink-0" />
          <span>Lembar Jawaban</span>
        </router-link>
      </div>
    </div>

    <ConfirmModal ref="confirmModal" />
    <ApiKeyModal :show="showApiKeyModal" @close="showApiKeyModal = false" />

    <!-- Teleported Action Menu & Bottom Sheet -->
    <Teleport to="body">
      <!-- Desktop Outside Click Backdrop -->
      <div
        v-if="activeMenu"
        class="hidden md:block fixed inset-0 z-95 bg-transparent"
        @click="closeMenu"
      ></div>

      <!-- 1. Desktop Floating Dropdown -->
      <Transition
        enter-active-class="transition duration-150 ease-out"
        enter-from-class="opacity-0 scale-95 -translate-y-1"
        enter-to-class="opacity-100 scale-100 translate-y-0"
        leave-active-class="transition duration-100 ease-in"
        leave-from-class="opacity-100 scale-100 translate-y-0"
        leave-to-class="opacity-0 scale-95 -translate-y-1"
      >
        <div
          v-if="activeMenu"
          id="action-menu-dropdown"
          class="hidden md:block fixed z-100 w-60 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl shadow-slate-900/20 dark:shadow-black/70 border border-slate-200 dark:border-white/10 p-1.5 space-y-0.5"
          :style="{ top: activeMenu.top + 'px', right: activeMenu.right + 'px' }"
          @click.stop
        >
          <!-- Kisi-kisi -->
          <button
            v-if="activeMenu.file.type === 'ai' || activeMenu.file.type === 'manual'"
            @click="openKisiKisi(activeMenu.file)"
            class="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-gray-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors text-left cursor-pointer"
          >
            <FileSpreadsheet :size="15" class="text-amber-500 shrink-0" />
            <span class="flex-1">{{ activeMenu.file.hasKisiKisi ? 'Lihat Kisi-kisi' : 'Buat Kisi-kisi' }}</span>
            <span v-if="activeMenu.file.hasKisiKisi" class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
              Ada
            </span>
          </button>

          <!-- Lembar Jawaban (LJK) -->
          <button
            v-if="activeMenu.file.type === 'ai' || activeMenu.file.type === 'manual'"
            @click="openLembarJawaban(activeMenu.file)"
            class="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-gray-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors text-left cursor-pointer"
          >
            <ClipboardList :size="15" class="text-blue-500 shrink-0" />
            <span class="flex-1">Cetak Lembar Jawaban</span>
          </button>

          <!-- Rekap Jawaban -->
          <button
            v-if="activeMenu.file.type === 'ai' || activeMenu.file.type === 'manual'"
            @click="openRekapJawaban(activeMenu.file)"
            class="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-gray-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors text-left cursor-pointer"
          >
            <ListChecks :size="15" class="text-emerald-500 shrink-0" />
            <span class="flex-1">Rekap Jawaban Siswa</span>
          </button>

          <!-- Divider -->
          <div class="h-px bg-slate-100 dark:bg-white/10 my-1"></div>

          <!-- Hapus -->
          <button
            @click="handleDelete(activeMenu.file)"
            class="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors text-left cursor-pointer"
          >
            <Trash2 :size="15" class="shrink-0" />
            <span class="flex-1">Hapus Dokumen</span>
          </button>
        </div>
      </Transition>

      <!-- 2. Mobile Bottom Sheet Modal -->
      <Transition
        enter-active-class="transition duration-200 ease-out"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition duration-150 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="activeMenu"
          class="md:hidden fixed inset-0 bg-black/60 backdrop-blur-xs z-100 flex items-end justify-center"
          @click="closeMenu"
        >
          <div
            id="action-sheet-modal"
            class="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-white/10 p-4 pb-6 shadow-2xl space-y-3 max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom duration-250"
            @click.stop
          >
            <!-- Grabber -->
            <div class="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-0.5 mb-2"></div>

            <!-- Header Ringkas (Rata Tengah) -->
            <div class="text-center pb-2.5 border-b border-slate-100 dark:border-white/5 px-2">
              <h3 class="text-sm font-bold text-slate-900 dark:text-white truncate">
                {{ activeMenu.file.title }}
              </h3>
              <div class="flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-gray-400 truncate mt-0.5">
                <span v-if="activeMenu.file.subtitle">{{ activeMenu.file.subtitle }}</span>
                <span v-if="activeMenu.file.subtitle && activeMenu.file.grade">•</span>
                <span v-if="activeMenu.file.grade">Kelas {{ activeMenu.file.grade }}</span>
                <span>• TA {{ activeMenu.file.academicYear }}</span>
              </div>
            </div>

            <!-- Action Items (Ringkas & Hemat Ruang) -->
            <div class="space-y-1">
              <!-- Kisi-kisi -->
              <button
                v-if="activeMenu.file.type === 'ai' || activeMenu.file.type === 'manual'"
                @click="openKisiKisi(activeMenu.file)"
                class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-gray-200 hover:bg-slate-50 dark:hover:bg-white/5 active:bg-slate-100 transition-colors text-left cursor-pointer"
              >
                <div class="p-1.5 rounded-lg bg-amber-500/10 text-amber-500 shrink-0">
                  <FileSpreadsheet :size="16" />
                </div>
                <span class="flex-1">{{ activeMenu.file.hasKisiKisi ? 'Lihat Kisi-kisi' : 'Buat Kisi-kisi' }}</span>
                <span v-if="activeMenu.file.hasKisiKisi" class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  Ada
                </span>
                <ChevronRight :size="14" class="text-slate-400" />
              </button>

              <!-- Cetak LJK -->
              <button
                v-if="activeMenu.file.type === 'ai' || activeMenu.file.type === 'manual'"
                @click="openLembarJawaban(activeMenu.file)"
                class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-gray-200 hover:bg-slate-50 dark:hover:bg-white/5 active:bg-slate-100 transition-colors text-left cursor-pointer"
              >
                <div class="p-1.5 rounded-lg bg-blue-500/10 text-blue-500 shrink-0">
                  <ClipboardList :size="16" />
                </div>
                <span class="flex-1">Cetak Lembar Jawaban</span>
                <ChevronRight :size="14" class="text-slate-400" />
              </button>

              <!-- Rekap Jawaban -->
              <button
                v-if="activeMenu.file.type === 'ai' || activeMenu.file.type === 'manual'"
                @click="openRekapJawaban(activeMenu.file)"
                class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-gray-200 hover:bg-slate-50 dark:hover:bg-white/5 active:bg-slate-100 transition-colors text-left cursor-pointer"
              >
                <div class="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 shrink-0">
                  <ListChecks :size="16" />
                </div>
                <span class="flex-1">Rekap Jawaban Siswa</span>
                <ChevronRight :size="14" class="text-slate-400" />
              </button>

              <!-- Divider -->
              <div class="h-px bg-slate-100 dark:bg-white/10 my-1"></div>

              <!-- Hapus -->
              <button
                @click="handleDelete(activeMenu.file)"
                class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 active:bg-rose-100/50 transition-colors text-left cursor-pointer"
              >
                <div class="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 shrink-0">
                  <Trash2 :size="16" />
                </div>
                <span class="flex-1">Hapus Dokumen</span>
                <ChevronRight :size="14" class="text-rose-400/60" />
              </button>
            </div>

            <!-- Tombol Tutup Paling Bawah -->
            <div class="pt-1">
              <button
                @click="closeMenu"
                class="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-gray-200 font-semibold text-xs transition-colors cursor-pointer active:scale-[0.98]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
