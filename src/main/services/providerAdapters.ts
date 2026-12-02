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
import { generateTextResilient, isBusyError } from './gemini'
import { configuredProviders, failoverChain, modelFor, pickFirstProvider } from '@shared/providers'
import type { ProviderCredentials, ProviderId, RoutingMode } from '@shared/providers'

export type ProviderErrorKind = 'rate' | 'auth' | 'server' | 'network' | 'parse' | 'config'

export class ProviderError extends Error {
  kind: ProviderErrorKind
  provider: ProviderId | 'all'
  status?: number
  constructor(kind: ProviderErrorKind, provider: ProviderId | 'all', message: string, status?: number) {
    super(message)
    this.kind = kind
    this.provider = provider
    this.status = status
  }
}

const TIMEOUT_MS = 60_000

function classifyStatus(provider: ProviderId, status: number, body: string): ProviderError {
  if (status === 429) return new ProviderError('rate', provider, `${provider}: istek sınırı (429). ${body.slice(0, 140)}`, status)
  if (status === 401 || status === 403) return new ProviderError('auth', provider, `${provider}: kimlik/kota hatası (${status}).`, status)
  if (status >= 500) return new ProviderError('server', provider, `${provider}: sunucu hatası (${status}).`, status)
  return new ProviderError('config', provider, `${provider}: istek reddedildi (${status}). ${body.slice(0, 140)}`, status)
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
    if (!res.ok) throw classifyStatus(provider, res.status, body)
    return body
  } catch (err) {
    if (err instanceof ProviderError) throw err
    if (err instanceof Error && err.name === 'AbortError') throw new ProviderError('network', provider, `${provider}: zaman aşımı (60s).`)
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
  onNotice?: (msg: string) => void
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
  for (const provider of chain) {
    try {
      let text = ''
      if (provider === 'gemini') {
        const res = await generateTextResilient({
          apiKey: opts.creds.geminiKeys[0] ?? '',
          apiKeys: opts.creds.geminiKeys,
          primaryModel: opts.geminiModel,
          prompt: opts.prompt,
          onNotice: opts.onNotice ? (m) => m && opts.onNotice?.(m) : undefined
        })
        text = res.text
      } else if (provider === 'groq') {
        text = await callGroq(opts.creds, opts.prompt)
      } else if (provider === 'openrouter') {
        text = await callOpenRouter(opts.creds, opts.prompt)
      } else {
        text = await callCloudflare(opts.creds, opts.prompt)
      }
      opts.validate(text) // bozuk JSON → throw → sıradaki sağlayıcı
      lastProvider = provider
      attempts.push({ provider, ok: true })
      return { text, provider, attempts }
    } catch (err) {
      const kind =
        err instanceof ProviderError
          ? err.kind
          : err instanceof Error && isBusyError(err)
            ? 'rate'
            : 'server'
      const msg = err instanceof Error ? err.message : String(err)
      attempts.push({ provider, ok: false, error: msg })
      errors.push(`[${provider}/${kind}] ${msg}`)
      opts.onNotice?.(`Sağlayıcı düştü (${provider}): sıradaki denenecek…`)
    }
  }
  throw new ProviderError('server', 'all', `Tüm sağlayıcılar başarısız:\n${errors.join('\n')}`)
}
