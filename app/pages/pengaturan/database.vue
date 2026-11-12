<script setup lang="ts">
definePageMeta({
  name: 'Database D1'
})

import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useNotification } from '~/composables/useNotification'
import { 
  Database, RefreshCw, CloudUpload, ShieldCheck, CheckCircle2, XCircle, ArrowLeft,
  Server, HardDrive, Layers, Zap, Trash2
} from 'lucide-vue-next'
import { d1Client } from '~/services/d1Client'

const router = useRouter()
const { notify } = useNotification()
const config = useRuntimeConfig()

const workerUrl = (config.public?.workerUrl as string) || (import.meta as any).env?.VITE_WORKER_URL || 'http://127.0.0.1:8787'
const dbStatus = ref<'idle' | 'checking' | 'connected' | 'error'>('idle')
const dbStatusMsg = ref<string>('')
const syncing = ref<boolean>(false)
const dbDetails = ref<any>(null)

const testDbConnection = async (): Promise<void> => {
  dbStatus.value = 'checking'
  dbStatusMsg.value = 'Memeriksa koneksi ke worker...'
  try {
    const res: any = await d1Client.health()
    if (res && res.status === 'connected') {
      dbStatus.value = 'connected'
      dbStatusMsg.value = `Terhubung ke Cloudflare D1 (${res.database || 'sopoqtes'})`
      dbDetails.value = res
    } else {
      dbStatus.value = 'error'
      dbStatusMsg.value = res?.error || 'Database D1 belum aktif'
    }
  } catch (err: any) {
    dbStatus.value = 'error'
    dbStatusMsg.value = err.message || 'Worker tidak merespons di ' + workerUrl
  }
}

const syncDataToD1 = async (): Promise<void> => {
  syncing.value = true
  try {
    const res = await d1Client.syncFromLocalStorage()
    notify(`Berhasil menyinkronkan ${res.totalSynced} data lokal ke Cloudflare D1`, 'success')
    await testDbConnection()
  } catch (err: any) {
    notify(`Gagal sinkronisasi: ${err.message}`, 'error')
  } finally {
    syncing.value = false
  }
}

const clearCache = (): void => {
  d1Client.clearCache()
  notify('Cache API lokal berhasil dibersihkan! Request berikutnya akan mengambil data segar langsung dari D1.', 'success')
}

onMounted(() => {
  testDbConnection()
})
</script>

<template>
  <div class="animate-in slide-in-from-bottom-4 duration-500 w-full max-w-5xl mx-auto space-y-6 sm:space-y-8 pb-28">
    <PageHeader
      title="Cloudflare D1 & Worker"
      description="Status koneksi database cloud, endpoint Cloudflare Worker, dan sinkronisasi data"
      :icon="Database"
      icon-gradient="amber"
      back-to="/pengaturan"
      back-label="Kembali ke Pengaturan"
    />

    <!-- Main Card -->
    <div class="p-4 sm:p-7 md:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xs shadow-xs space-y-6">
      
      <!-- Status Overview -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-white/5">
        <div class="flex items-center gap-3">
          <div class="p-3 bg-amber-500/10 rounded-2xl text-amber-600 dark:text-amber-400">
            <Server class="w-6 h-6" />
          </div>
          <div>
            <h2 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Status Koneksi Backend</h2>
            <p class="text-xs text-slate-500 dark:text-gray-400">Pemeriksaan realtime Cloudflare D1 & API Worker</p>
          </div>
        </div>

        <span 
          class="text-xs font-bold px-3 py-1.5 rounded-full flex items-center gap-2 border self-start sm:self-auto"
          :class="{
            'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20': dbStatus === 'connected',
            'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20': dbStatus === 'error',
            'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20': dbStatus === 'checking' || dbStatus === 'idle'
          }"
        >
          <span class="w-2 h-2 rounded-full shrink-0" :class="{
            'bg-emerald-500': dbStatus === 'connected',
            'bg-rose-500': dbStatus === 'error',
            'bg-amber-500 animate-pulse': dbStatus === 'checking' || dbStatus === 'idle'
          }"></span>
          <span>{{ dbStatus === 'connected' ? 'Terhubung' : (dbStatus === 'error' ? 'Offline' : 'Memeriksa...') }}</span>
        </span>
      </div>

      <!-- Detail Rows -->
      <div class="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/80 dark:border-white/5 space-y-3 text-xs sm:text-sm">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
          <span class="text-slate-500 dark:text-gray-400 font-medium">Worker Endpoint</span>
          <span class="font-mono text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 break-all">{{ workerUrl }}</span>
        </div>
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4 pt-2 border-t border-slate-200/60 dark:border-white/5">
          <span class="text-slate-500 dark:text-gray-400 font-medium">Kondisi Database</span>
          <span class="font-semibold text-left sm:text-right" :class="dbStatus === 'connected' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-gray-300'">
            {{ dbStatusMsg || 'Menunggu verifikasi...' }}
          </span>
        </div>
        <div v-if="dbDetails" class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4 pt-2 border-t border-slate-200/60 dark:border-white/5">
          <span class="text-slate-500 dark:text-gray-400 font-medium">Database Name</span>
          <span class="font-mono text-xs sm:text-sm font-semibold text-indigo-600 dark:text-indigo-400">{{ dbDetails.database || 'sopoqtes' }}</span>
        </div>
      </div>

      <!-- Action Buttons (Responsive) -->
      <div class="flex flex-col sm:flex-row items-center gap-3 pt-2">
        <button
          @click="testDbConnection"
          :disabled="dbStatus === 'checking'"
          class="w-full sm:flex-1 flex items-center justify-center gap-2 py-3 sm:py-3.5 px-4 rounded-xl text-xs sm:text-sm font-bold bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-gray-200 border border-slate-200 dark:border-white/10 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
        >
          <RefreshCw :size="15" :class="{ 'animate-spin': dbStatus === 'checking' }" />
          <span>Periksa Ulang Koneksi</span>
        </button>

        <button
          @click="syncDataToD1"
          :disabled="syncing"
          class="w-full sm:flex-1 flex items-center justify-center gap-2 py-3 sm:py-3.5 px-4 rounded-xl text-xs sm:text-sm font-bold bg-amber-600 hover:bg-amber-500 text-white transition-all cursor-pointer active:scale-95 disabled:opacity-50 shadow-xs"
        >
          <CloudUpload v-if="!syncing" :size="16" />
          <div v-else class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
          <span>{{ syncing ? 'Menyinkronkan Data...' : 'Sinkronkan Data Lokal ke D1' }}</span>
        </button>
      </div>

    </div>

    <!-- Cache Management Card -->
    <div class="p-5 sm:p-7 md:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xs shadow-xs space-y-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-900/40">
            <Zap :size="20" />
          </div>
          <div>
            <h3 class="text-sm sm:text-base font-bold text-slate-900 dark:text-white">System Cache API & Kuota D1</h3>
            <p class="text-xs text-slate-500 dark:text-gray-400 mt-0.5">Mempercepat pemuatan data (0ms) dan menghemat kuota Rows Read Cloudflare D1</p>
          </div>
        </div>
      </div>

      <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200/80 dark:border-white/5 space-y-2 text-xs text-slate-600 dark:text-gray-300">
        <p class="leading-relaxed">
          Sistem otomatis meng-cache respon query GET D1 (daftar soal, kisi-kisi, scan, dan pengaturan) secara lokal.
          Saat data ditambahkan, diperbarui, atau dihapus, cache yang bersangkutan otomatis dibersihkan dan disinkronkan kembali.
        </p>
      </div>

      <div class="flex justify-end pt-1">
        <button
          type="button"
          @click="clearCache"
          class="flex items-center gap-2 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold bg-rose-50 hover:bg-rose-100/80 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-800/60 transition-all cursor-pointer active:scale-95"
        >
          <Trash2 :size="15" />
          <span>Bersihkan Cache API Lokal</span>
        </button>
      </div>
    </div>
  </div>
</template>
