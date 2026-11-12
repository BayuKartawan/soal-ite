import { reactive, computed, type ComputedRef } from 'vue'
import { useNotification, type NotificationType } from './useNotification'
import { resetApiKeysState } from './useCommonData'
import { clearAllApiCache } from '~/utils/apiCache'

export type ToastType = 'success' | 'error' | 'info' | 'warning'

export interface ToastState {
  show: boolean
  message: string
  type: ToastType
}

export interface AuthUser {
  id: number | string
  username: string
  name: string
  display_name?: string
  role: string
  gtk_id?: number | null
  is_active?: number
}

export interface AuthState {
  isAuthenticated: boolean
  user: AuthUser | null
  token: string | null
  toast: ToastState
}

export interface LoginPayload {
  username?: string
  identifier?: string
  password: string
  rememberMe?: boolean
}

export interface LoginResult {
  success: boolean
  error?: string
  user?: AuthUser
}

export interface AuthContext {
  isAuthenticated: ComputedRef<boolean>
  user: ComputedRef<AuthUser | null>
  token: ComputedRef<string | null>
  toast: ComputedRef<ToastState>
  login: (credentials?: LoginPayload) => Promise<LoginResult>
  loginDemo: () => void
  logout: (reason?: string) => void
  showToast: (message: string, type?: ToastType) => void
  isSessionValid: () => boolean
}

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000 // 1 minggu = 604,800,000 ms

/**
 * Cek apakah sesi login pengguna masih aktif dan belum kadaluarsa (maksimal 1 minggu).
 */
export function isSessionValid(): boolean {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return false
  const isAuth = localStorage.getItem('is_authenticated') === 'true'
  if (!isAuth) return false

  // Sesi wajib memiliki auth_token (JWT session dari D1 / Sopokdate)
  const token = localStorage.getItem('auth_token')
  if (!token) {
    clearAuthStorage()
    return false
  }

  // 1. Cek timestamp batas kadaluarsa yang tersimpan
  const expiresAt = localStorage.getItem('auth_expires_at')
  if (expiresAt) {
    const exp = Number(expiresAt)
    if (!isNaN(exp) && Date.now() > exp) {
      clearAuthStorage()
      return false
    }
  }

  // 2. Cek token JWT payload exp jika tersedia
  if (token.includes('.')) {
    try {
      const parts = token.split('.')
      if (parts.length === 3) {
        const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')))
        if (payload?.exp && (payload.exp * 1000) < Date.now()) {
          clearAuthStorage()
          return false
        }
      }
    } catch {
      // Abaikan jika token non-jwt (misal mode demo)
    }
  }

  return true
}

/**
 * Bersihkan data otentikasi di localStorage
 */
export function clearAuthStorage(): void {
  if (typeof localStorage === 'undefined') return
  localStorage.removeItem('is_authenticated')
  localStorage.removeItem('auth_user')
  localStorage.removeItem('auth_token')
  localStorage.removeItem('auth_expires_at')
}

function getStoredUser(): AuthUser | null {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem('auth_user')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

const initialValid = isSessionValid()

const state = reactive<AuthState>({
  isAuthenticated: initialValid,
  user: initialValid ? getStoredUser() : null,
  token: initialValid && typeof window !== 'undefined' && typeof localStorage !== 'undefined'
    ? localStorage.getItem('auth_token')
    : null,
  toast: {
    show: false,
    message: '',
    type: 'success'
  }
})

export function useAuth(): AuthContext {
  const { notify } = useNotification()

  const WORKER_BASE_URL = typeof window !== 'undefined' && (import.meta as any).env?.VITE_USE_DIRECT_WORKER === 'true'
    ? ((import.meta as any).env?.VITE_WORKER_URL || 'http://localhost:8787')
    : ''

  const API_KEY = (import.meta as any).env?.VITE_WORKER_API_KEY || ''

  /**
   * Login user ke Cloudflare Worker (D1 Akun User)
   * Menyertakan token API_KEY di header X-Api-Key dan mengelola masa aktif sesi (1 hari).
   */
  const login = async (credentials?: LoginPayload): Promise<LoginResult> => {
    // Mode demo / tanpa credential (backward compatible)
    const targetUsername = credentials?.username || credentials?.identifier
    if (!credentials || (!targetUsername && !credentials.password)) {
      loginDemo()
      return { success: true }
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      }
      if (API_KEY) {
        headers['X-Api-Key'] = API_KEY
      }

      const res = await fetch(`${WORKER_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          username: targetUsername,
          password: credentials.password
        })
      })

      const data = await res.json()

      if (!res.ok || !data.success) {
        // Jika error penolakan akses tingkat gateway/API secret (bukan salah password)
        const isGatewayAuthError = res.status === 401 && (
          data.error?.includes('Unauthorized') ||
          data.error?.includes('Akses ke layanan tidak diizinkan') ||
          data.error?.includes('Token API key')
        )
        const errorMsg = isGatewayAuthError
          ? 'Gagal terhubung ke layanan autentikasi server. Silakan hubungi administrator.'
          : (data.error || 'Login gagal. Periksa kembali username dan kata sandi Anda.')

        showToast(errorMsg, 'error')
        return { success: false, error: errorMsg }
      }

      // Berhasil login
      const previousUserId = state.user?.id
      const newUser = data.user || {
        id: 1,
        username: targetUsername,
        name: targetUsername,
        display_name: targetUsername,
        role: 'guru',
        is_active: 1
      }

      // Jika berganti user, bersihkan cache lokal user sebelumnya
      if (previousUserId && String(previousUserId) !== String(newUser.id) && typeof localStorage !== 'undefined') {
        localStorage.removeItem('quiz_history')
        localStorage.removeItem('kisi_history')
        localStorage.removeItem('scan_history')
        localStorage.removeItem('draft_inputmanual')
        resetApiKeysState()
        clearAllApiCache()
      }

      // Tetapkan masa aktif login (1 minggu = 7 hari)
      const expiresAt = data.expires_at || (Date.now() + ONE_WEEK_MS)

      state.isAuthenticated = true
      state.user = newUser
      state.token = data.token || null

      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('is_authenticated', 'true')
        localStorage.setItem('auth_user', JSON.stringify(state.user))
        localStorage.setItem('auth_expires_at', String(expiresAt))
        if (data.token) {
          localStorage.setItem('auth_token', data.token)
        }
      }

      showToast(`Selamat datang, ${state.user?.display_name || state.user?.name}!`, 'success')
      return { success: true, user: state.user }
    } catch (err: any) {
      const errorMsg = err.message?.includes('Failed to fetch')
        ? 'Tidak dapat terhubung ke server backend. Periksa koneksi atau pastikan server aktif.'
        : (err.message || 'Terjadi kesalahan saat menghubungi server.')
      
      showToast(errorMsg, 'error')
      return { success: false, error: errorMsg }
    }
  }

  const loginDemo = (): void => {
    const expiresAt = Date.now() + ONE_WEEK_MS

    state.isAuthenticated = true
    state.user = {
      id: 99999,
      username: 'guru_demo',
      name: 'Guru Demo',
      display_name: 'Guru Demo',
      role: 'guru',
      gtk_id: null,
      is_active: 1
    }
    state.token = 'demo-session-token'

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('is_authenticated', 'true')
      localStorage.setItem('auth_user', JSON.stringify(state.user))
      localStorage.setItem('auth_expires_at', String(expiresAt))
      localStorage.setItem('auth_token', state.token)
    }

    showToast('Akses masuk berhasil aktif! (Berlaku 1 minggu)', 'success')
  }

  const logout = (reason?: string): void => {
    state.isAuthenticated = false
    state.user = null
    state.token = null

    if (typeof localStorage !== 'undefined') {
      clearAuthStorage()

      // Bersihkan cache data agar data user tidak terlihat oleh user lain di browser yang sama
      localStorage.removeItem('quiz_history')
      localStorage.removeItem('kisi_history')
      localStorage.removeItem('scan_history')
      localStorage.removeItem('draft_inputmanual')
      resetApiKeysState()
      clearAllApiCache()
    }

    if (reason) {
      showToast(reason, 'info')
    } else {
      showToast('Logout berhasil.', 'info')
    }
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
    isAuthenticated: computed<boolean>(() => {
      if (!isSessionValid() && state.isAuthenticated) {
        state.isAuthenticated = false
        state.user = null
        state.token = null
      }
      return state.isAuthenticated
    }),
    user: computed<AuthUser | null>(() => state.user),
    token: computed<string | null>(() => state.token),
    toast: computed<ToastState>(() => state.toast),
    login,
    loginDemo,
    logout,
    showToast,
    isSessionValid
  }
}
