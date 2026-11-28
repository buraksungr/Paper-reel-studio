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
