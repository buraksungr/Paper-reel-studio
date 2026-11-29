/**
 * Pasaparola (Alphabet Wheel) motoru.
 *
 * - TR modda Türkçe alfabe (Ç, Ğ, İ, Ö, Ş, Ü dahil), EN modda A–Z.
 * - Çark: seçilen harf sayısı kadar hücre dairesel halkaya dizilir.
 * - Turlar deterministiktir: aynı içerik → aynı çark, aynı sıra.
 */

import { asArray, asNumber, asString } from './safe'
import type { Language, LetterRule, PassaparolaContent, PassaparolaRound } from './types'

/** Türkçe alfabe (29 harf) — Pasaparola'nın klasik harf kümesi. */
export const ALPHABET_TR = [
  'A', 'B', 'C', 'Ç', 'D', 'E', 'F', 'G', 'Ğ', 'H', 'I', 'İ', 'J', 'K', 'L', 'M',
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
  // Türkçe/İngilizce eşdeğerleri (ı↔I, i↔İ)
  const equivalents: Record<string, string> = { I: 'İ', İ: 'I', i: 'İ', ı: 'I' }
  const mapped = alpha.find((l) => l === equivalents[raw] || l === equivalents[upper])
  if (mapped) return mapped
  // Alfabe dışı harf: en yakın ASCII eşleniği
  const base = upper.replace(/[^A-ZÇĞİÖŞÜ]/g, '')
  return base.slice(0, 1) || alpha[0]
}

/** Varsayılan harf sayısı (editörden değiştirilebilir) */
export const DEFAULT_WHEEL_SIZE = 7
export const MIN_WHEEL_SIZE = 4
export const MAX_WHEEL_SIZE = 12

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
    let letter = normalizeLetter(r?.letter, lang)
    if (!letter) letter = normalizeLetter(answer[0], lang)
    // Aynı harf iki kez kullanılmaz: çarkta tek bir hücre yeşile döner
    if (used.has(letter)) {
      const alt = normalizeLetter(answer[0], lang)
      letter = used.has(alt) ? letter : alt
      if (used.has(letter)) return
    }
    used.add(letter)
    const rule: LetterRule = r?.rule === 'contains' ? 'contains' : 'starts'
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

/** Çarktaki harfler: turların harfleri + alfabeden tamamlama (deterministik). */
export function wheelLetters(content: PassaparolaContent | undefined, lang: Language | string | undefined = 'tr'): string[] {
  const rounds = sanitizeRounds(content, lang)
  const size = sanitizeWheelSize(content?.wheelSize ?? Math.max(DEFAULT_WHEEL_SIZE, rounds.length))
  const letters: string[] = []
  for (const r of rounds) {
    if (letters.length >= size) break
    if (!letters.includes(r.letter)) letters.push(r.letter)
  }
  if (letters.length < size) {
    const alpha = alphabetFor(lang)
    // Turlarda kullanılmayan harflerle halka tamamlanır (pasif hücreler)
    for (const l of alpha) {
      if (letters.length >= size) break
      if (!letters.includes(l)) letters.push(l)
    }
  }
  // Halka dengeli görünsün diye alfabetik sıraya dizilir
  const alpha = alphabetFor(lang)
  return letters.sort((a, b) => alpha.indexOf(a) - alpha.indexOf(b))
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
  if (lang === 'en') {
    return round?.rule === 'contains' ? `Contains the letter ${letter}` : `Starts with ${letter}`
  }
  return round?.rule === 'contains' ? `İçinde ${letter} harfi geçer` : `${letter} harfiyle başlar`
}

/** Yerel (API'siz) örnek tur üretici — editör boşken çark boş kalmasın. */
export function makeLocalRounds(topic: string, count: number, lang: Language | string | undefined = 'tr'): PassaparolaRound[] {
  const alpha = alphabetFor(lang)
  const n = sanitizeWheelSize(count)
  const seedBase = (asString(topic).length + 7) * 131
  const out: PassaparolaRound[] = []
  for (let i = 0; i < n; i++) {
    const letter = alpha[(seedBase + i * 5) % alpha.length]
    out.push({
      id: `p${i + 1}`,
      letter,
      rule: i % 3 === 2 ? 'contains' : 'starts',
      clue: lang === 'en' ? `A word about ${asString(topic) || 'the topic'}` : `${asString(topic) || 'konu'} ile ilgili bir kelime`,
      answer: letter
    })
  }
  return out
}
