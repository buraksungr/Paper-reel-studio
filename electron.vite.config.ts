import { resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

const root = __dirname

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': resolve(root, 'src/shared')
      }
    },
    build: {
      rollupOptions: {
        input: resolve(root, 'src/main/index.ts')
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': resolve(root, 'src/shared')
      }
    },
    build: {
      rollupOptions: {
        input: resolve(root, 'src/preload/index.ts')
      }
    }
  },
  renderer: {
    root: resolve(root, 'src/renderer'),
    publicDir: resolve(root, 'assets'),
    plugins: [react()],
    resolve: {
      alias: {
        '@shared': resolve(root, 'src/shared'),
        '@video': resolve(root, 'src/video'),
        '@renderer': resolve(root, 'src/renderer')
      }
    },
    build: {
      rollupOptions: {
        input: resolve(root, 'src/renderer/index.html')
      }
    }
  }
})
