/**
 * v1.4.0 — GENEL PARÇA BÖLME (1..10).
 *
 * v1.0.7'deki Bilgi Çarkı PART 1/2 mantığının GENELLEŞTİRİLMİŞ hâli:
 *   - Parça sayısı serbestçe seçilir: en az 1, en çok 10 (MAX_PARTS).
 *   - Soru/öğe sayısı parçalara mümkün olduğunca EŞİT dağıtılır; fazlalık
 *     İLK parçalara birer birer gider (10 öğe / 3 parça → 4+3+3; 28 harf /
 *     4 parça → 7+7+7+7). Hiçbir öğe kaybolmaz veya tekrarlanmaz; Bilgi
 *     Çarkı'nda harf sırası korunur (dizi sırasıyla dilimlenir).
 *   - Her parça BAĞIMSIZ bir videodur: kendi intro/outro zamanlaması ve
 *     audio anahtarları yeni indekslere birebir remap edilir
 *     (`k5-question` → 2. parçada `k1-question`).
 *   - CTA (`X1-cta`) v1.0.7 kuralıyla birebir aynı: her parçanın ilk
 *     öğesine taşınır (Ünlü Tanı hariç — orada çağrı YALNIZCA 1. parçada).
 *   - `outro` YALNIZCA SON parçada kalır; diğer parçalar köprü kapanışıdır
 *     (`partNext: true` → tamamlama mührü çalmaz, "DEVAMI BÖLÜM X/N'DE").
 *   - Rozetler: `partLabel` = "BÖLÜM i/N" (TR) / "PART i/N" (EN); eski
 *     2 parçalı Bilgi Çarkı davranışı ("PART 1"/"PART 2") birebir korunur.
 *
 * Deterministik ve saftır: girdi içeriği değiştirmez, yeni nesne döndürür.
 */
import type { AnyProjectContent, SyncedAudio, TemplateId } from './types'
import { splitPassaparola } from './passaparolaParts'

/** Seçilebilir en yüksek parça sayısı */
export const MAX_PARTS = 10

/** Şablon → öğe dizisi anahtarı (bölünecek liste) */
export function itemsKeyFor(template: TemplateId): string | null {
  switch (template) {
    case 'quiz':
      return 'questions'
    case 'crossword':
      return 'clues'
    case 'duel':
      return 'items'
    case 'order':
      return 'items'
    case 'shell':
      return 'rounds'
    case 'clue':
      return 'items'
    case 'arrowword':
      return 'entries'
    case 'passaparola':
      return 'rounds'
    default:
      return null
  }
}

/** v1.4.0: dışa aktarma dosya adı gövdeleri (render.ts ile TEK kaynak) */
export const FILE_STEM: Record<TemplateId, string> = {
  quiz: 'Yarisma',
  crossword: 'Bulmaca',
  duel: 'Duello',
  order: 'Siralama',
  shell: 'Bardakta-Top',
  clue: 'Unluyu-Tani',
  arrowword: 'Cengel-Bulmaca',
  passaparola: 'Bilgi-Carki'
}

/** Şablon → audio anahtarı öneki (`q1-question`, `k3-answer`, …) */
export const AUDIO_PREFIX: Partial<Record<TemplateId, string>> = {
  quiz: 'q',
  crossword: 'c',
  duel: 'd',
  order: 'o',
  shell: 's',
  clue: 'k',
  arrowword: 'a',
  passaparola: 'p'
}

/** total öğe → parça boyutları (fazlalık ilk parçalara birer birer dağıtılır) */
export function chunkSizes(total: number, parts: number): number[] {
  const n = Math.max(1, Math.floor(total))
  const p = Math.max(1, Math.min(MAX_PARTS, Math.floor(parts)))
  if (p === 1) return [n]
  const base = Math.floor(n / p)
  const extra = n % p
  return Array.from({ length: p }, (_, i) => base + (i < extra ? 1 : 0))
}

/** Parça sayısı bu içerik için anlamlı mı? (her parçada en az 1 öğe) */
export function canSplitContent(template: TemplateId, content: AnyProjectContent | null | undefined, parts: number): boolean {
  const key = itemsKeyFor(template)
  if (!key) return false
  const list = (content as unknown as Record<string, unknown> | null | undefined)?.[key]
  const n = Array.isArray(list) ? list.length : 0
  return parts >= 2 && parts <= MAX_PARTS && n >= parts
}

/** Parça sayısı öğe sayısını aşarsa makul değer (en çok öğe sayısı, 1..10) */
export function recommendedPartCount(template: TemplateId, content: AnyProjectContent | null | undefined, requested: number): number {
  const key = itemsKeyFor(template)
  const list = key ? ((content as unknown as Record<string, unknown> | null | undefined)?.[key] as unknown) : null
  const n = Array.isArray(list) ? list.length : 0
  const want = Math.max(1, Math.min(MAX_PARTS, Math.round(requested) || 1))
  return Math.max(1, Math.min(want, Math.max(1, n)))
}

/**
 * v1.4.1: PARÇA SONU GEÇİŞ KONUŞMASI (hem seslendirilir hem ekranda görünür).
 *  - Parça i (i<n) sonu: "Devamı Part {i+1}'de! Sen {i===1 ? 'Part 1' : 'ilk i part'}ta kaç tanesini bildin?"
 *  - Son parça / tek parça: "Sen kaç tanesini bildin?"
 *  - EN: "To be continued in Part {i+1}! How many did you get in Part 1 / in the first i parts?"
 */
export function partBridgeSpeechText(i: number, n: number, lang?: string): string {
  const next = Math.min(n, i + 1)
  if (lang === 'en') {
    const scope = i <= 1 ? 'in Part 1' : `in the first ${i} parts`
    return `To be continued in Part ${next}! How many did you get ${scope}?`
  }
  const scope = i <= 1 ? 'Part 1\u2019de' : `ilk ${i} partta`
  return `Devamı Part ${next}\u2019de! Sen ${scope} kaç tanesini bildin?`
}

/** Son parça (veya bölünmemiş video) kapanış sorusu — yorum yönlendirmesiyle. */
export function partFinalAsk(lang?: string): string {
  return lang === 'en'
    ? 'How many of them did you guess? Drop your score in the comments!'
    : 'Sen kaç tanesini bildin? Skorunu yorumlara yaz!'
}

/** Dil + parça bilgisinden açılış kartı rozeti: "BÖLÜM 2/4" / "PART 2/4" */
export function partLabelText(partIndex: number, partCount: number, lang?: string): string {
  return lang === 'en' ? `PART ${partIndex}/${partCount}` : `BÖLÜM ${partIndex}/${partCount}`
}

export interface SplitContentResult {
  content: AnyProjectContent
  /** 1 tabanlı parça indeksi */
  partIndex: number
  partCount: number
  /** bu parçadaki öğe sayısı */
  itemCount: number
}

/**
 * İçeriğin `partIndex`. parçasını (1..partCount) döndürür.
 *
 * Bilgi Çarkı + 2 parça → v1.0.7 `splitPassaparola` birebir (geriye dönük
 * uyumluluk: "PART 1"/"PART 2" rozetleri, köprü kapanışı). Diğer tüm
 * durumlar genel dilimleme + audio remap ile üretilir.
 */
export function splitContent(
  template: TemplateId,
  content: AnyProjectContent,
  partIndex: number,
  partCount: number,
  lang?: string
): SplitContentResult | null {
  const key = itemsKeyFor(template)
  if (!key) return null
  const parts = Math.max(1, Math.min(MAX_PARTS, Math.round(partCount) || 1))
  const idx = Math.max(1, Math.min(parts, Math.round(partIndex) || 1))
  if (parts <= 1) {
    const one = (content as unknown as Record<string, unknown>)[key]
    return { content, partIndex: 1, partCount: 1, itemCount: Array.isArray(one) ? (one as unknown[]).length : 0 }
  }
  const list = (content as unknown as Record<string, unknown>)[key]
  if (!Array.isArray(list) || list.length < parts) return null

  // Bilgi Çarkı 2 parça → eski davranış birebir (v107 kapıları korunur)
  if (template === 'passaparola' && parts === 2) {
    const legacy = splitPassaparola(content as never, idx === 2 ? 2 : 1)
    const legacyRec = legacy as unknown as Record<string, unknown>
    const rounds = Array.isArray(legacyRec.rounds) ? (legacyRec.rounds as unknown[]) : []
    return { content: legacy as AnyProjectContent, partIndex: idx, partCount: 2, itemCount: rounds.length }
  }

  const sizes = chunkSizes(list.length, parts)
  const offset = sizes.slice(0, idx - 1).reduce((a, b) => a + b, 0)
  const size = sizes[idx - 1] ?? 0
  const slice = list.slice(offset, offset + size)

  const prefix = AUDIO_PREFIX[template] ?? 'q'
  const src = (content.audio ?? {}) as Record<string, SyncedAudio>
  const audio: Record<string, SyncedAudio> = {}
  for (let j = 0; j < size; j++) {
    const from = offset + j + 1
    const q = src[`${prefix}${from}-question`]
    const a = src[`${prefix}${from}-answer`]
    if (q) audio[`${prefix}${j + 1}-question`] = q
    if (a) audio[`${prefix}${j + 1}-answer`] = a
  }
  // v1.0.7 CTA kuralı: beğen&takip anonsu her parçanın ilk öğesinde çalar.
  // v1.4.0 Ünlü Tanı istisnası: başlangıç çağrısı YALNIZCA 1. parçada.
  const cta = src[`${prefix}1-cta`]
  if (cta && !(template === 'clue' && idx > 1)) audio[`${prefix}1-cta`] = cta
  // v1.4.1: kapanış anonsu — SON parçada 'outro'; ara parçalarda kendi
  // geçiş konuşması klibi ('outro-part{i+1}' → parçada 'outro' anahtarına
  // eşlenir; zaman çizelgesi gerçek klip süresini ölçer, önizleme=miks).
  const isLast = idx === parts
  if (isLast) {
    if (src['outro']) audio['outro'] = src['outro']
  } else if (src[`outro-part${idx + 1}`]) {
    audio['outro'] = src[`outro-part${idx + 1}`]
  }

  const out = {
    ...(content as unknown as Record<string, unknown>),
    [key]: slice,
    audio,
    partIndex: idx,
    partCount: parts,
    partNext: !isLast,
    partLabel: partLabelText(idx, parts, lang)
  } as unknown as AnyProjectContent
  return { content: out, partIndex: idx, partCount: parts, itemCount: slice.length }
}

/**
 * Tüm parçaları sırayla üretir ("Tümünü dışa aktar" akışı).
 * Bölme anlamsızsa (parça sayısı > öğe sayısı) null döner.
 */
export function splitAllParts(template: TemplateId, content: AnyProjectContent, partCount: number, lang?: string): SplitContentResult[] | null {
  if (!canSplitContent(template, content, partCount)) return null
  const out: SplitContentResult[] = []
  for (let i = 1; i <= partCount; i++) {
    const part = splitContent(template, content, i, partCount, lang)
    if (!part) return null
    out.push(part)
  }
  // Kayıp/tekrar yok: parça öğe toplamı orijinale eşit olmalı
  const key = itemsKeyFor(template)
  const original = Array.isArray((content as unknown as Record<string, unknown>)[key as string])
    ? ((content as unknown as Record<string, unknown>)[key as string] as unknown[]).length
    : 0
  const sum = out.reduce((a, p) => a + p.itemCount, 0)
  return sum === original ? out : null
}
