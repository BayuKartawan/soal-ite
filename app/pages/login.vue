<script setup lang="ts">
definePageMeta({
  name: 'Login',
  hideMobileNav: true
})

import { ref, reactive, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuth } from '~/composables/useAuth'
import { 
  ArrowRight, Lock, User,
  Eye, EyeOff, AlertCircle, Loader2, QrCode
} from 'lucide-vue-next'
import QrLoginModal from '~/components/QrLoginModal.vue'

const router = useRouter()
const route = useRoute()
const { login } = useAuth()

const appName = 'SOPOQTES'

// Form State
const form = reactive({
  identifier: '',
  password: '',
  rememberMe: true
})

const showPassword = ref<boolean>(false)
const showQrModal = ref<boolean>(false)
const isLoading = ref<boolean>(false)
const errorMessage = ref<string>('')

onMounted(() => {
  if (route.query.expired === '1') {
    errorMessage.value = 'Sesi masuk Anda telah kadaluarsa (1 minggu). Silakan login kembali.'
  }
  if (typeof localStorage !== 'undefined') {
    const savedId = localStorage.getItem('last_login_identifier')
    if (savedId) {
      form.identifier = savedId
    }
  }
})

// Handle Login submit
const handleLogin = async (): Promise<void> => {
  errorMessage.value = ''

  if (!form.identifier.trim()) {
    errorMessage.value = 'Silakan masukkan username atau email.'
    return
  }
  if (!form.password) {
    errorMessage.value = 'Silakan masukkan kata sandi Anda.'
    return
  }

  isLoading.value = true

  try {
    const result = await login({
      identifier: form.identifier.trim(),
      password: form.password,
      rememberMe: form.rememberMe
    })

    if (result.success) {
      if (form.rememberMe && typeof localStorage !== 'undefined') {
        localStorage.setItem('last_login_identifier', form.identifier.trim())
      } else if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('last_login_identifier')
      }
      router.push('/')
    } else {
      errorMessage.value = result.error || 'Login gagal. Periksa kembali username dan kata sandi.'
    }
  } catch (err: any) {
    errorMessage.value = err.message || 'Terjadi kesalahan sistem saat proses masuk.'
  } finally {
    isLoading.value = false
  }
}

// Callback saat scan QR berhasil
const handleQrSuccess = (credentials: { username: string; password: string }): void => {
  form.identifier = credentials.username
  form.password = credentials.password
  if (form.rememberMe && typeof localStorage !== 'undefined') {
    localStorage.setItem('last_login_identifier', credentials.username)
  }
}

// Callback untuk mengisi form dari QR
const handleQrFillForm = (credentials: { username: string; password: string }): void => {
  form.identifier = credentials.username
  form.password = credentials.password
}
</script>

<template>
  <div class="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-8 select-none">
    
    <!-- Login Card Container -->
    <div class="w-full max-w-sm p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-none transition-all">
      
      <!-- Judul Aplikasi & Logo -->
      <div class="text-center mb-6">
        <h1 class="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
          {{ appName }}
        </h1>
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Terhubung dengan Sopokdate
        </p>
      </div>

      <!-- Error Alert Message -->
      <div 
        v-if="errorMessage" 
        class="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300 animate-in fade-in duration-200"
      >
        <AlertCircle :size="16" class="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
        <div class="flex-1 leading-snug">
          {{ errorMessage }}
        </div>
      </div>

      <!-- Form Login: Username & Password -->
      <form @submit.prevent="handleLogin" class="space-y-4">
        <!-- Input Username -->
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Username
          </label>
          <div class="relative flex items-center">
            <span class="absolute left-3.5 text-slate-400 dark:text-slate-500 pointer-events-none">
              <User :size="16" />
            </span>
            <input
              v-model="form.identifier"
              type="text"
              autocomplete="username"
              placeholder="Masukkan username"
              required
              class="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 text-slate-900 dark:text-white text-xs sm:text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 dark:focus:border-indigo-500 transition-all"
            />
          </div>
        </div>

        <!-- Input Password -->
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Kata Sandi
          </label>
          <div class="relative flex items-center">
            <span class="absolute left-3.5 text-slate-400 dark:text-slate-500 pointer-events-none">
              <Lock :size="16" />
            </span>
            <input
              v-model="form.password"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              placeholder="••••••••"
              required
              class="w-full pl-10 pr-11 py-2.5 sm:py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 text-slate-900 dark:text-white text-xs sm:text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 dark:focus:border-indigo-500 transition-all"
            />
            <button
              type="button"
              @click="showPassword = !showPassword"
              class="absolute right-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1"
              :title="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
            >
              <EyeOff v-if="showPassword" :size="16" />
              <Eye v-else :size="16" />
            </button>
          </div>
        </div>

        <!-- Ingat Saya -->
        <div class="flex items-center justify-between pt-0.5">
          <label class="flex items-center gap-2 cursor-pointer select-none">
            <input
              v-model="form.rememberMe"
              type="checkbox"
              class="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500 bg-slate-50 dark:bg-slate-950 cursor-pointer"
            />
            <span class="text-xs text-slate-600 dark:text-slate-400">Ingat saya</span>
          </label>
        </div>

        <!-- Tombol Masuk Form -->
        <button
          type="submit"
          :disabled="isLoading"
          class="w-full py-2.5 sm:py-3 rounded-xl font-bold text-xs sm:text-sm text-white bg-indigo-600 hover:bg-indigo-500 active:scale-98 shadow-md shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <Loader2 v-if="isLoading" :size="16" class="animate-spin" />
          <template v-else>
            <span>Masuk</span>
            <ArrowRight :size="16" />
          </template>
        </button>

        <!-- Tombol Login Menggunakan Scan QR -->
        <button
          type="button"
          @click="showQrModal = true"
          :disabled="isLoading"
          class="w-full py-2.5 sm:py-3 rounded-xl font-bold text-xs sm:text-sm text-indigo-600 dark:text-indigo-400 bg-indigo-50 hover:bg-indigo-100/80 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/50 border border-indigo-200/80 dark:border-indigo-800/60 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <QrCode :size="16" />
          <span>Login dengan Scan QR</span>
        </button>
      </form>

      <!-- Navigasi Balik ke Beranda Minimalis -->
      <div class="mt-6 text-center">
        <button
          type="button"
          @click="router.push('/')"
          class="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
        >
          &larr; Kembali ke Beranda
        </button>
      </div>

    </div>

    <!-- Modal Scan QR Code -->
    <QrLoginModal
      v-model:show="showQrModal"
      :remember-me="form.rememberMe"
      @success="handleQrSuccess"
      @fill-form="handleQrFillForm"
    />
  </div>
</template>
