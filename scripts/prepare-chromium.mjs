/**
 * Remotion'un indirdiği headless Chromium'u sabit bir klasöre kopyalar
 * (build/chromium). electron-builder bu klasörü extraResources ile
 * pakete gömer; böylece kullanıcı makinesinde internetsiz render çalışır.
 *
 * Kullanım: `npx remotion browser ensure` sonrasında `node scripts/prepare-chromium.mjs`
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(process.cwd())
const SCAN_DIRS = [
  path.join(ROOT, 'node_modules', '.remotion', 'chrome-headless-shell'),
  path.join(ROOT, '.remotion', 'chrome-headless-shell'),
  path.join(ROOT, 'node_modules', '.remotion')
]
const BIN_NAMES = ['chrome-headless-shell.exe', 'chrome-headless-shell', 'headless_shell.exe', 'headless_shell']
const OUT_DIR = path.join(ROOT, 'build', 'chromium')

function walk(dir, depth = 0, found = []) {
  if (depth > 6 || !fs.existsSync(dir)) return found
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(p, depth + 1, found)
    else if (BIN_NAMES.includes(entry.name)) found.push(p)
  }
  return found
}

fs.mkdirSync(OUT_DIR, { recursive: true })

let copied = 0
for (const dir of SCAN_DIRS) {
  for (const bin of walk(dir)) {
    const target = path.join(OUT_DIR, path.basename(bin))
    if (fs.existsSync(target)) continue
    fs.copyFileSync(bin, target)
    // Linux/macOS ikilileri için çalıştırma izni
    try {
      fs.chmodSync(target, 0o755)
    } catch {
      /* yoksay */
    }
    copied++
    console.log(`[prepare-chromium] ${bin} -> ${target}`)
  }
  if (copied) break
}

if (!copied) {
  console.warn('[prepare-chromium] UYARI: headless shell bulunamadı; paket internetsiz render için tarayıcı içermez.')
  fs.writeFileSync(path.join(OUT_DIR, 'README.txt'), 'Chromium binary not bundled.\n')
} else {
  console.log(`[prepare-chromium] ${copied} ikili kopyalandı.`)
}
