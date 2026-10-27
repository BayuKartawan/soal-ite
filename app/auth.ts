import { reactive, computed, type ComputedRef } from 'vue'
import { useNotification, type NotificationType } from './composables/useNotification'

export type ToastType = 'success' | 'error' | 'info' | 'warning'

export interface ToastState {
  show: boolean
  message: string
  type: ToastType
}

export interface AuthState {
  isAuthenticated: boolean
  toast: ToastState
}

export interface AuthContext {
  isAuthenticated: ComputedRef<boolean>
  toast: ComputedRef<ToastState>
  login: () => void
  logout: () => void
  showToast: (message: string, type?: ToastType) => void
}

const state = reactive<AuthState>({
  isAuthenticated: typeof window !== 'undefined' && typeof localStorage !== 'undefined' ? localStorage.getItem('is_authenticated') === 'true' : false,
  toast: {
    show: false,
    message: '',
    type: 'success'
  }
})

export function useAuth(): AuthContext {
  const { notify } = useNotification()

  const login = (): void => {
    state.isAuthenticated = true
    localStorage.setItem('is_authenticated', 'true')
    showToast('Akses promosi aktif! Selamat datang.', 'success')
  }

  const logout = (): void => {
    state.isAuthenticated = false
    localStorage.removeItem('is_authenticated')
    showToast('Logout berhasil.', 'info')
  }

  const showToast = (message: string, type: ToastType = 'success'): void => {
    state.toast.message = message
    state.toast.type = type
    state.toast.show = true
    notify(message, type as NotificationType)
    setTimeout(() => {
      state.toast.show = false
    }, 3000)
  }

  return {
    isAuthenticated: computed<boolean>(() => state.isAuthenticated),
    toast: computed<ToastState>(() => state.toast),
    login,
    logout,
    showToast
  }
}
