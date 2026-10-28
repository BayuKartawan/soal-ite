<script setup lang="ts">
import { ref, watch, nextTick, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { 
  QrCode, X, CheckCircle2, AlertCircle, 
  Loader2, SwitchCamera, RefreshCw
} from 'lucide-vue-next'
import { Html5Qrcode } from 'html5-qrcode'
import { useAuth } from '~/composables/useAuth'

interface Props {
  show?: boolean
  rememberMe?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  show: false,
  rememberMe: true
})

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'success', credentials: { username: string; password: string }): void
  (e: 'fill-form', credentials: { username: string; password: string }): void
}>()

const router = useRouter()
const { login } = useAuth()

// State kamera
const isStartingCamera = ref<boolean>(false)
const isCameraActive = ref<boolean>(false)
const cameraError = ref<string>('')
const availableCameras = ref<Array<{ id: string; label: string }>>([])
const selectedCameraIndex = ref<number>(0)

// State login & hasil scan
const isLoggingIn = ref<boolean>(false)
const isLoginSuccess = ref<boolean>(false)
const scanErrorMessage = ref<string>('')
const detectedUsername = ref<string>('')

let cameraScanner: Html5Qrcode | null = null

// Nada beep lembut saat scan berhasil
const playScanChime = (): void => {
  if (typeof window === 'undefined') return
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, ctx.currentTime)
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12)

    gain.gain.setValueAtTime(0.12, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.18)

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([40, 30, 40])
    }
  } catch {}
}

// Parse isi QR: username|password
const parseQrPayload = (rawText: string): { valid: boolean; username: string; password: string; error?: string } => {
  const clean = (rawText || '').trim()
  if (!clean) {
    return { valid: false, username: '', password: '', error: 'Data QR Code kosong.' }
  }

  const pipeIndex = clean.indexOf('|')
  if (pipeIndex !== -1) {
    const username = clean.substring(0, pipeIndex).trim()
    const password = clean.substring(pipeIndex + 1).trim()
    if (!username || !password) {
      return { 
        valid: false, 
        username: '', 
        password: '', 
        error: 'Data QR tidak lengkap. Format harus: username|password' 
      }
    }
    return { valid: true, username, password }
  }

  // Dukungan alternatif format JSON {"username": "...", "password": "..."}
  if (clean.startsWith('{') && clean.endsWith('}')) {
    try {
      const parsed = JSON.parse(clean)
      if (parsed.username && parsed.password) {
        return {
          valid: true,
          username: String(parsed.username).trim(),
          password: String(parsed.password).trim()
        }
      }
    } catch {}
  }

  return {
    valid: false,
    username: '',
    password: '',
    error: 'Format QR tidak sesuai. QR Code harus berisi format: username|password'
  }
}

// Handle saat QR terbaca
const handleDecodedString = async (rawText: string): Promise<void> => {
  scanErrorMessage.value = ''
  const parsed = parseQrPayload(rawText)

  if (!parsed.valid) {
    scanErrorMessage.value = parsed.error || 'Format QR Code tidak dikenali.'
    return
  }

  playScanChime()
  detectedUsername.value = parsed.username
  isLoggingIn.value = true

  await stopCamera()
  emit('fill-form', { username: parsed.username, password: parsed.password })

  try {
    const result = await login({
      identifier: parsed.username,
      password: parsed.password,
      rememberMe: props.rememberMe
    })

    if (result.success) {
      isLoginSuccess.value = true
      if (props.rememberMe && typeof localStorage !== 'undefined') {
        localStorage.setItem('last_login_identifier', parsed.username)
      }
      emit('success', { username: parsed.username, password: parsed.password })

      setTimeout(() => {
        closeModal()
        router.push('/')
      }, 600)
    } else {
      isLoggingIn.value = false
      scanErrorMessage.value = result.error || 'Login gagal. Periksa kembali username dan kata sandi.'
    }
  } catch (err: any) {
    isLoggingIn.value = false
    scanErrorMessage.value = err?.message || 'Terjadi kesalahan sistem saat mencoba masuk.'
  }
}

// Inisialisasi scanner kamera
const startCamera = async (): Promise<void> => {
  if (typeof window === 'undefined' || isStartingCamera.value) return
  cameraError.value = ''
  scanErrorMessage.value = ''
  isStartingCamera.value = true

  await nextTick()

  try {
    const container = document.getElementById('qr-camera-viewport')
    if (!container) {
      isStartingCamera.value = false
      return
    }

    if (!cameraScanner) {
      cameraScanner = new Html5Qrcode('qr-camera-viewport', { verbose: false })
    }

    if (availableCameras.value.length === 0) {
      try {
        const cameras = await Html5Qrcode.getCameras()
        if (cameras && cameras.length > 0) {
          availableCameras.value = cameras
        }
      } catch {}
    }

    let cameraConfig: any = { facingMode: 'environment' }
    if (availableCameras.value.length > 0 && availableCameras.value[selectedCameraIndex.value]) {
      cameraConfig = { deviceId: { exact: availableCameras.value[selectedCameraIndex.value].id } }
    }

    await cameraScanner.start(
      cameraConfig,
      {
        fps: 15,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
          const edge = Math.min(viewfinderWidth, viewfinderHeight)
          const size = Math.floor(edge * 0.75)
          return {
            width: Math.max(size, 160),
            height: Math.max(size, 160)
          }
        },
        aspectRatio: 1.0
      },
      (decodedText: string) => {
        handleDecodedString(decodedText)
      },
      () => {}
    )

    isCameraActive.value = true
  } catch (err: any) {
    isCameraActive.value = false
    const msg = String(err?.message || err || '')
    if (msg.includes('NotAllowedError') || msg.includes('Permission')) {
      cameraError.value = 'Izin kamera ditolak. Berikan izin kamera pada browser Anda.'
    } else if (msg.includes('NotFoundError') || msg.includes('DevicesNotFoundError')) {
      cameraError.value = 'Kamera tidak ditemukan pada perangkat ini.'
    } else {
      cameraError.value = 'Tidak dapat membuka kamera. Periksa izin kamera browser.'
    }
  } finally {
    isStartingCamera.value = false
  }
}

// Matikan scanner kamera
const stopCamera = async (): Promise<void> => {
  if (cameraScanner) {
    try {
      if (cameraScanner.isScanning) {
        await cameraScanner.stop()
      }
    } catch {}
    try {
      cameraScanner.clear()
    } catch {}
    cameraScanner = null
  }
  isCameraActive.value = false
}

// Ganti kamera depan / belakang
const switchCamera = async (): Promise<void> => {
  if (availableCameras.value.length <= 1) return
  selectedCameraIndex.value = (selectedCameraIndex.value + 1) % availableCameras.value.length
  await stopCamera()
  await startCamera()
}

// Scan ulang jika ada error
const retryScan = async (): Promise<void> => {
  scanErrorMessage.value = ''
  detectedUsername.value = ''
  isLoggingIn.value = false
  isLoginSuccess.value = false
  await stopCamera()
  await startCamera()
}

// Tutup modal
const closeModal = async (): Promise<void> => {
  if (isLoggingIn.value && !isLoginSuccess.value) return
  await stopCamera()
  scanErrorMessage.value = ''
  cameraError.value = ''
  detectedUsername.value = ''
  isLoggingIn.value = false
  isLoginSuccess.value = false
  emit('update:show', false)
}

watch(() => props.show, async (newVal) => {
  if (newVal) {
    scanErrorMessage.value = ''
    cameraError.value = ''
    detectedUsername.value = ''
    isLoggingIn.value = false
    isLoginSuccess.value = false

    await nextTick()
    await startCamera()
  } else {
    await stopCamera()
  }
})

onBeforeUnmount(async () => {
  await stopCamera()
})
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
      <div v-if="show" class="fixed inset-0 z-110 flex items-center justify-center p-3 sm:p-4 select-none">
        <!-- Backdrop -->
        <div 
          class="absolute inset-0 bg-slate-950/70 backdrop-blur-xs transition-opacity"
          @click="closeModal"
        ></div>

        <!-- Modal Card -->
        <div class="relative z-10 w-full max-w-xs sm:max-w-sm bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col">
          
          <!-- Modal Header -->
          <div class="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800/80">
            <div class="flex items-center gap-2">
              <div class="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <QrCode :size="18" />
              </div>
              <div>
                <h3 class="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                  Scan QR Akun
                </h3>
                <p class="text-[10px] text-slate-400">
                  Format: username|password
                </p>
              </div>
            </div>

            <button
              type="button"
              @click="closeModal"
              :disabled="isLoggingIn && !isLoginSuccess"
              class="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
              title="Tutup"
            >
              <X :size="16" />
            </button>
          </div>

          <!-- Modal Body Area -->
          <div class="p-4 sm:p-5">

            <!-- Error Banner -->
            <div 
              v-if="scanErrorMessage"
              class="mb-3 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300 animate-in fade-in duration-200"
            >
              <AlertCircle :size="15" class="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <div class="flex-1 text-[11px] leading-snug">
                {{ scanErrorMessage }}
              </div>
              <button
                type="button"
                @click="retryScan"
                class="shrink-0 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                Scan Lagi
              </button>
            </div>

            <!-- Login Processing / Success State -->
            <div 
              v-if="isLoggingIn" 
              class="py-6 flex flex-col items-center justify-center text-center animate-in fade-in duration-200"
            >
              <div 
                class="w-14 h-14 rounded-2xl flex items-center justify-center mb-3 transition-all"
                :class="isLoginSuccess 
                  ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 scale-105' 
                  : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400'"
              >
                <CheckCircle2 v-if="isLoginSuccess" :size="30" class="animate-in zoom-in duration-300" />
                <Loader2 v-else :size="26" class="animate-spin text-indigo-600 dark:text-indigo-400" />
              </div>

              <div class="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-0.5">
                {{ isLoginSuccess ? 'Berhasil Masuk' : 'Memverifikasi Akun' }}
              </div>

              <h4 class="text-sm font-bold text-slate-900 dark:text-white">
                {{ detectedUsername ? `@${detectedUsername}` : 'Membaca Data...' }}
              </h4>

              <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {{ isLoginSuccess ? 'Mengalihkan ke beranda...' : 'Sedang memproses masuk...' }}
              </p>
            </div>

            <!-- Scanner Viewfinder Box -->
            <div v-show="!isLoggingIn" class="space-y-3">
              <div class="relative w-full aspect-square max-w-60 sm:max-w-65 mx-auto overflow-hidden rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center shadow-inner">
                
                <!-- Target element video stream -->
                <div id="qr-camera-viewport" class="w-full h-full"></div>

                <!-- Laser scanline & corner guides -->
                <div 
                  v-if="isCameraActive" 
                  class="absolute inset-0 pointer-events-none flex items-center justify-center p-4"
                >
                  <div class="relative w-40 h-40 sm:w-44 sm:h-44 border border-white/20 rounded-xl">
                    <div class="absolute -top-1 -left-1 w-3.5 h-3.5 border-t-2 border-l-2 border-indigo-400 rounded-tl-sm"></div>
                    <div class="absolute -top-1 -right-1 w-3.5 h-3.5 border-t-2 border-r-2 border-indigo-400 rounded-tr-sm"></div>
                    <div class="absolute -bottom-1 -left-1 w-3.5 h-3.5 border-b-2 border-l-2 border-indigo-400 rounded-bl-sm"></div>
                    <div class="absolute -bottom-1 -right-1 w-3.5 h-3.5 border-b-2 border-r-2 border-indigo-400 rounded-br-sm"></div>

                    <!-- Laser animation -->
                    <div class="scanner-laser absolute left-1 right-1 h-0.5 bg-linear-to-r from-transparent via-indigo-400 to-transparent shadow-[0_0_8px_rgba(99,102,241,0.9)]"></div>
                  </div>
                </div>

                <!-- Camera Loading -->
                <div 
                  v-if="isStartingCamera" 
                  class="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center text-white text-[11px] gap-2"
                >
                  <Loader2 :size="22" class="animate-spin text-indigo-400" />
                  <span>Membuka kamera...</span>
                </div>

                <!-- Camera Error View -->
                <div 
                  v-if="cameraError && !isStartingCamera" 
                  class="absolute inset-0 bg-slate-950/95 flex flex-col items-center justify-center text-center p-3.5 text-white"
                >
                  <AlertCircle :size="24" class="text-rose-400 mb-1.5" />
                  <p class="text-[11px] text-slate-300 leading-snug mb-2.5">
                    {{ cameraError }}
                  </p>
                  <button
                    type="button"
                    @click="startCamera"
                    class="px-3 py-1 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                  >
                    Coba Lagi
                  </button>
                </div>

                <!-- Tombol Ganti Kamera jika ada lebih dari 1 -->
                <div 
                  v-if="isCameraActive && availableCameras.length > 1" 
                  class="absolute top-2 right-2 z-20"
                >
                  <button
                    type="button"
                    @click="switchCamera"
                    class="p-1.5 rounded-full bg-slate-900/80 text-white hover:bg-slate-800 border border-white/10 backdrop-blur-xs cursor-pointer shadow-md"
                    title="Ganti Kamera"
                  >
                    <SwitchCamera :size="14" />
                  </button>
                </div>
              </div>

              <!-- Petunjuk -->
              <p class="text-center text-[11px] text-slate-500 dark:text-slate-400">
                Arahkan kamera ke QR Code akun untuk masuk langsung.
              </p>
            </div>

          </div>

          <!-- Modal Footer -->
          <div class="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/40 flex items-center justify-end">
            <button
              type="button"
              @click="closeModal"
              class="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer transition-colors"
            >
              Batal
            </button>
          </div>

        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
@keyframes laserSweep {
  0% {
    top: 6%;
    opacity: 0.3;
  }
  50% {
    top: 92%;
    opacity: 1;
  }
  100% {
    top: 6%;
    opacity: 0.3;
  }
}

.scanner-laser {
  animation: laserSweep 2s ease-in-out infinite;
}

:deep(#qr-camera-viewport) {
  position: relative !important;
  width: 100% !important;
  height: 100% !important;
  overflow: hidden !important;
  border-radius: 1rem !important;
  border: none !important;
}

:deep(#qr-camera-viewport video) {
  width: 100% !important;
  height: 100% !important;
  object-fit: cover !important;
  border-radius: 1rem !important;
}

:deep(#qr-camera-viewport canvas) {
  display: none !important;
}
</style>
