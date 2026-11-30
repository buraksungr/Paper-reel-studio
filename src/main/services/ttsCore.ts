/**
 * TTS çekirdeği — Gemini (Google AI Studio) ve Edge (ücretsiz) seslendirme.
 * Hem IPC handler'ları hem de zaman çizelgesi ses paketi üretimi bu modülü
 * kullanır.
 */
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolveFfmpeg } from './binaries'
import { GEMINI_TTS_MODELS } from '@shared/demo'

/* ------------------------------ WAV ------------------------------- */

export function pcmToWav(pcm: Buffer, sampleRate: number, channels: number, bitsPerSample = 16): Buffer {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8
  const blockAlign = (channels * bitsPerSample) / 8
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(channels, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(byteRate, 28)
  header.writeUInt16LE(blockAlign, 32)
  header.writeUInt16LE(bitsPerSample, 34)
  header.write('data', 36)
  header.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([header, pcm])
}

export function wavDurationSeconds(filePath: string): number {
  try {
    const buf = readFileSync(filePath)
    if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') return 0
    let byteRate = 48000
    let offset = 12
    while (offset + 8 <= buf.length) {
      const id = buf.toString('ascii', offset, offset + 4)
      const size = buf.readUInt32LE(offset + 4)
      if (id === 'fmt ') byteRate = buf.readUInt32LE(offset + 16)
      if (id === 'data') {
        const dataSize = Math.min(size, buf.length - offset - 8)
        return byteRate > 0 ? dataSize / byteRate : 0
      }
      offset += 8 + size + (size % 2)
    }
  } catch {
    /* yoksay */
  }
  return 0
}

/* ----------------------------- Gemini ----------------------------- */

export interface VoiceParams {
  engine: 'gemini' | 'edge'
  voice: string
  /** Seslendirme dili: TR/EN — Gemini istemi ve Edge ses seçimi buna göre */
  language?: 'tr' | 'en'
  /** Edge yedeğinde tercih edilen geçerli Neural ses (örn. tr-TR-AhmetNeural) */
  preferredEdgeVoice?: string
  rate: number
  volume: number
  text: string
  apiKey?: string
  model?: string
}

interface GeminiInlineData {
  data?: string
  mimeType?: string
}

/**
 * Gemini TTS — KATMANLI ÜCRETSİZ MODEL ZİNCİRİ.
 *
 * Sıra: ayarlardaki model (varsayılan gemini-2.5-flash-preview-tts) →
 * GEMINI_TTS_MODELS listesi. Her model için:
 *   1) 503/429/ağ hatası/boş yanıt → kısa bekleme (1.2 sn) + aynı modelde retry
 *   2) hâlâ başarısızsa veya 404/model kaldırılmış → bir alttaki model
 * Zincir tükenirse NET bir kullanıcı mesajı döner; Edge TTS'e OTOMATİK
 * GEÇİLMEZ (Edge yalnızca kullanıcı elle seçerse kullanılır).
 */
export async function geminiTts(params: VoiceParams): Promise<Buffer> {
  const apiKey = params.apiKey
  if (!apiKey) throw new Error('Gemini TTS için Google AI Studio API anahtarı gerekli.')
  const models = params.model ? [params.model, ...GEMINI_TTS_MODELS.filter((m) => m !== params.model)] : [...GEMINI_TTS_MODELS]
  const errors: string[] = []
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const buf = await geminiTtsOnce(params, model)
        if (isValidAudioClip(buf)) return buf
        throw new Error('Gemini TTS boş/geçersiz ses verisi döndürdü.')
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        errors.push(`${model}: ${msg.split('\n')[0]}`)
        const modelGone = /no longer available|not found|does not exist|deprecated|retired|404/i.test(msg)
        if (!isBusyTtsError(err) && !modelGone) throw err
        if (attempt === 0 && !modelGone) {
          await sleepMs(1200)
          continue
        }
        await sleepMs(700)
        break
      }
    }
  }
  throw new Error(
    [
      'Tüm ücretsiz Gemini TTS modelleri şu anda yanıt vermedi.',
      'Edge TTS\'e otomatik geçilmez; birkaç dakika sonra "Seslendirmeyi Üret / Yenile" ile tekrar deneyin',
      'veya Ayarlar → Seslendirme Motoru\'ndan motoru elle değiştirin.',
      `Denenen modeller: ${errors.slice(-6).join(' | ')}`
    ].join('\n')
  )
}

async function geminiTtsOnce(params: VoiceParams, model: string): Promise<Buffer> {
  if (!params.apiKey) throw new Error('Gemini TTS için Google AI Studio API anahtarı gerekli.')
  const voice = params.voice || 'Sadaltager'
  const rate = Math.max(0.6, Math.min(1.6, params.rate || 1))
  const speedHint =
    rate > 1.06
      ? 'Biraz hızlı ve enerjik konuş.'
      : rate < 0.94
        ? 'Sakin ve yavaş konuş.'
        : 'Doğal bir sunucu temposunda konuş.'
  const en = params.language === 'en'
  const speedHintEn =
    rate > 1.06
      ? 'Speak a little faster, with energy.'
      : rate < 0.94
        ? 'Speak calmly and slowly.'
        : 'Speak at a natural game-show host pace.'
  const prompt = en
    ? `Read this like a warm, clear English quiz-show host:
${params.text}

${speedHintEn} Read only the text; do not add titles, notes or any other language.`
    : `Türkçe bir bilgi yarışması sunucusu gibi, sıcak ve net bir tonda oku:
${params.text}

${speedHint} Sadece metni oku; açıklama, başlık veya İngilizce cümle ekleme.`

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(params.apiKey)}`
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 30000)
  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }
        }
      })
    })
  } catch (err) {
    clearTimeout(timer)
    if ((err as Error)?.name === 'AbortError') throw new Error('Gemini TTS zaman aşımı (30 sn) — model yoğun olabilir.')
    throw new Error(`Gemini TTS ağ hatası: ${(err as Error)?.message ?? err}`)
  }
  clearTimeout(timer)
  const json = (await res.json().catch(() => null)) as
    | {
        candidates?: Array<{ content?: { parts?: Array<{ inlineData?: GeminiInlineData }> } }>
        error?: { message?: string }
      }
    | null
  if (!res.ok) {
    const msg = json?.error?.message ?? `HTTP ${res.status}`
    if (res.status === 403 || /API key not valid/i.test(msg)) {
      throw new Error('Gemini TTS erişimi reddedildi. API anahtarınızı ve model erişiminizi kontrol edin.')
    }
    throw new Error(`Gemini TTS hatası: ${msg}`)
  }
  const inline = json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData
  if (!inline?.data) throw new Error('Gemini TTS ses verisi döndürmedi.')
  const pcm = Buffer.from(inline.data, 'base64')
  // Gemini TTS: 24kHz, 16-bit, mono PCM
  return pcmToWav(pcm, 24000, 1, 16)
}

/* ------------------------- Edge ses eşleme ------------------------ */

export {
  EDGE_VOICE_FEMALE,
  EDGE_VOICE_MALE,
  EDGE_VOICE_FEMALE_EN,
  EDGE_VOICE_MALE_EN,
  defaultEdgeVoice
} from '@shared/voices'
import {
  EDGE_VOICE_FEMALE,
  EDGE_VOICE_MALE,
  EDGE_VOICE_FEMALE_EN,
  EDGE_VOICE_MALE_EN,
  defaultEdgeVoice
} from '@shared/voices'

/** Gemini ön tanımlı sesi → ücretsiz Microsoft Neural Türkçe karşılığı. */
const GEMINI_TO_EDGE: Record<string, string> = {
  Sadaltager: EDGE_VOICE_MALE,
  Kore: EDGE_VOICE_FEMALE,
  Puck: EDGE_VOICE_MALE,
  Charon: EDGE_VOICE_MALE,
  Fenrir: EDGE_VOICE_MALE,
  Aoede: EDGE_VOICE_FEMALE,
  Leda: EDGE_VOICE_FEMALE,
  Orus: EDGE_VOICE_MALE,
  Zephyr: EDGE_VOICE_FEMALE
}

/** Gemini ön tanımlı sesi → ücretsiz Microsoft Neural İNGİLİZCE karşılığı. */
const GEMINI_TO_EDGE_EN: Record<string, string> = {
  Sadaltager: EDGE_VOICE_MALE_EN,
  Kore: EDGE_VOICE_FEMALE_EN,
  Puck: EDGE_VOICE_MALE_EN,
  Charon: EDGE_VOICE_MALE_EN,
  Fenrir: EDGE_VOICE_MALE_EN,
  Aoede: EDGE_VOICE_FEMALE_EN,
  Leda: EDGE_VOICE_FEMALE_EN,
  Orus: EDGE_VOICE_MALE_EN,
  Zephyr: EDGE_VOICE_FEMALE_EN
}

/** 'tr-TR-AhmetNeural' gibi geçerli bir Edge ses adı mı? */
export function isEdgeVoiceName(voice: string | undefined): boolean {
  return /^[a-z]{2}-[A-Z]{2}-\w+Neural$/i.test((voice ?? '').split('|')[0])
}

/**
 * Edge motoruna ASLA Gemini ses adı gitmemesini garantiler: Gemini adı
 * (Sadaltager, Kore…) geçerli bir tr-TR Neural sese eşlenir; perde eki korunur.
 */
export function edgeVoiceFor(requested: string | undefined, preferred?: string, language?: 'tr' | 'en'): string {
  const suffix = (requested ?? '').includes('|') ? `|${(requested ?? '').split('|').slice(1).join('|')}` : ''
  const base = (requested ?? '').split('|')[0]
  const en = language === 'en'
  // Geçerli bir Neural adı mı? Dil moduna uymuyorsa (ör. EN modda tr-TR sesi)
  // o dilin varsayılan sesine geçilir — ses ile metin dili asla ayrışmaz.
  const localeOk = (name: string) => (en ? /^en-/i.test(name) : /^tr-/i.test(name))
  if (isEdgeVoiceName(base) && localeOk(base)) return `${base}${suffix}`
  const prefBase = (preferred ?? '').split('|')[0]
  if (isEdgeVoiceName(prefBase) && localeOk(prefBase)) return preferred as string
  const female = /Kore|Aoede|Leda|Zephyr/i.test(base) || /Emel|Ava|Female/i.test(`${base} ${prefBase}`)
  const table = en ? GEMINI_TO_EDGE_EN : GEMINI_TO_EDGE
  return `${table[base] ?? defaultEdgeVoice(language, female)}${suffix}`
}

/** Yoğunluk/ağ hatası mı? (503/429/high demand/fetch failed/boş veri) */
export function isBusyTtsError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err)
  return /high demand|503|429|overloaded|too many requests|fetch failed|network|econn|etagged|timeout|socket disconnected|boş yanıt|ses verisi döndürmedi/i.test(msg)
}

const sleepMs = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Kısa backoff'lu yeniden deneme sarmalayıcısı (1.5 sn, 3 sn). */
export async function withTtsRetry<T>(fn: () => Promise<T>, isRetryable: (err: unknown) => boolean): Promise<T> {
  const waits = [1500, 3000]
  let lastErr: unknown = null
  for (let attempt = 0; attempt <= waits.length; attempt++) {
    try {
      return await fn()
    } catch (err) {
      lastErr = err
      if (attempt < waits.length && isRetryable(err)) {
        await sleepMs(waits[attempt])
        continue
      }
      throw err
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr))
}

/* ------------------------------ Edge ------------------------------ */

export async function edgeTts(params: VoiceParams): Promise<Buffer> {
  interface EdgeModule {
    MsEdgeTTS: new () => {
      setMetadata: (
        voice: string,
        format: string,
        metadataOptions?: { voiceLocale?: string }
      ) => Promise<void>
      toStream: (text: string, prosody?: { rate?: number; volume?: number; pitch?: string }) => { audioStream: NodeJS.ReadableStream }
    }
    OUTPUT_FORMAT: Record<string, string>
  }
  const mod = (await import('msedge-tts')) as unknown as EdgeModule
  // Gemini ses adı ASLA buraya ulaşmaz: geçerli tr-TR Neural sese eşlenir
  const voice = edgeVoiceFor(params.voice, params.preferredEdgeVoice, params.language)
  const locale = voice.split('-').slice(0, 2).join('-') || (params.language === 'en' ? 'en-US' : 'tr-TR')
  const tts = new mod.MsEdgeTTS()
  const prosody: { rate?: number; volume?: number; pitch?: string } = {
    rate: Math.max(0.6, Math.min(1.6, params.rate || 1)),
    volume: Math.max(0, Math.min(1.5, params.volume || 1))
  }
  const pitchPart = voice.includes('|') ? voice.split('|')[1] : ''
  if (pitchPart?.startsWith('pitch')) {
    const m = pitchPart.match(/pitch([+-]\d+)Hz/)
    if (m) prosody.pitch = `${m[1]}Hz`
  }
  await tts.setMetadata(voice.split('|')[0], mod.OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, { voiceLocale: locale })
  const { audioStream } = tts.toStream(params.text, prosody)
  const chunks: Buffer[] = []
  await new Promise<void>((resolve, reject) => {
    audioStream.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)))
    audioStream.on('end', () => resolve())
    audioStream.on('error', (e: Error) => reject(e))
  })
  const buf = Buffer.concat(chunks)
  if (buf.length < 512) throw new Error('Ücretsiz seslendirme (edge-tts) boş yanıt döndürdü. İnternet bağlantınızı kontrol edin.')
  return buf
}

/* ------------------- Yerel yedek: Windows SAPI --------------------- */

/* ------------------- Sessizlik / klip sağlamlık ölçümü --------------- */

/** Bir klip "başarılı" sayılmadan önce gereken EN AZ süre (saniye). */
export const MIN_CLIP_SECONDS = 0.25

export interface WavLevelStats {
  /** Tam ölçeğe göre tepe genlik (0..1) */
  peak: number
  /** Karesel ortalama genlik (0..1) */
  rms: number
  /** Ölçülen örnek sayısı */
  samples: number
}

/**
 * 16-bit PCM WAV'ın tepe/RMS seviyesini ölçer. Boş/bozuk/PCM-dışı dosyada
 * tüm değerler 0 döner (yani "sessiz" kabul edilir → klip reddedilir).
 */
export function wavLevelStats(buf: Buffer | null | undefined): WavLevelStats {
  if (!buf || buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') return { peak: 0, rms: 0, samples: 0 }
  let offset = 12
  let bits = 16
  let dataOffset = -1
  let dataSize = 0
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4)
    const size = buf.readUInt32LE(offset + 4)
    if (id === 'fmt ') bits = buf.readUInt16LE(offset + 8 + 14)
    if (id === 'data') {
      dataOffset = offset + 8
      dataSize = Math.min(size, buf.length - offset - 8)
      break
    }
    offset += 8 + size + (size % 2)
  }
  if (dataOffset < 0 || bits !== 16 || dataSize < 2) return { peak: 0, rms: 0, samples: 0 }
  const samples = Math.floor(dataSize / 2)
  let peak = 0
  let sum = 0
  for (let i = 0; i < samples; i++) {
    const v = buf.readInt16LE(dataOffset + i * 2) / 32768
    const a = v < 0 ? -v : v
    if (a > peak) peak = a
    sum += v * v
  }
  return { peak, rms: samples > 0 ? Math.sqrt(sum / samples) : 0, samples }
}

/**
 * Klip fiilen SESSİZ mi? (Gemini/Edge bazen geçerli başlıklı ama içi sessiz
 * WAV döndürür — bunlar "üretildi" sayılıp soruyu sessiz bırakıyordu.)
 */
export function isSilentWav(buf: Buffer | null | undefined, peakFloor = 0.006, rmsFloor = 0.0012): boolean {
  const stats = wavLevelStats(buf)
  if (stats.samples === 0) return true
  return stats.peak < peakFloor || stats.rms < rmsFloor
}

/** Üretilen klip geçerli mi? (boyut > 1 KB + doğru başlık) */
export function isValidAudioClip(buf: Buffer | null | undefined, isWav = true): boolean {
  if (!buf || buf.length < 1024) return false
  if (!isWav) return true
  return buf.length >= 44 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE'
}

/**
 * ÜÇÜNCÜ ve tamamen yerli yedek: Windows System.Speech (SAPI) ile WAV üretimi.
 * İnternet gerektirmez; PowerShell üzerinden çalışır. Yalnızca Windows'ta.
 */
export async function sapiTts(params: {
  text: string
  language?: 'tr' | 'en'
  rate?: number
  volume?: number
  outFile: string
}): Promise<Buffer> {
  if (process.platform !== 'win32') throw new Error('Yerel seslendirme (Windows SAPI) yalnızca Windows’ta kullanılabilir.')
  const text = (params.text ?? '').trim()
  if (!text) throw new Error('SAPI: seslendirilecek metin boş.')
  const { writeFileSync: wf, mkdtempSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { tmpdir } = await import('node:os')
  const dir = mkdtempSync(join(tmpdir(), 'prs-sapi-'))
  const txtPath = join(dir, 'text.txt')
  const psPath = join(dir, 'speak.ps1')
  wf(txtPath, text, 'utf8')
  const culture = params.language === 'en' ? 'en' : 'tr'
  // rate: -10..10 (SAPI), volume: 0..100
  const rate = Math.max(-10, Math.min(10, Math.round(((params.rate ?? 1) - 1) * 10)))
  const volume = Math.max(0, Math.min(100, Math.round((params.volume ?? 1) * 100)))
  const out = params.outFile.replace(/'/g, "''")
  const ps = `Add-Type -AssemblyName System.Speech
$ErrorActionPreference = 'Stop'
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice = $synth.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like '${culture}*' -and $_.Enabled } | Select-Object -First 1
if ($voice) { $synth.SelectVoice($voice.VoiceInfo.Name) }
$synth.Rate = ${rate}
$synth.Volume = ${volume}
$text = [System.IO.File]::ReadAllText('${txtPath.replace(/'/g, "''")}', [System.Text.Encoding]::UTF8)
$synth.SetOutputToWaveFile('${out}')
$synth.Speak($text)
$synth.SetOutputToNull()
$synth.Dispose()
`
  wf(psPath, ps, 'utf8')
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', psPath],
      { windowsHide: true }
    )
    let stderr = ''
    child.stderr.on('data', (d) => (stderr += d.toString()))
    child.on('error', (e) => reject(new Error(`Windows seslendirme başlatılamadı: ${e.message}`)))
    child.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`Windows seslendirme hatası (${code}): ${stderr.split('\n').slice(-3).join(' ')}`))
    })
  })
  const buf = readFileSync(params.outFile)
  if (!isValidAudioClip(buf)) throw new Error('Windows seslendirme geçerli bir WAV üretmedi (dosya boş/bozuk).')
  return buf
}

/* --------------------------- FFmpeg işleri ------------------------- */

export function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const ffmpeg = resolveFfmpeg()
    const child = spawn(ffmpeg, args, { windowsHide: true })
    let stderr = ''
    child.stderr.on('data', (d) => (stderr += d.toString()))
    child.on('error', (e) => reject(new Error(`ffmpeg başlatılamadı: ${e.message}`)))
    child.on('close', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`ffmpeg hatası (${code}): ${stderr.split('\n').slice(-4).join(' ')}`))
    })
  })
}

/** Ses dosyasını 24kHz mono WAV'a normalize eder (loudnorm + highpass). */
export async function normalizeToWav(input: string, output: string): Promise<void> {
  await runFfmpeg([
    '-hide_banner',
    '-y',
    '-i',
    input,
    '-af',
    'highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=9',
    '-ar',
    '44100',
    '-ac',
    '2',
    '-c:a',
    'pcm_s16le',
    output
  ])
}

export async function probeDurationSeconds(filePath: string): Promise<number> {
  if (!existsSync(filePath)) return 0
  if (filePath.toLowerCase().endsWith('.wav')) {
    const d = wavDurationSeconds(filePath)
    if (d > 0) return d
  }
  const ffprobePath = (() => {
    try {
      const p = require('ffprobe-static') as { path?: string }
      return p?.path && existsSync(p.path) ? p.path : null
    } catch {
      return null
    }
  })()
  if (ffprobePath) {
    const d = await new Promise<number>((resolve) => {
      const child = spawn(ffprobePath, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', filePath])
      let out = ''
      child.stdout.on('data', (d) => (out += d.toString()))
      child.on('error', () => resolve(0))
      child.on('close', () => resolve(Number.parseFloat(out.trim()) || 0))
    })
    if (d > 0) return d
  }
  return await new Promise<number>((resolve) => {
    const child = spawn(resolveFfmpeg(), ['-hide_banner', '-i', filePath, '-f', 'null', '-'], { windowsHide: true })
    let err = ''
    child.stderr.on('data', (d) => (err += d.toString()))
    child.on('error', () => resolve(0))
    child.on('close', () => {
      const m = err.match(/time=(\d+):(\d+):(\d+\.\d+)/)
      resolve(m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0)
    })
  })
}

/** Verilen sesleri zaman ekseninde birleştirir; video sesi için tek parça üretir. */
export async function mixTimedAudio(
  clips: Array<{ file: string; startSeconds: number; volume?: number }>,
  output: string
): Promise<void> {
  if (clips.length === 0) {
    await runFfmpeg(['-hide_banner', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', '1', output])
    return
  }
  const args = ['-hide_banner', '-y']
  for (const c of clips) args.push('-i', c.file)
  const filters: string[] = []
  const labels: string[] = []
  clips.forEach((c, i) => {
    const delayMs = Math.max(0, Math.round(c.startSeconds * 2000))
    filters.push(
      `[${i}:a]volume=${(c.volume ?? 1).toFixed(3)},adelay=${delayMs}|${delayMs},aresample=24000[a${i}]`
    )
    labels.push(`[a${i}]`)
  })
  filters.push(`${labels.join('')}amix=inputs=${clips.length}:normalize=0:duration=longest[aout]`)
  args.push('-filter_complex', filters.join(';'), '-map', '[aout]', '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', output)
  await runFfmpeg(args)
}

export function writeTempAudio(dir: string, name: string, data: Buffer): string {
  const p = `${dir}/${name}`
  writeFileSync(p, data)
  return p
}
