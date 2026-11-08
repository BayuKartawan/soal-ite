<script setup lang="ts">
definePageMeta({
  name: 'Beranda'
})

import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { 
  FileText, 
  Sparkles, 
  PenLine, 
  LayoutTemplate, 
  Printer, 
  ArrowRight, 
  LogIn, 
  Zap,
  Github
} from 'lucide-vue-next'
import { useAuth } from '~/composables/useAuth'
import ApiKeyModal from '../components/ApiKeyModal.vue'

const router = useRouter()
const { isAuthenticated, user } = useAuth()

const userName = computed<string>(() => {
  return user.value?.display_name || user.value?.name || user.value?.username || ''
})

import { currentApiKey, loadApiKey } from '../composables/useCommonData'

const appName = 'sopoqtes'
const showApiKeyModal = ref<boolean>(false)

const checkApiKey = async (): Promise<boolean> => {
  const key = currentApiKey.value || await loadApiKey()
  return !!(key && key.trim())
}

const navigateToBuatSoal = async (): Promise<void> => {
  const hasKey = await checkApiKey()
  if (!hasKey) {
    showApiKeyModal.value = true
    return
  }
  router.push('/direktori/soal-ai')
}

const goToLogin = (): void => {
  router.push('/login')
}
</script>

<template>
  <div class="flex-1 w-full flex flex-col">
    <!-- ========================================================================= -->
    <!-- KONDISI 1: JIKA USER SUDAH LOGIN (DASHBOARD BERANDA)                     -->
    <!-- ========================================================================= -->
    <div 
      v-if="isAuthenticated" 
      class="relative isolate flex-1 w-full flex flex-col items-center justify-center text-center px-4 py-6 max-w-xl mx-auto my-auto select-none"
    >
      <!-- Gemini Ambient Blurred Glow Shapes -->
      <div class="absolute inset-0 -z-10 pointer-events-none flex items-center justify-center overflow-visible">
        <div class="relative w-80 h-72 sm:w-lg sm:h-80">
          <div class="absolute -top-12 -left-12 w-72 h-72 sm:w-96 sm:h-96 bg-linear-to-tr from-sky-400/25 via-blue-500/20 to-indigo-600/15 dark:from-sky-500/15 dark:via-blue-600/15 dark:to-indigo-600/10 rounded-full blur-3xl"></div>
          <div class="absolute -bottom-10 -right-10 w-72 h-72 sm:w-96 sm:h-96 bg-linear-to-bl from-purple-500/25 via-pink-400/20 to-rose-300/15 dark:from-purple-600/15 dark:via-pink-500/15 dark:to-rose-400/10 rounded-full blur-3xl"></div>
          <div class="absolute inset-6 bg-linear-to-r from-blue-300/15 via-indigo-300/15 to-purple-300/15 dark:from-blue-500/10 dark:via-indigo-500/10 dark:to-purple-500/10 rounded-full blur-2xl"></div>
        </div>
      </div>

      <!-- Content (Heading & Button) -->
      <div class="relative z-10 flex flex-col items-center">
        <div class="space-y-1.5 mb-8">
          <h1 class="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight">
            <span class="bg-linear-to-r from-indigo-600 via-purple-600 to-rose-500 dark:from-indigo-400 dark:via-purple-300 dark:to-pink-400 bg-clip-text text-transparent">
              Selamat Datang
            </span>
          </h1>
          <p v-if="userName" class="text-sm sm:text-base text-slate-600 dark:text-slate-300 font-semibold tracking-wide">
            {{ userName }}
          </p>
        </div>

        <!-- Action Button: Buat Soal -->
        <div>
          <button
            @click="navigateToBuatSoal"
            class="group inline-flex items-center gap-2.5 px-8 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-bold text-sm sm:text-base shadow-lg shadow-indigo-600/25 hover:shadow-indigo-600/35 border border-indigo-500/50 hover:border-indigo-400 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 cursor-pointer"
          >
            <FileText :size="18" class="text-indigo-200 group-hover:scale-110 transition-transform duration-200" />
            <span>Buat Soal dengan AI</span>
          </button>
        </div>
      </div>

      <!-- ApiKeyModal -->
      <ApiKeyModal :show="showApiKeyModal" @close="showApiKeyModal = false" />
    </div>

    <!-- ========================================================================= -->
    <!-- KONDISI 2: JIKA USER BELUM LOGIN (LANDING PAGE INFORMASI APLIKASI)       -->
    <!-- ========================================================================= -->
    <div v-else class="flex-1 w-full flex flex-col justify-between select-none">
    
    <!-- Top Minimal Navbar -->
    <header class="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6 flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <div class="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black text-sm shadow-sm">
          <Zap :size="16" class="fill-current text-white" />
        </div>
        <span class="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          {{ appName }}
        </span>
      </div>

      <button
        type="button"
        @click="goToLogin"
        class="btn btn-sm btn-primary cursor-pointer shadow-sm"
      >
        <span>Masuk</span>
        <LogIn :size="14" />
      </button>
    </header>

    <!-- Main Landing Container -->
    <main class="w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-14 flex flex-col items-center text-center">
      
      <!-- Hero Tag / Badge -->
      <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-wider mb-6 border border-indigo-500/20">
        <Sparkles :size="14" />
        <span>Solusi Cerdas Pembuat Soal & Kisi-Kisi</span>
      </div>

      <!-- Hero Heading -->
      <h1 class="text-3xl sm:text-5xl lg:text-6xl font-black text-slate-900 dark:text-white tracking-tight leading-[1.15] max-w-3xl">
        Susun Soal Ujian & Kisi-Kisi Lebih Cepat dengan 
        <span class="bg-linear-to-r from-indigo-600 via-purple-600 to-rose-500 dark:from-indigo-400 dark:via-purple-300 dark:to-pink-400 bg-clip-text text-transparent">
          AI
        </span>
      </h1>

      <!-- Hero Subtitle -->
      <p class="mt-4 sm:mt-6 text-sm sm:text-base md:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
        <strong>{{ appName }}</strong> mempermudah guru dan tenaga pendidik menghasilkan bank soal pilihan ganda, esai, kisi-kisi standar kurikulum, hingga cetak dokumen Word (.docx) dan lembar jawaban instan.
      </p>

      <!-- Primary Action Buttons -->
      <div class="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
        <button
          type="button"
          @click="goToLogin"
          class="btn btn-lg btn-primary w-full sm:w-auto px-8 py-3.5 text-sm sm:text-base font-bold shadow-lg shadow-indigo-600/25 cursor-pointer"
        >
          <span>Mulai Gratis Sekarang</span>
          <ArrowRight :size="18" />
        </button>

        <a
          href="#fitur"
          class="btn btn-lg btn-secondary w-full sm:w-auto px-6 py-3.5 text-sm sm:text-base font-semibold cursor-pointer"
        >
          <span>Pelajari Fitur</span>
        </a>
      </div>

      <!-- Feature Grid Section -->
      <section id="fitur" class="mt-16 sm:mt-24 w-full">
        <div class="text-center mb-8 sm:mb-12">
          <h2 class="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Fitur Utama Aplikasi
          </h2>
          <p class="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Segala kebutuhan evaluasi pembelajaran dalam satu tempat praktis
          </p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
          
          <!-- Fitur 1: AI Generator -->
          <div class="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700/60 transition-all">
            <div class="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
              <Sparkles :size="20" />
            </div>
            <h3 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5">
              Soal Berbasis AI
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Buat paket soal otomatis berdasarkan materi pelajaran, jenjang, dan tingkat kesulitan dalam hitungan detik.
            </p>
          </div>

          <!-- Fitur 2: Soal Manual -->
          <div class="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700/60 transition-all">
            <div class="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400 flex items-center justify-center mb-4">
              <PenLine :size="20" />
            </div>
            <h3 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5">
              Input Soal Manual
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Tulis soal mandiri dengan dukungan teks Arab, sisip gambar, opsi pilihan ganda, dan pembahasan terstruktur.
            </p>
          </div>

          <!-- Fitur 3: Kisi-kisi -->
          <div class="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700/60 transition-all">
            <div class="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
              <LayoutTemplate :size="20" />
            </div>
            <h3 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5">
              Kisi-Kisi Otomatis
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Format matriks kisi-kisi standar kurikulum lengkap dengan capaian pembelajaran dan nomor soal.
            </p>
          </div>

          <!-- Fitur 4: Cetak & LJK -->
          <div class="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700/60 transition-all">
            <div class="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-4">
              <Printer :size="20" />
            </div>
            <h3 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5">
              Cetak Dokumen & LJK
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Ekspor rapi ke file Word (.docx) siap cetak dan lembar jawaban komputer (LJK) siap bagikan ke siswa.
            </p>
          </div>

        </div>
      </section>

      <!-- Creator Badge -->
      <div class="mt-14 sm:mt-18 inline-flex items-center gap-3 px-4 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div class="w-7 h-7 rounded-lg bg-linear-to-br from-indigo-500 to-purple-600 text-white font-bold text-xs flex items-center justify-center">
          BK
        </div>
        <div class="text-left text-xs">
          <span class="text-slate-500 dark:text-slate-400">Pengembang:</span>
          <span class="font-bold text-slate-900 dark:text-white ml-1">Bayu Kartawan</span>
        </div>
      </div>

    </main>

    <!-- Minimalist Footer -->
    <footer class="w-full border-t border-slate-200/60 dark:border-slate-800/60 py-6 px-4 text-center">
      <p class="text-xs text-slate-400 dark:text-slate-500">
        &copy; 2026 <strong class="text-slate-600 dark:text-slate-300">{{ appName }}</strong> &bull; Dibuat untuk memudahkan guru dan pendidik di Indonesia.
      </p>
    </footer>

    </div>
  </div>
</template>
