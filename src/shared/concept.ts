/**
 * v1.5.5: KAVRAM ŞERİDİ (concept line) — TEK KAYNAK.
 *
 * Giriş kartının (TopicCard) altına kanalın KISA konsept açıklaması yazılır ve
 * isteğe bağlı olarak SESLENDİRİLİR (`concept` ses klibi). Önizleme, MP4
 * render ve ses miksajı aynı fonksiyonları kullanır:
 *
 *  - `conceptSpeechText()`  → şeritte görünen / okunan metin (TR/EN varsayılan)
 *  - `CONCEPT_AUDIO_KEY`    → ses haritasındaki anahtar ('concept')
 *  - `conceptExtraFrames()` → giriş süresine eklenen kare sayısı
 *
 * Süre kuralı: şerit SESLENDİRİLİYORSA giriş kartı klibin GERÇEK süresi +
 * küçük bir nefes payı kadar uzar (cümle asla yarıda kesilmez). Seslendirme
 * yoksa giriş süresi DEĞİŞMEZ (v1.5.4 davranışı birebir korunur).
 */

import { asNumber, asRecord, sanitizeConceptText } from './safe'
import type { RenderSettings, SyncedAudio } from './types'

export { sanitizeConceptText, CONCEPT_TEXT_MAX } from './safe'

/** Ses haritasındaki kavram klibi anahtarı. */
export const CONCEPT_AUDIO_KEY = 'concept'

/** Klip bittikten sonra şeridin ekranda kalma payı (sn). */
export const CONCEPT_PAD_SECONDS = 0.3

/** Giriş süresine eklenebilecek EN FAZLA pay (sn) — savunmacı tavan. */
export const CONCEPT_MAX_EXTRA_SECONDS = 6

/** Kanal konsepti varsayılan metinleri (Ayarlar'dan değiştirilebilir). */
export const CONCEPT_DEFAULTS: Record<'tr' | 'en', string> = {
  tr: 'Her gün yeni bulmaca, yeni bilgi!',
  en: 'New puzzles and new facts every day!'
}

/**
 * Şeritte gösterilecek / okunacak metin.
 * Kullanıcı metni boşsa dilin varsayılan kanal konsepti kullanılır.
 */
export function conceptSpeechText(options?: {
  lang?: string
  custom?: string
  render?: Partial<RenderSettings> | null
}): string {
  const render = asRecord(options?.render) as Partial<RenderSettings>
  const custom = sanitizeConceptText(options?.custom ?? render.conceptText)
  if (custom) return custom
  return options?.lang === 'en' ? CONCEPT_DEFAULTS.en : CONCEPT_DEFAULTS.tr
}

/** Kavram şeridi bu ayarlarda görünür mü? (yalnızca açıkça `false` kapatır) */
export function conceptLineEnabled(render?: Partial<RenderSettings> | null): boolean {
  return asRecord(render).conceptLine !== false
}

/**
 * Giriş süresine eklenecek kare sayısı.
 * Klip yoksa / şerit kapalıysa 0 → mevcut zaman çizelgesi birebir korunur.
 */
export function conceptExtraFrames(
  clipSeconds: number | undefined | null,
  fps: number,
  render?: Partial<RenderSettings> | null
): number {
  if (!conceptLineEnabled(render)) return 0
  const seconds = asNumber(clipSeconds, 0)
  if (!Number.isFinite(seconds) || seconds <= 0) return 0
  const rate = Math.max(1, Math.round(fps || 30))
  const extra = Math.round((seconds + CONCEPT_PAD_SECONDS) * rate)
  return Math.max(0, Math.min(Math.round(CONCEPT_MAX_EXTRA_SECONDS * rate), extra))
}

/** Ses haritasından kavram klibini okur (yoksa/geçersizse undefined). */
export function conceptClipOf(audio?: Record<string, SyncedAudio> | null): SyncedAudio | undefined {
  const clip = (asRecord(audio) as Record<string, SyncedAudio>)[CONCEPT_AUDIO_KEY]
  if (!clip || typeof clip !== 'object') return undefined
  const file = typeof clip.file === 'string' ? clip.file.trim() : ''
  return file ? clip : undefined
}

/** Kavram klibinin saniye cinsinden süresi (yoksa 0). */
export function conceptClipSeconds(audio?: Record<string, SyncedAudio> | null): number {
  const clip = conceptClipOf(audio)
  const seconds = asNumber(clip?.durationSeconds, 0)
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 0
}
