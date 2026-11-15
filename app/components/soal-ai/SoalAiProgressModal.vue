<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import { 
  BrainCircuit, Sparkles, Clock, AlertTriangle, 
  XCircle, Copy, RotateCcw, Key, 
  ChevronDown, ChevronUp, X, Check, ArrowRight
} from 'lucide-vue-next'
import type { GenerationLog, GenerationAttempt, GenerationErrorData } from '../../composables/useSoalAiGenerator'

interface Props {
  isOpen: boolean
  loading: boolean
  loadingMessage: string
  logs: GenerationLog[]
  elapsedSeconds: number
  currentAttempt: GenerationAttempt | null
  error: GenerationErrorData | null
  subjectTitle?: string
  totalQuestions?: number
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'cancel'): void
  (e: 'retry'): void
  (e: 'close'): void
  (e: 'open-api-settings'): void
}>()

const showFullLogs = ref<boolean>(false)
const terminalRef = ref<HTMLElement | null>(null)
const isCopied = ref<boolean>(false)

// Format MM:SS untuk stopwatch
const formatTime = (seconds: number): string => {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

// Auto-scroll terminal log ke baris terbawah
watch(() => props.logs.length, async () => {
  await nextTick()
  if (terminalRef.value) {
    terminalRef.value.scrollTop = terminalRef.value.scrollHeight
  }
})

// Salin log diagnostik lengkap ke clipboard
const copyDiagnosticLog = async (): Promise<void> => {
  const lines: string[] = [
    `=== DIAGNOSTIK GENERATE SOAL AI SOPOQTES ===`,
    `Waktu: ${new Date().toLocaleString('id-ID')}`,
    `Mata Pelajaran: ${props.subjectTitle || '-'}`,
    `Jumlah Soal: ${props.totalQuestions || 0} butir`,
    `Durasi: ${formatTime(props.elapsedSeconds)}`,
    `Status: ${props.error ? 'GAGAL' : 'BERJALAN'}`,
    ``
  ]

  if (props.error) {
    lines.push(`RINGKASAN ERROR: ${props.error.title}`)
    lines.push(`Keterangan: ${props.error.message}`)
    lines.push(``)
    lines.push(`DAFTAR PERCOBAAN YANG GAGAL:`)
    props.error.failedAttempts.forEach((fa, i) => {
      lines.push(`${i + 1}. [${fa.model}] (Key #${fa.keyIndex}): ${fa.error}`)
    })
    lines.push(``)
  }

  lines.push(`LOG AKTIVITAS LENGKAP:`)
  props.logs.forEach(log => {
    lines.push(`[${log.time}] [${log.type.toUpperCase()}] ${log.message}`)
    if (log.details) lines.push(`   Detail: ${log.details}`)
  })

  try {
    await navigator.clipboard.writeText(lines.join('\n'))
    isCopied.value = true
    setTimeout(() => {
      isCopied.value = false
    }, 2500)
  } catch (err) {
    console.warn('Gagal menyalin log:', err)
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div v-if="isOpen && (loading || !!error)" class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
        <!-- Backdrop -->
        <div class="fixed inset-0 bg-slate-950/65 backdrop-blur-xs transition-opacity" @click="!loading && emit('close')"></div>

        <!-- Modal Container: Minimalist, Max-Width Medium, Mobile Responsive -->
        <div class="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-white/10 shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-200">
          
          <!-- ══════════════════════════════════════════════════════════ -->
          <!-- MODE 1: PROSES BERJALAN (LOADING / PROGRESS STATE)         -->
          <!-- ══════════════════════════════════════════════════════════ -->
          <div v-if="loading" class="p-4 sm:p-5 space-y-3.5">
            <!-- Header Ringkas: Icon + Judul + Stopwatch -->
            <div class="flex items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100 dark:border-white/5">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <BrainCircuit :size="18" class="animate-pulse" />
                </div>
                <div class="min-w-0">
                  <h3 class="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                    Menyusun Soal dengan AI
                  </h3>
                  <p class="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {{ subjectTitle || 'Evaluasi' }} • {{ totalQuestions || 0 }} soal
                  </p>
                </div>
              </div>

              <!-- Timer Stopwatch Badge -->
              <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 font-mono text-[11px] font-bold shrink-0 border border-slate-200/50 dark:border-white/5">
                <Clock :size="12" class="text-indigo-500 animate-spin" />
                <span>{{ formatTime(elapsedSeconds) }}</span>
              </div>
            </div>

            <!-- Visual Loader Minimalist: Spinner + Status Singkat -->
            <div class="text-center py-2 space-y-2.5">
              <!-- Compact Spinner Animation -->
              <div class="relative w-12 h-12 mx-auto flex items-center justify-center">
                <div class="absolute inset-0 rounded-full border-2 border-indigo-500/15 dark:border-indigo-400/20"></div>
                <div class="absolute inset-0 rounded-full border-2 border-indigo-600 dark:border-indigo-400 border-t-transparent animate-spin"></div>
                <Sparkles :size="20" class="text-indigo-600 dark:text-indigo-400 animate-pulse" />
              </div>

              <!-- Pesan Status -->
              <div class="space-y-0.5">
                <h4 class="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {{ loadingMessage || 'AI sedang menyusun butir soal...' }}
                </h4>
                <p class="text-[11px] text-slate-400 dark:text-slate-500">
                  Mohon tunggu ~10–30 detik (jangan tutup halaman)
                </p>
              </div>

              <!-- Single Compact Badge Model & Attempt -->
              <div v-if="currentAttempt" class="flex items-center justify-center">
                <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-medium bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/40">
                  <BrainCircuit :size="11" class="text-indigo-500 shrink-0" />
                  <span class="font-semibold">{{ currentAttempt.modelName }}</span>
                  <span class="text-slate-300 dark:text-slate-600">•</span>
                  <span>Percobaan {{ currentAttempt.attemptNumber }}/{{ currentAttempt.totalAttempts }}</span>
                  <template v-if="currentAttempt.totalKeys > 1">
                    <span class="text-slate-300 dark:text-slate-600">•</span>
                    <span>Key #{{ currentAttempt.keyIndex }}</span>
                  </template>
                </div>
              </div>
            </div>

            <!-- Terminal Real-Time Feed (Compact) -->
            <div class="space-y-1">
              <div class="flex items-center justify-between text-[10px] font-medium text-slate-400 dark:text-slate-500 px-0.5">
                <span>Aktivitas Sistem Real-Time</span>
                <span class="font-mono text-indigo-500 dark:text-indigo-400">{{ logs.length }} aktivitas</span>
              </div>
              
              <div
                ref="terminalRef"
                class="h-24 sm:h-28 overflow-y-auto bg-slate-900 dark:bg-black/60 rounded-xl p-2.5 border border-slate-800/80 font-mono text-[10px] leading-relaxed space-y-1 custom-scrollbar text-slate-300 select-text"
              >
                <div
                  v-for="log in logs"
                  :key="log.id"
                  class="flex items-start gap-1.5"
                >
                  <span class="text-slate-500 shrink-0 text-[9px]">[{{ log.time }}]</span>
                  <span
                    class="shrink-0 font-bold"
                    :class="{
                      'text-indigo-400': log.type === 'info',
                      'text-emerald-400': log.type === 'success',
                      'text-amber-400': log.type === 'warning',
                      'text-rose-400': log.type === 'error'
                    }"
                  >
                    {{ log.type === 'success' ? '✓' : log.type === 'warning' ? '!' : log.type === 'error' ? '×' : '›' }}
                  </span>
                  <span
                    class="wrap-break-word flex-1"
                    :class="{
                      'text-slate-300': log.type === 'info',
                      'text-emerald-300 font-semibold': log.type === 'success',
                      'text-amber-300': log.type === 'warning',
                      'text-rose-300 font-semibold': log.type === 'error'
                    }"
                  >
                    {{ log.message }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Footer Action: Tombol Batal Minimalis -->
            <div class="pt-2 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-white/5">
              <span class="text-[10px] text-slate-400 dark:text-slate-500">
                Otomatis fallback jika model gagal
              </span>
              <button
                type="button"
                @click="emit('cancel')"
                class="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/40 transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-95"
              >
                <X :size="13" />
                <span>Batalkan</span>
              </button>
            </div>
          </div>

          <!-- ══════════════════════════════════════════════════════════ -->
          <!-- MODE 2: DIAGNOSTIK ERROR (ERROR STATE)                     -->
          <!-- ══════════════════════════════════════════════════════════ -->
          <div v-else-if="error" class="p-4 sm:p-5 space-y-3.5">
            <!-- Header Modal Error -->
            <div class="flex items-start justify-between gap-2.5 pb-2.5 border-b border-slate-100 dark:border-white/5">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle :size="18" />
                </div>
                <div class="min-w-0">
                  <h3 class="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {{ error.title || 'Pembuatan Soal Gagal' }}
                  </h3>
                  <p class="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                    Semua opsi model AI telah dicoba
                  </p>
                </div>
              </div>
              <button
                type="button"
                @click="emit('close')"
                class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                title="Tutup"
              >
                <X :size="16" />
              </button>
            </div>

            <!-- Pesan Error Utama -->
            <div class="p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
              {{ error.message }}
            </div>

            <!-- Ringkasan Percobaan Model yang Gagal (Minimalist List) -->
            <div v-if="error.failedAttempts && error.failedAttempts.length > 0" class="space-y-1.5">
              <div class="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400 px-0.5">
                <span>Riwayat Model Dicoba</span>
                <span>{{ error.failedAttempts.length }} gagal</span>
              </div>
              <div class="space-y-1.5 max-h-32 overflow-y-auto custom-scrollbar pr-0.5">
                <div
                  v-for="(attempt, idx) in error.failedAttempts"
                  :key="idx"
                  class="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-white/5 text-[11px] space-y-0.5"
                >
                  <div class="flex items-center justify-between gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                    <span class="flex items-center gap-1.5 truncate">
                      <XCircle :size="12" class="text-rose-500 shrink-0" />
                      <span class="truncate">{{ attempt.model }}</span>
                    </span>
                    <span class="text-[9px] px-1.5 py-0.2 rounded bg-slate-200/70 dark:bg-slate-700/80 text-slate-600 dark:text-slate-300 font-mono shrink-0">
                      Key #{{ attempt.keyIndex }}
                    </span>
                  </div>
                  <p class="text-[10px] text-rose-600 dark:text-rose-400 font-mono truncate pl-4">
                    {{ attempt.error }}
                  </p>
                </div>
              </div>
            </div>

            <!-- Terminal Full Log (Collapsible Toggle) -->
            <div class="space-y-1">
              <button
                type="button"
                @click="showFullLogs = !showFullLogs"
                class="flex items-center justify-between w-full text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 py-1 px-0.5 cursor-pointer transition-colors"
              >
                <span>Lihat Log Lengkap ({{ logs.length }} aktivitas)</span>
                <component :is="showFullLogs ? ChevronUp : ChevronDown" :size="13" />
              </button>

              <div
                v-if="showFullLogs"
                class="h-28 overflow-y-auto bg-slate-950 rounded-xl p-2.5 border border-slate-800 font-mono text-[9px] leading-relaxed space-y-1 custom-scrollbar text-slate-300 select-text"
              >
                <div v-for="log in logs" :key="log.id" class="flex items-start gap-1">
                  <span class="text-slate-500 shrink-0">[{{ log.time }}]</span>
                  <span class="wrap-break-word flex-1">{{ log.message }}</span>
                </div>
              </div>
            </div>

            <!-- Quick Link Pengaturan API Key jika Masalah Kuota -->
            <div class="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/50 dark:border-indigo-800/30 flex items-center justify-between gap-2 text-xs">
              <div class="min-w-0">
                <span class="font-semibold text-indigo-950 dark:text-indigo-200 text-[11px] block truncate">Butuh Kuota / Ganti Key?</span>
                <span class="text-[10px] text-indigo-700/80 dark:text-indigo-300/80 block truncate">Atur API key Gemini di menu Pengaturan.</span>
              </div>
              <NuxtLink
                to="/pengaturan/api-key"
                class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-[10px] shrink-0 flex items-center gap-1 transition-colors"
              >
                <span>Atur Key</span>
                <ArrowRight :size="11" />
              </NuxtLink>
            </div>

            <!-- Action Buttons: Mobile Friendly Row -->
            <div class="pt-1.5 flex items-center gap-2 border-t border-slate-100 dark:border-white/5">
              <button
                type="button"
                @click="copyDiagnosticLog"
                class="flex-1 py-2 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                title="Salin rincian error untuk ditinjau"
              >
                <component :is="isCopied ? Check : Copy" :size="13" :class="{ 'text-emerald-500': isCopied }" />
                <span class="truncate">{{ isCopied ? 'Tersalin!' : 'Salin Log' }}</span>
              </button>

              <button
                type="button"
                @click="emit('close')"
                class="py-2 px-3 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 dark:text-slate-300 font-medium text-xs transition-colors cursor-pointer shrink-0"
              >
                Tutup
              </button>

              <button
                type="button"
                @click="emit('retry')"
                class="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
              >
                <RotateCcw :size="13" />
                <span>Coba Lagi</span>
              </button>
            </div>

          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
