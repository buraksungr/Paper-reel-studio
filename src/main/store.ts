import { app, safeStorage } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { AppSettings, SettingsPatch } from '@shared/types'
import { DEFAULT_SETTINGS } from '@shared/demo'

interface PersistedSettings extends AppSettings {
  /** Şifrelenmiş API anahtarı (safeStorage) */
  apiKeyEnc?: string
}

/**
 * Basit, dosya tabanlı ayar deposu (userData/settings.json).
 * API anahtarı OS keychain'i (safeStorage) ile şifrelenir; o yoksa
 * düz metin olarak saklanır ve UI'da uyarı gösterilir.
 */
export function createSettingsStore() {
  const dir = app.getPath('userData')
  const file = join(dir, 'settings.json')
  let cache: PersistedSettings | null = null

  const read = (): PersistedSettings => {
    if (cache) return cache
    let raw: PersistedSettings | null = null
    try {
      if (existsSync(file)) raw = JSON.parse(readFileSync(file, 'utf-8')) as PersistedSettings
    } catch {
      raw = null
    }
    const merged: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...(raw ?? {}),
      theme: { ...DEFAULT_SETTINGS.theme, ...(raw?.theme ?? {}) },
      render: { ...DEFAULT_SETTINGS.render, ...(raw?.render ?? {}) },
      voice: { ...DEFAULT_SETTINGS.voice, ...(raw?.voice ?? {}) }
    }
    const persisted = merged as PersistedSettings
    if (raw?.apiKeyEnc) {
      try {
        persisted.apiKey = safeStorage.isEncryptionAvailable()
          ? safeStorage.decryptString(Buffer.from(raw.apiKeyEnc, 'base64'))
          : raw.apiKey ?? ''
      } catch {
        persisted.apiKey = ''
      }
    }
    cache = persisted
    return persisted
  }

  const write = (next: AppSettings) => {
    const toWrite: PersistedSettings = { ...next, apiKey: '' }
    if (next.apiKey) {
      if (safeStorage.isEncryptionAvailable()) {
        toWrite.apiKeyEnc = safeStorage.encryptString(next.apiKey).toString('base64')
      } else {
        toWrite.apiKey = next.apiKey
      }
    } else {
      delete toWrite.apiKeyEnc
    }
    mkdirSync(dir, { recursive: true })
    writeFileSync(file, JSON.stringify(toWrite, null, 2), 'utf-8')
    cache = { ...toWrite, apiKey: next.apiKey }
  }

  return {
    get: read,
    set: write,
    patch: (patch: SettingsPatch) => {
      const current = read()
      const next: AppSettings = {
        ...current,
        ...patch,
        theme: { ...current.theme, ...(patch.theme ?? {}) },
        render: { ...current.render, ...(patch.render ?? {}) },
        voice: { ...current.voice, ...(patch.voice ?? {}) }
      }
      write(next)
      return next
    },
    path: file
  }
}

export type SettingsStore = ReturnType<typeof createSettingsStore>
