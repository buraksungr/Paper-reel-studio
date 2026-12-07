/**
 * Şema-güvenli yardımcılar.
 *
 * Eski localStorage / kayıtlı proje / Gemini yanıtı gibi beklenmeyen şekillerde
 * veriler geldiğinde bile hiçbir bileşen `undefined.forEach` tarzı bir hata
 * fırlatmaz: tüm dizi erişimleri asArray, tüm sayısal alanlar asNumber ile
 * varsayılan şemaya normalize edilir.
 */

export function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : []
}

export function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

export function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

/** Nesne değilse boş nesne; diziyse ilk eleman vb. için güvenli erişim */
export function asObject<T extends object>(value: unknown, fallback: T): T {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as T) : fallback
}

import { COUNTRY_CLUE_DEFAULT, COUNTRY_CLUE_MAX, COUNTRY_CLUE_MIN } from './countryClues'
import type { RenderSettings } from './types'

/**
 * v1.5.5: KAVRAM ŞERİDİ metninin üst sınırı (karakter).
 * Uzun metin kelime sınırında kısalır → klip asla tavana takılıp kesilmez.
 */
export const CONCEPT_TEXT_MAX = 70

/**
 * v1.5.5: kayıtlı kavram şeridi metnini güvenle normalize eder.
 * Etiketler/satır sonları temizlenir, boşluklar teke indirilir, sınır üstünde
 * kelime sınırında kısaltılır. Boş metin → '' (çağıran varsayılana düşer).
 */
export function sanitizeConceptText(raw: unknown): string {
  const text = asString(raw, '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!text) return ''
  if (Array.from(text).length <= CONCEPT_TEXT_MAX) return text
  const head = text.slice(0, CONCEPT_TEXT_MAX)
  const cut = head.lastIndexOf(' ')
  return `${(cut > 24 ? head.slice(0, cut) : head).trim()}…`
}

export const DEFAULT_RENDER: RenderSettings = {
  fps: 30,
  // v1.0.6: açılış kartı Shorts/Reels temposunda (~1.6–1.9 sn bandı)
  introSeconds: 1.8,
  countdownSeconds: 5,
  revealSeconds: 3.6,
  tempo: 'balanced',
  // v1.5.5: giriş kartındaki KAVRAM ŞERİDİ (kanal konsepti) varsayılan AÇIK
  conceptLine: true
}

/** Eksi/bozuk render ayarlarını güvenli aralıklara çeker. */
export function sanitizeRender(raw: unknown): RenderSettings {
  const r = asRecord(raw)
  return {
    fps: Math.max(15, Math.min(60, asNumber(r.fps, DEFAULT_RENDER.fps))),
    introSeconds: Math.max(0.4, Math.min(10, asNumber(r.introSeconds, DEFAULT_RENDER.introSeconds))),
    countdownSeconds: Math.max(1, Math.min(30, asNumber(r.countdownSeconds, DEFAULT_RENDER.countdownSeconds))),
    revealSeconds: Math.max(0.8, Math.min(30, asNumber(r.revealSeconds, DEFAULT_RENDER.revealSeconds))),
    // v1.0.6: tempo seçici — bozuk kayıtlarda geçerli üç değerden birine düşer
    tempo: r.tempo === 'fast' || r.tempo === 'slow' ? r.tempo : 'balanced',
    // v1.1.0: kademeli netleşme süresi (Ünlüyü Tanı) — 2..10 sn dışına çıkmaz
    unblurSeconds: Math.max(2, Math.min(10, asNumber(r.unblurSeconds, 5))),
    // v1.5.4: Ülkeyi Bil ipucu sayısı — 3..6 dışına çıkmaz (varsayılan 4)
    countryClues: Math.max(COUNTRY_CLUE_MIN, Math.min(COUNTRY_CLUE_MAX, asNumber(r.countryClues, COUNTRY_CLUE_DEFAULT))),
    // v1.5.5: kavram şeridi — yalnızca açıkça `false` yazılmışsa kapanır
    conceptLine: r.conceptLine !== false,
    conceptText: sanitizeConceptText(r.conceptText),
    ctaMessage: typeof r.ctaMessage === 'string' ? r.ctaMessage : undefined
  }
}
