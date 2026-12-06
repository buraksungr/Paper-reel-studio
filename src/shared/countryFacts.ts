/**
 * v1.5.4 — ÜLKEYİ BİL: ÇEVRIMDIŞI ÜLKE BİLGİLERİ (veri katmanı).
 *
 * Tüm sayısal olgular (nüfus, yüzölçümü, komşu sayısı, telefon kodu, TLD)
 * pakete gömülü `countryFactsData.ts` tablosundan gelir. Çalışma zamanında
 * İNTERNET YOKTUR, ücretli/ücretsiz API çağrısı YOKTUR, yapay zekâ bu
 * sayıları ASLA üretmez (₺0 + doğrulanabilirlik).
 *
 * Kaynaklar ve lisansları (ayrıntılı metin paketle dağıtılır:
 * `assets/data/COUNTRY-FACTS-LICENSE.txt`):
 *   • GeoNames countryInfo — CC BY 4.0
 *   • Dünya Bankası WDI (SP.POP.TOTL) — paket PDDL 1.0, veri CC BY 4.0
 *   • Bayrak renkleri — paketteki MIT lisanslı flag-icons görsellerinden
 *     yerel ölçümle türetilir (üçüncü taraf veri değildir)
 *   • Türkçe adlandırma — uygulamanın kendi editoryal çevirisi
 *
 * Veri yılı ekranda dipnot olarak gösterilir (FACTS_POPULATION_YEAR).
 */
import { COUNTRY_FACTS_DATA, FACTS_LICENSE_SHORT, FACTS_POPULATION_YEAR, FACTS_RETRIEVED } from './countryFactsData'

export interface CountryFact {
  /** ISO 3166-1 alpha-2 (küçük harf) — katalog kodu */
  code: string
  iso3: string
  continentTr: string
  continentEn: string
  /** Alt bölge (UN geoscheme temelli); tek ülkeli bölge OLAMAZ, yoksa boş */
  regionTr: string
  regionEn: string
  capitalTr: string
  capitalEn: string
  /** Dünya Bankası ortayıl tahmini (kişi) */
  population: number
  populationYear: number
  areaKm2: number
  /** Yalın Türkçe para birimi adı (ülke adı İÇERMEZ: "Rupi", "Baht") */
  currencyTr: string
  currencyEn: string
  currencyCode: string
  /** Birincil resmî dil (Türkçe ad); bilinmiyorsa boş */
  languageTr: string
  /** Birincil resmî dil (İngilizce ad) */
  languageEn: string
  /** Birincil dilin ISO 639-1 kodu (örn. "ja") */
  languageCode: string
  /** "+90" biçiminde gösterilir; ham değer "90" */
  callingCode: string
  /** ".tr" */
  tld: string
  /** Kara komşusu sayısı (0 = ada ülkesi) */
  neighbours: number
  /** Bayrakta ölçülen baskın renkler (kapsam ≥ %6, en çok 4) */
  flagColorsTr: string[]
  flagColorsEn: string[]
  /** Bu ülkeyi ele veren kökler (katlanmış, küçük harf) — sızıntı denetimi */
  leakRoots: string[]
}

export { FACTS_LICENSE_SHORT, FACTS_POPULATION_YEAR, FACTS_RETRIEVED }

export const COUNTRY_FACTS: Record<string, CountryFact> = COUNTRY_FACTS_DATA

/** Kod → olgu tablosu (kod yoksa undefined; ipucu motoru o türü atlar) */
export function factsFor(code: unknown): CountryFact | undefined {
  const key = String(code ?? '').trim().toLocaleLowerCase('en-US')
  return COUNTRY_FACTS_DATA[key]
}

/** Olgu tablosundaki ülke sayısı (kapılar bu değeri denetler) */
export const COUNTRY_FACTS_COUNT = Object.keys(COUNTRY_FACTS_DATA).length

/* ------------------------------------------------------------------ */
/* Sayı biçimleme (TR/EN)                                               */
/* ------------------------------------------------------------------ */

/** 2 anlamlı basamağa yuvarlar: 123.366.734 → 120.000.000, 9.492 → 9.500 */
export function roundSignificant(value: number, sig = 2): number {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return 0
  const digits = Math.ceil(Math.log10(n))
  const pow = Math.pow(10, digits - Math.max(1, sig))
  return Math.round(n / pow) * pow
}

/** Türkçe binlik ayraçlı tam sayı: 9500 → "9.500" */
export function groupTr(n: number): string {
  return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** İngilizce binlik ayraçlı tam sayı: 9500 → "9,500" */
export function groupEn(n: number): string {
  return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/**
 * Nüfus → ekran metni (2 anlamlı basamak + "yaklaşık").
 *   123.366.734 → "yaklaşık 120 milyon"
 *   1.412.000.000 → "yaklaşık 1,4 milyar"
 *   9.492 → "yaklaşık 9.500"
 */
export function populationTr(value: number): string {
  const n = roundSignificant(value, 2)
  if (n <= 0) return ''
  if (n >= 1e9) {
    const v = n / 1e9
    const text = Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',')
    return `yaklaşık ${text} milyar`
  }
  if (n >= 1e6) return `yaklaşık ${groupTr(n / 1e6)} milyon`
  return `yaklaşık ${groupTr(n)}`
}

/** Nüfus → English on-screen text ("about 120 million") */
export function populationEn(value: number): string {
  const n = roundSignificant(value, 2)
  if (n <= 0) return ''
  if (n >= 1e9) {
    const v = n / 1e9
    return `about ${Number.isInteger(v) ? v : v.toFixed(1)} billion`
  }
  if (n >= 1e6) return `about ${groupEn(n / 1e6)} million`
  return `about ${groupEn(n)}`
}

/** Yüzölçümü → ekran metni: 377.835 → "yaklaşık 378.000 km²" */
export function areaTr(value: number): string {
  const n = roundSignificant(value, 2)
  return n > 0 ? `yaklaşık ${groupTr(n)} km²` : ''
}

export function areaEn(value: number): string {
  const n = roundSignificant(value, 2)
  return n > 0 ? `about ${groupEn(n)} km²` : ''
}

/** Kara komşusu → ekran metni (0 = ada ülkesi) */
export function neighboursTr(count: number): string {
  const n = Math.max(0, Math.round(Number(count) || 0))
  return n === 0 ? 'kara komşusu yok (ada ülkesi)' : `${n} kara komşusu var`
}

export function neighboursEn(count: number): string {
  const n = Math.max(0, Math.round(Number(count) || 0))
  return n === 0 ? 'no land borders (island country)' : `${n} land border${n === 1 ? '' : 's'}`
}

/** Telefon kodu → "+90" (boşsa '') */
export function callingCodeText(raw: unknown): string {
  const digits = String(raw ?? '').replace(/[^\d+]/g, '')
  return digits ? (digits.startsWith('+') ? digits : `+${digits}`) : ''
}

/** Renk listesi → ekran metni: ["kırmızı","beyaz"] → "kırmızı ve beyaz" */
export function colorListTr(colors: string[]): string {
  const list = (colors ?? []).filter(Boolean)
  if (!list.length) return ''
  if (list.length === 1) return list[0]
  if (list.length === 2) return `${list[0]} ve ${list[1]}`
  return `${list.slice(0, -1).join(', ')} ve ${list[list.length - 1]}`
}

export function colorListEn(colors: string[]): string {
  const list = (colors ?? []).filter(Boolean)
  if (!list.length) return ''
  if (list.length === 1) return list[0]
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`
}

/** Dil listesi (TR): "Almanca, Fransızca" */
export function languageListTr(codes: string[]): string {
  return codes.filter(Boolean).join(', ')
}
