import { dirname } from 'node:path'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { ProviderId } from '@shared/providers'

export interface PersistedProviderRuntime {
  provider: ProviderId
  lastRequestAt: number | null
  lastError: string
  cooldownUntil: number
  successes: number
  failures: number
  dayKey: string
}

export const RUNTIME_PROVIDER_IDS: ProviderId[] = ['gemini', 'groq', 'openrouter', 'cloudflare']

/** Calendar date in the machine's local timezone, intentionally not UTC. */
export function providerLocalDayKey(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function emptyProviderRuntime(date = new Date()): PersistedProviderRuntime[] {
  const dayKey = providerLocalDayKey(date)
  return RUNTIME_PROVIDER_IDS.map((provider) => ({
    provider, lastRequestAt: null, lastError: '', cooldownUntil: 0, successes: 0, failures: 0, dayKey
  }))
}

export function normalizeProviderRuntime(raw: unknown, date = new Date()): PersistedProviderRuntime[] {
  const today = providerLocalDayKey(date)
  const source = Array.isArray(raw) ? raw : []
  const byProvider = new Map<string, Record<string, unknown>>()
  for (const entry of source) {
    if (!entry || typeof entry !== 'object') continue
    const row = entry as Record<string, unknown>
    if (RUNTIME_PROVIDER_IDS.includes(row.provider as ProviderId)) byProvider.set(String(row.provider), row)
  }
  return RUNTIME_PROVIDER_IDS.map((provider) => {
    const row = byProvider.get(provider) ?? {}
    const sameDay = row.dayKey === today
    return {
      provider,
      lastRequestAt: Number.isFinite(Number(row.lastRequestAt)) && row.lastRequestAt !== null ? Number(row.lastRequestAt) : null,
      lastError: typeof row.lastError === 'string' ? row.lastError : '',
      cooldownUntil: Number.isFinite(Number(row.cooldownUntil)) ? Math.max(0, Number(row.cooldownUntil)) : 0,
      successes: sameDay ? Math.max(0, Math.floor(Number(row.successes) || 0)) : 0,
      failures: sameDay ? Math.max(0, Math.floor(Number(row.failures) || 0)) : 0,
      dayKey: today
    }
  })
}

export function loadProviderRuntime(filePath: string, date = new Date()): PersistedProviderRuntime[] {
  try {
    if (!existsSync(filePath)) return emptyProviderRuntime(date)
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as unknown
    return normalizeProviderRuntime(parsed, date)
  } catch {
    return emptyProviderRuntime(date)
  }
}

/** Atomic rename keeps the previous status file if the process exits mid-write. */
export function saveProviderRuntime(filePath: string, rows: PersistedProviderRuntime[]): void {
  mkdirSync(dirname(filePath), { recursive: true })
  const tmp = `${filePath}.tmp`
  writeFileSync(tmp, JSON.stringify(rows), 'utf8')
  renameSync(tmp, filePath)
}
