import { app, ipcMain, shell } from 'electron'
import type { AppSettings, KeyTestResult, SettingsPatch } from '@shared/types'
import type { SettingsStore } from '../store'
import { binariesInfo } from './binaries'
import { classifyGeminiError, maskApiKey, parseApiKeys, reasonLabel } from '@shared/apiKeys'
import { poolSnapshot, reportPoolKey, resetKeyPool, syncPoolFromSettings } from './keyPool'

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
    // Anahtar listesi değiştiyse havuzu tazele (soğutma durumları korunur)
    syncPoolFromSettings(store.get())
    return store.get()
  })

  ipcMain.handle('settings:patch', (_e, patch: SettingsPatch) => {
    const next = store.patch(patch)
    syncPoolFromSettings(next)
    return next
  })

  /**
   * v1.0.4: havuzun GÜVENLİ özeti — maske + durum + soğutma. Gerçek anahtar
   * değerleri main process'ten çıkmaz.
   */
  ipcMain.handle('settings:keyPool', () => {
    syncPoolFromSettings(store.get())
    return poolSnapshot()
  })

  /**
   * API anahtar(lar)ını küçük bir Gemini çağrısıyla doğrular.
   * v1.0.4: alan ÇOK SATIRLI olabilir — "Tüm Anahtarları Test Et" her satırı
   * ayrı ayrı dener ve anahtar başına durum döndürür (`results`). Tek
   * anahtarlı eski kullanım %100 geriye dönük uyumludur (`ok`/`error`).
   */
  ipcMain.handle('settings:testKey', async (_e, apiKey?: string): Promise<KeyTestOutcome> => {
    const keys = parseApiKeys(apiKey || store.get().apiKey)
    if (keys.length === 0) return { ok: false, error: 'API anahtarı boş.', results: [] }
    const results: KeyTestResult[] = []
    for (let i = 0; i < keys.length; i++) {
      const outcome = await probeSingleKey(keys[i])
      reportPoolKey(i, {
        ok: outcome.ok,
        httpStatus: outcome.httpStatus,
        reason: outcome.reason,
        message: outcome.message
      })
      results.push({
        index: i,
        masked: maskApiKey(keys[i]),
        ok: outcome.ok,
        httpStatus: outcome.httpStatus,
        model: '',
        reason: outcome.reason,
        label: outcome.ok
          ? '✓ Aktif'
          : outcome.reason === 'quota-rpm' || outcome.reason === 'quota-rpd'
            ? `⚠ ${outcome.httpStatus || 429} ${reasonLabel(outcome.reason)}`
            : `✕ ${outcome.httpStatus ? `HTTP ${outcome.httpStatus} ` : ''}${reasonLabel(outcome.reason)}`,
        message: outcome.message
      })
    }
    const active = results.filter((r) => r.ok).length
    if (active === 0) {
      const first = results[0]
      return {
        ok: false,
        error: first.message || `HTTP ${first.httpStatus || '?'}`,
        results
      }
    }
    return {
      ok: true,
      error:
        results.length > active
          ? `${active}/${results.length} anahtar aktif; ${results.length - active} anahtar kullanılamıyor (aşağıdaki listeye bakın).`
          : undefined,
      results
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

/** settings:testKey dönüş tipi (tek anahtar için geriye dönük uyumlu). */
export interface KeyTestOutcome {
  ok: boolean
  error?: string
  results: KeyTestResult[]
}

/** TEK anahtarı ücretsiz /models uç noktasıyla doğrular (para harcamaz). */
async function probeSingleKey(key: string): Promise<{
  ok: boolean
  httpStatus: number
  reason: ReturnType<typeof classifyGeminiError>
  message: string
}> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key=${encodeURIComponent(key)}`,
      { method: 'GET' }
    )
    if (res.ok) return { ok: true, httpStatus: 200, reason: 'unknown', message: 'Anahtar geçerli.' }
    const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null
    const message = json?.error?.message ?? `HTTP ${res.status}`
    return { ok: false, httpStatus: res.status, reason: classifyGeminiError(res.status, message), message }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return { ok: false, httpStatus: 0, reason: classifyGeminiError(0, message), message }
  }
}

/** Test sonrası havuz durumlarını temizler (anahtarlar aynı kalır). */
export function clearKeyPoolState() {
  resetKeyPool()
}
