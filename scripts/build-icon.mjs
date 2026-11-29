/**
 * build/icon.png (1024) -> build/icon.ico (16,32,48,64,128,256 PNG-katmanlı)
 * Kullanım: node scripts/build-icon.mjs
 */
import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const src = path.join(root, 'build', 'icon.png')
const sizes = [256, 128, 64, 48, 32, 16]

const buffers = []
for (const size of sizes) {
  const buf = await sharp(src)
    .resize(size, size, { fit: 'cover', kernel: 'lanczos3' })
    .png()
    .toBuffer()
  buffers.push(buf)
  console.log(`[icon] ${size}px katman hazır`)
}
const ico = await pngToIco(buffers)
fs.writeFileSync(path.join(root, 'build', 'icon.ico'), ico)
console.log('[icon] build/icon.ico yazıldı:', (ico.length / 1024).toFixed(1), 'KB')
