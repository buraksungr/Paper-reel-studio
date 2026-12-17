import { app, ipcMain, shell } from 'electron'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { SettingsStore } from '../store'
import type { GeneratedAudio, KeyTestResult, VoiceRequest } from '@shared/types'
import {
  MIN_CLIP_SECONDS,
  GeminiTtsError,
  edgeTts,
  edgeVoiceFor,
  geminiTts,
  isBusyTtsError,
  isSilentWav,
  isValidAudioClip,
  normalizeToWav,
  probeGeminiKey,
  probeDurationSeconds,
  withTtsRetry,
  type KeyPoolPort
} from './ttsCore'
import { acquirePoolKey, peekPoolKey, poolSnapshot, reportPoolKey, syncPoolFromSettings } from './keyPool'
import {
  classifyGeminiError,
  describeKeyAttempt,
  maskApiKey,
  parseApiKeys,
  reasonLabel,
  type GeminiErrorReason,
  type KeyPoolSnapshot
} from '@shared/apiKeys'
import { GEMINI_TTS_MODELS } from '@shared/demo'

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
  const parent = candidates.find((c) => c && existsSync(join(c, '..', '..', 'index.html')))
  cachedAudioDir = parent ?? candidates[candidates.length - 1]
  return cachedAudioDir
}

/** Üretilen audio dosyalarını hem bundle public'ine hem assets'e yazar. */
export function publicAudioDirs(): string[] {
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
  /** @deprecated v1.0.1: motorlar arası otomatik yedek KALDIRILDI. */
  fallback?: boolean
  /** v1.0.7: iptal sinyali — Gemini fetch uçuş halindeyken durdurulabilir */
  signal?: AbortSignal
}

/**
 * Tek bir metni seslendirir.
 *
 * v1.0.1: OTOMATİK YEDEK YOKTUR. Kullanıcı hangi motoru seçtiyse yalnızca o
 * motor kullanılır:
 *  - `gemini` → ücretsiz Gemini TTS model zinciri (kısa bekleme + retry +
 *    bir alt model). Hepsi başarısızsa net hata mesajı döner, Edge'e düşülmez.
 *  - `edge`   → yalnızca elle seçildiğinde çalışır (ücretsiz Microsoft Neural).
 */
export async function synthesizeVoice(
  opts: SynthesizeOptions,
  settings: ReturnType<SettingsStore['get']>
): Promise<GeneratedAudio> {
  const base = safeName(opts.fileName)
  const tmpDir = tmpdir()
  const errors: string[] = []
  // Absence is never forwarded as an ambiguous TTS language. Explicit project
  // EN remains EN; all omitted/invalid preferences resolve to Turkish.
  const language: 'tr' | 'en' = opts.language ?? (settings.language === 'en' ? 'en' : 'tr')

  const attemptGemini = async () => {
    // v1.0.4: ÇOKLU ÜCRETSİZ ANAHTAR HAVUZU — rotasyon/soğutma geminiTts içinde.
    // Bu yüzden dışarıda ayrıca withTtsRetry sarmalanmaz (aynı hataları iki kez
    // beklemek yerine havuz sıradaki anahtara ANINDA geçer).
    const keys = parseApiKeys([opts.apiKey, settings.apiKey].filter(Boolean).join('\n'))
    const port: KeyPoolPort = sharedKeyPoolPort(keys.join('\n'))
    const wav = await geminiTts(
      {
        engine: 'gemini',
        voice: opts.voice || settings.voice.geminiVoice,
        language,
        rate: opts.rate,
        volume: opts.volume,
        text: opts.text,
        apiKeys: keys,
        model: opts.model,
        // v1.5.3 ses kilidi: kilitli modelde zincir çalışmaz
        modelLock: opts.modelLock,
        signal: opts.signal
      },
      port
    )
    if (!isValidAudioClip(wav)) throw new Error('Gemini TTS geçerli bir WAV üretmedi (başlık/boyut hatalı).')
    const raw = join(tmpDir, `${base}-${Date.now()}.wav`)
    writeFileSync(raw, wav)
    try {
      const written = await finishAudio(raw, base, 'gemini')
      return {
        ...written,
        fallbackUsed: false,
        // Hangi anahtar/model kullanıldı (başarı özeti için)
        keyIndex: lastOkKeyIndex(),
        model: lastOkModel(),
        keyCount: keys.length
      }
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
          language,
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

  // Motor izolasyonu: gemini → yalnızca Gemini zinciri, edge → yalnızca Edge.
  const attempt = opts.engine === 'edge' ? attemptEdge : attemptGemini
  try {
    return await attempt()
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err))
    // v1.0.4: gerçek hata kodu/model/anahtar bilgisi arayüze taşınır
    if (err instanceof GeminiTtsError) {
      const uniq = Array.from(new Set((err.attempts.length ? err.attempts : [err]).map((a) => describeKeyAttempt(a))))
      return {
        ok: false,
        // Deneme listesi boşsa (örn. hiç anahtar yok) ham mesaj daha anlaşılır
        error: uniq.length > 0 && !(err.attempts.length === 0) ? uniq.slice(-4).join(' | ') : err.message,
        errorDetail: err.detail,
        httpStatus: err.httpStatus || undefined,
        model: err.model,
        keyIndex: err.keyIndex,
        reason: err.reason,
        attempts: uniq
      }
    }
    const message = err instanceof Error ? err.message : String(err)
    return {
      ok: false,
      error: opts.engine === 'edge' ? `Edge TTS başarısız oldu (elle seçildi): ${message}` : message,
      errorDetail: message.split('\n')[0],
      reason: classifyReasonFromText(message)
    }
  }
  return {
    ok: false,
    error:
      opts.engine === 'edge'
        ? `Edge TTS başarısız oldu (elle seçildi): ${errors.join(' | ')}`
        : errors.join(' | '),
    errorDetail: errors[0]?.split('\n')[0],
    reason: classifyReasonFromText(errors.join(' '))
  }
}

/** Serbest hata metninden neden çıkar (GeminiTtsError dışındaki yollar için). */
function classifyReasonFromText(message: string): GeminiErrorReason {
  const status = /HTTP (\d{3})/.exec(message ?? '')
  return classifyGeminiError(status ? Number(status[1]) : 0, message)
}

/**
 * Ayar havuzunu (main process tek örneği) kullanılan anahtarlarla eşitler ve
 * ttsCore'un beklediği porta sarar. Soğutma durumları klipler arasında KORUNUR:
 * 429 gören anahtar bir sonraki klipte boşuna denenmez.
 */
let lastOk = { keyIndex: -1 as number, model: '' as string }
function sharedKeyPoolPort(rawKeys: string): KeyPoolPort {
  syncPoolFromSettings({ apiKey: rawKeys })
  return {
    acquire: (now) => {
      const entry = acquirePoolKey(now)
      return entry
    },
    peek: (now) => peekPoolKey(now),
    report: (index, report, now) => {
      reportPoolKey(index, report, now)
      if (report.ok) lastOk = { keyIndex: index, model: report.model ?? lastOk.model }
    },
    count: () => poolSnapshot().total
  }
}
const lastOkKeyIndex = () => lastOk.keyIndex
const lastOkModel = () => lastOk.model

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
  // v1.0.3 SIKI DOĞRULAMA: 0.25 sn'den kısa klip "üretildi" sayılmaz —
  // aksi hâlde sorular sunucu sesi olmadan (sessiz) oynuyordu.
  if (!(durationSeconds > MIN_CLIP_SECONDS)) {
    throw new Error(
      `Ses klibi doğrulanamadı: süre ${durationSeconds.toFixed(2)} sn (en az ${MIN_CLIP_SECONDS} sn olmalı) — klip boş ya da kesik.`
    )
  }
  // İç fiilen sessiz mi? (geçerli başlıklı ama konuşmasız WAV)
  if (isSilentWav(written)) {
    throw new Error('Ses klibi doğrulanamadı: dosya sessiz (konuşma içermiyor).')
  }
  return { ok: true, file: firstFile ?? undefined, durationSeconds, engine }
}

export function registerTtsHandlers(store: SettingsStore) {
  ipcMain.handle('tts:generate', async (_e, req: VoiceRequest): Promise<GeneratedAudio> => {
    const settings = store.get()
    return synthesizeVoice({ ...req }, settings)
  })

  /**
   * v1.0.4: "Tüm Anahtarları Test Et" — her anahtar için TEK küçük ücretsiz
   * TTS isteği; gerçek HTTP kodu + model + durum ayrı ayrı döner.
   */
  ipcMain.handle('tts:testKeys', async (_e, rawKeys?: string): Promise<KeyTestResult[]> => {
    const settings = store.get()
    const keys = parseApiKeys([rawKeys, settings.apiKey].filter(Boolean).join('\n'))
    syncPoolFromSettings({ apiKey: keys.join('\n') })
    const out: KeyTestResult[] = []
    for (let i = 0; i < keys.length; i++) {
      const res = await probeGeminiKey(keys[i], GEMINI_TTS_MODELS[0])
      reportPoolKey(i, {
        ok: res.ok,
        httpStatus: res.httpStatus,
        model: res.model,
        reason: res.reason,
        message: res.message
      })
      out.push({
        index: i,
        masked: maskApiKey(keys[i]),
        ok: res.ok,
        httpStatus: res.httpStatus,
        model: res.model,
        reason: res.reason,
        label: res.ok ? '✓ Aktif' : res.reason === 'quota-rpm' || res.reason === 'quota-rpd' ? `⚠ ${res.httpStatus} ${reasonLabel(res.reason)}` : `✕ ${res.httpStatus ? `HTTP ${res.httpStatus} ` : ''}${reasonLabel(res.reason)}`,
        message: res.message
      })
    }
    return out
  })

  /** Havuzun GÜVENLİ anlık özeti (maske + durum + soğutma) — gerçek anahtar yok. */
  ipcMain.handle('tts:keyPool', async (): Promise<KeyPoolSnapshot> => {
    syncPoolFromSettings(store.get())
    return poolSnapshot()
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
          apiKeys: parseApiKeys(req.apiKey || settings.apiKey),
          model: req.model,
          modelLock: true,
          language: req.language ?? (settings.language === 'en' ? 'en' : 'tr')
        })
        const raw = join(tmpDir, `${base}.wav`)
        writeFileSync(raw, wav)
        const out = join(dir, `${base}.mp3`)
        await normalizeToWav(raw, out)
        rmSync(raw, { force: true })
        return { ok: true, file: out, durationSeconds: await probeDurationSeconds(out), engine: 'gemini', voice: req.voice, model: req.model }
      }
      const language: 'tr' | 'en' = req.language ?? (settings.language === 'en' ? 'en' : 'tr')
      const actualVoice = edgeVoiceFor(req.voice, settings.voice.edgeVoice, language)
      const buf = await edgeTts({
        engine: 'edge',
        voice: actualVoice,
        preferredEdgeVoice: actualVoice,
        rate: req.rate,
        volume: req.volume,
        text: req.text,
        language
      })
      const raw = join(tmpDir, `${base}.mp3`)
      writeFileSync(raw, buf)
      const out = join(dir, `${base}.mp3`)
      await normalizeToWav(raw, out)
      rmSync(raw, { force: true })
      return { ok: true, file: out, durationSeconds: await probeDurationSeconds(out), engine: 'edge', voice: actualVoice, model: 'edge' }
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
