import type { ProviderId } from '@shared/providers'

export type ProviderErrorKind = 'rate' | 'auth' | 'server' | 'network' | 'timeout' | 'parse' | 'model' | 'config'

export class ProviderError extends Error {
  kind: ProviderErrorKind
  provider: ProviderId | 'all'
  status?: number
  retryAfterMs?: number
  constructor(kind: ProviderErrorKind, provider: ProviderId | 'all', message: string, status?: number, retryAfterMs?: number) {
    super(message)
    this.name = 'ProviderError'
    this.kind = kind
    this.provider = provider
    this.status = status
    this.retryAfterMs = retryAfterMs
  }
}

export function retryAfterMsFrom(value: string | null, nowMs = Date.now()): number | undefined {
  if (!value) return undefined
  const seconds = Number(value)
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000)
  const date = Date.parse(value)
  return Number.isFinite(date) ? Math.max(0, date - nowMs) : undefined
}

export function providerCooldownMs(status: number, failures: number, retryAfterMs: number | undefined, random: () => number = Math.random): number {
  const base = status === 429 ? 40_000 : status === 503 ? 15_000 : 0
  if (!base) return 0
  const exponential = Math.min(60_000, base * Math.pow(2, Math.max(0, failures - 1)))
  const retry = retryAfterMs ?? exponential
  const jitter = Math.floor(random() * Math.min(2_000, retry * 0.1))
  return retry + jitter
}

export function classifyProviderHttp(provider: ProviderId, status: number, body = '', retryAfterMs?: number): ProviderError {
  if (status === 429) return new ProviderError('rate', provider, `${provider}: kota/istek sınırı (429). ${body.slice(0, 140)}`, status, retryAfterMs)
  if (status === 401 || status === 403) return new ProviderError('auth', provider, `${provider}: API anahtarı/yetki sorunu (${status}).`, status)
  if (status === 404) return new ProviderError('model', provider, `${provider}: model/endpoint bulunamadı (404). ${body.slice(0, 140)}`, status)
  if (status >= 500) return new ProviderError('server', provider, `${provider}: sunucu hatası (${status}). ${body.slice(0, 140)}`, status, retryAfterMs)
  return new ProviderError('config', provider, `${provider}: istek reddedildi (${status}). ${body.slice(0, 140)}`, status)
}
