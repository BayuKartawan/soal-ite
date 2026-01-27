import { createRouter, createWebHistory } from 'vue-router'
import Dashboard from '../views/Dashboard.vue'
import QuizGenerator from '../views/QuizGenerator.vue'
import AnswerSheetGenerator from '../views/AnswerSheetGenerator.vue'
import Settings from '../views/Settings.vue'
import AnswerScanner from '../views/AnswerScanner.vue'

const routes = [
    { path: '/', name: 'Beranda', component: Dashboard },
    { path: '/generate', name: 'Buat Soal', component: QuizGenerator },
    { path: '/answer-sheet', name: 'Lembar Jawaban', component: AnswerSheetGenerator },
    { path: '/rekap-jawaban', name: 'Rekap Jawaban', component: AnswerScanner },
    { path: '/settings', name: 'Pengaturan', component: Settings },
]

const router = createRouter({
    history: createWebHistory(),
    routes,
})

export default router
