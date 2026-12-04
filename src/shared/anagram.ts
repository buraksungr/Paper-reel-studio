/**
 * Karışık Harfler (anagram) — Türkçe harf karosu kuralları.
 *
 * Kabul kriterleri:
 *   • Kelime 4–8 HARF (Ç Ğ İ I Ö Ş Ü dahil her Türkçe harf TEK karo sayılır)
 *   • İ ile I ASLA birbirine dönüştürülmez (İ ≠ I; ikisi ayrı harftir)
 *   • Karışık dizilim kelimenin KENDİSİ OLAMAZ (harf kümesi birebir aynıdır)
 *   • Kategori ipucu cevabı İÇEREMEZ (sızıntı yok)
 *   • Karıştırma, önizleme ve MP4'de AYNI dizilimi kullanır (içerikte saklanır)
 */
import type { AnagramItem } from './types'

export const ANAGRAM_TEMPLATE = 'anagram' as const
export const ANAGRAM_MIN_LETTERS = 4
export const ANAGRAM_MAX_LETTERS = 8

/** Türkçe alfabenin büyük harfleri (İ ve I ayrı harflerdir) */
export const TR_TILES = ['A', 'B', 'C', 'Ç', 'D', 'E', 'F', 'G', 'Ğ', 'H', 'I', 'İ', 'J', 'K', 'L', 'M', 'N', 'O', 'Ö', 'P', 'R', 'S', 'Ş', 'T', 'U', 'Ü', 'V', 'Y', 'Z'] as const

/**
 * Kelimeyi Türkçe büyük harfe çevirir.
 * `toLocaleUpperCase('tr')` bazı ortamlarda 'i' → 'İ' dönüşümünü bileşik
 * kod noktası (U+0049 + U+0307) olarak üretir; burada tekil 'İ' (U+0130)
 * haline getirilir ki her İ TEK karo olsun.
 */
export function trUpperWord(word: string): string {
  const raw = String(word || '')
    .replace(/\u0130/g, 'İ')
    .replace(/I\u0307/g, 'İ')
    .replace(/\s+/g, '')
  // i → İ (Türkçe kural), ı → I
  const mapped = [...raw]
    .map((ch) => {
      if (ch === 'i') return 'İ'
      if (ch === 'ı') return 'I'
      if (ch === 'â' || ch === 'Â') return 'A'
      if (ch === 'î' || ch === 'Î') return 'İ'
      if (ch === 'û' || ch === 'Û') return 'U'
      const up = ch.toLocaleUpperCase('tr-TR')
      return up === 'I\u0307' || up === '\u0130' ? 'İ' : up
    })
    .join('')
  return mapped
}

/** Kelime geçerli mi? (yalnızca harf, 4–8 karo) */
export function isValidAnagramWord(word: string): boolean {
  const tiles = trUpperWord(word)
  if (tiles.length < ANAGRAM_MIN_LETTERS || tiles.length > ANAGRAM_MAX_LETTERS) return false
  return [...tiles].every((ch) => (TR_TILES as readonly string[]).includes(ch))
}

/** Kelimeyi karo listesine çevirir (her Türkçe harf bir karo) */
export function tilesFor(word: string): string[] {
  return [...trUpperWord(word)]
}

/** Harf kümesi aynı mı? (karışık dizilimin doğrulanması) */
export function sameMultiset(a: string, b: string): boolean {
  const count = (s: string) => {
    const m = new Map<string, number>()
    for (const ch of tilesFor(s)) m.set(ch, (m.get(ch) ?? 0) + 1)
    return m
  }
  const ma = count(a)
  const mb = count(b)
  if (ma.size !== mb.size) return false
  for (const [k, v] of ma) if (mb.get(k) !== v) return false
  return true
}

/**
 * Kelimeyi karıştırır: sonuç ASLA kelimenin kendisi olmaz ve harf kümesi
 * birebir korunur. `seed` verilirse deterministik olur (içeriğe yazılır; böylece
 * önizleme ve MP4 aynı karışık dizilimi oynatır).
 */
export function scrambleTiles(word: string, seed = Date.now()): string[] {
  const tiles = tilesFor(word)
  if (tiles.length < 2) return tiles
  let s = Math.abs(Math.floor(seed)) % 2147483647 || 1
  const next = () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
  const shuffled = tiles.slice()
  for (let attempt = 0; attempt < 60; attempt++) {
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1))
      const tmp = shuffled[i]
      shuffled[i] = shuffled[j]
      shuffled[j] = tmp
    }
    if (shuffled.join('') !== tiles.join('')) return shuffled
  }
  // çok kısa/yinelenen harfli kelimelerde son çare: ilk iki farklı karoyu değiştir
  const out = tiles.slice()
  for (let i = 0; i < out.length - 1; i++) {
    if (out[i] !== out[i + 1]) {
      const tmp = out[i]
      out[i] = out[i + 1]
      out[i + 1] = tmp
      break
    }
  }
  return out
}

/** Karışık metni üretir (boşluksuz karo dizisi) */
export function scrambleWord(word: string, seed = Date.now()): string {
  return scrambleTiles(word, seed).join('')
}

/** Karışık dizilim geçerli mi? (aynı harf kümesi + kelimenin kendisi değil) */
export function isValidScramble(word: string, scrambled: string): boolean {
  if (!word || !scrambled) return false
  if (!sameMultiset(word, scrambled)) return false
  return tilesFor(scrambled).join('') !== tilesFor(word).join('')
}

/** Kategori cevabı sızdırıyor mu? */
export function categoryLeaksAnswer(category: string, word: string): boolean {
  const c = trUpperWord(category).toLocaleLowerCase('tr-TR')
  const w = trUpperWord(word).toLocaleLowerCase('tr-TR')
  if (!c || !w) return false
  return c.includes(w) || w.includes(c)
}

/**
 * Ham kayıttan geçerli AnagramItem üretir; karışık dizilim eksik/geçersizse
 * YEREL olarak yeniden üretilir (asla kelimenin kendisiyle bırakılmaz).
 * Geçersiz kelime → null (çağıran taraf öğeyi düşürür/yeniden üretir).
 */
export function normalizeAnagramItem(raw: Record<string, unknown>, index: number): AnagramItem | null {
  const word = trUpperWord(String(raw.word ?? ''))
  if (!isValidAnagramWord(word)) return null
  const categoryRaw = String(raw.category ?? '').trim()
  let category = categoryRaw.slice(0, 28)
  if (categoryLeaksAnswer(category, word)) category = ''
  const scrambledRaw = String(raw.scrambled ?? '')
  const scrambled = isValidScramble(word, scrambledRaw) ? trUpperWord(scrambledRaw) : scrambleWord(word, index * 7919 + word.length * 31 + 13)
  return {
    id: String(raw.id ?? `an-${index + 1}-${word.length}-${index}`),
    word,
    category: category || 'Kelime',
    scrambled
  }
}
