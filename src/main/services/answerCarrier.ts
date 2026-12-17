import { copyFileSync, existsSync, statSync, unlinkSync } from 'node:fs'
import { extname } from 'node:path'
import { runFfmpeg } from './mediaTools'

export const ANSWER_CARRIER_VERSION = 'tr-answer-carrier-v1'
export const ANSWER_CARRIER_TEXT = 'Doğru cevap,'
const MIN_CARRIER_SILENCE_SECONDS = 0.16
const CARRIER_CUT_LEAD_SECONDS = 0.04
export const MIN_CROPPED_ANSWER_SECONDS = 0.25

/** Remove only known Turkish host lead-ins from short answer lines. */
export function shortAnswerPayload(text: string): string {
  const normalized = String(text ?? '').replace(/\s+/g, ' ').trim()
  const withoutLead = normalized.replace(/^(?:(?:[İi]şte\s+)?doğru\s+(?:cevap|yanıt)|cevap|yanıt)\s*:\s*/i, '')
  return withoutLead.replace(/[.!?]+\s*$/, '').trim()
}

export function answerWordCount(text: string): number {
  return String(text ?? '').trim().split(/\s+/).filter(Boolean).length
}

export function shouldUseAnswerCarrier(engine: 'gemini' | 'edge', language: 'tr' | 'en' | undefined, kind: string, text: string): boolean {
  const count = answerWordCount(shortAnswerPayload(text))
  return engine === 'gemini' && language === 'tr' && kind === 'answer' && count > 0 && count <= 3
}

export function makeAnswerCarrierText(answer: string): string {
  return `${ANSWER_CARRIER_TEXT} ${String(answer ?? '').trim().replace(/[.!?]+\s*$/, '')}.`
}

/** First complete silencedetect interval; crop 40 ms before its end to preserve onset. */
export function silenceEndAfterCarrier(stderr: string): number | null {
  const starts = [...String(stderr ?? '').matchAll(/silence_start:\s*([0-9]+(?:\.[0-9]+)?)/g)]
  const ends = [...String(stderr ?? '').matchAll(/silence_end:\s*([0-9]+(?:\.[0-9]+)?)[^\r\n]*/g)]
  if (!starts.length || !ends.length) return null
  const start = Number(starts[0][1])
  const end = Number(ends[0][1])
  const duration = end - start
  return Number.isFinite(duration) && duration >= MIN_CARRIER_SILENCE_SECONDS ? end : null
}

export function answerCarrierFailureWarning(key: string, reason?: string): string {
  return `${key}: kırpılamadı (${reason ?? 'belirgin sessizlik yok'}); taşıyıcı cümleli klip tam olarak saklandı.`
}

export interface CarrierCropResult {
  cropped: boolean
  cutStartSeconds?: number
  durationSeconds?: number
  reason?: string
}

/** Silencedetect the generated carrier+answer WAV and replace it with its answer tail. */
export async function cropAnswerCarrierWav(file: string, sourceDurationSeconds: number): Promise<CarrierCropResult> {
  if (!file || !existsSync(file)) return { cropped: false, reason: 'WAV bulunamadı' }
  const detection = await runFfmpeg([
    '-i', file,
    '-af', `silencedetect=noise=-35dB:d=${MIN_CARRIER_SILENCE_SECONDS}`,
    '-f', 'null', process.platform === 'win32' ? 'NUL' : '/dev/null'
  ])
  if (detection.code !== 0) return { cropped: false, reason: 'silencedetect başarısız' }
  const silenceEnd = silenceEndAfterCarrier(detection.stderr)
  if (silenceEnd === null) return { cropped: false, reason: 'taşıyıcı ile cevap arasında belirgin sessizlik bulunamadı' }
  const cutStartSeconds = Math.max(0, silenceEnd - CARRIER_CUT_LEAD_SECONDS)
  const croppedDuration = sourceDurationSeconds - cutStartSeconds
  if (croppedDuration < MIN_CROPPED_ANSWER_SECONDS) {
    return { cropped: false, reason: `kırpılmış klip ${croppedDuration.toFixed(2)} sn (<0,25 sn)` }
  }
  const temp = `${file.slice(0, -extname(file).length)}.answer-tail-${Date.now()}.wav`
  try {
    const cropped = await runFfmpeg([
      '-ss', cutStartSeconds.toFixed(3), '-i', file,
      '-vn', '-c:a', 'pcm_s16le', '-ar', '24000', '-ac', '1', temp
    ])
    if (cropped.code !== 0 || !existsSync(temp) || statSync(temp).size <= 44) {
      return { cropped: false, reason: 'taşıyıcı kırpma çıktısı geçersiz' }
    }
    copyFileSync(temp, file)
    return { cropped: true, cutStartSeconds, durationSeconds: croppedDuration }
  } catch (error) {
    return { cropped: false, reason: error instanceof Error ? error.message : String(error) }
  } finally {
    try { unlinkSync(temp) } catch { /* best effort cleanup */ }
  }
}
