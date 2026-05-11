import { createRouter, createWebHistory } from 'vue-router'
import Beranda from '../views/Beranda.vue'
import BuatSoal from '../views/BuatSoal.vue'
import InputManual from '../views/InputManual.vue'
import LembarJawaban from '../views/LembarJawaban.vue'
import Pengaturan from '../views/Pengaturan.vue'
import RekapJawaban from '../views/RekapJawaban.vue'
import Login from '../views/Login.vue'
import { useAuth } from '../auth'

const routes = [
    { path: '/login', name: 'Login', component: Login },
    { path: '/', name: 'Beranda', component: Beranda },
    { path: '/buat-soal', name: 'Buat Soal (AI)', component: BuatSoal },
    { path: '/input-manual', name: 'Soal Manual', component: InputManual },
    { path: '/lembar-jawaban', name: 'Lembar Jawaban', component: LembarJawaban },
    { path: '/rekap-jawaban', name: 'Rekap Jawaban', component: RekapJawaban },
    { path: '/kisi-kisi', name: 'Kisi-kisi (AI)', component: () => import('../views/KisiKisi.vue') },
    { path: '/kartu-ujian', name: 'Kartu Ujian', component: () => import('../views/KartuUjian.vue') },
    { path: '/pengaturan', name: 'Pengaturan', component: Pengaturan },
    { path: '/print-soal', name: 'Cetak Soal', component: () => import('../views/PrintSoal.vue') },
]

const router = createRouter({
    history: createWebHistory(),
    routes,
    scrollBehavior(to, from, savedPosition) {
        if (savedPosition) {
            return savedPosition
        } else {
            return { top: 0 }
        }
    },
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
