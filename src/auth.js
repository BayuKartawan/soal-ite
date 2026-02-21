import { reactive, computed } from 'vue'

const state = reactive({
    isAuthenticated: localStorage.getItem('is_authenticated') === 'true',
    toast: {
        show: false,
        message: '',
        type: 'success' // 'success' | 'error' | 'info'
    }
})

export function useAuth() {
    const login = () => {
        state.isAuthenticated = true
        localStorage.setItem('is_authenticated', 'true')
        showToast('Akses promosi aktif! Selamat datang.', 'success')
    }

    const logout = () => {
        state.isAuthenticated = false
        localStorage.removeItem('is_authenticated')
        showToast('Logout berhasil.', 'info')
    }

    const showToast = (message, type = 'success') => {
        state.toast.message = message
        state.toast.type = type
        state.toast.show = true
        setTimeout(() => {
            state.toast.show = false
        }, 3000)
    }

    return {
        isAuthenticated: computed(() => state.isAuthenticated),
        toast: computed(() => state.toast),
        login,
        logout,
        showToast
    }
}
