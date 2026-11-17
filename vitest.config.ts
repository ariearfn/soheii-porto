import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'happy-dom',
    globals: true,
  },
  resolve: {
    alias: {
      // Nuxt ~ and @ aliases both point to the app directory
      '~': resolve(__dirname, 'app'),
      '@': resolve(__dirname, 'app'),
      '~~': resolve(__dirname),
      '@@': resolve(__dirname),
      // #shared and #server aliases
      '#shared': resolve(__dirname, 'shared'),
      '#server': resolve(__dirname, 'server'),
      // #imports — stub out Nuxt's auto-imports with vue's own composables
      '#imports': resolve(__dirname, 'app'),
      // #app — point to nuxt's app runtime
      '#app': resolve(__dirname, 'node_modules/nuxt/dist/app'),
    },
  },
})
