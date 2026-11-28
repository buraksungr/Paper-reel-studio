#!/usr/bin/env node
/**
 * Remotion video bundle'ını üretir.
 * Çıktı: resources/remotion-bundle/ (index.html + JS + fonts + sfx)
 *
 * Bu klasör hem geliştirme hem paketlenmiş uygulamada render motoru
 * tarafından okunur. Electron main process render sırasında bu klasörü
 * bir HTTP sunucusu ile servis eder.
 */
import { bundle } from '@remotion/bundler'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const outDir = path.resolve(rootDir, 'resources', 'remotion-bundle')
const publicDir = path.resolve(rootDir, 'assets')

async function main() {
  console.log('▶ Video bundle derleniyor…')
  console.log('  entry:', path.resolve(rootDir, 'src/video/entry.ts'))
  console.log('  out :', outDir)
  console.log('  public:', publicDir)

  fs.mkdirSync(outDir, { recursive: true })

  const bundlePath = await bundle({
    entryPoint: path.resolve(rootDir, 'src/video/entry.ts'),
    outDir,
    publicDir,
    publicPath: null,
    onProgress: (progress) => {
      process.stdout.write(`\r  webpack ${Math.min(100, Math.round(progress <= 1 ? progress * 100 : progress))}%   `)
    },
    webpackOverride: (config) => ({
      ...config,
      resolve: {
        ...config.resolve,
        alias: {
          ...(config.resolve?.alias ?? {}),
          '@shared': path.resolve(rootDir, 'src/shared')
        }
      }
    })
  })

  console.log(`\n✔ Bundle tamam: ${bundlePath}`)
  const index = path.join(bundlePath, 'index.html')
  if (!fs.existsSync(index)) {
    console.error('✖ index.html bulunamadı, bundle başarısız.')
    process.exit(1)
  }
  console.log('✔ index.html doğrulandı')
}

main().catch((err) => {
  console.error('\n✖ Bundle hatası:', err)
  process.exit(1)
})
