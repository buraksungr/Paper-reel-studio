/**
 * Doğrulama paketlerini (esbuild) üretir: .verify/{builders,tts,vo}.mjs + media.cjs
 * `npm run verify` bunu otomatik çağırır; CI her testi ayrı adımda koşmak için
 * önce bunu çalıştırır (böylece hangi kapının kırıldığı adım adından görünür).
 */
import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..', '..')
const outDir = process.env.VERIFY_DIR ?? path.join(root, '.verify')
fs.mkdirSync(outDir, { recursive: true })
const stub = path.join(here, 'electron-stub.mjs')

const bundles = [
  { entry: 'entries/builders.ts', out: 'builders.mjs', format: 'esm', stub: false },
  { entry: 'entries/tts.ts', out: 'tts.mjs', format: 'esm', stub: true },
  { entry: 'entries/vo.ts', out: 'vo.mjs', format: 'esm', stub: true },
  { entry: 'entries/media.ts', out: 'media.cjs', format: 'cjs', stub: true },
  // v1.5.1: React #185 kapısı — DEV React + gerçek UI (jsdom altında koşar)
  { entry: 'entries/uiloop.ts', out: 'uiloop.cjs', format: 'cjs', stub: true },
  // v1.5.2: Template Yükle okuyucusu (çok sayfalı xlsx, BOM'lu csv) kapısı
  { entry: 'entries/xlsxio.ts', out: 'xlsxio.cjs', format: 'cjs', stub: true }
]

for (const b of bundles) {
  await build({
    entryPoints: [path.join(here, b.entry)],
    bundle: true,
    platform: 'node',
    format: b.format,
    target: 'node20',
    outfile: path.join(outDir, b.out),
    alias: b.stub ? { electron: stub } : undefined,
    external: ['@remotion/renderer', 'ffprobe-static', 'ffmpeg-static', 'msedge-tts'],
    logLevel: 'warning'
  })
}
console.log('verify: bundles ready →', outDir)
