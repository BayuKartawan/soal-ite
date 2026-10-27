import { useAuth } from '~/auth'
import { usePageLoading } from '~/composables/usePageLoading'

export default defineNuxtPlugin(() => {
  const router = useRouter()
  const { isPageLoading } = usePageLoading()
  let showTimer: ReturnType<typeof setTimeout> | null = null
  let loadStartTime = 0

  router.beforeEach((to, from, next) => {
    if (to.fullPath !== from.fullPath) {
      if (showTimer) clearTimeout(showTimer)
      loadStartTime = 0
      // Hanya tampilkan skeleton jika pemuatan halaman memerlukan waktu (> 80ms)
      showTimer = setTimeout(() => {
        isPageLoading.value = true
        loadStartTime = Date.now()
      }, 80)
    }

    const { isAuthenticated } = useAuth()

    if (to.name !== 'Login' && to.name !== 'NotFound' && to.name !== 'Beranda' && !isAuthenticated.value) {
      next({ name: 'Login' })
    } else if (to.name === 'Login' && isAuthenticated.value) {
      next({ name: 'Beranda' })
    } else {
      next()
    }
  })

  router.afterEach(() => {
    if (showTimer) clearTimeout(showTimer)

    // Jika halaman ringan (selesai sebelum 80ms), skeleton sama sekali tidak dimunculkan
    if (!isPageLoading.value) {
      return
    }

    // Jika skeleton sudah terlanjur tampil, cegah flickering dengan jeda transisi singkat
    const elapsed = Date.now() - loadStartTime
    const remaining = Math.max(0, 120 - elapsed)
    setTimeout(() => {
      isPageLoading.value = false
    }, remaining)
  })

  router.onError(() => {
    if (showTimer) clearTimeout(showTimer)
    isPageLoading.value = false
  })

  router.isReady().then(() => {
    if (showTimer) clearTimeout(showTimer)
    isPageLoading.value = false
  })
})
