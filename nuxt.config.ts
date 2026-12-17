import tailwindcss from '@tailwindcss/vite';

export default defineNuxtConfig({
  modules: ['shadcn-nuxt', '@vercel/analytics', '@vercel/speed-insights'],

  shadcn: {
    prefix: '',
    componentDir: './app/components/ui',
  },

  css: ['~/assets/css/tailwind.css'],

  vite: {
    plugins: [tailwindcss()],
  },

  app: {
    head: {
      title: 'Arie Arifin — Frontend Developer',
      meta: [
        {
          name: 'description',
          content:
            'Arie Arifin, frontend developer in Jakarta. Nuxt and Vue at PT Railink, plus Pulse, KosHub, Procura, DotaMind and Air Bersinergi.',
        },
        { name: 'theme-color', content: '#f4f2ed' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { charset: 'utf-8' },
      ],
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/site.webmanifest' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        {
          rel: 'preconnect',
          href: 'https://fonts.gstatic.com',
          crossorigin: '',
        },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap',
        },
      ],
    },
  },

  runtimeConfig: {
    anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? '',
    stravaClientId: process.env.STRAVA_CLIENT_ID ?? '',
    stravaClientSecret: process.env.STRAVA_CLIENT_SECRET ?? '',
    stravaRefreshToken: process.env.STRAVA_REFRESH_TOKEN ?? '',
  },

  nitro: {
    // The PB lookup can take ~15s on a cold cache while it walks Strava activities.
    vercel: { functions: { maxDuration: 60 } },
  },

  compatibilityDate: '2025-07-15',
});
