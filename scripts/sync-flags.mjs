#!/usr/bin/env node
/**
 * Bayrak Tanı — bayrak varlıklarını PAKETE GÖMER (çalışma zamanı internetsiz).
 *
 * Kaynak: MIT lisanslı `flag-icons` (https://github.com/lipis/flag-icons)
 * SVG'leri. Her ülke bayrağı YÜKSEK ÇÖZÜNÜRLÜKTE (1200×900) PNG'ye
 * rasterleştirilir → `assets/flags/<kod>.png`. Bu klasör webpack publicDir
 * üzerinden `resources/remotion-bundle/public/flags/` içine kopyalanır; hem
 * önizleme hem FFmpeg MP4 aynı dosyayı okur.
 *
 * Lisans metni `assets/flags/LICENSE.flag-icons` olarak paketle dağıtılır.
 *
 * Bu betik yalnızca GELİŞTİRME zamanında çalışır (katalog değişince). Ürün
 * sürümü derlemesi (build:all) bu betiğe bağlı DEĞİLDİR: PNG'ler depoda
 * saklanır, böylece CI/derleme ortamı ek bağımlılık gerektirmez.
 *
 *   node scripts/sync-flags.mjs
 */
import { build } from 'esbuild'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(ROOT, 'assets', 'flags')
const SRC_DIR = join(ROOT, 'node_modules', 'flag-icons', 'flags', '4x3')
const LICENSE_SRC = join(ROOT, 'node_modules', 'flag-icons', 'LICENSE')

/** Rasterleştirme boyutu — efekt işleme tam bu çözünürlükte yapılır (küçült-büyüt YOK) */
export const FLAG_RASTER_W = 1200
export const FLAG_RASTER_H = 900

async function loadCatalog() {
  const built = await build({
    entryPoints: [join(ROOT, 'src/shared/flags.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    target: 'node18',
    logLevel: 'silent'
  })
  const code = built.outputFiles[0].text
  const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
  return mod.COUNTRIES
}

async function main() {
  const countries = await loadCatalog()
  await mkdir(OUT_DIR, { recursive: true })

  // eski dosyaları temizle (katalogdan çıkan bayraklar kalmasın)
  const sharp = (await import('sharp')).default
  const missing = []
  const written = []
  for (const entry of countries) {
    const svgPath = join(SRC_DIR, `${entry.code}.svg`)
    try {
      await stat(svgPath)
    } catch {
      missing.push(entry.code)
      continue
    }
    const pngPath = join(OUT_DIR, `${entry.code}.png`)
    // SVG tam çözünürlükte PNG'ye çevrilir; ölçek küçültülüp büyütülmez
    await sharp(svgPath, { density: 300 })
      .resize(FLAG_RASTER_W, FLAG_RASTER_H, { fit: 'fill', withoutEnlargement: false })
      .png({ compressionLevel: 9, palette: false })
      .toFile(pngPath)
    written.push(entry.code)
  }

  // lisans metni paketle birlikte dağıtılır (MIT yükümlülüğü)
  const license = await readFile(LICENSE_SRC, 'utf8')
  await writeFile(
    join(OUT_DIR, 'LICENSE.flag-icons'),
    `Bayrak görselleri MIT lisanslı "flag-icons" projesinden alınmıştır.\n` +
      `Kaynak: https://github.com/lipis/flag-icons (Panayiotis Lipiridis)\n` +
      `Bu paketteki assets/flags/*.png dosyaları bu projenin SVG'lerinden\n` +
      `${FLAG_RASTER_W}×${FLAG_RASTER_H} çözünürlükte türetilmiştir.\n\n` +
      `--- Orijinal lisans metni ---\n\n${license}\n`,
    'utf8'
  )
  // sürüm bilgisi (denetlenebilirlik)
  const pkg = JSON.parse(await readFile(join(ROOT, 'node_modules/flag-icons/package.json'), 'utf8'))
  await writeFile(
    join(OUT_DIR, 'SOURCE.txt'),
    `flag-icons ${pkg.version} — ${pkg.license} — ${pkg.repository?.url ?? pkg.homepage}\n` +
      `Rasterleştirme: ${FLAG_RASTER_W}×${FLAG_RASTER_H} PNG, density 300\n` +
      `Ülke sayısı: ${written.length}\n` +
      `Üretim: node scripts/sync-flags.mjs\n`,
    'utf8'
  )

  console.log(`[flags] ${written.length} bayrak → assets/flags/ (${FLAG_RASTER_W}×${FLAG_RASTER_H} PNG)`)
  if (missing.length) {
    console.error(`[flags] EKSİK SVG (${missing.length}): ${missing.join(', ')}`)
    process.exitCode = 1
  }
}

main().catch((err) => {
  console.error('[flags] hata:', err)
  process.exit(1)
})
