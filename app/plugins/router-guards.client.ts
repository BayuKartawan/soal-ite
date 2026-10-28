import { usePageLoading } from '~/composables/usePageLoading'

export default defineNuxtPlugin(() => {
  const router = useRouter()
  const { isPageLoading, startLoading, stopLoading } = usePageLoading()
  let showTimer: ReturnType<typeof setTimeout> | null = null
  let loadStartTime = 0

  router.beforeEach((to, from, next) => {
    if (to.fullPath !== from.fullPath) {
      if (showTimer) {
        clearTimeout(showTimer)
        showTimer = null
      }

      loadStartTime = Date.now()

      // Tampilkan skeleton hanya jika navigasi memerlukan waktu (> 130ms)
      // Jika halaman sudah di-cache / selesai cepat, cukup progress bar yang aktif (tanpa glitch skeleton)
      showTimer = setTimeout(() => {
        startLoading(to.path, String(to.name || ''))
        showTimer = null
      }, 130)
    }

    next()
  })

  router.afterEach(() => {
    // Jika halaman selesai cepat sebelum 130ms, batalkan skeleton seketika
    if (showTimer) {
      clearTimeout(showTimer)
      showTimer = null
    }

    // Jika skeleton belum sempat muncul (halaman cepat), tidak perlu tampilkan skeleton
    if (!isPageLoading.value) {
      return
    }

    // Jika skeleton sudah terlanjur muncul (karena pemuatan berat > 130ms),
    // tutup dengan jeda transisi halus agar tidak putus mendadak
    const elapsed = Date.now() - loadStartTime
    const remaining = Math.max(0, 80 - elapsed)
    setTimeout(() => {
      stopLoading()
    }, remaining)
  })

  router.onError(() => {
    if (showTimer) {
      clearTimeout(showTimer)
      showTimer = null
    }
    stopLoading()
  })

  router.isReady().then(() => {
    if (showTimer) {
      clearTimeout(showTimer)
      showTimer = null
    }
    // Tutup skeleton awal setelah aplikasi Nuxt siap di-mount
    setTimeout(() => {
      stopLoading()
    }, 50)
  })
})


