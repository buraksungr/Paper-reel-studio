/**
 * v1.6.0 — HARİTA TANI: ülke seçimi + doğrulama (tamamen yerel, ₺0).
 *
 * Bu şablon VAR OLAN SİSTEMLERİ yeniden kullanır, yeni veri motoru YOKTUR:
 *   • ülke havuzu ve zorluk kademeleri  → `shared/flags` (`flagPool`, tier 1-4)
 *   • ipuçları (kıta → bölge → nüfus → yüzölçümü → komşu → renkler → para →
 *     dil → başkent → telefon kodu → TLD) ve CEVAP SIZINTISI denetimi
 *                                          → `shared/countryClues`
 *   • siluetler                          → `shared/mapShapes` (Natural Earth
 *     kamu malı verisinden üretilmiş, pakete gömülü `mapShapesData.ts`)
 *
 * FARKI: Ülkeyi Bil'de görsel bir BAYRAKTIR ve başta gizlidir; burada görsel
 * ülkenin SİLUETİDİR ve baştan görünür (bulanıklaştırma/pikselleştirme YOK).
 * İpuçular siluetin altına sırayla damgalanır, cevap anında ülke adı açılır.
 *
 * Küçük/ince ülkeler için çerçeve otomatik yakınlaşır: her siluet kendi
 * sınırlarına göre 0..1000 karesine oturtulmuştur (bkz. scripts/map-silhouettes).
 */
import type { Difficulty, MapItem } from './types'
import { COUNTRIES, COUNTRY_BY_CODE, flagPool, resolveCountry, type CountryEntry } from './flags'
import { hasMapShape, mapPlayableCodes, mapShapeCoverage } from './mapShapes'
import { seededRandom } from './sequence'
import { asArray, asString } from './safe'

/** Silueti "çok ince" sayılan ülkeler için asgari kapsama oranı. */
export const MAP_MIN_COVERAGE = 0.12

/** Zorluk havuzundan silueti olan ülkeler (kod listesi). */
export function mapPool(difficulty: Difficulty | string): CountryEntry[] {
  const playable = new Set(mapPlayableCodes(MAP_MIN_COVERAGE))
  const pool = flagPool(difficulty).filter((entry) => playable.has(entry.code))
  return pool.length ? pool : COUNTRIES.filter((entry) => playable.has(entry.code))
}

/** Bir ülke kodu bu şablonda oynatılabilir mi? */
export function isMapPlayable(code: unknown): boolean {
  const key = asString(code).trim().toLocaleLowerCase('en-US')
  return hasMapShape(key) && mapShapeCoverage(key) >= MAP_MIN_COVERAGE && Boolean(COUNTRY_BY_CODE[key])
}

/** Ham kaydı güvenli MapItem'e çevirir (geçersizse null). */
export function normalizeMapItem(raw: unknown, index = 0): MapItem | null {
  const rec = (raw ?? {}) as Record<string, unknown>
  const direct = asString(rec.code).trim().toLocaleLowerCase('en-US')
  const entry = (direct && COUNTRY_BY_CODE[direct]) || resolveCountry(asString(rec.country ?? rec.name ?? rec.countryEn))
  if (!entry || !isMapPlayable(entry.code)) return null
  return { id: typeof rec.id === 'string' && rec.id.trim() ? rec.id : `mp${index + 1}`, code: entry.code, country: entry.country, countryEn: entry.countryEn }
}

/**
 * Yerel üretim: `count` adet ülke. Aynı videoda ülke TEKRAR ETMEZ;
 * `avoidCodes` (Kullanıldı geçmişi + Pin akışı) atlanır. Havuz tükenirse
 * tüm kataloğa düşülür (asla sessizce eksik üretmez).
 */
export function generateMapItems(
  count: number,
  difficulty: Difficulty | string,
  avoidCodes: string[] = [],
  seed = 1
): MapItem[] {
  const want = Math.max(1, Math.min(12, Math.round(count) || 0))
  const avoid = new Set((avoidCodes || []).map((c) => asString(c).trim().toLocaleLowerCase('en-US')).filter(Boolean))
  let pool = mapPool(difficulty).filter((entry) => !avoid.has(entry.code))
  if (pool.length < want) {
    pool = COUNTRIES.filter((entry) => isMapPlayable(entry.code) && !avoid.has(entry.code))
  }
  if (!pool.length) pool = COUNTRIES.filter((entry) => isMapPlayable(entry.code))
  if (!pool.length) return []

  // deterministik karıştırma: aynı tohum → aynı seçim (önizleme ≡ MP4)
  const rand = seededRandom(seed * 6151 + 17)
  const bag = pool.slice()
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = bag[i]
    bag[i] = bag[j]
    bag[j] = tmp
  }
  const used = new Set<string>()
  const out: MapItem[] = []
  for (const entry of bag) {
    if (out.length >= want) break
    if (used.has(entry.code)) continue
    used.add(entry.code)
    out.push({ id: `mp${out.length + 1}`, code: entry.code, country: entry.country, countryEn: entry.countryEn })
  }
  return out
}

/** Dosya satırından öğe: ülke adı (TR/EN) ya da ISO alpha-2 kodu. */
export function mapItemFromRow(countryRaw: unknown, index = 0): { item: MapItem | null; reason: string } {
  const text = asString(countryRaw).trim()
  if (!text) return { item: null, reason: 'Ülke sütunu boş' }
  const lower = text.toLocaleLowerCase('en-US')
  const byCode = COUNTRY_BY_CODE[lower]
  const entry = byCode ?? resolveCountry(text)
  if (!entry) return { item: null, reason: `"${text}" ülke kataloğunda bulunamadı` }
  if (!hasMapShape(entry.code)) return { item: null, reason: `"${entry.country}" için siluet verisi yok` }
  if (mapShapeCoverage(entry.code) < MAP_MIN_COVERAGE) {
    return { item: null, reason: `"${entry.country}" silueti ekranda tanınmayacak kadar ince` }
  }
  return { item: { id: `mp${index + 1}`, code: entry.code, country: entry.country, countryEn: entry.countryEn }, reason: '' }
}

/** İçeriği doğrular + yinelenenleri düşürür. */
export function validateMapItems(items: unknown[]): { items: MapItem[]; dropped: string[] } {
  const out: MapItem[] = []
  const dropped: string[] = []
  const seen = new Set<string>()
  asArray<unknown>(items).forEach((raw, index) => {
    const item = normalizeMapItem(raw, index)
    if (!item) {
      dropped.push(`${index + 1}. satır`)
      return
    }
    if (seen.has(item.code)) {
      dropped.push(`${index + 1}. satır (${item.country} tekrar)`)
      return
    }
    seen.add(item.code)
    out.push(item)
  })
  return { items: out, dropped }
}
