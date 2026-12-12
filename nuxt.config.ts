// configurazione del progetto (nitro, vite, css, etc.)
// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@pinia/nuxt',
  ],

  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  app: {
    head: {
      htmlAttrs: { 'data-bs-theme': 'dark' },
      link: [
        { rel: 'icon', type: 'image/png', href: '/racoon-logo.png' }
      ]
    }
  },
  css: [
    'bootstrap/dist/css/bootstrap.min.css',
    'bootstrap-icons/font/bootstrap-icons.css',
    '~/assets/style.sass'
  ],
  vite: {
    server: {
      watch: {
        usePolling: true,
      },
    },
  },
  nitro: {
    experimental: {
      tasks: true
    },
    storage: {
      todos: {
        driver: 'fs',
        base: './.data/todos'
      },
      cv: {
        driver: 'fs',
        base: './.data/cv'
      },
    }
  }
})
