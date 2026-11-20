import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  future: {
    compatibilityVersion: 4,
  },
  devtools: { enabled: true },
  ssr: false,

  app: {
    head: {
      title: 'SopoqTes',
      meta: [
        { charset: 'UTF-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes, viewport-fit=cover' },
        // PWA Standalone & Mobile Meta Tags (Active Notification/Status Bar)
        { name: 'theme-color', content: '#4f46e5' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
        { name: 'apple-mobile-web-app-title', content: 'SopoqTes' },
        { name: 'application-name', content: 'SopoqTes' },
        { name: 'msapplication-TileColor', content: '#4f46e5' },
      ],
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', type: 'image/png', href: '/pwa-192x192.png' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap' },
      ],
      style: [
        {
          innerHTML: `
            /* Mencegah white flash saat PWA pertama kali dibuka di mode standalone */
            @media (display-mode: standalone) {
              html, body {
                background-color: #030712 !important;
              }
            }
          `
        }
      ],
    },
  },

  css: [
    '~/assets/main.css',
  ],

  components: [
    {
      path: '~/components',
      pathPrefix: false,
    },
  ],

  vite: {
    plugins: [
      tailwindcss(),
    ],
    envPrefix: ['VITE_', 'NUXT_'],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./app', import.meta.url)),
        '~': fileURLToPath(new URL('./app', import.meta.url)),
      },
    },
  },

  appConfig: {
    pwa: {
      splashDuration: 2000, // Durasi splash screen PWA dalam milidetik (default: 2000ms / 2 detik)
    },
  },

  runtimeConfig: {
    workerUrl: process.env.WORKER_URL || process.env.VITE_WORKER_URL || 'http://127.0.0.1:8787',
    workerApiKey: process.env.WORKER_API_KEY || process.env.VITE_WORKER_API_KEY || '',
    public: {
      workerUrl: process.env.VITE_WORKER_URL || '',
      workerApiKey: process.env.VITE_WORKER_API_KEY || '',
      pwaSplashDuration: Number(process.env.NUXT_PUBLIC_PWA_SPLASH_DURATION || 2000), // Durasi splash screen PWA dalam milidetik
    },
  },

  devServer: {
    port: 3000,
  },
})
