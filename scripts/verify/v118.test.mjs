/**
 * v1.4.2 doğrulama kapısı — Ünlü Tanı portre efektlerinin kalitesi/doğruluğu:
 *   1) PİKSELLİ: sabit ve düzenli blok kademeleri 48 → 24 → 12 → 6 → net;
 *      bloklar tam çözünürlükten ortalama renkle fillRect (küçült→büyüt YOK),
 *      imageSmoothingEnabled=false YALNIZCA bu efektte.
 *   2) NOKTA BASKI: gerçek tram — hücre 14 → 5 px, nokta yarıçapı karanlıkla
 *      büyür/netleştikçe küçülür, sonunda net fotoğraf cross-fade ile açılır.
 *   3) YAKIN KESİT: 2.6× → 1×, kesit her zaman kaynak görselin İÇİNDE
 *      (kenara taşma/boşluk yok), tam çözünürlükten çizim.
 *   4) Kenar hâlesi: blur ORTA seviye (≤ 9 px) + overscan ile yumuşak kenarlar
 *      çerçeve dışında kırpılır.
 *   5) Cevap anı: blur 0, grayscale 0, contrast 1 → görüntüye dokunulmaz.
 *   6) React #300: tüm hook'lar koşulsuz ve ilk koşullu return'den önce.
 *   7) MP4 kalitesi: kare kalitesi ≥ 95, CRF 18–20 bandında, yuv420p + high
 *      profile + stillimage tune, mux videoyu YENİDEN KODLAMAZ (-c:v copy),
 *      1080×1920 korunur.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v118.test.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8')
let fail = 0
const ok = (cond, msg) => {
  if (!cond) {
    console.log('FAIL:', msg)
    fail++
  }
}
const M = await import(pathToFileURL(path.resolve('.verify/builders.mjs')).href)

/* ---------- 1) PİKSELLİ: düzenli, keskin blok kademeleri ---------- */
{
  ok(JSON.stringify([...M.PIXEL_STEPS]) === '[48,24,12,6]', 'PIXEL_STEPS = 48,24,12,6')
  const seen = [0, 0.1, 0.3, 0.55, 0.8].map((c) => M.pixelBlockFor(c))
  ok(JSON.stringify(seen) === '[48,48,24,12,6]', 'blok kademeleri 48 → 24 → 12 → 6', JSON.stringify(seen))
  ok(M.pixelBlockFor(0.9) === 0 && M.pixelBlockFor(1) === 0, 'net eşikte blok yok (0 = keskin fotoğraf)')
  ok(M.pixelStepsAreMonotonic(), 'bloklar tekdüze küçülür')
  // sınır/bozuk girdiler çökmez, daima geçerli kademe
  for (const bad of [NaN, -1, 2, undefined, null, 'x']) {
    const v = M.pixelBlockFor(bad)
    ok([0, 6, 12, 24, 48].includes(v), `bozuk clear (${String(bad)}) → geçerli kademe ${v}`)
  }
}

/* ---------- 2) NOKTA BASKI: gerçek tram matematiği ---------- */
{
  ok(M.halftoneCellFor(0) === M.HALFTONE_CELL_COARSE, 'hücre başlangıçta kaba (14 px)')
  ok(M.halftoneCellFor(1) === M.HALFTONE_CELL_FINE, 'hücre sonda ince (5 px)')
  ok(M.halftoneCellFor(0.5) < M.halftoneCellFor(0.2), 'hücre netleştikçe küçülür')
  const rDark = M.halftoneDotRadius(10, 0.9, 0)
  const rLight = M.halftoneDotRadius(10, 0.1, 0)
  ok(rDark > rLight, 'karanlıkta büyük, ışıkta küçük nokta (gazete tramı)')
  ok(M.halftoneDotRadius(10, 0.5, 1) < M.halftoneDotRadius(10, 0.5, 0), 'netleştikçe noktalar küçülür')
  ok(M.halftoneDotRadius(10, 0, 1) > 0, 'nokta yarıçapı asla 0/negatif değil')
  ok(M.halftonePhotoFade(0.5) === 0, 'net fotoğraf erken açılmaz (tramin üstünde kalır)')
  ok(M.halftonePhotoFade(M.HALFTONE_PHOTO_FROM) === 0 && M.halftonePhotoFade(1) === 1, 'cross-fade 0.68 → 1 arasında 0 → 1')
  ok(M.halftonePhotoFade(0.85) > 0 && M.halftonePhotoFade(0.85) < 1, 'ara değer yumuşak (smoothstep)')
  ok(M.halftoneInkAlpha(0) > M.halftoneInkAlpha(1) && M.halftoneInkAlpha(1) > 0.5, 'mürekkep solmaz (≥0.7 alfa)')
  // darkness: beyaz → 0, siyah → 1
  ok(M.darknessOf({ r: 255, g: 255, b: 255 }) === 0, 'beyaz → 0 karanlık')
  ok(M.darknessOf({ r: 0, g: 0, b: 0 }) === 1, 'siyah → 1 karanlık')
  ok(M.darknessOf({ r: 128, g: 128, b: 128 }) > 0.4 && M.darknessOf({ r: 128, g: 128, b: 128 }) < 0.6, 'orta gri ≈ 0.5')
}

/* ---------- 3) YAKIN KESİT + cover-fit: taşma yok ---------- */
{
  ok(M.zoomScaleFor(0) === M.ZOOM_START, 'başlangıçta yakın kesit (2.6×)')
  ok(M.zoomScaleFor(1) === 1, 'sonda tam görüntü (1×)')
  ok(M.zoomScaleFor(0.5) < M.zoomScaleFor(0.2), 'kademeli uzaklaşma (tekdüze)')
  const r = M.coverRect(4000, 3000, M.CLUE_PHOTO_W, M.CLUE_PHOTO_H)
  ok(r.sx >= 0 && r.sy >= 0 && r.sx + r.sw <= 4000 + 1e-6 && r.sy + r.sh <= 3000 + 1e-6, 'cover kaynak içinde kalır')
  ok(Math.abs(r.sw / r.sh - M.CLUE_PHOTO_W / M.CLUE_PHOTO_H) < 1e-6, 'cover oranı hedefle birebir (çarpılma yok)')
  // kesit her seed/zoom için kaynak içinde ve hedef oranında
  let inside = true
  let ratioOk = true
  for (const zoom of [1, 1.4, 2.6, 4]) {
    for (const cx of [-3, 0, 0.25, 0.5, 0.75, 1, 5, NaN]) {
      for (const cy of [-3, 0, 0.44, 1, 5, NaN]) {
        const z = M.zoomCropRect(4000, 3000, zoom, cx, cy)
        if (z.sx < -1e-6 || z.sy < -1e-6 || z.sx + z.sw > 4000 + 1e-6 || z.sy + z.sh > 3000 + 1e-6) inside = false
        if (Math.abs(z.sw / z.sh - M.CLUE_PHOTO_W / M.CLUE_PHOTO_H) > 1e-6) ratioOk = false
      }
    }
  }
  ok(inside, 'yakın kesit hiçbir seed/zoomda kenara taşmaz (boşluk/hâle yok)')
  ok(ratioOk, 'yakın kesit oranı her zaman korur')
}

/* ---------- 4) blur orta seviye + kenar hâlesi kırpması ---------- */
{
  ok(M.MAX_BLUR_PX <= 10, `başlangıç bulanıklığı orta seviye (≤10 px) → ${M.MAX_BLUR_PX}`)
  ok(M.blurPxFor(0) === M.MAX_BLUR_PX, 'başlangıçta blur = MAX_BLUR_PX')
  ok(M.blurPxFor(1) === 0, 'cevap anında blur 0 (tam net)')
  ok(M.blurPxFor(0.5) < M.blurPxFor(0.1), 'netleştikçe blur azalır')
  ok(M.blurOverscanFor(0) === 1, 'blur yokken büyütme yok (1×)')
  ok(M.blurOverscanFor(9) > 1.1 && M.blurOverscanFor(9) < 1.3, 'blur 9 px → katman ~1.2× büyür (hâle çerçeve dışında kırpılır)')
  ok(M.blurOverscanFor(NaN) === 1 && M.blurOverscanFor(-5) === 1, 'bozuk girdi → 1× (çökme yok)')
}

/* ---------- 5) cevap anı: görüntüye dokunulmaz ---------- */
{
  ok(M.grayscaleFor(1) === 0 && M.contrastFor(1) === 1, 'cevap anında grayscale 0 / contrast 1 (keskin, tam çözünürlük)')
  ok(M.grayscaleFor(0) > 0 && M.grayscaleFor(0) < 1, 'başlangıçta hafif gri (ağır filtre yok)')
  ok(M.grayscaleFor(0.5) < M.grayscaleFor(0), 'gri netleştikçe azalır')
}

/* ---------- 6) tam çözünürlükten örnekleme (blockAverage) ---------- */
{
  // 4×2 sahte görüntü: sol yarı siyah, sağ yarı beyaz
  const w = 4
  const h = 2
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = x < 2 ? 0 : 255
      const i = (y * w + x) * 4
      data[i] = v
      data[i + 1] = v
      data[i + 2] = v
      data[i + 3] = 255
    }
  }
  const img = { data, width: w, height: h }
  const left = M.blockAverage(img, 0, 0, 2, 2)
  ok(left.r === 0 && left.g === 0 && left.b === 0, 'sol blok ortalaması siyah')
  const right = M.blockAverage(img, 2, 0, 2, 2)
  ok(right.r === 255 && right.g === 255 && right.b === 255, 'sağ blok ortalaması beyaz')
  const whole = M.blockAverage(img, 0, 0, 4, 2)
  ok(whole.r > 100 && whole.r < 160, 'tüm blok ortalaması orta gri', JSON.stringify(whole))
  // sınırlar: taşan blok kırpılır, çökmez
  const oob = M.blockAverage(img, 3, 1, 99, 99)
  ok(Number.isFinite(oob.r) && oob.r >= 0 && oob.r <= 255, 'taşan blok → kırpılır (çökme yok)')
  const empty = M.blockAverage(img, 100, 100, 4, 4)
  ok(Number.isFinite(empty.r), 'boş bölge → geçerli renk')
}

/* ---------- 7) alt etiket doğru efekti gösterir ---------- */
{
  ok(M.effectLabelKey('halftone') === 'halftone' && M.effectLabelKey('pixel') === 'pixel' && M.effectLabelKey('zoom') === 'zoom', 'etiket anahtarı seçimi birebir')
  ok(M.effectLabelKey('???') === 'halftone' && M.effectLabelKey(undefined) === 'halftone', 'bilinmeyen değer → halftone (boş etiket yok)')
  const tr = M.labels('tr')
  const en = M.labels('en')
  ok(tr.halftone === 'NOKTA BASKI' && tr.pixel === 'PİKSEL BASKI' && tr.zoom === 'YAKIN KESİT', 'TR etiketleri: NOKTA BASKI / PİKSEL BASKI / YAKIN KESİT')
  ok(en.halftone && en.pixel && en.zoom, 'EN etiketleri dolu')
  const cv = read('src/video/ClueVideo.tsx')
  ok(/\{T\[effectLabelKey\(effect\)\]\}/.test(cv), 'kupür alt etiketi effectLabelKey üzerinden (yanlış etiket imkânsız)')
}

/* ---------- 8) kaynak bağları: tam çözünürlük + hook sırası + keskinlik ---------- */
{
  const cv = read('src/video/ClueVideo.tsx')
  // eski "küçült → büyüt" zinciri kalktı
  ok(!/small\.width = sw/.test(cv) && !/const small = document\.createElement/.test(cv), 'minik canvas\'a çizip büyüten eski piksel yolu kaldırıldı')
  ok(!/ctx\.drawImage\(small, 0, 0, sw, sh, 0, 0, w, h\)/.test(cv), 'düşük çözünürlükten geri büyütme yok')
  // yarı saydam net fotoğraf bindirmesi (çamurlaşma) kalktı
  ok(!/globalAlpha = clear\s*\n\s*ctx\.imageSmoothingEnabled = true/.test(cv), 'eski alpha=clear net fotoğraf bindirmesi yok')
  // tam çözünürlük + smoothing ayarları
  ok(/imageSmoothingQuality = 'high'/.test(cv), "imageSmoothingQuality = 'high' kullanılıyor")
  const pixelFn = cv.slice(cv.indexOf('function drawPixelEffect'), cv.indexOf('const TAU'))
  ok(/imageSmoothingEnabled = false/.test(pixelFn), 'pikselli: smoothing kapalı (keskin kare bloklar)')
  ok(/fillRect\(x, y, bw, bh\)/.test(pixelFn), 'pikselli: bloklar tam çözünürlükte fillRect ile (ızgaraya hizalı)')
  ok(/Math\.min\(block, CLUE_PHOTO_(W|H) - [xy]\)/.test(pixelFn), 'son blok kırpılır → kenara taşma yok')
  const outside = cv.replace(pixelFn, '')
  ok(!/imageSmoothingEnabled = false/.test(outside.slice(outside.indexOf('const EffectLayer'))), 'smoothing=false YALNIZCA pikselli efektte')
  // nokta baskı: gerçek tram
  const halfFn = cv.slice(cv.indexOf('function drawHalftoneEffect'), cv.indexOf('function drawZoomEffect'))
  ok(/new Path2D\(\)/.test(halfFn) && /\.arc\(/.test(halfFn), 'nokta baskı: gerçek daire/tram çizimi (Path2D + arc)')
  ok(/halftoneCellFor\(clear\)/.test(halfFn) && /halftoneDotRadius\(/.test(halfFn), 'nokta baskı: hücre/yarıçap shared matematikten')
  ok(/row % 2 === 0 \? 0 : cell \/ 2/.test(halfFn), 'şaşırtmalı tram ızgarası (gazete deseni)')
  ok(/halftonePhotoFade\(clear\)/.test(halfFn), 'sonunda net fotoğraf cross-fade ile açılır')
  // yakın kesit: tam çözünürlükten
  const zoomFn = cv.slice(cv.indexOf('function drawZoomEffect'))
  ok(/zoomCropRect\(natW, natH, zoom, cx, cy\)/.test(zoomFn), 'yakın kesit: kaynak fotoğrafın TAM çözünürlüğünden kesit')
  ok(/ctx\.drawImage\(img, r\.sx, r\.sy, r\.sw, r\.sh, 0, 0, CLUE_PHOTO_W, CLUE_PHOTO_H\)/.test(zoomFn), 'kesit kaplama alanına 1:1 çizilir')
  // 1:1 canvas → önizleme ile MP4 aynı görüntü
  ok(/width=\{CLUE_PHOTO_W\}/.test(cv) && /height=\{CLUE_PHOTO_H\}/.test(cv), 'canvas backing store = kaplama ölçüsü (1:1, büyütme yok)')
  ok(/const PHOTO_W = CLUE_PHOTO_W/.test(cv) && /const PHOTO_H = CLUE_PHOTO_H/.test(cv), 'kupür ölçüleri shared ile TEK KAYNAK')
  // çizim boya öncesi → Remotion karesi her zaman güncel
  ok(/useLayoutEffect\(\(\) => \{/.test(cv), 'çizim useLayoutEffect içinde (boya öncesi; kare yakalamada gecikme yok)')
  ok(/baseRef\.current = null/.test(cv), 'fotoğraf değişince taban önbelleği sıfırlanır (bozuk kare kalmaz)')
  // React #300: tüm hooklar ilk koşullu return'den önce, efekt farkı JSX'te değil çizimde
  const start = cv.indexOf('const EffectLayer')
  const body = cv.slice(start, cv.indexOf('type AvgFn'))
  const firstCondReturn = body.indexOf('if (!canvas) return')
  const hooks = [...body.matchAll(/\buse(State|Effect|LayoutEffect|Memo|Ref)\(/g)]
  ok(hooks.length >= 5, 'EffectLayer hook sayısı ≥ 5')
  ok(hooks.every((h) => h.index < firstCondReturn), 'TÜM hooklar ilk erken return den ÖNCE (koşulsuz, sabit sıra)')
  ok(!/if \(effect === 'pixel'\) \{\s*return/.test(body), 'efekt dalında erken return yok (hook sayısı sabit)')
  ok((body.match(/<canvas/g) || []).length === 1, 'tek JSX çıkışı: <canvas> (dallar çizim fonksiyonlarında)')
}

/* ---------- 9) MP4 kalite zinciri ---------- */
{
  const r = read('src/main/services/render.ts')
  const q = Number(/const FRAME_QUALITY = (\d+)/.exec(r)?.[1] ?? '0')
  const crf = Number(/const ENCODE_CRF = (\d+)/.exec(r)?.[1] ?? '0')
  ok(q >= 95, `kare (JPEG) kalitesi ≥ 95 → ${q}`)
  ok(crf >= 18 && crf <= 20, `H.264 CRF 18–20 bandında → ${crf}`)
  ok(/'-crf',\s*\n\s*String\(ENCODE_CRF\)/.test(r), 'encode CRF sabitten geliyor')
  ok(/yuv420p/.test(r) && /libx264/.test(r), 'libx264 + yuv420p korunur')
  ok(/'-profile:v',\s*\n\s*'high'/.test(r) && /'stillimage'/.test(r), 'high profile + stillimage tune (fotoğraf kalitesi)')
  const mt = read('src/main/services/mediaTools.ts')
  ok(/'-c:v',\s*'copy'/.test(mt), 'mux aşaması videoyu YENİDEN KODLAMAZ (-c:v copy) → kalite kaybı yok')
  ok(M.VID.width === 1080 && M.VID.height === 1920, `1080×1920 korunur → ${M.VID.width}x${M.VID.height}`)
}

/* ---------- 10) sürüm ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  ok(pkg.version === '1.5.4' && /APP_VERSION = '1\.5\.4'/.test(ver), 'sürüm 1.5.4')
  ok(/Paper-Reel-Studio-Setup-v1\.5\.4/.test(ver), 'kurulum adı v1.5.4')
  ok(M.APP_VERSION === '1.5.4', 'bundle APP_VERSION 1.5.4')
  ok(/Paper Reel Studio v\$\{APP_VERSION\}/.test(read('src/main/index.ts')), 'pencere başlığında sürüm')
}

console.log(fail === 0 ? 'V118 OK' : `V118 FAIL (${fail})`)
process.exit(fail === 0 ? 0 : 1)
