import { isSessionValid, useAuth } from '~/composables/useAuth'

export default defineNuxtRouteMiddleware((to) => {
  const { isAuthenticated, logout } = useAuth()

  // Cek masa aktif login (kadaluarsa 1 hari)
  if (typeof window !== 'undefined') {
    const hasAuthToken = !!localStorage.getItem('auth_token') || localStorage.getItem('is_authenticated') === 'true'
    if (hasAuthToken && !isSessionValid()) {
      logout('Sesi masuk Anda telah kadaluarsa (1 hari). Silakan login kembali.')
      return navigateTo('/login?expired=1')
    }
  }

  const isPublicPage = to.path === '/login' || to.path === '/' || to.name === 'Login' || to.name === 'Beranda' || to.name === 'NotFound'

  if (!isPublicPage && !isAuthenticated.value) {
    return navigateTo('/login')
  }

  if (to.path === '/login' && isAuthenticated.value) {
    return navigateTo('/')
  }
})
