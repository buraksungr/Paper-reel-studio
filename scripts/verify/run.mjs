/**
 * Çevrimdışı doğrulama kapıları (regression gates).
 *
 * `npm run verify` dört testi sırayla çalıştırır:
 *   1) builders.test.mjs      — 6 zaman çizelgesi + 56 düşmanca girdi (çökme yok)
 *   2) tts.test.mjs           — Edge ses eşlemesi (TR/EN), retry, klip doğrulama
 *   3) vo-cta.test.mjs        — sunucu ağzı metinler, TEK seferlik CTA, dinamik fazlar
 *   4) render-phases.test.mjs — MP4 export'un 2. ve 3. fazı (gerçek ffmpeg varsa)
 *
 * Testler kaynak kodu esbuild ile paketleyip düz Node altında çalıştırır;
 * Electron veya internet gerekmez (4. test ffmpeg bulamazsa ATLANIR).
 */
import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..', '..')
const outDir = path.join(root, '.verify')
fs.mkdirSync(outDir, { recursive: true })
const stub = path.join(here, 'electron-stub.mjs')

const bundles = [
  { entry: 'entries/builders.ts', out: 'builders.mjs', format: 'esm', stub: false },
  { entry: 'entries/tts.ts', out: 'tts.mjs', format: 'esm', stub: true },
  { entry: 'entries/vo.ts', out: 'vo.mjs', format: 'esm', stub: true },
  { entry: 'entries/media.ts', out: 'media.cjs', format: 'cjs', stub: true }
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
    logLevel: 'error'
  })
}
console.log('verify: bundles ready →', path.relative(root, outDir))

const tests = ['builders.test.mjs', 'tts.test.mjs', 'vo-cta.test.mjs', 'render-phases.test.mjs']
let failed = 0
for (const t of tests) {
  const code = await new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(here, t)], {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, VERIFY_DIR: outDir }
    })
    child.on('error', () => resolve(1))
    child.on('close', (c) => resolve(c ?? 1))
  })
  if (code !== 0) {
    failed++
    console.log(`✗ ${t} (exit ${code})`)
  } else console.log(`✓ ${t}`)
}
console.log(failed === 0 ? 'VERIFY OK — tüm kapılar yeşil' : `VERIFY FAIL (${failed} test)`)
process.exit(failed === 0 ? 0 : 1)
