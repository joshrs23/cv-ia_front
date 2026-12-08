// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  css: ['@/assets/tailwind.css'],
  compatibilityDate: '2025-06-01',
  devtools: { enabled: true },
  modules: ['@nuxtjs/tailwindcss'],
  nitro: {
    devProxy: {
      '/api': {
        target: process.env.NUXT_DEV_API_TARGET || 'https://cv-ai-backend-3tfz6uw2da-uc.a.run.app/api',
        changeOrigin: true,
        headers: { origin: 'https://my-cv-ai.web.app' }
      }
    }
  },
  runtimeConfig: {
    public: {
      apiBase: '/api',
      firebase: {
        apiKey: 'AIzaSyCLRRZxZc0evGDghZowUpaKWgNMcjiPceA',
        authDomain: 'my-cv-ai.firebaseapp.com',
        projectId: 'my-cv-ai',
        appId: '1:919004785807:web:170cb5541e9bb01a5954fa'
      }
    }
  },
})
