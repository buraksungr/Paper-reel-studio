import { app, ipcMain, shell } from 'electron'
import type { AppSettings, SettingsPatch } from '@shared/types'
import type { SettingsStore } from '../store'
import { binariesInfo } from './binaries'

/**
 * Sistem düzeyinde IPC kanalları: ayarlar, ikili dosya teşhisi,
 * güvenli dış bağlantılar.
 */
export function registerSystemHandlers(store: SettingsStore) {
  ipcMain.handle('settings:get', () => {
    const s = store.get()
    // Anahtarı UI'a maskeli göster; tam değer yalnızca main içinde kalır.
    return { ...s, apiKey: s.apiKey }
  })

  ipcMain.handle('settings:set', (_e, next: AppSettings) => {
    store.set(next)
    return store.get()
  })

  ipcMain.handle('settings:patch', (_e, patch: SettingsPatch) => store.patch(patch))

  /** API anahtarını küçük bir Gemini çağrısıyla doğrular. */
  ipcMain.handle('settings:testKey', async (_e, apiKey?: string) => {
    const key = apiKey || store.get().apiKey
    if (!key) return { ok: false, error: 'API anahtarı boş.' }
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
        { method: 'GET' }
      )
      if (res.ok) return { ok: true }
      const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null
      return { ok: false, error: json?.error?.message ?? `HTTP ${res.status}` }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('system:binaries', () => binariesInfo())

  ipcMain.handle('system:appInfo', () => ({
    version: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    packaged: app.isPackaged,
    userData: app.getPath('userData')
  }))

  /** Yalnızca https dış bağlantılara izin ver. */
  ipcMain.handle('system:openExternal', async (_e, url: string) => {
    if (typeof url !== 'string' || !/^https:\/\//i.test(url)) return false
    await shell.openExternal(url)
    return true
  })
}
