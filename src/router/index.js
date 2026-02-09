import { createRouter, createWebHistory } from 'vue-router'
import Dashboard from '../views/Dashboard.vue'
import QuizGenerator from '../views/QuizGenerator.vue'
import AnswerSheetGenerator from '../views/AnswerSheetGenerator.vue'
import Settings from '../views/Settings.vue'
import AnswerScanner from '../views/AnswerScanner.vue'
import Login from '../views/Login.vue'
import { useAuth } from '../auth'

const routes = [
    { path: '/login', name: 'Login', component: Login },
    { path: '/', name: 'Beranda', component: Dashboard },
    { path: '/generate', name: 'Buat Soal', component: QuizGenerator },
    { path: '/answer-sheet', name: 'Lembar Jawaban', component: AnswerSheetGenerator },
    { path: '/rekap-jawaban', name: 'Rekap Jawaban', component: AnswerScanner },
    { path: '/kisi-kisi', name: 'Kisi-kisi', component: () => import('../views/KisiKisiGenerator.vue') },
    { path: '/settings', name: 'Pengaturan', component: Settings },
]

const router = createRouter({
    history: createWebHistory(),
    routes,
})

router.beforeEach((to, from, next) => {
    const { isAuthenticated } = useAuth()

    if (to.name !== 'Login' && !isAuthenticated.value) {
        next({ name: 'Login' })
    } else if (to.name === 'Login' && isAuthenticated.value) {
        next({ name: 'Beranda' })
    } else {
        next()
    }
})

export default router
