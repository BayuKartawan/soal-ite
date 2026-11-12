<script setup lang="ts">
definePageMeta({
  name: 'Pengaturan'
})

import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '~/composables/useAuth'
import { 
  Settings, Key, Bot, Database, LogOut, ChevronRight,
  ShieldCheck, Server, User, Info, Lock, FileText
} from 'lucide-vue-next'
import { loadApiKey, loadApiKeys, loadGeminiModels } from '~/composables/useCommonData'
import { d1Client } from '~/services/d1Client'

const router = useRouter()
const { user, logout } = useAuth()

const isAdmin = computed<boolean>(() => {
  const role = user.value?.role?.toLowerCase()
  const uname = user.value?.username?.toLowerCase()
  return role === 'admin' || uname === 'admin'
})

// Summary status untuk badge sub-menu
const apiKeyCount = ref<number>(0)
const modelCount = ref<number>(0)
const templateCount = ref<number>(3)
const dbStatus = ref<'checking' | 'connected' | 'error' | 'idle'>('idle')
const showLogoutConfirm = ref<boolean>(false)

onMounted(async () => {
  // Cek daftar API key
  try {
    const keys = await loadApiKeys()
    apiKeyCount.value = keys.length
  } catch {}

  // Cek model
  try {
    const models = await loadGeminiModels()
    if (models) modelCount.value = models.length
  } catch {}

  // Cek template jika admin
  if (isAdmin.value) {
    try {
      const tmpls = await d1Client.getSetting<any[]>('docx_templates')
      if (tmpls && Array.isArray(tmpls)) templateCount.value = tmpls.length
    } catch {}
  }

  // Cek backend jika admin
  if (isAdmin.value) {
    try {
      const res: any = await d1Client.health()
      dbStatus.value = res?.status === 'connected' ? 'connected' : 'error'
    } catch {
      dbStatus.value = 'error'
    }
  }
})

const handleLogout = (): void => {
  showLogoutConfirm.value = false
  logout()
  router.push('/login')
}
</script>

<template>
  <div class="animate-in slide-in-from-bottom-4 duration-500 w-full max-w-5xl mx-auto space-y-6 sm:space-y-8 pb-28">
    <!-- Header Page -->
    <PageHeader
      title="Pengaturan"
      description="Kelola akun, konfigurasi API AI Gemini, dan preferensi sistem"
      :icon="Settings"
      icon-gradient="slate"
      back-to="/"
      back-label="Kembali ke Beranda"
      class="mb-2"
    />

    <!-- Profil Pengguna Ringkas -->
    <div class="p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 backdrop-blur-xs shadow-xs flex items-center justify-between gap-3">
      <div class="flex items-center gap-3 sm:gap-4 min-w-0">
        <div class="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-linear-to-tr from-indigo-500 to-purple-600 text-white font-bold flex items-center justify-center shrink-0 shadow-xs text-base sm:text-lg">
          {{ (user?.display_name || user?.name || user?.username || 'U').charAt(0).toUpperCase() }}
        </div>
        <div class="min-w-0">
          <div class="font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
            {{ user?.display_name || user?.name || user?.username }}
          </div>
          <div class="flex items-center gap-2 text-xs sm:text-sm text-slate-400 dark:text-gray-400 truncate mt-0.5">
            <span>@{{ user?.username }}</span>
            <span class="text-slate-300 dark:text-gray-600">•</span>
            <span class="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">Sesi Aktif 1 Minggu</span>
          </div>
        </div>
      </div>

      <span class="px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-wider shrink-0"
        :class="isAdmin
          ? 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20'
          : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20'"
      >
        {{ isAdmin ? 'Administrator' : 'Guru' }}
      </span>
    </div>

    <!-- ═══════════════════════════════════════════════════════════════ -->
    <!-- LIST MENU PENGATURAN UMUM                                       -->
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <div class="space-y-3">
      <div class="px-1 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-gray-500">
        Umum & Preferensi
      </div>

      <div class="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xs shadow-xs divide-y divide-slate-100 dark:divide-white/5 overflow-hidden">
        
        <!-- 1. Menu API Key Gemini -->
        <NuxtLink
          to="/pengaturan/api-key"
          class="flex items-center justify-between p-4 sm:p-5.5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors group cursor-pointer"
        >
          <div class="flex items-center gap-3.5 sm:gap-4.5 min-w-0">
            <div class="p-2.5 sm:p-3 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 group-hover:scale-105 transition-transform shrink-0">
              <Key class="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div class="min-w-0">
              <div class="text-xs sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                API Key Gemini
              </div>
              <div class="text-[11px] sm:text-xs text-slate-500 dark:text-gray-400 truncate mt-0.5">
                Token Google AI untuk fitur pembuatan soal & kisi-kisi otomatis
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2 sm:gap-3 shrink-0 pl-2">
            <span
              class="text-[10px] sm:text-xs font-bold px-2.5 py-1 rounded-lg border"
              :class="apiKeyCount > 0 
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' 
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'"
            >
              {{ apiKeyCount > 0 ? `${apiKeyCount} Token Aktif` : 'Belum diatur' }}
            </span>
            <ChevronRight class="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all" />
          </div>
        </NuxtLink>

      </div>
    </div>

    <!-- ═══════════════════════════════════════════════════════════════ -->
    <!-- LIST MENU ADMINISTRATOR (Khusus Admin)                           -->
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <div v-if="isAdmin" class="space-y-3 pt-2">
      <div class="px-1 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-gray-500 flex items-center gap-1.5">
        <ShieldCheck :size="15" class="text-purple-500" />
        <span>Panel Administrator</span>
      </div>

      <div class="rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/70 backdrop-blur-xs shadow-xs divide-y divide-slate-100 dark:divide-white/5 overflow-hidden">
        
        <!-- 2. Menu Atur Model AI Gemini -->
        <NuxtLink
          to="/pengaturan/model-ai"
          class="flex items-center justify-between p-4 sm:p-5.5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors group cursor-pointer"
        >
          <div class="flex items-center gap-3.5 sm:gap-4.5 min-w-0">
            <div class="p-2.5 sm:p-3 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 group-hover:scale-105 transition-transform shrink-0">
              <Bot class="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div class="min-w-0">
              <div class="text-xs sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                Atur Model AI Gemini
              </div>
              <div class="text-[11px] sm:text-xs text-slate-500 dark:text-gray-400 truncate mt-0.5">
                Prioritas model utama & fallback cadangan otomatis
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2 sm:gap-3 shrink-0 pl-2">
            <span class="text-[10px] sm:text-xs font-bold px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border border-purple-200/60 dark:border-purple-800/40">
              {{ modelCount }} Model
            </span>
            <ChevronRight class="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all" />
          </div>
        </NuxtLink>

        <!-- 3. Menu Cloudflare D1 & Worker -->
        <NuxtLink
          to="/pengaturan/database"
          class="flex items-center justify-between p-4 sm:p-5.5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors group cursor-pointer"
        >
          <div class="flex items-center gap-3.5 sm:gap-4.5 min-w-0">
            <div class="p-2.5 sm:p-3 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 group-hover:scale-105 transition-transform shrink-0">
              <Database class="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div class="min-w-0">
              <div class="text-xs sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                Cloudflare D1 & Worker
              </div>
              <div class="text-[11px] sm:text-xs text-slate-500 dark:text-gray-400 truncate mt-0.5">
                Status koneksi database, health check worker, & sinkronisasi data
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2 sm:gap-3 shrink-0 pl-2">
            <span 
              class="text-[10px] sm:text-xs font-bold px-2.5 py-1 rounded-lg flex items-center gap-1.5 border"
              :class="dbStatus === 'connected'
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                : 'bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-gray-400 border-slate-200 dark:border-white/10'"
            >
              <span class="w-2 h-2 rounded-full shrink-0" :class="dbStatus === 'connected' ? 'bg-emerald-500' : 'bg-slate-400'"></span>
              <span>{{ dbStatus === 'connected' ? 'Aktif' : 'Cek Status' }}</span>
            </span>
            <ChevronRight class="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all" />
          </div>
        </NuxtLink>

        <!-- 4. Menu Template Dokumen DOCX (R2) -->
        <NuxtLink
          to="/pengaturan/template-docx"
          class="flex items-center justify-between p-4 sm:p-5.5 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors group cursor-pointer"
        >
          <div class="flex items-center gap-3.5 sm:gap-4.5 min-w-0">
            <div class="p-2.5 sm:p-3 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 group-hover:scale-105 transition-transform shrink-0">
              <FileText class="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div class="min-w-0">
              <div class="text-xs sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                Template Dokumen DOCX
              </div>
              <div class="text-[11px] sm:text-xs text-slate-500 dark:text-gray-400 truncate mt-0.5">
                Kelola file Word di Cloudflare R2, upload ulang template, & atur label/tag
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2 sm:gap-3 shrink-0 pl-2">
            <span class="text-[10px] sm:text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/40">
              {{ templateCount }} Template
            </span>
            <ChevronRight class="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all" />
          </div>
        </NuxtLink>

      </div>
    </div>

    <!-- ═══════════════════════════════════════════════════════════════ -->
    <!-- TOMBOL KELUAR (LEBIH SIMPEL BERADA DI PALING BAWAH)             -->
    <!-- ═══════════════════════════════════════════════════════════════ -->
    <div class="pt-6 sm:pt-8">
      <button
        @click="showLogoutConfirm = true"
        class="w-full flex items-center justify-center gap-2 py-3.5 sm:py-4 px-4 rounded-2xl text-xs sm:text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 border border-rose-200/60 dark:border-rose-500/20 transition-all cursor-pointer active:scale-98"
      >
        <LogOut class="w-4 h-4 sm:w-5 sm:h-5" />
        <span>Keluar dari Akun</span>
      </button>
    </div>

    <!-- DIALOG KONFIRMASI LOGOUT -->
    <Teleport to="body">
      <div v-if="showLogoutConfirm" class="fixed inset-0 z-100 flex items-center justify-center p-4">
        <div 
          class="absolute inset-0 bg-slate-950/40 opacity-95"
          @click="showLogoutConfirm = false"
        ></div>
        <div 
          class="bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/10 rounded-3xl p-6 sm:p-7 max-w-sm w-full relative z-110 shadow-sm animate-in fade-in zoom-in duration-300"
        >
          <div class="flex flex-col items-center text-center">
            <div class="p-3.5 bg-rose-600 rounded-2xl mb-5 shadow-lg shadow-rose-500/20 text-white">
              <LogOut :size="24" />
            </div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white mb-2">Konfirmasi Keluar</h3>
            <p class="text-slate-500 dark:text-gray-400 mb-6 text-xs leading-relaxed">
              Apakah Anda yakin ingin keluar dari aplikasi? Sesi Anda akan diakhiri secara aman.
            </p>
            <div class="flex gap-2.5 w-full">
              <button 
                @click="showLogoutConfirm = false"
                class="flex-1 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-gray-300 font-bold hover:bg-slate-200 dark:hover:bg-white/10 transition-all active:scale-95 cursor-pointer text-xs"
              >
                Batal
              </button>
              <button 
                @click="handleLogout"
                class="flex-1 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition-all shadow-sm active:scale-95 cursor-pointer text-xs"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

  </div>
</template>
