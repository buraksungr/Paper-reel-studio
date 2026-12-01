/**
 * FFmpeg/FFprobe yardımcıları — Electron bağımlılığı yoktur; böylece hem
 * main process hem de teşhis scriptleri aynı doğrulama hattını kullanır.
 *
 * Tasarım ilkeleri:
 * - Ham stdin pipe YOKTUR: tüm işlemler geçici dosyalar üzerinden yapılır,
 *   böylece "The writable stream closed before it accepted all data." gibi
 *   Node stream hataları üretilemez.
 * - Her ffmpeg çağrısının stderr'i ayrı toplanır; hata durumunda kullanıcının
 *   gördüğü mesaj FFmpeg'in kendi logunun son 15 satırıdır.
 */
import { spawn } from 'node:child_process'
import { existsSync, renameSync, statSync } from 'node:fs'
import { resolveFfmpeg, resolveFfprobe } from './binaries'

/** Son ffmpeg çağrısının stderr kuyruğu (hata mesajında gösterilir). */
let lastFfmpegStderr = ''

/**
 * v1.0.7: UÇUŞ HALİNDEKİ ffmpeg çocuk süreci. Render "Durdur" ile iptal
 * edilirken kodlama/miks/mux adımı anında SONLANDIRILIR (SIGKILL); Promise
 * 'close' olayıyla normal şekilde çözülür → UI donmaz.
 */
let activeFfmpegChild: ReturnType<typeof spawn> | null = null

/** Aktif ffmpeg sürecini öldürür; aktif süreç yoksa false. */
export function killActiveFfmpeg(): boolean {
  const child = activeFfmpegChild
  if (!child) return false
  try {
    child.kill('SIGKILL')
  } catch {
    /* süreç zaten çıkmış */
  }
  return true
}

export function ffmpegStderrTail(lines = 15): string {
  return lastFfmpegStderr
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2)
    .slice(-lines)
    .join('\n')
}

export interface FfmpegRun {
  code: number
  stderr: string
}

/** ffmpeg'i dosya-girdi/çıktı ile çalıştırır (pipe yok). */
export function runFfmpeg(args: string[]): Promise<FfmpegRun> {
  return new Promise((resolvePromise) => {
    const ffmpeg = resolveFfmpeg()
    const child = spawn(ffmpeg, ['-hide_banner', '-y', ...args], { windowsHide: true })
    activeFfmpegChild = child
    let stderr = ''
    child.stdout.on('data', () => undefined)
    child.stderr.on('data', (d) => {
      stderr += d.toString()
      lastFfmpegStderr = stderr
    })
    child.on('error', (err) => {
      if (activeFfmpegChild === child) activeFfmpegChild = null
      lastFfmpegStderr = `${stderr}\nffmpeg başlatılamadı (${ffmpeg}): ${err.message}`
      resolvePromise({ code: -1, stderr: lastFfmpegStderr })
    })
    child.on('close', (code) => {
      if (activeFfmpegChild === child) activeFfmpegChild = null
      lastFfmpegStderr = stderr
      resolvePromise({ code: code ?? -1, stderr })
    })
  })
}

export interface ProbeResult {
  ok: boolean
  duration: number
  width: number
  height: number
  videoCodec: string
  audioCodec: string | null
  sampleRate: number
  channels: number
  stderr: string
}

/** Render çıktısını ffprobe ile doğrular (gerçek oynatılabilir MP4 mü?) */
export function probeMedia(file: string): Promise<ProbeResult> {
  return new Promise((resolvePromise) => {
    const ffprobe = resolveFfprobe()
    const child = spawn(
      ffprobe,
      ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height,sample_rate,channels', '-of', 'json', file],
      { windowsHide: true }
    )
    let out = ''
    let stderr = ''
    child.stdout.on('data', (d) => (out += d.toString()))
    child.stderr.on('data', (d) => (stderr += d.toString()))
    child.on('error', () =>
      resolvePromise({ ok: false, duration: 0, width: 0, height: 0, videoCodec: '', audioCodec: null, sampleRate: 0, channels: 0, stderr: `ffprobe başlatılamadı: ${ffprobe}` })
    )
    child.on('close', (code) => {
      try {
        const json = JSON.parse(out) as {
          format?: { duration?: string }
          streams?: Array<{ codec_type?: string; codec_name?: string; width?: number; height?: number; sample_rate?: string; channels?: number }>
        }
        const video = (json.streams ?? []).find((st) => st.codec_type === 'video')
        const audio = (json.streams ?? []).find((st) => st.codec_type === 'audio')
        const duration = Number.parseFloat(json.format?.duration ?? '0') || 0
        const ok = code === 0 && Boolean(video) && duration > 0.5 && (video?.width ?? 0) === 1080 && (video?.height ?? 0) === 1920
        resolvePromise({
          ok,
          duration,
          width: video?.width ?? 0,
          height: video?.height ?? 0,
          videoCodec: video?.codec_name ?? '',
          audioCodec: audio?.codec_name ?? null,
          sampleRate: Number.parseInt(audio?.sample_rate ?? '0', 10) || 0,
          channels: audio?.channels ?? 0,
          stderr: stderr.slice(-800)
        })
      } catch {
        resolvePromise({ ok: false, duration: 0, width: 0, height: 0, videoCodec: '', audioCodec: null, sampleRate: 0, channels: 0, stderr: (stderr || out).slice(-800) })
      }
    })
  })
}

/**
 * Ses rayını tek tip formata normalize eder: 44100 Hz stereo AAC.
 * Video akışı kopyalanır (yeniden kodlama yok). Geçici dosya üzerinden
 * çalışır; başarıyla biterse hedefin yerine geçirilir.
 */
export async function remuxAudioUniform(file: string): Promise<{ ok: boolean; stderr: string }> {
  const tmp = `${file}.uniform.mp4`
  const run = await runFfmpeg(['-i', file, '-c:v', 'copy', '-c:a', 'aac', '-ar', '44100', '-ac', '2', '-b:a', '192k', tmp])
  if (run.code === 0 && existsSync(tmp) && statSync(tmp).size > 1024) {
    try {
      renameSync(tmp, file)
      return { ok: true, stderr: run.stderr }
    } catch (err) {
      return { ok: false, stderr: `Geçici dosya taşınamadı: ${err instanceof Error ? err.message : String(err)}` }
    }
  }
  return { ok: false, stderr: run.stderr }
}

/** Ses rayı hiç yoksa sessiz stereo ray ekler (TTS'siz render güvenliği). */
export async function addSilentAudio(file: string): Promise<{ ok: boolean; stderr: string }> {
  const tmp = `${file}.silent.mp4`
  const run = await runFfmpeg([
    '-i', file,
    '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', tmp
  ])
  if (run.code === 0 && existsSync(tmp) && statSync(tmp).size > 1024) {
    try {
      renameSync(tmp, file)
      return { ok: true, stderr: run.stderr }
    } catch (err) {
      return { ok: false, stderr: `Geçici dosya taşınamadı: ${err instanceof Error ? err.message : String(err)}` }
    }
  }
  return { ok: false, stderr: run.stderr }
}

/**
 * 2. faz: geçici videodaki ses rayını (TTS + gömülü SFX miksi) tek tip
 * 44.1 kHz stereo PCM WAV'a çıkarır. Video hiç ses içermiyorsa `fallbackSilent`
 * ile video süresi kadar sessiz ray üretilir — böylece temp_audio.wav her
 * durumda geçerlidir ve 3. faz (mux) asla ses rayı olmadan bitmez.
 */
export async function extractAudioWav(
  videoFile: string,
  outFile: string,
  fallbackSilentSeconds = 0
): Promise<{ ok: boolean; silent: boolean; stderr: string }> {
  const run = await runFfmpeg(['-i', videoFile, '-vn', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', outFile])
  if (run.code === 0 && existsSync(outFile) && statSync(outFile).size > 1024) {
    return { ok: true, silent: false, stderr: run.stderr }
  }
  if (fallbackSilentSeconds > 0) {
    const silent = await runFfmpeg([
      '-f', 'lavfi',
      '-i', `anullsrc=r=44100:cl=stereo:d=${Math.max(1, fallbackSilentSeconds).toFixed(3)}`,
      '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', outFile
    ])
    if (silent.code === 0 && existsSync(outFile) && statSync(outFile).size > 1024) {
      return { ok: true, silent: true, stderr: `${run.stderr}\n${silent.stderr}`.slice(-1200) }
    }
    return { ok: false, silent: false, stderr: `${run.stderr}\n${silent.stderr}`.slice(-1200) }
  }
  return { ok: false, silent: false, stderr: run.stderr }
}

/**
 * Son faz: geçici video + ses rayını hedef MP4'e `-c:v copy -c:a aac 192k`
 * ile paketler ve `+faststart` ile web/Reels oynatımına hazırlar.
 * Ham stdin pipe kullanılmaz; her şey dosya üzerinden yürür.
 */
export async function muxFaststart(input: string, output: string, audioInput?: string): Promise<{ ok: boolean; stderr: string }> {
  const useExternalAudio = Boolean(audioInput && existsSync(audioInput as string))
  const inputs = useExternalAudio ? ['-i', input, '-i', audioInput as string] : ['-i', input]
  const run = await runFfmpeg([
    ...inputs,
    '-map', '0:v:0',
    ...(useExternalAudio ? ['-map', '1:a:0'] : ['-map', '0:a:0?']),
    '-c:v', 'copy',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '44100',
    '-ac', '2',
    '-movflags', '+faststart',
    '-shortest',
    output
  ])
  const ok = run.code === 0 && existsSync(output) && statSync(output).size > 1024
  return { ok, stderr: run.stderr }
}

/** Hata mesajından FFmpeg/stderr'in son anlamlı satırlarını süzer. */
export function meaningfulErrorTail(message: string): string {
  const lines = message
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3 && /ffmpeg|error|failed|invalid|could not|no such|stderr|stream|encoder|muxer/i.test(l))
  const tail = lines.slice(-4)
  return tail.length ? tail.join(' | ') : message.split(/\r?\n/).slice(-2).join(' | ')
}

/**
 * Dosya kilidi/flush gecikmelerine dayanıklı probe (Windows Defender vb.
 * yeni yazılan mp4'leri kısa süre kilitleyebilir).
 */
export async function probeMediaRetry(file: string, attempts = 4, delayMs = 1200): Promise<ProbeResult> {
  let last: ProbeResult | null = null
  for (let i = 0; i < attempts; i++) {
    last = await probeMedia(file)
    if (last.ok) return last
    await new Promise((r) => setTimeout(r, delayMs))
  }
  return last as ProbeResult
}
