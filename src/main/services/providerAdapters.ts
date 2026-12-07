/**
 * v1.2.0 — SAĞLAYICI ADAPTÖRLERİ + YÖNLENDİRME ROUTER'I (main process).
 *
 * Dört ücretsiz metin/JSON sağlayıcısı tek bir sözleşmeye bağlanır:
 *   callProvider(id, creds, prompt) → ham metin
 * Router: mod'a göre ilk sağlayıcıyı seçer (random: ardışık tekrardan
 * kaçınır), başarısızlıkta (429 / auth / 5xx / ağ / bozuk JSON) zincirdeki
 * sıradaki yapılandırılmış sağlayıcıya geçer; hepsi düşerse tek ve net bir
 * hata döner. Gemini adaptörü mevcut anahtar havuzu + ücretsiz flash model
 * zincirini yeniden kullanır (₺0 kuralı bozulmaz).
 */
import { app } from 'electron'
import { join } from 'node:path'
import { loadProviderRuntime, providerLocalDayKey, saveProviderRuntime, type PersistedProviderRuntime } from './providerRuntimeStore'
import { classifyProviderHttp, ProviderError, providerCooldownMs, retryAfterMsFrom } from './providerHttp'
export { ProviderError, type ProviderErrorKind } from './providerHttp'
import { generateTextResilient, isBusyError } from './gemini'
import { configuredProviders, failoverChain, modelFor, pickFirstProvider } from '@shared/providers'
import type { ProviderCredentials, ProviderId, RoutingMode } from '@shared/providers'


const TIMEOUT_MS = 60_000

export interface ProviderRuntimeStatus {
  provider: ProviderId
  lastRequestAt: number | null
  lastError: string
  cooldownUntil: number
  successes: number
  failures: number
}
const providerRuntime = new Map<ProviderId, PersistedProviderRuntime>()
const providerQueues = new Map<ProviderId, Promise<void>>()
let runtimeLoaded = false
let runtimePath = ''
function ensureRuntimeLoaded(): void {
  if (runtimeLoaded) return
  runtimeLoaded = true
  try {
    runtimePath = join(app.getPath('userData'), 'provider-runtime.json')
    for (const row of loadProviderRuntime(runtimePath)) providerRuntime.set(row.provider, row)
  } catch {
    // A status panel must not disable content generation if local storage is unavailable.
    for (const row of loadProviderRuntime('')) providerRuntime.set(row.provider, row)
  }
}
function persistRuntime(): void {
  if (!runtimePath) return
  try { saveProviderRuntime(runtimePath, [...providerRuntime.values()]) } catch { /* telemetry persistence is best effort */ }
}
function httpStatusOf(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined
  const value = (error as { status?: unknown; httpStatus?: unknown }).status ?? (error as { httpStatus?: unknown }).httpStatus
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : undefined
}
function runtime(provider: ProviderId): PersistedProviderRuntime {
  ensureRuntimeLoaded()
  const dayKey = providerLocalDayKey()
  let state = providerRuntime.get(provider)
  if (!state) {
    state = { provider, lastRequestAt: null, lastError: '', cooldownUntil: 0, successes: 0, failures: 0, dayKey }
    providerRuntime.set(provider, state)
    persistRuntime()
  } else if (state.dayKey !== dayKey) {
    state.successes = 0
    state.failures = 0
    state.dayKey = dayKey
    persistRuntime()
  }
  return state
}
/** Serialize provider traffic in-process, preserving failover order. */
async function withProviderQueue<T>(provider: ProviderId, run: () => Promise<T>): Promise<T> {
  const prior = providerQueues.get(provider) ?? Promise.resolve()
  let release!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  const tail = prior.then(() => gate)
  providerQueues.set(provider, tail)
  await prior
  try { return await run() } finally { release(); if (providerQueues.get(provider) === tail) providerQueues.delete(provider) }
}
export function providerRuntimeSnapshot(): ProviderRuntimeStatus[] {
  ensureRuntimeLoaded()
  return (['gemini', 'groq', 'openrouter', 'cloudflare'] as ProviderId[]).map((id) => {
    const row = runtime(id)
    return { provider: id, lastRequestAt: row.lastRequestAt, lastError: row.lastError, cooldownUntil: row.cooldownUntil, successes: row.successes, failures: row.failures }
  })
}
export function resetProviderCooldown(provider: ProviderId): void {
  const row = runtime(provider)
  row.cooldownUntil = 0
  persistRuntime()
}


async function postJson(provider: ProviderId, url: string, headers: Record<string, string>, payload: unknown): Promise<string> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(payload),
      signal: ctrl.signal
    })
    const body = await res.text()
    if (!res.ok) {
      const retryAfterMs = retryAfterMsFrom(res.headers.get('retry-after'))
      throw classifyProviderHttp(provider, res.status, body, retryAfterMs)
    }
    return body
  } catch (err) {
    if (err instanceof ProviderError) throw err
    if (err instanceof Error && err.name === 'AbortError') throw new ProviderError('timeout', provider, `${provider}: zaman aşımı (60s).`)
    throw new ProviderError('network', provider, `${provider}: ağ hatası — ${err instanceof Error ? err.message : String(err)}`)
  } finally {
    clearTimeout(timer)
  }
}

/** Groq — OpenAI uyumlu sohbet uç noktası (ücretsiz katman). */
async function callGroq(creds: ProviderCredentials, prompt: string): Promise<string> {
  const body = await postJson(
    'groq',
    'https://api.groq.com/openai/v1/chat/completions',
    { authorization: `Bearer ${creds.groqKey.trim()}` },
    {
      model: modelFor(creds, 'groq'),
      temperature: 0.9,
      messages: [
        { role: 'system', content: 'You output ONLY valid JSON, no prose, no code fences.' },
        { role: 'user', content: prompt }
      ]
    }
  )
  const json = JSON.parse(body) as { choices?: Array<{ message?: { content?: string } }> }
  const text = json.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text.trim()) throw new ProviderError('parse', 'groq', 'groq: yanıt metni boş.')
  return text
}

/** OpenRouter — ücretsiz model varyantları (model ezilebilir). */
async function callOpenRouter(creds: ProviderCredentials, prompt: string): Promise<string> {
  const body = await postJson(
    'openrouter',
    'https://openrouter.ai/api/v1/chat/completions',
    { authorization: `Bearer ${creds.openrouterKey.trim()}` },
    {
      model: modelFor(creds, 'openrouter'),
      temperature: 0.9,
      messages: [
        { role: 'system', content: 'You output ONLY valid JSON, no prose, no code fences.' },
        { role: 'user', content: prompt }
      ]
    }
  )
  const json = JSON.parse(body) as { choices?: Array<{ message?: { content?: string } }> }
  const text = json.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text.trim()) throw new ProviderError('parse', 'openrouter', 'openrouter: yanıt metni boş.')
  return text
}

/** Cloudflare Workers AI — Account ID + API token ile @cf modeli. */
async function callCloudflare(creds: ProviderCredentials, prompt: string): Promise<string> {
  const account = creds.cloudflareAccountId.trim()
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/run/${encodeURIComponent(modelFor(creds, 'cloudflare'))}`
  const body = await postJson(
    'cloudflare',
    url,
    { authorization: `Bearer ${creds.cloudflareKey.trim()}` },
    {
      messages: [
        { role: 'system', content: 'You output ONLY valid JSON, no prose, no code fences.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.9
    }
  )
  const json = JSON.parse(body) as { result?: { response?: string } | Array<{ text?: string }> }
  const result = json.result
  const text = Array.isArray(result) ? result.map((r) => r.text ?? '').join('') : (result?.response ?? '')
  if (!text.trim()) throw new ProviderError('parse', 'cloudflare', 'cloudflare: yanıt metni boş.')
  return text
}

export interface RoutedResult {
  text: string
  provider: ProviderId
  /** Denenen sağlayıcıların hata özeti (başarıyla sonuçlansa da şeffaflık için) */
  attempts: Array<{ provider: ProviderId; ok: boolean; error?: string }>
}

/** Son başarılı/seçilen sağlayıcı — random modda ardışık tekrarı önler. */
let lastProvider: ProviderId | null = null

export function lastRoutedProvider(): ProviderId | null {
  return lastProvider
}

/**
 * Yönlendirilmiş üretim: mod → ilk sağlayıcı → failover zinciri.
 * `validate` (genelde extractJson) yanıtı doğrular; bozuk JSON da zinciri
 * ilerletir (parse hatası = sağlayıcı hatası).
 */
export async function generateTextRouted(opts: {
  creds: ProviderCredentials
  mode: RoutingMode
  prompt: string
  geminiModel: string
  validate: (text: string) => unknown
  onNotice?: (msg: string | null) => void
}): Promise<RoutedResult> {
  const configured = configuredProviders(opts.creds)
  if (configured.length === 0) {
    throw new ProviderError('config', 'all', "Yapılandırılmış hiçbir sağlayıcı yok — Ayarlar'dan en az bir API anahtarı girin.")
  }
  const first = pickFirstProvider(opts.mode, configured, lastProvider)
  const chain = failoverChain(opts.mode, configured, first)
  if (chain.length === 0) {
    throw new ProviderError('config', 'all', `Seçilen sağlayıcı yapılandırılmamış: ${String(opts.mode)}. Ayarlar'dan anahtar ekleyin veya modu değiştirin.`)
  }
  const attempts: RoutedResult['attempts'] = []
  const errors: string[] = []
  const requestNotices: string[] = []
  const notice = (message: string) => { if (!requestNotices.includes(message)) requestNotices.push(message) }
  for (const provider of chain) {
    // JSON/şema bozulması uygulama çıktısıdır; sağlayıcı bağlantısının
    // düştüğünü göstermez. Aynı sağlayıcıya bir kez daha deneyip sonra failover yap.
    for (let parseTry = 0; parseTry < 2; parseTry++) {
      try {
        const text = await withProviderQueue(provider, async () => {
          const state = runtime(provider)
          const waitMs = state.cooldownUntil - Date.now()
          if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs))
          state.lastRequestAt = Date.now()
          persistRuntime()
          if (provider === 'gemini') {
            const res = await generateTextResilient({
              apiKey: opts.creds.geminiKeys[0] ?? '',
              apiKeys: opts.creds.geminiKeys,
              primaryModel: opts.geminiModel,
              prompt: opts.prompt,
              onNotice: opts.onNotice ? (m) => m && notice(m) : undefined
            })
            return res.text
          }
          if (provider === 'groq') return callGroq(opts.creds, opts.prompt)
          if (provider === 'openrouter') return callOpenRouter(opts.creds, opts.prompt)
          return callCloudflare(opts.creds, opts.prompt)
        })
        try {
          opts.validate(text)
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err)
          if (parseTry === 0) {
            notice(`${provider}: JSON/şema doğrulanamadı; aynı sağlayıcıyla yeniden deneniyor.`)
            continue
          }
          throw new ProviderError('parse', provider, `${provider}: JSON/şema doğrulaması iki denemede de başarısız. ${msg}`)
        }
        lastProvider = provider
        const successState = runtime(provider)
        successState.successes += 1
        successState.cooldownUntil = 0
        persistRuntime()
        attempts.push({ provider, ok: true })
        opts.onNotice?.(`${provider} ile üretildi${requestNotices.length > 0 ? `; atlanan/denenen: ${requestNotices.join(' · ')}` : ''}`)
        return { text, provider, attempts }
      } catch (err) {
        const statusCode = httpStatusOf(err)
        const kind = err instanceof ProviderError ? err.kind
          : statusCode === 429 ? 'rate'
            : statusCode === 401 || statusCode === 403 ? 'auth'
              : statusCode === 404 ? 'config'
                : statusCode && statusCode >= 500 ? 'server'
                  : err instanceof Error && isBusyError(err) ? 'rate' : 'server'
        const msg = err instanceof Error ? err.message : String(err)
        // ProviderError parse istisnası da fiziksel sağlayıcı arızası değildir.
        if (kind === 'parse' && parseTry === 0) {
          notice(`${provider}: boş/bozuk JSON; aynı sağlayıcıyla yeniden deneniyor.`)
          continue
        }
        attempts.push({ provider, ok: false, error: msg })
        const failedState = runtime(provider)
        failedState.failures += 1
        failedState.lastError = `${kind}${statusCode ? ` (${statusCode})` : ''}: ${msg}`
        if (statusCode === 429 || statusCode === 503) {
          const retryAfter = err instanceof ProviderError ? err.retryAfterMs : undefined
          const cooldownMs = providerCooldownMs(statusCode, failedState.failures, retryAfter)
          failedState.cooldownUntil = Date.now() + cooldownMs
          if (parseTry === 0) {
            notice(`${provider}: ${statusCode === 429 ? 'kota sınırı (429)' : 'geçici sunucu hatası (503)'}; ${Math.ceil(cooldownMs / 1000)} sn cooldown sonrası yeniden deneniyor.`)
            continue
          }
        }
        persistRuntime()
        errors.push(`[${provider}/${kind}] ${msg}`)
        if (kind !== 'parse') notice(`${provider}: ${msg} — sıradaki yapılandırılmış sağlayıcı denenecek.`)
        break
      }
    }
  }
  throw new ProviderError('server', 'all', `Tüm sağlayıcılar başarısız:\n${errors.join('\n')}`)
}
