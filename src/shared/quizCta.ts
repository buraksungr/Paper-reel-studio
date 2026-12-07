export const QUIZ_CTA_DEFAULT = 'Cevabı görmeden önce, videoyu beğenmeyi ve @CluePaperTR hesabını takip etmeyi unutma!'
export const QUIZ_CTA_HANDLE = 'CluePaperTR'

/** Match the normalized text used by the voice script generator. */
export function resolveQuizCtaText(edited?: string | null, saved?: string | null): string {
  return (edited ?? saved ?? '').replace(/\s+/g, ' ').trim() || QUIZ_CTA_DEFAULT
}

/** Conservative no-audio reading estimate. Real TTS duration takes precedence in the timeline. */
export function estimateQuizCtaSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length
  return Math.max(2.45, Math.min(15, text.trim().length / 18, words * 0.42 + 1.6))
}
