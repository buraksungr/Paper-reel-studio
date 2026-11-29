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
 * Gemini TTS — güncel ücretsiz model zinciri.
 * Model bulunamadı/kaldırıldı hatasında sıradaki modeli dener;
 * kota/ağ hatalarında çağrı yapan katman edge-tts'e düşer.
 */
export async function geminiTts(params: VoiceParams): Promise<Buffer> {
  const apiKey = params.apiKey
  if (!apiKey) throw new Error('Gemini TTS için Google AI Studio API anahtarı gerekli.')
  const models = params.model ? [params.model, ...GEMINI_TTS_MODELS.filter((m) => m !== params.model)] : [...GEMINI_TTS_MODELS]
  let lastErr: unknown = null
  for (const model of models) {
    try {
      return await geminiTtsOnce(params, model)
    } catch (err) {
      lastErr = err
      const msg = err instanceof Error ? err.message : String(err)
      const unavailable = /no longer available|not found|does not exist|deprecated|retired|404/i.test(msg)
      if (!unavailable) throw err
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Gemini TTS modeli bulunamadı.')
}

async function geminiTtsOnce(params: VoiceParams, model: string): Promise<Buffer> {
  if (!params.apiKey) throw new Error('Gemini TTS için Google AI Studio API anahtarı gerekli.')
  const voice = params.voice || 'Kore'
  const rate = Math.max(0.6, Math.min(1.6, params.rate || 1))
  const speedHint =
    rate > 1.06
      ? 'Biraz hızlı ve enerjik konuş.'
      : rate < 0.94
        ? 'Sakin ve yavaş konuş.'
        : 'Doğal bir sunucu temposunda konuş.'
  const prompt = `Türkçe bir bilgi yarışması sunucusu gibi, sıcak ve net bir tonda oku:
${params.text}

${speedHint} Sadece metni oku; açıklama, başlık veya İngilizce cümle ekleme.`

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(params.apiKey)}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } }
      }
    })
  })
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

/* ------------------------------ Edge ------------------------------ */

export async function edgeTts(params: VoiceParams): Promise<Buffer> {
  interface EdgeModule {
    MsEdgeTTS: new () => {
      setMetadata: (
        voice: string,
        format: string,
        prosody?: { rate?: number; volume?: number; pitch?: string }
      ) => Promise<void>
      toStream: (text: string) => { audioStream: NodeJS.ReadableStream }
    }
    OUTPUT_FORMAT: Record<string, string>
  }
  const mod = (await import('msedge-tts')) as unknown as EdgeModule
  const [rawVoice, pitchPart] = (params.voice || 'tr-TR-EmelNeural').split('|')
  const voice = rawVoice || 'tr-TR-EmelNeural'
  const tts = new mod.MsEdgeTTS()
  const prosody: { rate?: number; volume?: number; pitch?: string } = {
    rate: Math.max(0.6, Math.min(1.6, params.rate || 1)),
    volume: Math.max(0, Math.min(1.5, params.volume || 1))
  }
  if (pitchPart?.startsWith('pitch')) {
    const m = pitchPart.match(/pitch([+-]\d+)Hz/)
    if (m) prosody.pitch = `${m[1]}Hz`
  }
  await tts.setMetadata(voice, mod.OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, prosody)
  const { audioStream } = tts.toStream(params.text)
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
