import { createRouter, createWebHistory, type RouteRecordRaw, type Router } from 'vue-router'
import Beranda from '../views/Beranda.vue'
import Pengaturan from '../views/Pengaturan.vue'
import Login from '../views/Login.vue'
import { useAuth } from '../auth'
import { usePageLoading } from '../composables/usePageLoading'

const routes: RouteRecordRaw[] = [
    { path: '/login', name: 'Login', component: Login },
    { path: '/', name: 'Beranda', component: Beranda },
    { path: '/direktori', name: 'Direktori', component: () => import('../views/direktori/Index.vue') },
    
    // Anak halaman di Direktori
    { 
        path: '/direktori/soal-ai', 
        alias: ['/soal-ai', '/direktori/buat-soal', '/buat-soal'],
        name: 'Soal AI', 
        component: () => import('../views/direktori/SoalAi.vue'),
        meta: {
            requiresApiKey: true,
            hideMobileNav: true,
            breadcrumbs: [
                { label: 'Direktori', to: '/direktori' },
                { label: 'Soal AI' }
            ]
        }
    },
    { 
        path: '/direktori/soal-manual', 
        alias: ['/soal-manual', '/direktori/input-manual', '/input-manual'],
        name: 'Soal Manual', 
        component: () => import('../views/direktori/SoalManual.vue'),
        meta: {
            hideMobileNav: true,
            breadcrumbs: [
                { label: 'Direktori', to: '/direktori' },
                { label: 'Soal Manual' }
            ]
        }
    },
    { 
        path: '/direktori/kisi-kisi', 
        alias: '/kisi-kisi',
        name: 'Kisi-kisi (AI)', 
        component: () => import('../views/direktori/KisiKisi.vue'),
        meta: {
            hideMobileNav: true,
            breadcrumbs: [
                { label: 'Direktori', to: '/direktori' },
                { label: 'Kisi-kisi (AI)' }
            ]
        }
    },
    { 
        path: '/direktori/lembar-jawaban', 
        alias: '/lembar-jawaban',
        name: 'Lembar Jawaban', 
        component: () => import('../views/direktori/LembarJawaban.vue'),
        meta: {
            noPadding: true,
            breadcrumbs: [
                { label: 'Direktori', to: '/direktori' },
                { label: 'Lembar Jawaban' }
            ]
        }
    },
    { 
        path: '/direktori/print-soal', 
        alias: '/print-soal',
        name: 'Cetak Soal', 
        component: () => import('../views/direktori/PrintSoal.vue'),
        meta: {
            noPadding: true,
            breadcrumbs: [
                { label: 'Direktori', to: '/direktori' },
                { label: 'Soal Manual', to: '/direktori/soal-manual' },
                { label: 'Cetak Soal' }
            ]
        }
    },
    { 
        path: '/direktori/rekap-jawaban', 
        alias: '/rekap-jawaban',
        name: 'Rekap Jawaban', 
        component: () => import('../views/direktori/RekapJawaban.vue'),
        meta: {
            breadcrumbs: [
                { label: 'Direktori', to: '/direktori' },
                { label: 'Rekap Jawaban' }
            ]
        }
    },

    { path: '/pengaturan', name: 'Pengaturan', component: Pengaturan },

    // Halaman Not Found (404) untuk rute yang tidak ditemukan
    {
        path: '/:pathMatch(.*)*',
        name: 'NotFound',
        component: () => import('../views/NotFound.vue'),
        meta: {
            hideMobileNav: true
        }
    }
]

const { isPageLoading } = usePageLoading()
let showTimer: ReturnType<typeof setTimeout> | null = null
let loadStartTime = 0

const router: Router = createRouter({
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

export default router

