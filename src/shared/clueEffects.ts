/**
 * v1.4.2 — ÜNLÜ TANI PORTRE EFEKTLERİ (saf matematik, TEK kaynak).
 *
 * Kök nedenler (v1.4.1'e kadar):
 *  1) "Pikselli" efekti kaynak fotoğrafı ~26×25 px'lik minik bir canvas'a
 *     çizip sonra 800×760'a GERİ BÜYÜTÜYORDU; ayrıca üstüne yarı saydam
 *     net fotoğraf bindiriliyordu → buzlu/çamurlu, kenarları soluk görüntü.
 *  2) "Nokta baskı" etiketine rağmen gerçek bir nokta deseni yoktu: yalnızca
 *     ağır CSS blur (22 px) + çok soluk bir radial-gradient bindirmesi vardı.
 *  3) Blur, görseli tam çerçeve içinde yumuşattığı için kenarlarda KÂĞIT
 *     RENGİ HÂLE oluşuyordu.
 *
 * Yeni model: tüm işlem kaynak fotoğrafın TAM ÇÖZÜNÜRLÜĞÜNDE (kaplama
 * alanıyla 1:1) yapılır; hiçbir efekt "küçült → büyüt" zinciri kullanmaz.
 * Bu modül yalnızca sayı üretir (saf, deterministik) — böylece önizleme ile
 * FFmpeg/Remotion render'ı aynı kare matematiğini paylaşır ve kapılar
 * davranışı sayısal olarak doğrulayabilir.
 */

/** Kaplama (kupür) alanı — 1080×1920 sahnede 1:1 CSS px = cihaz px */
export const CLUE_PHOTO_W = 800
export const CLUE_PHOTO_H = 760

/**
 * v1.5.0 — 4:3 bayrak kaplama alanı: resmî bayrak oranı (flag-icons SVG'leri
 * 640×480 kaynaktan 1200×900 PNG'ye rasterleştirilir). Bayrak KIRPILMADAN tam
 * görünür; efektler tam çözünürlükte işlenir (küçült→büyüt yok).
 *
 * v1.5.4: Ülkeyi Bil artık efekt UYGULAMAZ (bulanıklaştırma/pikselleştirme/
 * yakın kesit yok) — bu sabitler ölçü oranı olarak kullanılmaya devam eder.
 * Ünlü Tanı (clue) efektleri DEĞİŞMEDEN bu modülden çalışır.
 */
export const FLAG_PHOTO_W = 880
export const FLAG_PHOTO_H = 660

export type ClueEffectId = 'halftone' | 'pixel' | 'zoom'

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0)

/* ------------------------------------------------------------------ */
/* Pikselli: sabit, düzenli blok adımları                              */
/* ------------------------------------------------------------------ */

/** Blok kademeleri (px) — son kademe "net" (blok yok) */
export const PIXEL_STEPS = [48, 24, 12, 6] as const
/** Net fotoğrafa geçilen eşik (clear ≥ bu değer → blok yok) */
export const PIXEL_SHARP_AT = 0.9

/**
 * `clear` (0..1) için blok boyutu; 0 = net fotoğraf (bloksuz).
 * 0→48, 0.2→24, 0.45→12, 0.7→6, 0.9+→0 (net). Düzenli, tekdüze küçülür.
 */
export function pixelBlockFor(clear: number): number {
  const c = clamp01(clear)
  if (c >= PIXEL_SHARP_AT) return 0
  if (c >= 0.7) return 6
  if (c >= 0.45) return 12
  if (c >= 0.2) return 24
  return 48
}

/** Kademe sırası: her adımda blok boyutu KESİN olarak küçülür mü? */
export function pixelStepsAreMonotonic(): boolean {
  const seen = [0.05, 0.3, 0.55, 0.8].map((c) => pixelBlockFor(c))
  return seen.every((v, i) => i === 0 || v < seen[i - 1])
}

/* ------------------------------------------------------------------ */
/* Nokta baskı: gerçek gazete tramı                                    */
/* ------------------------------------------------------------------ */

/** Tram (hücre) aralığı: kaba 14 px → ince 5 px (noktalar küçülür/netleşir) */
export const HALFTONE_CELL_COARSE = 14
export const HALFTONE_CELL_FINE = 5
/** Net fotoğrafın üstüne açılmaya başladığı eşik ve tam açılma */
export const HALFTONE_PHOTO_FROM = 0.68

export function halftoneCellFor(clear: number): number {
  const c = clamp01(clear)
  const cell = HALFTONE_CELL_COARSE + (HALFTONE_CELL_FINE - HALFTONE_CELL_COARSE) * c
  return Math.round(cell * 100) / 100
}

/**
 * Nokta yarıçapı: hücrenin karanlığına (0..1, 0=beyaz 1=siyah) oranlı.
 * Gazete tramı gibi — gölgede büyük nokta, ışıkta küçük nokta; netleştikçe
 * mürekkep oranı azalır ve fotoğraf ortaya çıkar.
 */
export function halftoneDotRadius(cell: number, darkness: number, clear: number): number {
  const c = clamp01(clear)
  const d = clamp01(darkness)
  const max = Math.max(0.5, cell) / 2
  const ink = 0.18 + d * 1.05 // 0.18..1.23 × yarıçap
  return Math.max(0.25, max * ink * (1 - c * 0.45))
}

/** Nokta mürekkep alfası (netleştikçe solmaz, yalnızca hafifçe düşer) */
export function halftoneInkAlpha(clear: number): number {
  const c = clamp01(clear)
  return Math.round((0.92 - c * 0.22) * 1000) / 1000
}

/** Net fotoğrafın cross-fade alfası (0.68 → 1 arası 0 → 1, smoothstep) */
export function halftonePhotoFade(clear: number): number {
  const c = clamp01(clear)
  if (c <= HALFTONE_PHOTO_FROM) return 0
  const t = (c - HALFTONE_PHOTO_FROM) / (1 - HALFTONE_PHOTO_FROM)
  const x = Math.min(1, Math.max(0, t))
  return Math.round((x * x * (3 - 2 * x)) * 1000) / 1000
}

/* ------------------------------------------------------------------ */
/* Yakın kesit: kesitten tam kareye                                    */
/* ------------------------------------------------------------------ */

/** Başlangıç yakınlaştırma (portrenin bir bölümü) → 1 (tam görüntü) */
export const ZOOM_START = 2.6

export function zoomScaleFor(clear: number): number {
  const c = clamp01(clear)
  const ease = 1 - Math.pow(1 - c, 2) // yumuşak uzaklaşma
  return Math.round((ZOOM_START + (1 - ZOOM_START) * ease) * 10000) / 10000
}

export interface SourceRect {
  sx: number
  sy: number
  sw: number
  sh: number
}

/**
 * cover-fit kaynak dikdörtgeni: kaynak fotoğrafı KIRPARAK (oran bozmadan,
 * kenarlara taşırmadan) hedefi tam doldurur.
 */
export function coverRect(srcW: number, srcH: number, dstW: number, dstH: number): SourceRect {
  const sw = Math.max(1, srcW)
  const sh = Math.max(1, srcH)
  const dw = Math.max(1, dstW)
  const dh = Math.max(1, dstH)
  const scale = Math.max(dw / sw, dh / sh)
  const w = dw / scale
  const h = dh / scale
  return { sx: (sw - w) / 2, sy: (sh - h) / 2, sw: w, sh: h }
}

/**
 * Yakın kesit için kaynak dikdörtgeni: `zoom` kadar yakınlaştırılmış,
 * (cx, cy) merkezli (0..1 normalize) ve her zaman görselin İÇİNDE kalan
 * (kenarlarda siyah/boş alan oluşmaz) bir kesit.
 */
export function zoomCropRect(srcW: number, srcH: number, zoom: number, cx: number, cy: number): SourceRect {
  return zoomCropRectFor(srcW, srcH, zoom, cx, cy, CLUE_PHOTO_W, CLUE_PHOTO_H)
}

/**
 * v1.5.0: hedef kaplama boyutu PARAMETRELİ yakın kesit (4:3 bayrak alanı
 * için). Ünlü Tanı davranışı `zoomCropRect` üzerinden birebir korunur
 * (varsayılan ölçüler CLUE_PHOTO_W/H).
 */
export function zoomCropRectFor(
  srcW: number,
  srcH: number,
  zoom: number,
  cx: number,
  cy: number,
  dstW: number,
  dstH: number
): SourceRect {
  const sw = Math.max(1, srcW)
  const sh = Math.max(1, srcH)
  const base = coverRect(sw, sh, Math.max(1, dstW), Math.max(1, dstH))
  const z = Math.max(1, zoom)
  const w = base.sw / z
  const h = base.sh / z
  const minX = base.sx
  const minY = base.sy
  const maxX = base.sx + base.sw - w
  const maxY = base.sy + base.sh - h
  const t = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5)
  return {
    sx: Math.min(maxX, Math.max(minX, minX + (maxX - minX) * t(cx))),
    sy: Math.min(maxY, Math.max(minY, minY + (maxY - minY) * t(cy))),
    sw: w,
    sh: h
  }
}

/* ------------------------------------------------------------------ */
/* Bulanıklık: orta seviye + kenar hâlesi yok                          */
/* ------------------------------------------------------------------ */

/**
 * v1.4.2: başlangıç bulanıklığı ORTA (9 px) — portrenin silüeti ve rengi
 * seçilebilir; eski 22 px "buzlu cam" görünümü veriyordu.
 */
export const MAX_BLUR_PX = 9

export function blurPxFor(clear: number): number {
  return Math.round((1 - clamp01(clear)) * MAX_BLUR_PX * 10) / 10
}

/**
 * Blur uygulanmış katmanın büyütme oranı: blur kenarlarda yumuşak geçiş
 * (hâle) ürettiği için katman hafifçe BÜYÜTÜLÜR ve taşan kısım çerçeve
 * tarafından kırpılır → kenarlar keskin, hâle yok.
 */
export function blurOverscanFor(blurPx: number): number {
  const b = Math.max(0, Number.isFinite(blurPx) ? blurPx : 0)
  return Math.round((1 + b * 0.022) * 10000) / 10000
}

/** Renkten griye geçiş oranı (başta hafif gri, cevapta TAM renk) */
export function grayscaleFor(clear: number): number {
  return Math.round((1 - clamp01(clear)) * 0.55 * 1000) / 1000
}

/** Kontrast: başta hafif yüksek (tramlı baskı hissi), sonda 1 (dokunulmaz) */
export function contrastFor(clear: number): number {
  return Math.round((1 + (1 - clamp01(clear)) * 0.12) * 1000) / 1000
}

/* ------------------------------------------------------------------ */
/* Örnekleme: blok/hücre ortalama rengi (tam çözünürlükten)            */
/* ------------------------------------------------------------------ */

export interface Rgb {
  r: number
  g: number
  b: number
}

export interface PixelSource {
  data: ArrayLike<number>
  width: number
  height: number
}

/**
 * (bx, by, bw, bh) bloğunun ortalama rengi — TAM ÇÖZÜNÜRLÜKLÜ veri üzerinden,
 * eksen başına en çok `perAxis` örnek (hız için) ve sınırlar kırpılarak
 * (kenara taşma yok). Boş blok → kâğıt rengi.
 */
export function blockAverage(img: PixelSource, bx: number, by: number, bw: number, bh: number, perAxis = 8): Rgb {
  const w = Math.max(1, Math.floor(img.width))
  const h = Math.max(1, Math.floor(img.height))
  const x0 = Math.max(0, Math.min(w - 1, Math.floor(bx)))
  const y0 = Math.max(0, Math.min(h - 1, Math.floor(by)))
  const x1 = Math.max(x0 + 1, Math.min(w, Math.floor(bx + bw)))
  const y1 = Math.max(y0 + 1, Math.min(h, Math.floor(by + bh)))
  const stepX = Math.max(1, Math.floor((x1 - x0) / Math.max(1, perAxis)))
  const stepY = Math.max(1, Math.floor((y1 - y0) / Math.max(1, perAxis)))
  let r = 0
  let g = 0
  let b = 0
  let n = 0
  for (let y = y0; y < y1; y += stepY) {
    for (let x = x0; x < x1; x += stepX) {
      const i = (y * w + x) * 4
      r += img.data[i] ?? 0
      g += img.data[i + 1] ?? 0
      b += img.data[i + 2] ?? 0
      n++
    }
  }
  if (n === 0) return { r: 237, g: 234, b: 224 }
  return { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n) }
}

/** Parlaklık (0..1) — halftone tramı için; 0 = beyaz, 1 = siyah */
export function darknessOf(c: Rgb): number {
  const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
  // 3 basamak yuvarlama: kayan nokta artıkları (1e-16) determinizmi bozmasın
  const d = Math.min(1, Math.max(0, 1 - lum / 255))
  return Math.round(d * 1000) / 1000
}

/** Efekt → alt etiket i18n anahtarı (bilinmeyen değer → halftone, asla boş) */
export function effectLabelKey(effect: unknown): 'halftone' | 'pixel' | 'zoom' {
  return effect === 'pixel' || effect === 'zoom' ? effect : 'halftone'
}
