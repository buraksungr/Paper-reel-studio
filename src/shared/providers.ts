/**
 * v1.2.0 — ÇOKLU SAĞLAYICI DESTEĞİ (ücretsiz katmanlar).
 *
 * Gemini, Groq, OpenRouter ve Cloudflare Workers AI metin/JSON üretim
 * sağlayıcılarıdır. Bu modül SAF paylaşılan mantığı tutar (renderer + main +
 * testler): kimlik bilgisi filtreleme, yönlendirme modu, rastgele seçim
 * (ardışık tekrar kaçınmalı) ve failover zinciri. Ağ çağrıları main
 * process'teki providerAdapters servisinde yaşar.
 */

export type ProviderId = 'gemini' | 'groq' | 'openrouter' | 'cloudflare'

/** Yönlendirme modu: rastgele / otomatik yedekli / doğrudan belirli sağlayıcı */
export type RoutingMode = 'random' | 'fallback' | ProviderId

export const PROVIDER_IDS: ProviderId[] = ['gemini', 'groq', 'openrouter', 'cloudflare']

export const PROVIDER_LABELS: Record<ProviderId, { tr: string; en: string }> = {
  gemini: { tr: 'Google Gemini', en: 'Google Gemini' },
  groq: { tr: 'Groq', en: 'Groq' },
  openrouter: { tr: 'OpenRouter', en: 'OpenRouter' },
  cloudflare: { tr: 'Cloudflare Workers AI', en: 'Cloudflare Workers AI' }
}

/** Sağlayıcı başına varsayılan ÜCREZİZ model (UI'dan ezilebilir). */
export const DEFAULT_MODELS: Record<ProviderId, string> = {
  gemini: '', // gemini modeli settings.geminiModel / ücretsiz flash zincirinden gelir
  groq: 'llama-3.3-70b-versatile',
  openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
  cloudflare: '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
}

export interface ProviderCredentials {
  /** Gemini anahtar havuzu (satır/virgül ayrılmış ham liste çözülmüş hali) */
  geminiKeys: string[]
  groqKey: string
  openrouterKey: string
  cloudflareKey: string
  cloudflareAccountId: string
  /** Sağlayıcı başına model ezmesi (boş = varsayılan) */
  models: Partial<Record<ProviderId, string>>
}

export function emptyCredentials(): ProviderCredentials {
  return { geminiKeys: [], groqKey: '', openrouterKey: '', cloudflareKey: '', cloudflareAccountId: '', models: {} }
}

/**
 * Kimlik bilgisi DOLU sağlayıcılar — yönlendirme YALNIZCA bu kümeden seçer.
 * Cloudflare için anahtar + Account ID ikisi zorunludur.
 */
export function configuredProviders(c: ProviderCredentials): ProviderId[] {
  const out: ProviderId[] = []
  if ((c.geminiKeys ?? []).some((k) => k.trim().length > 0)) out.push('gemini')
  if ((c.groqKey ?? '').trim()) out.push('groq')
  if ((c.openrouterKey ?? '').trim()) out.push('openrouter')
  if ((c.cloudflareKey ?? '').trim() && (c.cloudflareAccountId ?? '').trim()) out.push('cloudflare')
  return out
}

/** Belirli bir mod için deneme sırası zinciri. */
export function failoverChain(mode: RoutingMode, configured: ProviderId[], first: ProviderId | null): ProviderId[] {
  if (configured.length === 0) return []
  if (mode === 'fallback') return [...configured]
  if (mode === 'random') {
    const rest = configured.filter((p) => p !== first)
    return first && configured.includes(first) ? [first, ...rest] : [...configured]
  }
  // belirli sağlayıcı: yalnızca o (yapılandırılmamışsa zincir boş → temiz hata)
  return configured.includes(mode) ? [mode] : []
}

/**
 * Rastgele modda ilk sağlayıcı: yapılandırılmışlar arasından eşit olasılıkla,
 * ancak ≥2 sağlayıcı varken ART ARDA AYNI sağlayıcıyı seçmez (soru üslubu
 * çeşitliliği için). `rand` enjekte edilebilir (testler deterministik kalır).
 */
export function pickFirstProvider(
  mode: RoutingMode,
  configured: ProviderId[],
  last: ProviderId | null,
  rand: () => number = Math.random
): ProviderId | null {
  if (configured.length === 0) return null
  if (mode === 'fallback') return configured[0]
  if (mode !== 'random') return configured.includes(mode) ? mode : null
  const pool = configured.length > 1 && last && configured.includes(last) ? configured.filter((p) => p !== last) : configured
  const idx = Math.min(pool.length - 1, Math.floor(rand() * pool.length))
  return pool[idx]
}

/** Sağlayıcı için etkin model (ezme > varsayılan). */
export function modelFor(c: ProviderCredentials, p: ProviderId): string {
  const override = (c.models?.[p] ?? '').trim()
  return override || DEFAULT_MODELS[p]
}
