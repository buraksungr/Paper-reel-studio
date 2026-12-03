/**
 * Bilgi Çarkı (Quiz Wheel) motoru.
 *
 * - Çark HER ZAMAN tam alfabeyi gösterir: TR modda Ğ hariç 28 harf,
 *   EN modda A–Z 26 harf.
 * - Turlar alfabenin alt kümesidir (4–28); turu olan harf aktif halkadır,
 *   cevaplanan harf yeşile döner.
 * - Turlar deterministiktir: aynı içerik → aynı çark, aynı sıra.
 */

import { asArray, asNumber, asString } from './safe'
import type { Language, LetterRule, PassaparolaContent, PassaparolaRound } from './types'

/** Türkçe alfabe — Ğ HARİÇ 28 harf (çarkta Ğ kullanılmaz). */
export const ALPHABET_TR = [
  'A', 'B', 'C', 'Ç', 'D', 'E', 'F', 'G', 'H', 'I', 'İ', 'J', 'K', 'L', 'M',
  'N', 'O', 'Ö', 'P', 'R', 'S', 'Ş', 'T', 'U', 'Ü', 'V', 'Y', 'Z'
]

/** İngilizce alfabe (26 harf) */
export const ALPHABET_EN = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'
]

export function alphabetFor(lang: Language | string | undefined): string[] {
  return lang === 'en' ? ALPHABET_EN : ALPHABET_TR
}

/** Harfi dilin alfabesine göre büyütür (Türkçe i → İ). */
export function normalizeLetter(input: unknown, lang: Language | string | undefined = 'tr'): string {
  const raw = asString(input).trim()
  if (!raw) return ''
  const alpha = alphabetFor(lang)
  const upper = raw.toLocaleUpperCase(lang === 'en' ? 'en-US' : 'tr-TR')
  const exact = alpha.find((l) => l === upper)
  if (exact) return exact
  // Türkçe/İngilizce eşdeğerleri (ı↔I, i↔İ, Ğ→G)
  const equivalents: Record<string, string> = { I: 'İ', İ: 'I', i: 'İ', ı: 'I', Ğ: 'G', ğ: 'G' }
  const mapped = alpha.find((l) => l === equivalents[raw] || l === equivalents[upper])
  if (mapped) return mapped
  // Alfabe dışı harf: en yakın ASCII eşleniği
  const base = upper.replace(/[^A-ZÇĞİÖŞÜ]/g, '')
  return base.slice(0, 1) || alpha[0]
}

/** Varsayılan tur sayısı (editörden değiştirilebilir; çark daima tam alfabe) */
export const DEFAULT_WHEEL_SIZE = 7
export const MIN_WHEEL_SIZE = 4
export const MAX_WHEEL_SIZE = 28

export function sanitizeWheelSize(value: unknown): number {
  return Math.max(MIN_WHEEL_SIZE, Math.min(MAX_WHEEL_SIZE, Math.round(asNumber(value, DEFAULT_WHEEL_SIZE))))
}

/** Güvenli tur listesi (yarım/bozuk veri çökme üretmez). */
export function sanitizeRounds(content: unknown, lang: Language | string | undefined = 'tr'): PassaparolaRound[] {
  const raw = asArray<Record<string, unknown>>((content as { rounds?: unknown })?.rounds)
  const out: PassaparolaRound[] = []
  const used = new Set<string>()
  raw.forEach((r, i) => {
    const answer = asString(r?.answer).trim().toLocaleUpperCase(lang === 'en' ? 'en-US' : 'tr-TR')
    const clue = asString(r?.clue).trim()
    if (!answer || !clue) return
    // v1.1.1: KESİN "harfle başlar" — çark harfi DAİMA cevabın ilk harfinden
    // türetilir (Türkçe-aware: Ç Ş İ Ö Ü doğru büyütülür, Ğ→G). Gemini'nin veya
    // editörün atadığı harf cevapla uyuşmuyorsa OTOMATİK düzeltilir; harf
    // zaten başka turda kullanılmışsa tur düşer (çakışma asla gösterilmez).
    const letter = normalizeLetter(answer[0], lang)
    if (!letter || used.has(letter)) return
    used.add(letter)
    const rule: LetterRule = 'starts'
    out.push({
      id: asString(r?.id, `p${i + 1}`) || `p${i + 1}`,
      letter,
      rule,
      clue,
      answer: answer.replace(/\s+/g, ' ').slice(0, 24)
    })
  })
  return out.slice(0, MAX_WHEEL_SIZE)
}

/**
 * Çark halkasındaki harfler: HER ZAMAN tam alfabe (TR: Ğ hariç 28, EN: 26).
 * Turlar bu halkanın alt kümesidir; turu olan harfler `wheelPositions` içinde
 * `active` olarak işaretlenir.
 */
export function wheelLetters(_content?: PassaparolaContent | undefined, lang: Language | string | undefined = 'tr'): string[] {
  return [...alphabetFor(lang)]
}

export interface WheelPosition {
  letter: string
  /** 0..size-1 — halka indeksi (12 yönünden saat yönünde) */
  index: number
  /** Radyan (12 yönü = -PI/2) */
  angle: number
  /** Birim çember üzerinde normalize konum (-1..1) */
  x: number
  y: number
  /** Turu var mı? */
  active: boolean
}

/** Çark halkası konumları (deterministik; 12 yönünden başlar, saat yönü). */
export function wheelPositions(
  letters: string[],
  rounds: PassaparolaRound[]
): WheelPosition[] {
  const size = Math.max(1, letters.length)
  return letters.map((letter, index) => {
    const angle = -Math.PI / 2 + (index / size) * Math.PI * 2
    return {
      letter,
      index,
      angle,
      x: Math.cos(angle),
      y: Math.sin(angle),
      active: rounds.some((r) => r.letter === letter)
    }
  })
}

/** Verilen tur için yönlendirme etiketi ("B harfiyle başlar" / "Starts with B"). */
export function ruleLabel(
  round: PassaparolaRound | undefined,
  lang: Language | string | undefined = 'tr'
): string {
  const letter = asString(round?.letter, '?')
  // v1.1.1: tek kural — harfle başlar
  return lang === 'en' ? `Starts with ${letter}` : `${letter} harfiyle başlar`
}

/** Yerel (API'siz) örnek tur üretici — editör boşken çark boş kalmasın. */
export function makeLocalRounds(topic: string, count: number, lang: Language | string | undefined = 'tr'): PassaparolaRound[] {
  const alpha = alphabetFor(lang)
  // v1.3.1: yerel üretici istenen tur sayısını birebir karşılar (1..28)
  const n = Math.max(1, Math.min(MAX_WHEEL_SIZE, Math.round(asNumber(count, 1))))
  const seedBase = (asString(topic).length + 7) * 131
  const out: PassaparolaRound[] = []
  for (let i = 0; i < n; i++) {
    const letter = alpha[(seedBase + i * 5) % alpha.length]
    out.push({
      id: `p${i + 1}`,
      letter,
      rule: 'starts',
      clue: lang === 'en' ? `A word about ${asString(topic) || 'the topic'}` : `${asString(topic) || 'konu'} ile ilgili bir kelime`,
      answer: letter
    })
  }
  return out
}
