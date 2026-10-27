import type { RouteRecordRaw } from 'vue-router'

export default {
  routes: (_routes: readonly RouteRecordRaw[]) => [
    {
      path: '/login',
      name: 'Login',
      component: () => import('~/pages/login.vue')
    },
    {
      path: '/',
      name: 'Beranda',
      component: () => import('~/pages/index.vue')
    },
    {
      path: '/direktori',
      name: 'Direktori',
      component: () => import('~/pages/direktori/index.vue')
    },
    {
      path: '/direktori/soal-ai',
      alias: ['/soal-ai', '/direktori/buat-soal', '/buat-soal'],
      name: 'Soal AI',
      component: () => import('~/pages/direktori/soal-ai.vue'),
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
      component: () => import('~/pages/direktori/soal-manual.vue'),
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
      component: () => import('~/pages/direktori/kisi-kisi.vue'),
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
      component: () => import('~/pages/direktori/lembar-jawaban.vue'),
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
      component: () => import('~/pages/direktori/print-soal.vue'),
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
      component: () => import('~/pages/direktori/rekap-jawaban.vue'),
      meta: {
        breadcrumbs: [
          { label: 'Direktori', to: '/direktori' },
          { label: 'Rekap Jawaban' }
        ]
      }
    },
    {
      path: '/pengaturan',
      name: 'Pengaturan',
      component: () => import('~/pages/pengaturan.vue')
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'NotFound',
      component: () => import('~/pages/[...slug].vue'),
      meta: {
        hideMobileNav: true
      }
    }
  ],
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition
    } else {
      return { top: 0 }
    }
  }
}
