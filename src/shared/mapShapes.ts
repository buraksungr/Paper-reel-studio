/**
 * v1.6.0 — HARİTA TANI: siluet verisi ÇÖZÜCÜSÜ (üretim YOK, yalnızca okuma).
 *
 * Veri `shared/mapShapesData.ts` içinde ÜRETİLMİŞ olarak durur (elle düzenlenmez);
 * kaynak: world-atlas (ISC) + Natural Earth 4.1.0 (kamu malı). Lisans notu:
 * assets/data/MAP-SILHOUETTES-LICENSE.txt.
 *
 * Bu modül bağımlılıksızdır: topojson-client ya da projeksiyon kütüphanesi
 * GEREKMEZ, çünkü siluetler derleme zamanında 0..1000 karesine oturtulmuştur.
 * Böylece şablon internetsiz ve ₺0 çalışır.
 */
import { MAP_BOX, MAP_SHAPES } from './mapShapesData'
import { asString } from './safe'

/** Bir ülkenin silueti: kodlanmış halkalar + künye. */
export interface MapShape {
  /** ";" ile ayrılmış halkalar; halka içinde "|" ile ayrılmış 36 tabanı farklar */
  path: string
  /** Çerçeve kapsama oranı (0..1) — video ortalamak için */
  fill: number
  /** Ülkenin merkez enlemi (künye/denetim için) */
  lat: number
  /** Kaynak verideki İngilizce ad (yalnızca denetim için; EKRANDA GÖSTERİLMEZ) */
  source: string
}

/** Siluetin normalize edildiği kare kenarı (0..1000). */
export const MAP_SILHOUETTE_BOX = MAP_BOX

/** Silueti olan ülke kodları (ISO 3166-1 alpha-2, küçük harf). */
export function mapShapeCodes(): string[] {
  return Object.keys(MAP_SHAPES).sort()
}

/** Bu kodun silueti var mı? */
export function hasMapShape(code: unknown): boolean {
  const key = asString(code).trim().toLocaleLowerCase('en-US')
  return key.length === 2 && Boolean(MAP_SHAPES[key])
}

/** Kod → siluet (yoksa null). */
export function mapShapeFor(code: unknown): MapShape | null {
  const key = asString(code).trim().toLocaleLowerCase('en-US')
  return MAP_SHAPES[key] ?? null
}

const base36 = (text: string): number => {
  const value = Number.parseInt(text, 36)
  return Number.isFinite(value) ? value : 0
}

/**
 * Kodlanmış halkaları 0..1000 koordinat dizilerine çözer.
 * Biçim: `x,y|dx|dy|dx|dy…` (ilk nokta mutlak, sonrakiler fark).
 * Bozuk veri sessizce atlanır: çözülemeyen halka boş dizi üretir.
 */
export function decodeMapPath(path: unknown): number[][][] {
  const text = asString(path)
  if (!text) return []
  return text
    .split(';')
    .map((ring) => {
      const tokens = ring.split('|').filter((t) => t.length > 0)
      if (!tokens.length) return [] as number[][]
      const first = tokens[0].split(',')
      if (first.length < 2) return [] as number[][]
      const points: number[][] = [[base36(first[0]), base36(first[1])]]
      for (let i = 1; i + 1 < tokens.length; i += 2) {
        const last = points[points.length - 1]
        points.push([last[0] + base36(tokens[i]), last[1] + base36(tokens[i + 1])])
      }
      return points
    })
    .filter((ring) => ring.length >= 3)
}

/** Kod → çözülmüş halkalar (yoksa boş dizi). */
export function mapShapeRings(code: unknown): number[][][] {
  const shape = mapShapeFor(code)
  return shape ? decodeMapPath(shape.path) : []
}

/**
 * Halkaları hedef kutuya oturtan SVG yol verisi üretir.
 * En-boy oranı korunur (siluet zaten uniform ölçekle normalize edilmiştir) ve
 * şekil kutunun İÇİNE ortalanır — küçük ada ülkeleri böylece çerçeveyi doldurur.
 */
export function mapShapeSvgPath(code: unknown, width: number, height: number, padding = 0): string {
  const rings = mapShapeRings(code)
  if (!rings.length) return ''
  const w = Math.max(1, Number(width) || 1)
  const h = Math.max(1, Number(height) || 1)
  const pad = Math.max(0, Math.min(Math.min(w, h) / 4, Number(padding) || 0))
  const scale = Math.min((w - pad * 2) / MAP_BOX, (h - pad * 2) / MAP_BOX)
  const offsetX = (w - MAP_BOX * scale) / 2
  const offsetY = (h - MAP_BOX * scale) / 2
  const parts: string[] = []
  for (const ring of rings) {
    ring.forEach((point, index) => {
      const x = Math.round((offsetX + point[0] * scale) * 100) / 100
      const y = Math.round((offsetY + point[1] * scale) * 100) / 100
      parts.push(`${index === 0 ? 'M' : 'L'}${x} ${y}`)
    })
    parts.push('Z')
  }
  return parts.join(' ')
}

/** Siluetin kapladığı alan oranı (0..1) — "çok küçük görünüyor" denetimi için. */
export function mapShapeCoverage(code: unknown): number {
  const shape = mapShapeFor(code)
  if (!shape) return 0
  return Math.max(0, Math.min(1, Number(shape.fill) || 0))
}

/**
 * Video/editör için güvenli ülke listesi: silueti olan VE çerçeveyi yeterli
 * dolduran ülkeler. `minCoverage` ile çok ince/küçük siluetler elenir
 * (ör. küçük ada devletleri) — kullanıcı isteği: "siluetler düzgün görünsün".
 */
export function mapPlayableCodes(minCoverage = 0.12): string[] {
  const floor = Math.max(0, Math.min(1, Number(minCoverage) || 0))
  return mapShapeCodes().filter((code) => mapShapeCoverage(code) >= floor)
}
