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
      title: 'sopoqtes oleh bayu',
      meta: [
        { charset: 'UTF-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
      ],
      link: [
        { rel: 'icon', type: 'image/png', href: '/logo-pisiki.png' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap' },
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

  runtimeConfig: {
    workerUrl: process.env.WORKER_URL || process.env.VITE_WORKER_URL || 'http://127.0.0.1:8787',
    workerApiKey: process.env.WORKER_API_KEY || process.env.VITE_WORKER_API_KEY || '',
    public: {
      workerUrl: process.env.VITE_WORKER_URL || '',
      workerApiKey: process.env.VITE_WORKER_API_KEY || '',
    },
  },

  devServer: {
    port: 3000,
  },
})
