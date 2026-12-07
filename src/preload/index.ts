import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type {
  AppSettings,
  GenerateContentRequest,
  GenerateContentResult,
  ProviderStatusSummary,
  GeneratedAudio,
  RenderProgressEvent,
  SynthPack,
  TemplateId,
  AnyProjectContent,
  RenderSettings,
  SettingsPatch,
  ThemeSettings,
  VoiceSettings,
  VoiceRequest,
  VoiceClipKind,
  KeyTestResult
} from '@shared/types'
import type { KeyPoolSnapshot } from '@shared/apiKeys'
import type { ProviderId } from '@shared/providers'

export interface RenderJobPayload {
  template: TemplateId
  content: AnyProjectContent
  lang?: 'tr' | 'en'
  channel?: string
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  fileName?: string
  outputDir?: string
  /** v1.1.0: Nesne Taşıma Modu kaymaları — render'da birebir uygulanır */
  layout?: Record<string, { x: number; y: number }>
}

export interface SynthPackRequest {
  engine: 'gemini' | 'edge'
  language?: 'tr' | 'en'
  voice: string
  rate: number
  volume: number
  apiKey?: string
  /** v1.0.4: ücretsiz anahtar havuzu (rotasyonlu) */
  apiKeys?: string[]
  model?: string
  /** v1.5.3: ses kilidi — model zinciri yerine YALNIZCA bu model denenir */
  modelLock?: boolean
  /** v1.5.3: önbelleği atla ("↻ Bu klibi yenile" gerçekten yeniden üretir) */
  force?: boolean
  items: Array<{ key: string; kind: VoiceClipKind; text: string }>
  /**
   * v1.0.3: yalnızca bu anahtarları üret (kısmi yenileme — "↻ Bu klibi
   * yenile" ve "Eksikleri Tamamla"). Boş/undefined → tüm liste.
   */
  onlyKeys?: string[]
}

export interface AppInfo {
  version: string
  platform: string
  arch: string
  packaged: boolean
  userData: string
}

export interface BinariesInfo {
  ffmpeg: string
  ffprobe: string
  ffmpegFound: boolean
  ffprobeFound: boolean
}

const api = {
  settings: {
    get: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
    set: (next: AppSettings): Promise<AppSettings> => ipcRenderer.invoke('settings:set', next),
    patch: (patch: SettingsPatch): Promise<AppSettings> => ipcRenderer.invoke('settings:patch', patch),
    testKey: (apiKey?: string): Promise<{ ok: boolean; error?: string; results: KeyTestResult[] }> =>
      ipcRenderer.invoke('settings:testKey', apiKey),
    /** v1.0.4: havuzun güvenli özeti (maske + durum + soğutma) */
    keyPool: (): Promise<KeyPoolSnapshot> => ipcRenderer.invoke('settings:keyPool')
  },
  content: {
    generate: (req: GenerateContentRequest): Promise<GenerateContentResult> =>
      ipcRenderer.invoke('content:generate', req),
    hasKey: (): Promise<boolean> => ipcRenderer.invoke('content:hasKey'),
    providerStatus: (): Promise<ProviderStatusSummary[]> => ipcRenderer.invoke('content:providerStatus'),
    testProvider: (provider: ProviderId): Promise<{ ok: boolean; message: string }> => ipcRenderer.invoke('content:testProvider', provider),
    resetProviderCooldown: (provider: ProviderId): Promise<boolean> => ipcRenderer.invoke('content:resetProviderCooldown', provider),
    onNotice: (cb: (msg: string | null) => void): (() => void) => {
      const listener = (_e: IpcRendererEvent, msg: string | null) => cb(msg)
      ipcRenderer.on('gen:notice', listener)
      return () => ipcRenderer.removeListener('gen:notice', listener)
    }
  },
  tts: {
    generate: (req: VoiceRequest): Promise<GeneratedAudio> => ipcRenderer.invoke('tts:generate', req),
    preview: (req: VoiceRequest): Promise<GeneratedAudio> => ipcRenderer.invoke('tts:preview', req),
    listVoices: (): Promise<Array<{ id: string; label: string }>> => ipcRenderer.invoke('tts:listVoices'),
    /** v1.0.4: "Tüm Anahtarları Test Et" — anahtar başına TTS düzeyinde sonuç */
    testKeys: (rawKeys?: string): Promise<KeyTestResult[]> => ipcRenderer.invoke('tts:testKeys', rawKeys),
    keyPool: (): Promise<KeyPoolSnapshot> => ipcRenderer.invoke('tts:keyPool'),
    openFile: (path: string): Promise<boolean> => ipcRenderer.invoke('tts:openFile', path)
  },
  audio: {
    ensureSfx: (): Promise<{ dir: string; files: string[] }> => ipcRenderer.invoke('audio:ensureSfx'),
    /** v1.0.6: SFX paketi ▶ Dinle önizlemesi — wav baytları */
    previewSfx: (file: string): Promise<Uint8Array> => ipcRenderer.invoke('sfx:preview', file),
    /** v1.0.7: seslendirmeyi DURDUR — kısmi sonuçlar pakette korunur */
    cancelSynth: (): Promise<boolean> => ipcRenderer.invoke('synth:cancel'),
    synthPack: (req: SynthPackRequest): Promise<SynthPack> => ipcRenderer.invoke('audio:synthPack', req),
    importFile: (): Promise<{ ok: boolean; file?: string; durationSeconds?: number }> =>
      ipcRenderer.invoke('audio:import')
  },
  photo: {
    importFile: (): Promise<{ ok: boolean; file?: string }> => ipcRenderer.invoke('photo:import')
  },
  /** v1.0.7: kapak fotoğrafı — temiz açılış karesi, 1080×1920 PNG */
  cover: {
    export: (job: RenderJobPayload): Promise<{ ok: boolean; outputPath?: string; error?: string }> =>
      ipcRenderer.invoke('cover:export', job)
  },
  render: {
    start: (job: RenderJobPayload): Promise<{ ok: boolean; outputPath?: string; error?: string; warnings?: string[] }> =>
      ipcRenderer.invoke('render:start', job),
    cancel: (): Promise<boolean> => ipcRenderer.invoke('render:cancel'),
    pickOutputDir: (): Promise<string | null> => ipcRenderer.invoke('render:pickOutputDir'),
    openFolder: (path: string): Promise<boolean> => ipcRenderer.invoke('render:openFolder', path),
    probe: (): Promise<BinariesInfo> => ipcRenderer.invoke('render:probe'),
    bundleInfo: (): Promise<{ dir: string; exists: boolean }> => ipcRenderer.invoke('render:bundleInfo'),
    isExporting: (): Promise<boolean> => ipcRenderer.invoke('render:exporting'),
    onProgress: (cb: (event: RenderProgressEvent) => void): (() => void) => {
      const listener = (_e: IpcRendererEvent, payload: RenderProgressEvent) => cb(payload)
      ipcRenderer.on('render:progress', listener)
      return () => ipcRenderer.removeListener('render:progress', listener)
    }
  },
  /**
   * v1.0.5: macOS tarzı pencere kontrolleri (trafik ışıkları). Electron'da
   * gerçek IPC; web önizlemede mockStudio `native: false` ile no-op sağlar.
   */
  window: {
    native: true,
    minimize: (): Promise<void> => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: (): Promise<boolean> => ipcRenderer.invoke('window:toggleMaximize'),
    close: (): Promise<void> => ipcRenderer.invoke('window:close'),
    isMaximized: (): Promise<boolean> => ipcRenderer.invoke('window:isMaximized'),
    onMaximizeChange: (cb: (maximized: boolean) => void): (() => void) => {
      const listener = (_e: IpcRendererEvent, maximized: boolean) => cb(maximized)
      ipcRenderer.on('window:maximizedChanged', listener)
      return () => ipcRenderer.removeListener('window:maximizedChanged', listener)
    }
  },
  system: {
    info: (): Promise<AppInfo> => ipcRenderer.invoke('system:appInfo'),
    binaries: (): Promise<BinariesInfo> => ipcRenderer.invoke('system:binaries'),
    openExternal: (url: string): Promise<boolean> => ipcRenderer.invoke('system:openExternal', url)
  }
}

export type StudioApi = typeof api

contextBridge.exposeInMainWorld('studio', api)
