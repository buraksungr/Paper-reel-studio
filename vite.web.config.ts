import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Tarayıcıda UI önizlemesi (Electron olmadan): `npm run dev:web`.
 * `window.studio` yoksa renderer otomatik olarak mock API kullanır.
 */
export default defineConfig({
  root: resolve(__dirname, 'src/renderer'),
  base: './',
  publicDir: resolve(__dirname, 'assets'),
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': resolve(__dirname, 'src/shared'),
      '@video': resolve(__dirname, 'src/video'),
      '@renderer': resolve(__dirname, 'src/renderer')
    }
  },
  server: {
    host: '0.0.0.0',
    port: 5199,
    allowedHosts: true
  },
  preview: {
    host: '0.0.0.0',
    port: 5199,
    allowedHosts: true
  }
})
