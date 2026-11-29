import { app, ipcMain, shell } from 'electron'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { SettingsStore } from '../store'
import type { GeneratedAudio, VoiceRequest } from '@shared/types'
import {
  edgeTts,
  geminiTts,
  isBusyTtsError,
  isValidAudioClip,
  normalizeToWav,
  probeDurationSeconds,
  sapiTts,
  withTtsRetry
} from './ttsCore'

export { probeDurationSeconds } from './ttsCore'

/** Ses dosyalarının yazıldığı klasör (bundle public dizini). */
let cachedAudioDir: string | null = null

export function getAudioDir(): string {
  if (cachedAudioDir) return cachedAudioDir
  const candidates = [
    join(process.resourcesPath ?? '', 'remotion-bundle', 'public', 'audio'),
    join(app.getAppPath(), 'resources', 'remotion-bundle', 'public', 'audio'),
    join(process.cwd(), 'resources', 'remotion-bundle', 'public', 'audio'),
    join(process.cwd(), 'assets', 'audio')
  ]
  const parent = candidates.find((c) => c && require('node:fs').existsSync(join(c, '..', '..', 'index.html')))
  cachedAudioDir = parent ?? candidates[candidates.length - 1]
  return cachedAudioDir
}

/** Üretilen audio dosyalarını hem bundle public'ine hem assets'e yazar. */
function publicAudioDirs(): string[] {
  const primary = getAudioDir()
  const secondary = join(process.cwd(), 'assets', 'audio')
  return [primary, secondary].filter((v, i, arr) => arr.indexOf(v) === i)
}

export function resetAudioCache(): void {
  cachedAudioDir = null
}

function safeName(fileName: string): string {
  return (fileName || `voice-${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.wav$/i, '')
}

interface SynthesizeOptions extends VoiceRequest {
  /** Denenmesi gereken sıra: verilmezse istenen motor önce denenir */
  fallback?: boolean
}

/** Tek bir metni seslendirir; Gemini başarısızsa edge-tts'e düşer. */
export async function synthesizeVoice(
  opts: SynthesizeOptions,
  settings: ReturnType<SettingsStore['get']>
): Promise<GeneratedAudio> {
  const base = safeName(opts.fileName)
  const tmpDir = tmpdir()
  const errors: string[] = []

  const attemptGemini = async () => {
    // Yoğunluk/ağ hatasında 1.5sn + 3sn backoff ile 2 yeniden deneme
    const wav = await withTtsRetry(
      () =>
        geminiTts({
          engine: 'gemini',
          voice: opts.voice || settings.voice.geminiVoice,
          language: opts.language ?? settings.language ?? 'tr',
          rate: opts.rate,
          volume: opts.volume,
          text: opts.text,
          apiKey: opts.apiKey || settings.apiKey,
          model: opts.model
        }),
      isBusyTtsError
    )
    if (!isValidAudioClip(wav)) throw new Error('Gemini TTS geçerli bir WAV üretmedi (başlık/boyut hatalı).')
    const raw = join(tmpDir, `${base}-${Date.now()}.wav`)
    writeFileSync(raw, wav)
    try {
      const written = await finishAudio(raw, base, 'gemini')
      return { ...written, fallbackUsed: false }
    } finally {
      rmSync(raw, { force: true })
    }
  }

  const attemptEdge = async () => {
    // Edge'e asla Gemini ses adı gitmez; geçerli tr-TR Neural sese eşlenir
    const buf = await withTtsRetry(
      () =>
        edgeTts({
          engine: 'edge',
          voice: opts.engine === 'edge' ? opts.voice || settings.voice.edgeVoice : opts.voice,
          preferredEdgeVoice: settings.voice.edgeVoice,
          language: opts.language ?? settings.language ?? 'tr',
          rate: opts.rate,
          volume: opts.volume,
          text: opts.text
        }),
      isBusyTtsError
    )
    const isWav = buf.length > 4 && buf.toString('ascii', 0, 4) === 'RIFF'
    if (isWav ? !isValidAudioClip(buf) : buf.length < 1024) {
      throw new Error('Ücretsiz seslendirme (edge-tts) geçerli ses verisi döndürmedi.')
    }
    const raw = join(tmpDir, `${base}-${Date.now()}.${isWav ? 'wav' : 'mp3'}`)
    writeFileSync(raw, buf)
    try {
      const written = await finishAudio(raw, base, 'edge')
      return { ...written, fallbackUsed: opts.engine !== 'edge' }
    } finally {
      rmSync(raw, { force: true })
    }
  }

  /**
   * ÜÇÜNCÜ yedek: Windows'un kendi sesi (System.Speech / SAPI). İnternet ve
   * API anahtarı gerektirmez; Gemini ve edge-tts ikisi de düşerse devreye
   * girer, böylece seslendirme Windows'ta asla tamamen sessiz kalmaz.
   */
  const attemptSapi = async () => {
    const raw = join(tmpDir, `${base}-sapi-${Date.now()}.wav`)
    const buf = await sapiTts({
      text: opts.text,
      language: opts.language ?? settings.language ?? 'tr',
      rate: opts.rate,
      volume: opts.volume,
      outFile: raw
    })
    try {
      const written = await finishAudio(raw, base, 'sapi')
      return { ...written, fallbackUsed: true }
    } finally {
      rmSync(raw, { force: true })
      void buf
    }
  }

  const order =
    opts.engine === 'gemini' ? [attemptGemini, attemptEdge, attemptSapi] : [attemptEdge, attemptGemini, attemptSapi]
  for (const attempt of order) {
    try {
      return await attempt()
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err))
    }
  }
  return { ok: false, error: errors.join(' | ') }
}

async function finishAudio(rawPath: string, base: string, engine: 'gemini' | 'edge' | 'sapi'): Promise<GeneratedAudio> {
  const dirs = publicAudioDirs()
  let firstFile: string | null = null
  for (const dir of dirs) {
    mkdirSync(dir, { recursive: true })
    await normalizeToWav(rawPath, join(dir, `${base}.wav`))
    firstFile ??= `audio/${base}.wav`
  }
  // Her klip doğrulanır: >1 KB + geçerli RIFF/WAV başlığı. Bozuksa bu motor
  // başarısız sayılır ve zincir bir sonraki ücretsiz motora geçer.
  const primary = join(dirs[0], `${base}.wav`)
  const written = existsSync(primary) ? readFileSync(primary) : null
  if (!isValidAudioClip(written)) {
    throw new Error(`Ses klibi doğrulanamadı (${written ? `${written.length} B` : 'dosya yok'}): geçersiz WAV başlığı veya boş klip.`)
  }
  const durationSeconds = await probeDurationSeconds(primary)
  if (!(durationSeconds > 0.05)) {
    throw new Error(`Ses klibi doğrulanamadı: süre ölçülemedi (${durationSeconds}s).`)
  }
  return { ok: true, file: firstFile ?? undefined, durationSeconds, engine }
}

export function registerTtsHandlers(store: SettingsStore) {
  ipcMain.handle('tts:generate', async (_e, req: VoiceRequest): Promise<GeneratedAudio> => {
    const settings = store.get()
    return synthesizeVoice({ ...req }, settings)
  })

  ipcMain.handle('tts:listVoices', async () => {
    try {
      interface VoiceRow {
        ShortName: string
        Locale: string
        Gender: string
      }
      const mod = (await import('msedge-tts')) as unknown as {
        MsEdgeTTS: new () => { getVoices: () => Promise<VoiceRow[]> }
      }
      const voices = await new mod.MsEdgeTTS().getVoices()
      return voices
        .filter((v) => v.Locale?.toLowerCase().startsWith('tr'))
        .map((v) => ({ id: v.ShortName, label: `${v.ShortName} — ${v.Gender}` }))
    } catch {
      return []
    }
  })

  ipcMain.handle('tts:preview', async (_e, req: VoiceRequest): Promise<GeneratedAudio> => {
    const settings = store.get()
    const dir = join(app.getPath('userData'), 'preview')
    mkdirSync(dir, { recursive: true })
    const base = `preview-${Date.now()}`
    const tmpDir = tmpdir()
    try {
      if (req.engine === 'gemini') {
        const wav = await geminiTts({
          engine: 'gemini',
          voice: req.voice,
          rate: req.rate,
          volume: req.volume,
          text: req.text,
          apiKey: req.apiKey || settings.apiKey,
          model: req.model
        })
        const raw = join(tmpDir, `${base}.wav`)
        writeFileSync(raw, wav)
        const out = join(dir, `${base}.mp3`)
        await normalizeToWav(raw, out)
        rmSync(raw, { force: true })
        return { ok: true, file: out, durationSeconds: await probeDurationSeconds(out), engine: 'gemini' }
      }
      const buf = await edgeTts({
        engine: 'edge',
        voice: req.voice,
        rate: req.rate,
        volume: req.volume,
        text: req.text
      })
      const raw = join(tmpDir, `${base}.mp3`)
      writeFileSync(raw, buf)
      const out = join(dir, `${base}.mp3`)
      await normalizeToWav(raw, out)
      rmSync(raw, { force: true })
      return { ok: true, file: out, durationSeconds: await probeDurationSeconds(out), engine: 'edge' }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  /** Ses dosyasını işletim sistemi oynatıcısıyla açar */
  ipcMain.handle('tts:openFile', async (_e, filePath: string) => {
    await shell.openPath(filePath)
    return true
  })
}
