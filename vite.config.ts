import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }
const repo = process.env.VITE_GITHUB_REPO || process.env.GITHUB_REPOSITORY || ''

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
  },
  resolve: {
    alias: {
      // Полная сборка jsmediatags тянет Node/React Native ридеры; берём готовый браузерный UMD-бандл.
      jsmediatags: 'jsmediatags/dist/jsmediatags.min.js',
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __GITHUB_REPO__: JSON.stringify(repo),
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
  },
})
