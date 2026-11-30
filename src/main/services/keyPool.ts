/**
 * Ücretsiz Google AI Studio API anahtarı HAVUZU — main process tek örneği.
 *
 * Ayarlar'daki `apiKey` alanı ÇOK SATIRLI olabilir (her satıra bir anahtar);
 * havuz bu satırlardan kurulur ve hem içerik üretiminde (gemini.ts) hem TTS
 * klip üretiminde (ttsCore/audio) kullanılır. 429/503 gören anahtar soğumaya
 * alınır, istek ANINDA sıradaki anahtarla devam eder; klip başarısız sayılmaz.
 *
 * Gerçek anahtar değerleri main process'ten ÇIKMAZ — renderer'a yalnızca
 * maske + durum özeti (keyPoolSnapshot) gider.
 */
import {
  acquireKey,
  createKeyPool,
  keyPoolSnapshot,
  parseApiKeys,
  peekKey,
  reportKey,
  syncKeyPool,
  type KeyEntry,
  type KeyPool,
  type KeyPoolSnapshot,
  type KeyReport
} from '@shared/apiKeys'

let pool: KeyPool = createKeyPool([])
/** Havuzun kurulduğu ham anahtar metni (değişmediyse yeniden kurma). */
let poolSource = '\u0000'

/** Ayarlar nesnesinden havuzu kurar/günceller (durumlar korunur). */
export function syncPoolFromSettings(settings: { apiKey?: string; apiKeys?: unknown } | undefined): KeyPool {
  const raw = [settings?.apiKeys, settings?.apiKey].filter((v) => typeof v === 'string' && v.trim()).join('\n')
  const source = parseApiKeys(raw).join('|')
  if (source === poolSource) return pool
  poolSource = source
  pool = syncKeyPool(pool, parseApiKeys(raw))
  return pool
}

export function getKeyPool(): KeyPool {
  return pool
}

/** Havuzdaki anahtar sayısı (0 → anahtar tanımlı değil). */
export function keyCount(): number {
  return pool.entries.length
}

/** Sıradaki anahtarı round-robin al (soğuyanlar atlanır). */
export function acquirePoolKey(now = Date.now()): KeyEntry | null {
  return acquireKey(pool, now)
}

/** Sıradaki anahtarı İLERLETMEDEN göster (pacing kararı için). */
export function peekPoolKey(now = Date.now()): KeyEntry | null {
  return peekKey(pool, now)
}

/** Son kullanılan anahtarın index'i (-1 → yok). */
export function lastUsedKeyIndex(): number {
  return pool.lastUsed
}

/** Anahtar sonucunu işle (başarı → soğutma sıfırlanır, kota → soğumaya alınır). */
export function reportPoolKey(index: number, report: KeyReport, now = Date.now()): void {
  reportKey(pool, index, report, now)
}

/** Arayüze giden güvenli özet (maske + durum + soğutma saniyesi). */
export function poolSnapshot(now = Date.now()): KeyPoolSnapshot {
  return keyPoolSnapshot(pool, now)
}

/** Havuzu sıfırla (ayarlar değişti/test sonrası temiz durum). */
export function resetKeyPool(keys?: string[]): void {
  poolSource = '\u0000'
  pool = createKeyPool(keys ?? [])
}
