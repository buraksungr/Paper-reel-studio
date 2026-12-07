export const QUIZ_CTA_DEFAULT = 'Cevabı görmeden önce, videoyu beğenmeyi ve @CluePaperTR hesabını takip etmeyi unutma!'
export const QUIZ_CTA_HANDLE = 'CluePaperTR'
export const CTA_DEFAULT_EN = "Before you see the answer, don't forget to like the video and follow @CluePaper!"
export const CTA_ALTERNATIVES_TR = [
  'Eğlendiysen bir beğeni ve takip bizi çok mutlu eder 🙏',
  'Beğenir ve takip edersen çok seviniriz 💛'
] as const

export function defaultCtaText(lang?: string, channel?: string): string {
  const en = lang === 'en'
  const handle = (channel ?? '').trim().replace(/^@+/, '') || (en ? 'CluePaper' : 'CluePaperTR')
  return en
    ? `Before you see the answer, don't forget to like the video and follow @${handle}!`
    : `Cevabı görmeden önce, videoyu beğenmeyi ve @${handle} hesabını takip etmeyi unutma!`
}

export function resolveSharedCtaText(lang?: string, configured?: string | null, legacy?: string | null, channel?: string): string {
  const selected = configured !== undefined ? configured : legacy
  return String(selected ?? '').replace(/\s+/g, ' ').trim() || defaultCtaText(lang, channel)
}

/** Match the normalized text used by the voice script generator. */
export function resolveQuizCtaText(edited?: string | null, saved?: string | null): string {
  return (edited ?? saved ?? '').replace(/\s+/g, ' ').trim() || QUIZ_CTA_DEFAULT
}

/** Conservative no-audio reading estimate. Real TTS duration takes precedence in the timeline. */
export function estimateQuizCtaSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length
  return Math.max(2.45, Math.min(15, text.trim().length / 18, words * 0.42 + 1.6))
}
