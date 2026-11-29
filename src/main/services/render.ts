import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { createServer, type Server } from 'node:http'
import { createReadStream, existsSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { cpus } from 'node:os'
import type { SettingsStore } from '../store'
import type {
  AnyProjectContent,
  CrosswordProjectContent,
  RenderProgressEvent,
  RenderSettings,
  TemplateId,
  ThemeSettings,
  VoiceSettings
} from '@shared/types'
import {
  buildClueTimeline,
  buildCrosswordTimeline,
  buildDuelTimeline,
  buildOrderTimeline,
  buildQuizTimeline,
  buildShellTimeline
} from '@shared/timeline'
import { prepareCrossword } from '@shared/puzzle'
import type {
  ClueProjectContent,
  DuelProjectContent,
  OrderProjectContent,
  ShellProjectContent
} from '@shared/types'

export const COMPOSITION_IDS: Record<TemplateId, string> = {
  quiz: 'QuizReel',
  crossword: 'CrosswordReel',
  duel: 'DuelReel',
  order: 'OrderReel',
  shell: 'ShellReel',
  clue: 'ClueReel'
}

const FILE_PREFIX: Record<TemplateId, string> = {
  quiz: 'Yarisma',
  crossword: 'Bulmaca',
  duel: 'Duello',
  order: 'Siralama',
  shell: 'Bardakta-Top',
  clue: 'Unluyu-Tani'
}
import { binariesInfo, resolveFfmpeg, resolveFfprobe } from './binaries'
import { spawn } from 'node:child_process'

export interface RenderJob {
  template: TemplateId
  content: AnyProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** Çıktı dosya adı (uzantısız) */
  fileName?: string
  /** Hedef klasör; verilmezse kayıt diyaloğu açılır */
  outputDir?: string
}

interface ActiveJob {
  cancel: () => void
  aborted: boolean
}

let activeJob: ActiveJob | null = null

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.map': 'application/json',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
}

/**
 * Remotion bundle'ını (resources/remotion-bundle) yerel HTTP üzerinden servis
 * eder. `file://` yerine HTTP kullanılır; böylece CORS/font yükleme ve
 * medya ön yükleme sorunsuz çalışır.
 */
export function startBundleServer(): Promise<{ server: Server; url: string; dir: string }> {
  const dir = resolveBundleDir()
  if (!existsSync(join(dir, 'index.html'))) {
    throw new Error(
      `Video bundle bulunamadı: ${dir}\nGeliştirme için "npm run build:video" çalıştırın, kurulum dosyası için yeniden paketleyin.`
    )
  }
  const server = createServer((req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0])
      const relative = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '')
      const filePath = normalize(join(dir, relative))
      if (!filePath.startsWith(dir)) {
        res.statusCode = 403
        res.end('forbidden')
        return
      }
      if (!existsSync(filePath) || !statSync(filePath).isFile()) {
        res.statusCode = 404
        res.end('not found')
        return
      }
      const mime = MIME[extname(filePath).toLowerCase()] ?? 'application/octet-stream'
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Accept-Ranges', 'bytes')
      const total = statSync(filePath).size
      const rangeHeader = req.headers.range
      const rangeMatch = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader ?? '')
      let stream: ReturnType<typeof createReadStream>
      if (rangeMatch && (rangeMatch[1] || rangeMatch[2])) {
        const start = rangeMatch[1] ? Number.parseInt(rangeMatch[1], 10) : Math.max(0, total - Number.parseInt(rangeMatch[2], 10))
        const end = rangeMatch[1] && rangeMatch[2] ? Number.parseInt(rangeMatch[2], 10) : total - 1
        const safeEnd = Math.min(end, total - 1)
        res.statusCode = 206
        res.setHeader('Content-Range', `bytes ${start}-${safeEnd}/${total}`)
        res.setHeader('Content-Length', String(safeEnd - start + 1))
        res.setHeader('Content-Type', mime)
        stream = createReadStream(filePath, { start, end: safeEnd })
      } else {
        res.setHeader('Content-Length', String(total))
        res.setHeader('Content-Type', mime)
        stream = createReadStream(filePath)
      }
      // backpressure pipe() ile yönetilir; erken kapanma(EPIPE/abort) hataları yutulur
      stream.on('error', () => {
        stream.destroy()
        if (!res.destroyed) res.destroy()
      })
      res.on('error', () => stream.destroy())
      res.on('close', () => stream.destroy())
      stream.pipe(res)
    } catch (err) {
      res.statusCode = 500
      res.end(String(err))
    }
  })
  return new Promise((resolvePromise, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      if (!address || typeof address === 'string') {
        reject(new Error('Bundle sunucusu başlatılamadı.'))
        return
      }
      resolvePromise({ server, url: `http://127.0.0.1:${address.port}`, dir })
    })
  })
}

export function resolveBundleDir(): string {
  const candidates = [
    join(process.resourcesPath ?? '', 'remotion-bundle'),
    join(app.getAppPath(), 'resources', 'remotion-bundle'),
    join(process.cwd(), 'resources', 'remotion-bundle')
  ]
  for (const c of candidates) {
    if (c && existsSync(join(c, 'index.html'))) return c
  }
  return candidates[0]
}

interface ProbeResult {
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

/** Render çıktısını ffprobe ile doğrular (gerçek oynatılabilir MP4 mı?) */
function probeMedia(file: string): Promise<ProbeResult> {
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
    child.on('error', () => resolvePromise({ ok: false, duration: 0, width: 0, height: 0, videoCodec: '', audioCodec: null, sampleRate: 0, channels: 0, stderr: `ffprobe başlatılamadı: ${ffprobe}` }))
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

/** Ses rayını tek tip formata normalize eder: 44100 Hz stereo AAC (video kopyalanır). */
function remuxAudioUniform(file: string): Promise<string | null> {
  return new Promise((resolvePromise) => {
    const ffmpeg = resolveFfmpeg()
    const tmp = `${file}.uniform.mp4`
    const child = spawn(
      ffmpeg,
      ['-hide_banner', '-y', '-i', file, '-c:v', 'copy', '-c:a', 'aac', '-ar', '44100', '-ac', '2', '-b:a', '192k', tmp],
      { windowsHide: true }
    )
    let stderr = ''
    child.stderr.on('data', (d) => (stderr += d.toString()))
    child.on('error', () => resolvePromise(null))
    child.on('close', (code) => {
      if (code === 0 && existsSync(tmp)) {
        try {
          renameSync(tmp, file)
          resolvePromise(file)
        } catch {
          resolvePromise(null)
        }
      } else {
        resolvePromise(null)
      }
    })
  })
}

/** Ses rayı hiç yoksa sessiz stereo ray ekler (TTS'siz render güvenliği). */
function addSilentAudio(file: string): Promise<boolean> {
  return new Promise((resolvePromise) => {
    const ffmpeg = resolveFfmpeg()
    const tmp = `${file}.silent.mp4`
    const child = spawn(
      ffmpeg,
      [
        '-hide_banner', '-y', '-i', file,
        '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo',
        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', tmp
      ],
      { windowsHide: true }
    )
    let stderr = ''
    child.stderr.on('data', (d) => (stderr += d.toString()))
    child.on('error', () => resolvePromise(false))
    child.on('close', (code) => {
      if (code === 0 && existsSync(tmp)) {
        try {
          renameSync(tmp, file)
          resolvePromise(true)
        } catch {
          resolvePromise(false)
        }
      } else resolvePromise(false)
    })
  })
}

/** Hata mesajından FFmpeg/stderr'in son anlamlı satırlarını süzer. */
function meaningfulErrorTail(message: string): string {
  const lines = message
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3 && /ffmpeg|error|failed|invalid|could not|no such|stderr|stream|encoder|muxer/i.test(l))
  const tail = lines.slice(-4)
  return tail.length ? tail.join(' | ') : message.split(/\r?\n/).slice(-2).join(' | ')
}

function sanitizeFileName(name: string): string {
  return (name || 'paper-reel')
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, '-')
    .slice(0, 90)
}

function totalFramesFor(job: RenderJob): { total: number; fps: number } {
  const opts = { render: job.render }
  switch (job.template) {
    case 'quiz':
      return pick(buildQuizTimeline(job.content as never, opts))
    case 'crossword': {
      const prepared = prepareCrossword(job.content as CrosswordProjectContent)
      return pick(
        buildCrosswordTimeline({ ...(job.content as CrosswordProjectContent), clues: prepared.clues }, opts)
      )
    }
    case 'duel':
      return pick(buildDuelTimeline(job.content as DuelProjectContent, opts))
    case 'order':
      return pick(buildOrderTimeline(job.content as OrderProjectContent, opts))
    case 'shell':
      return pick(buildShellTimeline(job.content as ShellProjectContent, opts))
    case 'clue':
      return pick(buildClueTimeline(job.content as ClueProjectContent, opts))
    default:
      return { total: 300, fps: job.render.fps }
  }
}

function pick(t: { totalFrames: number; fps: number }): { total: number; fps: number } {
  return { total: t.totalFrames, fps: t.fps }
}

export function registerRenderHandlers(store: SettingsStore, getWindow: () => BrowserWindow | null) {
  const send = (payload: RenderProgressEvent) => {
    const win = getWindow()
    if (win && !win.isDestroyed()) win.webContents.send('render:progress', payload)
  }

  ipcMain.handle('render:pickOutputDir', async () => {
    const win = getWindow()
    const result = await dialog.showOpenDialog(win ?? undefined!, {
      title: 'Videoyu kaydetmek için klasör seçin',
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: store.get().lastExportDir ?? app.getPath('videos')
    })
    if (result.canceled || !result.filePaths[0]) return null
    store.patch({ lastExportDir: result.filePaths[0] })
    return result.filePaths[0]
  })

  ipcMain.handle('render:cancel', () => {
    if (activeJob) {
      activeJob.cancel()
      return true
    }
    return false
  })

  ipcMain.handle('render:start', async (_e, job: RenderJob): Promise<{ ok: boolean; outputPath?: string; error?: string; warnings?: string[] }> => {
    if (activeJob) {
      return { ok: false, error: 'Zaten devam eden bir render var. Önce iptal edin.' }
    }
    const warnings: string[] = []
    const job_: ActiveJob = { cancel: () => undefined, aborted: false }
    activeJob = job_

    let outputDir = job.outputDir?.trim()
    if (!outputDir) {
      const win = getWindow()
      const pick = await dialog.showOpenDialog(win ?? undefined!, {
        title: 'Videoyu kaydetmek için klasör seçin',
        properties: ['openDirectory', 'createDirectory'],
        defaultPath: store.get().lastExportDir ?? app.getPath('videos')
      })
      if (pick.canceled || !pick.filePaths[0]) {
        activeJob = null
        return { ok: false, error: 'Kayıt iptal edildi.' }
      }
      outputDir = pick.filePaths[0]
      store.patch({ lastExportDir: outputDir })
    }
    mkdirSync(outputDir, { recursive: true })

    const computed = totalFramesFor(job)
    const baseName = sanitizeFileName(
      job.fileName || `${FILE_PREFIX[job.template]}-${(job.content as { title?: string }).title || 'Reel'}`
    )
    const stamp = new Date()
      .toISOString()
      .slice(0, 19)
      .replace(/[:T]/g, '-')
    const outputPath = join(outputDir, `${baseName}-${stamp}.mp4`)

    try {
      send({ phase: 'preparing', percent: 0, message: 'Render motoru hazırlanıyor…' })

      // Dinamik import: ağır modül yalnızca gerektiğinde yüklenir
      const renderer = await import('@remotion/renderer')
      const { selectComposition, renderMedia } = renderer

      send({ phase: 'preparing', percent: 3, message: 'Video paketi servis ediliyor…' })
      const { server, url } = await startBundleServer()

      const inputProps = {
        content: job.content,
        theme: job.theme,
        render: job.render,
        voice: job.voice
      }

      const compositionId = COMPOSITION_IDS[job.template]
      const chromiumOptions = {
        enableMultiProcessOnLinux: process.platform !== 'linux' ? true : undefined,
        gl: 'swangle' as const
      }
      const browserExecutable = resolveBrowserExecutable()

      send({ phase: 'bundling', percent: 6, message: 'Kompozisyon hazırlanıyor…' })
      const composition = await selectComposition({
        serveUrl: url,
        id: compositionId,
        inputProps,
        browserExecutable,
        chromiumOptions,
        logLevel: 'error'
      })

      send({ phase: 'rendering', percent: 8, message: 'Kareler render ediliyor…' })
      let lastPercent = 8
      await renderMedia({
        serveUrl: url,
        composition,
        inputProps,
        codec: 'h264',
        outputLocation: outputPath,
        browserExecutable,
        chromiumOptions,
        concurrency: Math.max(1, Math.min(4, Math.floor(cpus().length / 2))),
        onProgress: ({ progress, renderedFrames, encodedFrames }) => {
          const percent = Math.min(99, Math.max(lastPercent, 8 + Math.round(progress * 90)))
          if (percent > lastPercent) {
            lastPercent = percent
            send({
              phase: 'rendering',
              percent,
              message: `Kareler render ediliyor… (${renderedFrames}/${computed.total}${
                encodedFrames ? ` · kodlanan ${encodedFrames}` : ''
              })`
            })
          }
        },
        cancelSignal: (cb: () => void) => {
          job_.cancel = () => {
            job_.aborted = true
            cb()
          }
        },
        logLevel: 'error',
        x264Preset: 'medium',
        audioBitrate: '192k',
        videoBitrate: null,
        everyNthFrame: 1,
        overwrite: true,
        muted: false,
        enforceAudioTrack: true
      })

      server.close()

      send({ phase: 'muxing', percent: 99, message: 'MP4 doğrulanıyor ve ses 44.1kHz stereo’ya normalize ediliyor…' })
      let size = existsSync(outputPath) ? statSync(outputPath).size : 0
      if (size < 1024) {
        throw new Error('Render bitti ancak çıktı dosyası boş görünüyor.')
      }
      // 1) Ses rayı tek tip değilse remux (TTS'siz render'da SFX zaten var)
      let probe = await probeMedia(outputPath)
      if (probe.ok && !probe.audioCodec) {
        await addSilentAudio(outputPath)
        probe = await probeMedia(outputPath)
      } else if (probe.ok && (probe.sampleRate !== 44100 || probe.channels !== 2)) {
        await remuxAudioUniform(outputPath)
        probe = await probeMedia(outputPath)
      }
      if (!probe.ok) {
        throw new Error(
          `MP4 doğrulanamadı (ffprobe): ${probe.width}x${probe.height} ${probe.videoCodec} süre=${probe.duration.toFixed(1)}s. ${probe.stderr || 'Bilinmeyen ffprobe hatası.'}`
        )
      }
      size = existsSync(outputPath) ? statSync(outputPath).size : 0
      send({
        phase: 'done',
        percent: 100,
        message: `Hazır! ${(size / 1024 / 1024).toFixed(1)} MB`,
        outputPath
      })
      return { ok: true, outputPath, warnings }
    } catch (err) {
      const aborted = job_.aborted
      const rawMessage = err instanceof Error ? err.message : String(err)
      const message = aborted ? 'Render iptal edildi.' : `${rawMessage}\nFFmpeg/standart hata çıktısı: ${meaningfulErrorTail(rawMessage)}`
      send({ phase: aborted ? 'done' : 'error', percent: 100, message, error: aborted ? undefined : message })
      return { ok: false, error: message, warnings }
    } finally {
      activeJob = null
    }
  })

  ipcMain.handle('render:openFolder', async (_e, filePath: string) => {
    if (!filePath) return false
    if (existsSync(filePath)) {
      shell.showItemInFolder(filePath)
      return true
    }
    const dir = filePath
    if (existsSync(dir)) {
      await shell.openPath(dir)
      return true
    }
    return false
  })

  ipcMain.handle('render:probe', () => binariesInfo())

  /** Bundle dizini bilgisi (sorun teşhisi için) */
  ipcMain.handle('render:bundleInfo', () => {
    const dir = resolveBundleDir()
    return { dir, exists: existsSync(join(dir, 'index.html')) }
  })

  ipcMain.handle('render:exporting', () => Boolean(activeJob))
}

/**
 * Render için Chromium yolu.
 * - Paketlenmiş uygulamada: resources/chromium/chrome-headless-shell.exe
 * - Geliştirme: Remotion'un indirdiği/önbellekteki tarayıcı (otomatik indirilir)
 */
function resolveBrowserExecutable(): string | undefined {
  const names =
    process.platform === 'win32'
      ? ['chrome-headless-shell.exe', 'headless_shell.exe', 'chrome.exe']
      : ['chrome-headless-shell', 'headless_shell', 'chromium']
  const roots = [
    join(process.resourcesPath ?? '', 'chromium'),
    join(app.getAppPath(), 'resources', 'chromium')
  ]
  for (const root of roots) {
    for (const name of names) {
      const p = join(root, name)
      if (existsSync(p)) return p
    }
  }
  return undefined
}
