/**
 * ÜCRETSİZ Google AI Studio API anahtarı HAVUZU + hata sınıflandırma.
 *
 * Neden: ücretsiz Gemini katmanında anahtar başına dakikalık (RPM) ve günlük
 * (RPD) kota çok dardır; 9–30 kliplik bir videonun seslendirmesi TEK anahtarı
 * saniyeler içinde 429'a düşürür. Çözüm: birden çok ücretsiz anahtarı havuzda
 * tutmak, round-robin dağıtmak ve 429/503 gören anahtarı SOĞUMAYA alıp klibi
 * başarısız saymadan ANINDA sıradaki anahtarla devam etmek.
 *
 * Bu modül saf (side-effect yok) ve hem main process (gerçek rotasyon) hem de
 * renderer (anahtar listesi/maskeleme) hem de verify kapıları tarafından
 * kullanılır. Edge TTS'e otomatik geçiş YOKTUR; havuz yalnızca Gemini
 * anahtarlarını yönetir.
 */

/** Anahtarın bilinen son durumu (arayüzde ✓ / ⚠ / ✕ olarak gösterilir). */
export type ApiKeyStatus = 'idle' | 'ok' | 'quota' | 'busy' | 'invalid' | 'error'

/** Gemini hatasının makine-okunur nedeni (soğutma + rotasyon kararları). */
export type GeminiErrorReason =
  | 'quota-rpm'
  | 'quota-rpd'
  | 'busy'
  | 'bad-request'
  | 'not-found'
  | 'auth'
  | 'network'
  | 'empty'
  | 'unknown'

export interface KeyEntry {
  /** Gerçek anahtar (yalnızca main process'te kalır; UI'a maskeli gider) */
  key: string
  /** 0 tabanlı sıra — arayüzde "Anahtar #1" */
  index: number
  /** Bu zamana kadar (epoch ms) anahtar kullanılmaz; 0 → soğuma yok */
  cooldownUntil: number
  status: ApiKeyStatus
  lastHttpStatus?: number
  lastModel?: string
  lastReason?: GeminiErrorReason
  lastMessage?: string
  /** Kaç istekte kullanıldı */
  uses: number
  /** Kaç istek başarıyla döndü */
  okCount: number
}

export interface KeyPool {
  entries: KeyEntry[]
  /** Round-robin imleci */
  cursor: number
  /** Son kullanılan anahtarın index'i (pacing kararı için) */
  lastUsed: number
}

/* --------------------------- anahtar ayrıştırma --------------------------- */

/**
 * Ayarlar alanındaki ham metni anahtar listesine çevirir.
 * Satır/virgül/noktalı virgül/boşluk ayracı desteklenir; boş satırlar atılır,
 * tekrarlar (ilk görülen sırayla) tekilleştirilir. TEK anahtarlı eski kayıt
 * %100 geriye dönük uyumludur.
 */
export function parseApiKeys(raw: unknown): string[] {
  const text = Array.isArray(raw) ? raw.join('\n') : typeof raw === 'string' ? raw : ''
  const out: string[] = []
  for (const part of text.split(/[\n\r,;\t ]+/)) {
    const key = part.trim()
    if (!key) continue
    if (!out.includes(key)) out.push(key)
  }
  return out
}

/** Anahtarı maskeler: AIza••••••••1a2b (ilk 4 + son 4). */
export function maskApiKey(key: string): string {
  const k = String(key ?? '').trim()
  if (!k) return ''
  if (k.length <= 8) return `${k.slice(0, 2)}••••`
  return `${k.slice(0, 4)}${'•'.repeat(Math.min(18, Math.max(6, k.length - 8)))}${k.slice(-4)}`
}

/** Google AI Studio anahtar biçimi (AIza…) — kesin kural değil, uyarı amaçlı. */
export function isGeminiKeyShape(key: string): boolean {
  return /^AIza[0-9A-Za-z_\-]{16,}$/.test(String(key ?? '').trim())
}

/* --------------------------- hata sınıflandırma --------------------------- */

/** HTTP durumu + mesajdan gerçek neden (429 kota mı, 503 yoğunluk mu, 400 istek mi). */
export function classifyGeminiError(status: number, message?: string): GeminiErrorReason {
  const msg = String(message ?? '')
  if (status === 429 || /resource exhausted|too many requests|quota|rate.?limit|\brpm\b|\brpd\b/i.test(msg)) {
    return /per day|daily|per\s+day|\brpd\b|day(?:'|’)?s? quota|exceeded your current quota/i.test(msg) ? 'quota-rpd' : 'quota-rpm'
  }
  if (status === 503 || status === 500 || status === 502 || status === 504 || /unavailable|overloaded|high demand|try again later/i.test(msg)) return 'busy'
  if (status === 400 || /invalid (?:json )?(?:payload|request)|unknown name|not supported|does not support/i.test(msg)) return 'bad-request'
  if (status === 404 || /not found|no longer available|does not exist|deprecated|retired/i.test(msg)) return 'not-found'
  if (status === 401 || status === 403 || /api key not valid|permission|access denied|unauthorized/i.test(msg)) return 'auth'
  if (/fetch failed|network|econn|timeout|zaman aşımı|socket|abort/i.test(msg)) return 'network'
  if (/boş|empty|no audio|ses verisi/i.test(msg)) return 'empty'
  return 'unknown'
}

/** Kullanıcıya gösterilen kısa Türkçe neden etiketi. */
export function reasonLabel(reason: GeminiErrorReason | undefined): string {
  switch (reason) {
    case 'quota-rpm':
      return 'Kota/RPM limiti'
    case 'quota-rpd':
      return 'Günlük kota dolu'
    case 'busy':
      return 'Model yoğun'
    case 'bad-request':
      return 'Geçersiz istek/model'
    case 'not-found':
      return 'Model bulunamadı/kaldırılmış'
    case 'auth':
      return 'Anahtar geçersiz/yetkisiz'
    case 'network':
      return 'Ağ hatası/zaman aşımı'
    case 'empty':
      return 'Boş ses yanıtı'
    default:
      return 'Bilinmeyen hata'
  }
}

/** Bu neden ANAHTAR düzeyinde mi? (→ soğutma + sıradaki anahtara rotasyon) */
export function isKeyLevelReason(reason: GeminiErrorReason | undefined): boolean {
  return reason === 'quota-rpm' || reason === 'quota-rpd' || reason === 'busy' || reason === 'auth' || reason === 'network'
}

/** Neden → soğutma süresi (ms). Model düzeyli hatalarda anahtar soğutulmaz. */
export function cooldownMsFor(reason: GeminiErrorReason | undefined): number {
  switch (reason) {
    case 'quota-rpm':
      return 65_000 // dakikalık RPM penceresi
    case 'quota-rpd':
      return 6 * 3_600_000 // günlük kota: uzun soğutma
    case 'busy':
      return 20_000
    case 'auth':
      return 24 * 3_600_000 // geçersiz anahtarı boşuna deneme
    case 'network':
      return 5_000
    default:
      return 0
  }
}

/** Neden → durum rozeti (✓ / ⚠ / ✕). */
export function statusForReason(reason: GeminiErrorReason | undefined): ApiKeyStatus {
  switch (reason) {
    case 'quota-rpm':
    case 'quota-rpd':
      return 'quota'
    case 'busy':
      return 'busy'
    case 'auth':
      return 'invalid'
    case 'network':
    case 'bad-request':
    case 'not-found':
    case 'empty':
    case 'unknown':
      return 'error'
    default:
      return 'idle'
  }
}

/* --------------------------------- havuz --------------------------------- */

export function createKeyPool(keys: string[] | undefined, now = Date.now()): KeyPool {
  void now
  return {
    entries: parseApiKeys(keys ?? []).map((key, index) => ({
      key,
      index,
      cooldownUntil: 0,
      status: 'idle',
      uses: 0,
      okCount: 0
    })),
    cursor: 0,
    lastUsed: -1
  }
}

/**
 * Havuzu yeni anahtar listesiyle eşitler; AYNI anahtarın mevcut durumu
 * (soğutma/sayaçlar) korunur, sıralama kullanıcının listesini takip eder.
 */
export function syncKeyPool(pool: KeyPool | undefined, keys: string[] | undefined, now = Date.now()): KeyPool {
  const list = parseApiKeys(keys ?? [])
  const prev = new Map((pool?.entries ?? []).map((e) => [e.key, e]))
  const entries = list.map((key, index) => {
    const old = prev.get(key)
    if (old) return { ...old, index, cooldownUntil: Math.max(0, old.cooldownUntil) > now ? old.cooldownUntil : 0 }
    return { key, index, cooldownUntil: 0, status: 'idle' as ApiKeyStatus, uses: 0, okCount: 0 }
  })
  const cursor = pool && entries.length ? Math.min(pool.cursor, entries.length - 1) : 0
  const lastUsed = entries.some((e) => e.index === pool?.lastUsed) ? (pool?.lastUsed ?? -1) : -1
  return { entries, cursor, lastUsed }
}

/** Şu an kullanılabilir (soğumayan) anahtarlar. */
export function usableKeys(pool: KeyPool | undefined, now = Date.now()): KeyEntry[] {
  return (pool?.entries ?? []).filter((e) => e.cooldownUntil <= now)
}

/**
 * Sıradaki anahtarı round-robin seçer: soğuyanlar ATLANIR, böylece yük aktif
 * anahtarlara dengeli dağılır. Hepsi soğuyorsa en erken açılacak olan döner
 * (çağıran taraf gerekirse bekler). Havuz boşsa null.
 */
export function acquireKey(pool: KeyPool | undefined, now = Date.now()): KeyEntry | null {
  const entries = pool?.entries ?? []
  if (entries.length === 0) return null
  const ready = entries.filter((e) => e.cooldownUntil <= now)
  if (ready.length === 0) {
    return [...entries].sort((a, b) => a.cooldownUntil - b.cooldownUntil)[0] ?? null
  }
  let cursor = pool ? pool.cursor % entries.length : 0
  for (let step = 0; step < entries.length; step++) {
    const candidate = entries[(cursor + step) % entries.length]
    if (candidate && candidate.cooldownUntil <= now) {
      if (pool) pool.cursor = ((cursor + step) % entries.length) + 1
      return candidate
    }
  }
  return ready[0] ?? null
}

/** acquireKey ile aynı seçimi yapar ama imleci İLERLETMEZ (pacing tahmini). */
export function peekKey(pool: KeyPool | undefined, now = Date.now()): KeyEntry | null {
  const saved = pool?.cursor ?? 0
  const picked = acquireKey(pool, now)
  if (pool) pool.cursor = saved
  return picked
}

export interface KeyReport {
  ok?: boolean
  httpStatus?: number
  model?: string
  reason?: GeminiErrorReason
  message?: string
  cooldownMs?: number
}

/**
 * Anahtar sonucunu havuza işler. Başarı → soğutmayı temizler, sayacı artırır.
 * Kota/yoğunluk/yetki hatası → anahtarı soğumaya alır (bir daha boşuna
 * denenmez); model düzeyli hatalarda (400/404) anahtar soğutulMAZ.
 */
export function reportKey(pool: KeyPool | undefined, index: number, report: KeyReport, now = Date.now()): void {
  const entry = pool?.entries.find((e) => e.index === index)
  if (!entry) return
  entry.uses += 1
  if (report.model) entry.lastModel = report.model
  if (report.httpStatus !== undefined) entry.lastHttpStatus = report.httpStatus
  if (report.reason) entry.lastReason = report.reason
  if (report.message) entry.lastMessage = report.message.split('\n')[0].slice(0, 180)
  if (report.ok) {
    entry.okCount += 1
    entry.status = 'ok'
    entry.cooldownUntil = 0
    if (pool) pool.lastUsed = index
    return
  }
  const reason = report.reason ?? classifyGeminiError(report.httpStatus ?? 0, report.message)
  entry.status = statusForReason(reason)
  const cooldown = report.cooldownMs ?? cooldownMsFor(reason)
  entry.cooldownUntil = cooldown > 0 ? now + cooldown : 0
}

export interface KeySnapshotEntry {
  index: number
  masked: string
  status: ApiKeyStatus
  httpStatus?: number
  model?: string
  reason?: GeminiErrorReason
  reasonLabel: string
  message?: string
  cooldownSeconds: number
  uses: number
  okCount: number
  /** Ayarlar'daki biçim uyarısı (AIza… değil) */
  shapeOk: boolean
}

export interface KeyPoolSnapshot {
  total: number
  active: number
  cooling: number
  entries: KeySnapshotEntry[]
}

/** Arayüze giden GÜVENLİ özet: gerçek anahtar yok, yalnızca maske + durum. */
export function keyPoolSnapshot(pool: KeyPool | undefined, now = Date.now()): KeyPoolSnapshot {
  const entries = (pool?.entries ?? []).map((e) => ({
    index: e.index,
    masked: maskApiKey(e.key),
    status: e.status,
    httpStatus: e.lastHttpStatus,
    model: e.lastModel,
    reason: e.lastReason,
    reasonLabel: e.lastReason ? reasonLabel(e.lastReason) : '',
    message: e.lastMessage,
    cooldownSeconds: Math.max(0, Math.ceil((e.cooldownUntil - now) / 1000)),
    uses: e.uses,
    okCount: e.okCount,
    shapeOk: isGeminiKeyShape(e.key)
  }))
  return {
    total: entries.length,
    active: entries.filter((e) => e.cooldownSeconds === 0).length,
    cooling: entries.filter((e) => e.cooldownSeconds > 0).length,
    entries
  }
}

export interface KeyAttemptInfo {
  keyIndex?: number
  model?: string
  httpStatus?: number
  reason?: GeminiErrorReason
  message?: string
}

/**
 * Tek denemenin kullanıcıya okunur özeti:
 * `Anahtar #1 · gemini-3.8-flash-tts → HTTP 429 (Kota/RPM limiti)`
 */
export function describeKeyAttempt(info: KeyAttemptInfo): string {
  const parts: string[] = []
  if (info.keyIndex !== undefined && info.keyIndex >= 0) parts.push(`Anahtar #${info.keyIndex + 1}`)
  if (info.model) parts.push(info.model)
  const head = parts.join(' · ')
  const reason = info.reason ?? classifyGeminiError(info.httpStatus ?? 0, info.message)
  const code = info.httpStatus ? `HTTP ${info.httpStatus}` : reason === 'network' ? 'Ağ' : 'Hata'
  const label = reasonLabel(reason)
  return head ? `${head} → ${code} (${label})` : `${code} (${label})`
}
