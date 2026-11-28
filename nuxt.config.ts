// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  // Opt-in via NUXT_DEVTOOLS=true to avoid floating dev overlays during normal viewing
  devtools: { enabled: process.env.NUXT_DEVTOOLS === 'true' },
  modules: ['@nuxtjs/color-mode'],
  colorMode: {
    preference: 'light',
    fallback: 'light',
    classPrefix: '',
    classSuffix: '',
    storage: 'localStorage',
    storageKey: 'fizz-dev-theme',
    disableTransition: false,
  },
  css: ['~/assets/css/main.css', '~/assets/css/admin.css'],
  routeRules: {
    '/admin/**': {
      ssr: true,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      },
    },
    '/api/admin/**': {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      },
    },
  },
  runtimeConfig: {
    public: {
      supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '',
      supabasePublishableKey: process.env.NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '',
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'Hafizh Maulana Yusuf | Developer Portfolio',
      meta: [
        { name: 'theme-color', content: '#fffefc' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap' },
      ],
    },
  },
})
