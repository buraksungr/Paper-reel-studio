import type { StudioApi } from '../preload'
import type { AppSettings, KeyTestResult, RenderProgressEvent, SettingsPatch } from '@shared/types'
import { maskApiKey, parseApiKeys, type KeyPoolSnapshot } from '@shared/apiKeys'
import {
  DEFAULT_SETTINGS,
  SAMPLE_ARROWWORD,
  SAMPLE_CLUE,
  SAMPLE_CROSSWORD,
  SAMPLE_DUEL,
  SAMPLE_ORDER,
  SAMPLE_PASSAPAROLA,
  SAMPLE_PROVERB,
  SAMPLE_MYTH,
  SAMPLE_ODD,
  SAMPLE_MATH,
  SAMPLE_ANAGRAM,
  SAMPLE_MATCH,
  SAMPLE_FLAG,
  SAMPLE_QUIZ,
  SAMPLE_SHELL,
  /* v1.6.0 — altı yeni şablon */
  SAMPLE_SEQUENCE,
  SAMPLE_RANK,
  SAMPLE_WORDLE,
  SAMPLE_SUDOKU,
  SAMPLE_MAP,
  SAMPLE_FALSE_ONE
} from '@shared/demo'

/**
 * Tarayıcı önizlemesi (npm run dev:web) için Electron köprüsünün taklidi.
 * Gerçek uygulamada preload bunu sağlamaz; bu dosya yalnızca web'de çalışır.
 */
export function installMockStudio(): void {
  let settings: AppSettings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS)) as AppSettings
  let progressCb: ((ev: RenderProgressEvent) => void) | null = null
  let simTimer: ReturnType<typeof setInterval> | null = null

  const api: StudioApi = {
    settings: {
      get: async () => settings,
      set: async (next) => {
        settings = next
        return settings
      },
      patch: async (patch: SettingsPatch) => {
        settings = {
          ...settings,
          ...patch,
          theme: { ...settings.theme, ...(patch.theme ?? {}) },
          voice: { ...settings.voice, ...(patch.voice ?? {}) },
          render: { ...settings.render, ...(patch.render ?? {}) }
        }
        return settings
      },
      testKey: async (key) => {
        // Web önizleme: gerçek çağrı yok — her satırı "şekil kontrolü" ile raporla
        const keys = parseApiKeys(key ?? settings.apiKey)
        const results: KeyTestResult[] = keys.map((k, i) => ({
          index: i,
          masked: maskApiKey(k),
          ok: k.length > 10,
          httpStatus: k.length > 10 ? 200 : 0,
          model: '',
          reason: k.length > 10 ? ('unknown' as const) : ('auth' as const),
          label: k.length > 10 ? '✓ Aktif (önizleme)' : '✕ Biçim hatalı',
          message: 'Web önizlemede gerçek doğrulama yapılmaz.'
        }))
        const active = results.filter((r) => r.ok).length
        return {
          ok: active > 0,
          error: active === 0 ? 'Web önizlemede anahtar doğrulanamaz.' : undefined,
          results
        }
      },
      keyPool: async (): Promise<KeyPoolSnapshot> => mockKeyPoolSnapshot(settings.apiKey)
    },
    content: {
      generate: async (req) => {
        await new Promise((r) => setTimeout(r, 700))
        if (!settings.apiKey) {
          return {
            ok: false,
            error:
              'Web önizlemesinde Gemini çağrısı yapılamaz. Gerçek uygulamada API anahtarı ile içerik üretilir; şimdilik örnek içerik yüklendi.'
          }
        }
        const title = req.topic.toUpperCase()
        switch (req.template) {
          case 'crossword':
            return { ok: true, content: { ...SAMPLE_CROSSWORD, title } }
          case 'duel':
            return { ok: true, content: { ...SAMPLE_DUEL, title } }
          case 'order':
            return { ok: true, content: { ...SAMPLE_ORDER, title } }
          case 'shell':
            return { ok: true, content: { ...SAMPLE_SHELL, title } }
          case 'clue':
            return { ok: true, content: { ...SAMPLE_CLUE, title } }
          case 'arrowword':
            return { ok: true, content: { ...SAMPLE_ARROWWORD, title } }
          case 'passaparola':
            return { ok: true, content: { ...SAMPLE_PASSAPAROLA, title } }
          /* v1.5.0: yedi yeni şablon */
          case 'proverb':
            return { ok: true, content: { ...SAMPLE_PROVERB, title } }
          case 'myth':
            return { ok: true, content: { ...SAMPLE_MYTH, title } }
          case 'odd':
            return { ok: true, content: { ...SAMPLE_ODD, title } }
          case 'math':
            return { ok: true, content: { ...SAMPLE_MATH, title } }
          case 'anagram':
            return { ok: true, content: { ...SAMPLE_ANAGRAM, title } }
          case 'match':
            return { ok: true, content: { ...SAMPLE_MATCH, title } }
          case 'flag':
            return { ok: true, content: { ...SAMPLE_FLAG, title } }
          /* v1.6.0: altı yeni şablon da YERELDİR — web önizlemede örnek içerik
             döner (gerçek uygulamada store.generateLocal hiç API'ye çıkmaz). */
          case 'sequence':
            return { ok: true, content: { ...SAMPLE_SEQUENCE, title } }
          case 'rank':
            return { ok: true, content: { ...SAMPLE_RANK, title } }
          case 'wordle':
            return { ok: true, content: { ...SAMPLE_WORDLE, title } }
          case 'sudoku':
            return { ok: true, content: { ...SAMPLE_SUDOKU, title } }
          case 'map':
            return { ok: true, content: { ...SAMPLE_MAP, title } }
          case 'falseone':
            return { ok: true, content: { ...SAMPLE_FALSE_ONE, title } }
          default:
            return { ok: true, content: { ...SAMPLE_QUIZ, title } }
        }
      },
      hasKey: async () => Boolean(settings.apiKey),
      onNotice: () => () => undefined
    },
    tts: {
      generate: async () => ({ ok: false, error: 'Web önizlemede TTS yok.' }),
      preview: async () => ({ ok: false, error: 'Web önizlemede TTS yok.' }),
      listVoices: async () => [],
      testKeys: async (rawKeys) => {
        const keys = parseApiKeys(rawKeys ?? settings.apiKey)
        return keys.map((k, i) => ({
          index: i,
          masked: maskApiKey(k),
          ok: k.length > 10,
          httpStatus: k.length > 10 ? 200 : 400,
          model: 'gemini-3.8-flash-tts',
          reason: (k.length > 10 ? 'unknown' : 'auth') as KeyTestResult['reason'],
          label: k.length > 10 ? '✓ Aktif (önizleme)' : '✕ HTTP 400 Geçersiz anahtar',
          message: 'Web önizlemede gerçek TTS isteği yapılmaz.'
        }))
      },
      keyPool: async (): Promise<KeyPoolSnapshot> => mockKeyPoolSnapshot(settings.apiKey),
      openFile: async () => false
    },
    cover: {
      export: async () => ({ ok: false, error: 'Web önizlemede kapak fotoğrafı dışa aktarılamaz (Electron gerekir).' })
    },
    audio: {
      ensureSfx: async () => ({ dir: 'mock', files: [] }),
      cancelSynth: async () => false,
      previewSfx: async (file: string) => {
        // Web önizlemede bundle public/sfx altından fetch dene; olmazsa sessiz kal
        try {
          const r = await fetch(`sfx/${encodeURIComponent(file)}`)
          if (!r.ok) return new Uint8Array()
          return new Uint8Array(await r.arrayBuffer())
        } catch {
          return new Uint8Array()
        }
      },
      synthPack: async (req) => {
        await new Promise((r) => setTimeout(r, 900))
        return {
          ok: false,
          files: req.items.map((i) => ({
            key: i.key,
            kind: i.kind,
            file: '',
            durationSeconds: 0,
            status: 'failed' as const,
            error: 'Web önizlemesinde seslendirme üretilmez.'
          })),
          warnings: ['Web önizlemesinde seslendirme üretilmez (Electron uygulamasında çalışır).'],
          missing: req.items.map((i) => i.key)
        }
      },
      importFile: async () => ({ ok: false })
    },
    photo: {
      importFile: async () => ({ ok: false })
    },
    render: {
      start: async () => {
        if (simTimer) clearInterval(simTimer)
        let pct = 0
        simTimer = setInterval(() => {
          pct = Math.min(100, pct + 4 + Math.random() * 7)
          progressCb?.({
            phase: pct >= 100 ? 'done' : 'rendering',
            percent: Math.round(pct),
            message:
              pct >= 100
                ? 'Hazır! (web önizleme simülasyonu)'
                : `Kareler render ediliyor… (simülasyon %${Math.round(pct)})`,
            outputPath: pct >= 100 ? '/mock/video.mp4' : undefined
          })
          if (pct >= 100 && simTimer) clearInterval(simTimer)
        }, 260)
        return { ok: true, outputPath: '/mock/video.mp4' }
      },
      cancel: async () => {
        if (simTimer) clearInterval(simTimer)
        return true
      },
      pickOutputDir: async () => '/mock/exports',
      openFolder: async () => true,
      probe: async () => ({
        ffmpeg: 'mock',
        ffprobe: 'mock',
        ffmpegFound: true,
        ffprobeFound: true
      }),
      bundleInfo: async () => ({ dir: 'mock', exists: true }),
      isExporting: async () => Boolean(simTimer),
      onProgress: (cb) => {
        progressCb = cb
        return () => {
          progressCb = null
        }
      }
    },
    // v1.0.5: web önizlemede pencere kontrolü YOK — trafik ışıkları gizlenir,
    // çağrılar hatasız no-op (tarayıcı penceresi küçültülemez/kapatılamaz).
    window: {
      native: false,
      minimize: async () => undefined,
      toggleMaximize: async () => false,
      close: async () => undefined,
      isMaximized: async () => false,
      onMaximizeChange: () => () => undefined
    },
    system: {
      info: async () => ({
        version: '0.1.0-web',
        platform: 'web',
        arch: 'x64',
        packaged: false,
        userData: 'mock'
      }),
      binaries: async () => ({ ffmpeg: 'mock', ffprobe: 'mock', ffmpegFound: true, ffprobeFound: true }),
      openExternal: async (url) => {
        window.open(url, '_blank')
        return true
      }
    }
  }

  window.studio = api
}

/** Önizleme için maske + durum özeti (gerçek havuz main process'te). */
function mockKeyPoolSnapshot(raw: string): KeyPoolSnapshot {
  const keys = parseApiKeys(raw)
  return {
    total: keys.length,
    active: keys.length,
    cooling: 0,
    entries: keys.map((k, i) => ({
      index: i,
      masked: maskApiKey(k),
      status: 'idle' as const,
      reasonLabel: '',
      cooldownSeconds: 0,
      uses: 0,
      okCount: 0,
      shapeOk: /^AIza[0-9A-Za-z_-]{20,}$/.test(k)
    }))
  }
}
