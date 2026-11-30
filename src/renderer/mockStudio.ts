import type { StudioApi } from '../preload'
import type { AppSettings, RenderProgressEvent, SettingsPatch } from '@shared/types'
import {
  DEFAULT_SETTINGS,
  SAMPLE_ARROWWORD,
  SAMPLE_CLUE,
  SAMPLE_CROSSWORD,
  SAMPLE_DUEL,
  SAMPLE_ORDER,
  SAMPLE_PASSAPAROLA,
  SAMPLE_QUIZ,
  SAMPLE_SHELL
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
      testKey: async (key) =>
        key && key.length > 10 ? { ok: true } : { ok: false, error: 'Web önizlemede anahtar doğrulanamaz.' }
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
      openFile: async () => false
    },
    audio: {
      ensureSfx: async () => ({ dir: 'mock', files: [] }),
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
