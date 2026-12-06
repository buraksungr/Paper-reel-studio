import type { QuizQuestion } from '@shared/types'

export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

export function quizCorrectIndex(question: QuizQuestion): number {
  const idx = question.options.findIndex((o) => o.correct)
  return idx >= 0 ? idx : 0
}

/**
 * Metni satırlara böler. Türkçe'de kelimeler uzun olduğu için dengeli
 * (balanced) bölme yapılır: satırların uzunlukları birbirine yakın olur.
 */
export function wrapBalanced(text: string, maxChars: number): string[] {
  const words = (text ?? '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return ['']
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (candidate.length <= maxChars || !current) {
      current = candidate
    } else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  // Uzun kelime tek başına satırı aşıyorsa karakter bazlı böl
  return lines.flatMap((line) => {
    if (line.length <= maxChars * 1.35) return [line]
    const out: string[] = []
    for (let i = 0; i < line.length; i += maxChars) out.push(line.slice(i, i + maxChars))
    return out
  })
}

/** Harf yazım hızı: uzun cevaplarda harfler daha hızlı yerleşsin. */
export function staggerStep(fps: number, letters: number, availableFrames: number): number {
  const ideal = letters > 9 ? 2 : letters > 6 ? 2.6 : 3.2
  const maxStep = availableFrames / Math.max(1, letters)
  return Math.max(1.1 * fps / 30, Math.min(ideal * (fps / 30), maxStep))
}

/* ------------------------------------------------------------------ */
/* v1.6.0 — SABİT KUTU METİN SIĞDIRMA                                   */
/* ------------------------------------------------------------------ */

/**
 * Satır listesini en fazla `maxLines` satıra indirir; artan kısım atılır ve
 * son satırın sonuna "…" eklenir (kırpma yerine okunur kısaltma).
 */
export function truncateLines(lines: string[], maxLines: number): string[] {
  const n = Math.max(1, maxLines)
  if (lines.length <= n) return lines
  const out = lines.slice(0, n)
  out[n - 1] = `${out[n - 1].replace(/[\s,.;:!?\-–—]+$/, '')}…`
  return out
}

export interface FitOptions {
  /** Temel puntoda kutuya sığan karakter sayısı */
  maxChars: number
  /** İzin verilen en fazla satır (2 = isim kartı, 3 = soru plakası) */
  maxLines: number
  /** Başlangıç puntosu */
  baseSize: number
  /** Küçülme alt sınırı — bunun altına ASLA inilmez, metin kısaltılır */
  minSize: number
  /** Punto adımı (varsayılan 4) */
  step?: number
}

export interface FitResult {
  lines: string[]
  fontSize: number
  /** Metin sığmadı ve kısaltıldı mı? */
  truncated: boolean
}

/**
 * v1.6.0: SABİT BOYUTLU kutular için metin sığdırma. Uzun soru/ad/değer
 * kartları BÜYÜTMEZ; bunun yerine punto otomatik küçülür (minSize'a kadar),
 * satır sayısı maxLines'ta sabitlenir ve kalanı "…" ile kısaltılır.
 * Deterministiktir → önizleme ile MP4 birebir aynı görünür.
 */
export function fitText(text: string, o: FitOptions): FitResult {
  const clean = String(text ?? '').trim()
  const step = Math.max(1, o.step ?? 4)
  const minSize = Math.max(8, o.minSize)
  if (!clean) return { lines: [''], fontSize: o.baseSize, truncated: false }
  let size = o.baseSize
  let chars = Math.max(4, o.maxChars)
  let lines = wrapBalanced(clean, chars)
  while (lines.length > o.maxLines && size - step >= minSize) {
    size -= step
    // punto küçüldükçe aynı kutuya orantılı olarak daha çok karakter sığar
    chars = Math.max(4, Math.round(o.maxChars * (o.baseSize / size)))
    lines = wrapBalanced(clean, chars)
  }
  if (lines.length > o.maxLines) {
    return { lines: truncateLines(lines, o.maxLines), fontSize: Math.max(minSize, size), truncated: true }
  }
  return { lines, fontSize: Math.max(minSize, size), truncated: false }
}

