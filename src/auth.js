import { reactive, computed } from 'vue'

const state = reactive({
    isAuthenticated: localStorage.getItem('is_authenticated') === 'true'
})

export function useAuth() {
    const login = () => {
        state.isAuthenticated = true
        localStorage.setItem('is_authenticated', 'true')
    }

    const logout = () => {
        state.isAuthenticated = false
        localStorage.removeItem('is_authenticated')
    }

    return {
        isAuthenticated: computed(() => state.isAuthenticated),
        login,
        logout
    }
}
