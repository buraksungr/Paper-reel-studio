import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { createServer, type Server } from 'node:http'
import { copyFileSync, createReadStream, existsSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { cpus, tmpdir } from 'node:os'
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
import { binariesInfo } from './binaries'
import { channelFor } from '@shared/i18n'
import { addSilentAudio, extractAudioWav, ffmpegStderrTail, meaningfulErrorTail, muxFaststart, probeMediaRetry, remuxAudioUniform } from './mediaTools'

export interface RenderJob {
  template: TemplateId
  content: AnyProjectContent
  lang?: 'tr' | 'en'
  channel?: string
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
      let filePath = normalize(join(dir, relative))
      if (!filePath.startsWith(dir)) {
        res.statusCode = 403
        res.end('forbidden')
        return
      }
      // public/ aliası: sayfa './sfx/x.wav' istediğinde bundle/public/sfx/x.wav'a düşer
      if ((!existsSync(filePath) || !statSync(filePath).isFile()) && !relative.startsWith('public/')) {
        const aliased = normalize(join(dir, 'public', relative))
        if (aliased.startsWith(dir) && existsSync(aliased) && statSync(aliased).isFile()) {
          filePath = aliased
        }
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
    let tmpOut = ''
    let tmpAudio = ''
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

      // FFmpeg/FFprobe ikililerinin gerçek yolunu başlangıçta doğrula
      // (paketlenmiş uygulama: resources/ffmpeg → app.asar.unpacked dışında)
      const bins = binariesInfo()
      const binOk = (p: string) => p === 'ffmpeg' || p === 'ffprobe' || existsSync(p)
      if (!binOk(bins.ffmpeg) || !binOk(bins.ffprobe)) {
        throw new Error(
          `FFmpeg/FFprobe ikilileri doğrulanamadı:\nffmpeg: ${bins.ffmpeg}\nffprobe: ${bins.ffprobe}\nUygulamayı yeniden yükleyin; geliştirme ortamında "npm install" gereklidir.`
        )
      }

      // Dinamik import: ağır modül yalnızca gerektiğinde yüklenir
      const renderer = await import('@remotion/renderer')
      const { selectComposition, renderMedia } = renderer

      send({ phase: 'preparing', percent: 3, message: 'Video paketi servis ediliyor…' })
      const { server, url } = await startBundleServer()

      const inputProps = {
        content: job.content,
        lang: job.lang ?? 'tr',
        channel: (job.channel ?? '').trim() || channelFor(job.lang ?? 'tr'),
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
      // 1. aşama: Remotion kareleri GEÇİCİ dosyaya yazar (ham pipe yok)
      tmpOut = join(tmpdir(), `prs-${stamp}-video.mp4`)
      try {
        await renderMedia({
          serveUrl: url,
          composition,
          inputProps,
          codec: 'h264',
          outputLocation: tmpOut,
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
      } catch (renderErr) {
        // Remotion hata bildirse bile geçici dosya geçerliyse devam et:
        // boru hattı/stream hatası içerik hatası demek değildir
        const partial = await probeMediaRetry(tmpOut, 3, 800)
        if (!partial.ok) throw renderErr
        warnings.push(`Render motoru hata bildirdi ancak çıktı geçerli — devam ediliyor: ${(renderErr as Error).message.split('\n')[0]}`)
      }

      server.close()

      send({ phase: 'muxing', percent: 97, message: 'Geçici video doğrulanıyor…' })
      // 2. aşama: dosya tabanlı doğrulama (ham pipe yok → stream hatası imkânsız)
      let probe = await probeMediaRetry(tmpOut)
      if (!probe.ok) {
        throw new Error(
          `Geçici video doğrulanamadı (ffprobe): ${probe.width}x${probe.height} ${probe.videoCodec} süre=${probe.duration.toFixed(1)}s\nFFmpeg logu (son satırlar):\n${probe.stderr || ffmpegStderrTail(15) || 'Bilinmeyen ffprobe hatası.'}`
        )
      }

      send({ phase: 'muxing', percent: 98, message: 'Ses 44.1 kHz stereo WAV’a normalize ediliyor…' })
      // 2b. aşama: TTS + gömülü SFX miksi tek tip temp_audio.wav'a çıkarılır.
      // Videoda hiç ses yoksa video süresi kadar sessiz ray üretilir; böylece
      // ses rayı olmayan MP4 üretilemez.
      tmpAudio = join(tmpdir(), `prs-${stamp}-audio.wav`)
      const audio = await extractAudioWav(tmpOut, tmpAudio, probe.duration || computed.total / (computed.fps || 30))
      if (!audio.ok) {
        warnings.push(`Ses WAV’a çıkarılamadı, video içindeki ses rayı kullanılacak: ${ffmpegStderrTail(6).split('\n').join(' | ')}`)
        if (!probe.audioCodec) {
          const silent = await addSilentAudio(tmpOut)
          if (!silent.ok) warnings.push(`Sessiz ses rayı eklenemedi (FFmpeg): ${ffmpegStderrTail(6).split('\n').join(' | ')}`)
        } else if (probe.sampleRate !== 44100 || probe.channels !== 2) {
          const remux = await remuxAudioUniform(tmpOut)
          if (!remux.ok) warnings.push(`Ses 44.1kHz stereo’ya normalize edilemedi (FFmpeg): ${ffmpegStderrTail(6).split('\n').join(' | ')}`)
        }
        probe = await probeMediaRetry(tmpOut)
      } else if (audio.silent) {
        warnings.push('Videoda ses rayı yoktu; sessiz stereo ray eklendi (seslendirme kapalı olabilir).')
      }

      send({ phase: 'muxing', percent: 99, message: 'MP4 paketleniyor (H.264 + AAC 192k, faststart)…' })
      // 3. aşama: video akışı kopyalanır (yeniden kodlama yok), ses AAC 192k
      // + faststart ile hedef MP4'e yazılır.
      const mux = await muxFaststart(tmpOut, outputPath, audio.ok ? tmpAudio : undefined)
      if (!mux.ok) {
        // FFmpeg paketleyemezse (örn. hedef klasör kilidi) ham kopyaya düş
        warnings.push(`Faststart paketleme yapılamadı, dosya kopyalandı: ${ffmpegStderrTail(6).split('\n').join(' | ')}`)
        copyFileSync(tmpOut, outputPath)
      }
      const size = existsSync(outputPath) ? statSync(outputPath).size : 0
      const finalProbe = await probeMediaRetry(outputPath)
      if (!finalProbe.ok || size < 1024) {
        throw new Error(`Hedef dosya doğrulanamadı (${size} B): ${finalProbe.stderr || ffmpegStderrTail(15) || 'ffprobe hatası'}`)
      }
      if (!finalProbe.audioCodec) {
        throw new Error(`Çıktıda ses rayı yok (ffprobe): ${ffmpegStderrTail(15) || 'ses akışı bulunamadı'}`)
      }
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
      const ffTail = ffmpegStderrTail(15)
      const message = aborted
        ? 'Render iptal edildi.'
        : ffTail
          ? `${rawMessage}\nFFmpeg logu (son 15 satır):\n${ffTail}`
          : `${rawMessage}\nFFmpeg/standart hata çıktısı: ${meaningfulErrorTail(rawMessage)}`
      send({ phase: aborted ? 'done' : 'error', percent: 100, message, error: aborted ? undefined : message })
      return { ok: false, error: message, warnings }
    } finally {
      // Geçici klasör dosyaları her durumda temizlenir
      if (tmpOut) rmSync(tmpOut, { force: true })
      if (tmpAudio) rmSync(tmpAudio, { force: true })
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
