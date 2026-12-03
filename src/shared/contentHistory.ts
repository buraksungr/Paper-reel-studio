/**
 * v1.2.0 — "KULLANILDI" GEÇMİŞİ + METİN NORMALİZASYONU / BENZERLİK.
 *
 * Geçmiş, renderer'da localStorage'da kalıcıdır; MP4 export tamamlanınca
 * otomatik işlenir, öğe bazında elle de işaretlenip kaldırılabilir.
 * Karşılaştırma Türkçe-duyarlı küçültme + noktalama/boşluk soyutlaması ile
 * yapılır; benzerlik token-Jaccard + karakter-bigram ortalamasıdır.
 */

export interface UsedEntry {
  /** Birincil anahtar (soru/ipucu normalize) — sayaç birleştirme anahtarı */
  key: string
  /** v1.2.1: normalize edilmiş SORU/ipucu anahtarı */
  qKey: string
  /** v1.2.1: normalize edilmiş CEVAP anahtarı (boş olabilir) */
  aKey: string
  /** Görüntülenecek ham metin (ilk kaydedilen hali) */
  text: string
  /** v1.2.1: ham cevap metni */
  answer?: string
  template: string
  topic?: string
  usedAt: number
  /** Aynı soru kaç kez kullanıldı */
  count: number
}

/**
 * v1.2.1: öğe ↔ geçmiş kaydı eşleşmesi — soru VEYA cevap tarafı ayrı ayrı
 * karşılaştırılır; böylece "Kullanıldı" işareti yalnızca aynı soruyu değil,
 * aynı cevabı taşıyan yeni önerileri de bloklar.
 */
export function entryMatchesItem(e: UsedEntry, qKey: string, aKey: string, threshold = DUPLICATE_THRESHOLD): boolean {
  if (qKey && (e.qKey === qKey || similarity(e.qKey, qKey) >= threshold)) return true
  if (aKey && e.aKey && (e.aKey === aKey || similarity(e.aKey, aKey) >= threshold)) return true
  // eski kayıtlar (qKey yok): birleşik anahtar üzerinden geriye uyumluluk
  if (!e.qKey && e.key && qKey && (e.key === qKey || similarity(e.key, qKey) >= threshold)) return true
  return false
}

export const USED_HISTORY_CAP = 400

/**
 * v1.3.0: KULLANILDI anahtarı — TEK katlama kapısı (foldTr): tr-TR küçültme
 * + İ/I, Ş/S, Ğ/G, Ü/U, Ö/O, Ç/C katlama + noktalama/boşluk temizliği.
 * Hem soru hem cevap tarafı aynı kapıdan geçer; diyakritik/büyük-küçük
 * varyantları geçmişle eşleşmeye devam eder.
 */
import { foldTr } from './leakCheck'
export function usedKeysFor(text: string, answer?: string): { qKey: string; aKey: string } {
  return { qKey: foldTr(text), aKey: foldTr(answer ?? '') }
}
/** Bu eşik üstündeki benzerlik "aynı soru" sayılır */
export const DUPLICATE_THRESHOLD = 0.82

const PUNCT = /[^\p{L}\p{N}\s]/gu

/**
 * Karşılaştırma anahtarı: tr-TR küçült (İ→i, I→ı), noktalama at,
 * boşlukları tekleştirip kırp. Diyakritik KORUNUR (ç≠c) — çünkü Türkçe'de
 * anlam ayrımıdır; büyük/küçük ve noktalama farkları yok sayılır.
 */
export function normalizeKey(text: unknown, lang: 'tr' | 'en' = 'tr'): string {
  const raw = typeof text === 'string' ? text : ''
  const lower = raw.toLocaleLowerCase(lang === 'en' ? 'en-US' : 'tr-TR')
  return lower.replace(PUNCT, '').replace(/\s+/g, ' ').trim()
}

function tokens(key: string): Set<string> {
  return new Set(key.split(' ').filter(Boolean))
}

function bigrams(s: string): Set<string> {
  const compact = s.replace(/\s/g, '')
  const out = new Set<string>()
  for (let i = 0; i < compact.length - 1; i++) out.add(compact.slice(i, i + 2))
  return out
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1
  let inter = 0
  a.forEach((x) => {
    if (b.has(x)) inter++
  })
  const union = a.size + b.size - inter
  return union === 0 ? 0 : inter / union
}

/** 0..1 benzerlik: token ve bigram Jaccard'ının ortalaması. */
export function similarity(aKey: string, bKey: string): number {
  if (aKey === bKey) return 1
  if (!aKey || !bKey) return 0
  const t = jaccard(tokens(aKey), tokens(bKey))
  const b = jaccard(bigrams(aKey), bigrams(bKey))
  return (t + b) / 2
}

/** key, verilen anahtar listesinin herhangi biriyle "aynı" mı? */
export function matchesAny(key: string, keys: Iterable<string>, threshold = DUPLICATE_THRESHOLD): boolean {
  for (const k of keys) {
    if (k === key) return true
    if (similarity(key, k) >= threshold) return true
  }
  return false
}

/** Geçmişe ekle: aynı key varsa sayaç artar, yoksa başa eklenir (cap'li). */
export function mergeUsedEntry(
  list: UsedEntry[],
  entry: Omit<UsedEntry, 'count' | 'qKey' | 'aKey'> & { qKey?: string; aKey?: string; count?: number }
): UsedEntry[] {
  const withKeys: UsedEntry = {
    ...entry,
    qKey: entry.qKey ?? entry.key,
    aKey: entry.aKey ?? '',
    count: entry.count ?? 1
  }
  const existing = list.find((e) => e.key === withKeys.key)
  if (existing) {
    return list.map((e) =>
      e.key === withKeys.key
        ? { ...e, usedAt: withKeys.usedAt, count: e.count + 1, template: withKeys.template, topic: withKeys.topic ?? e.topic, aKey: e.aKey || withKeys.aKey }
        : e
    )
  }
  const next = [withKeys, ...list]
  return next.slice(0, USED_HISTORY_CAP)
}

/** Bir toplu işi geçmişe işler (giriş sırası korunur, cap uygulanır). */
export function mergeUsedBatch(list: UsedEntry[], entries: Array<Omit<UsedEntry, 'count'>>): UsedEntry[] {
  return entries.reduce((acc, e) => mergeUsedEntry(acc, e), list)
}
