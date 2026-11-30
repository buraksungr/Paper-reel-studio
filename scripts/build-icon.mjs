/**
 * v1.0.5: Paper Reel Studio uygulama logosu — GERÇEK ALFA KANALLI üretim.
 *
 * Eski icon.png opak bir kutuydu (köşelerde damalı desen görünüyordu). Bu
 * script logoyu SVG'den çizer ve şu dosyaları üretir:
 *   - build/icon.png   1024×1024, şeffaf köşeler (electron-builder + pencere ikonu)
 *   - build/icon.ico   16/32/48/64/128/256 katmanlı, şeffaflık korunur
 *   - assets/logo.png  256×256, üst bar ve arayüz logo alanları (publicDir)
 *
 * Tasarım: retro gazete kağıdı kartı üzerinde 2×2 bulmaca ızgarası + kırmızı
 * "kayıt/oynat" pulu — marka renkleriyle (shared/theme COLORS) birebir.
 *
 * Kullanım: node scripts/build-icon.mjs
 */
import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()

const PAPER = '#F5F3E8'
const INK = '#1E1E1E'
const RED = '#E6392E'
const WHITE = '#FFFFFF'

/** 1024 birimlik viewBox — köşeler TAMAMEN şeffaf (kart yuvarlatılmış). */
const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <!-- kağıt kart: kenarlardan içeri, köşelerde alfa = 0 -->
  <rect x="72" y="72" width="880" height="880" rx="150" ry="150" fill="${PAPER}" stroke="${INK}" stroke-width="44"/>
  <!-- gazete künye şeridi -->
  <rect x="176" y="176" width="672" height="86" fill="${INK}"/>
  <rect x="216" y="203" width="240" height="32" rx="16" fill="${PAPER}"/>
  <rect x="492" y="203" width="120" height="32" rx="16" fill="${PAPER}" opacity="0.72"/>
  <rect x="648" y="203" width="160" height="32" rx="16" fill="${PAPER}" opacity="0.45"/>
  <!-- 2×2 bulmaca ızgarası -->
  <g stroke="${INK}" stroke-width="34" fill="${WHITE}">
    <rect x="196" y="330" width="290" height="290"/>
    <rect x="538" y="330" width="290" height="290"/>
    <rect x="196" y="672" width="290" height="290" rx="0"/>
  </g>
  <!-- karartılmış kutu (gazete bulmacası geleneği) -->
  <rect x="538" y="672" width="290" height="290" fill="${INK}"/>
  <!-- kırmızı kayıt pulu: beyaz halka + oynat üçgeni -->
  <circle cx="762" cy="762" r="176" fill="${RED}" stroke="${WHITE}" stroke-width="30"/>
  <path d="M 716 690 L 836 762 L 716 834 Z" fill="${WHITE}"/>
</svg>`

const png1024 = path.join(root, 'build', 'icon.png')
const icoOut = path.join(root, 'build', 'icon.ico')
const assetsLogo = path.join(root, 'assets', 'logo.png')

fs.mkdirSync(path.join(root, 'build'), { recursive: true })
fs.mkdirSync(path.join(root, 'assets'), { recursive: true })

// 1) Ana PNG — RGBA, gerçek alfa (sharp svg'yi şeffaf zeminle rasterize eder)
await sharp(Buffer.from(LOGO_SVG), { density: 300 })
  .resize(1024, 1024)
  .png({ compressionLevel: 9 })
  .toFile(png1024)
console.log('[icon] build/icon.png yazıldı (1024, RGBA şeffaf)')

// 2) Çok çözünürlüklü ICO — AYNI PNG'den, şeffaflık korunarak
const sizes = [256, 128, 64, 48, 32, 16]
const buffers = []
for (const size of sizes) {
  const buf = await sharp(png1024)
    .resize(size, size, { fit: 'cover', kernel: 'lanczos3' })
    .ensureAlpha()
    .png()
    .toBuffer()
  buffers.push(buf)
  console.log(`[icon] ${size}px katman hazır`)
}
const ico = await pngToIco(buffers)
fs.writeFileSync(icoOut, ico)
console.log('[icon] build/icon.ico yazıldı:', (ico.length / 1024).toFixed(1), 'KB')

// 3) Arayüz logosu (üst bar) — publicDir assets/ üzerinden servis edilir
await sharp(png1024).resize(256, 256, { fit: 'cover', kernel: 'lanczos3' }).ensureAlpha().png().toFile(assetsLogo)
console.log('[icon] assets/logo.png yazıldı (256, RGBA şeffaf)')

// 4) Doğrulama: köşe pikseli GERÇEKTEN şeffaf mı? (opak kutu regresyonu kilidi)
const { data, info } = await sharp(png1024).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const alphaAt = (x, y) => data[(y * info.width + x) * 4 + 3]
const corners = [alphaAt(0, 0), alphaAt(info.width - 1, 0), alphaAt(0, info.height - 1), alphaAt(info.width - 1, info.height - 1)]
if (info.channels < 4 || corners.some((a) => a !== 0)) {
  console.error('[icon] HATA: köşeler şeffaf değil →', corners, 'kanal:', info.channels)
  process.exit(1)
}
console.log('[icon] alfa doğrulandı: köşeler tamamen şeffaf (0,0,0,0)')
