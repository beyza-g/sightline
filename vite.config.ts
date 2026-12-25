import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

import { preloadEventPage } from './scripts/preload-event-page.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), vueDevTools(), preloadEventPage()],
  // scripts/check-bundle-size.mjs reads the manifest.
  build: { manifest: true },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
