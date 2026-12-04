import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { createServer, type Server } from 'node:http'
import { accessSync, constants as fsConstants, createReadStream, existsSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { cpus, tmpdir } from 'node:os'
import type { SettingsStore } from '../store'
import type {
  AnyProjectContent,
  CrosswordProjectContent,
  ElementOffsets,
  RenderProgressEvent,
  RenderSettings,
  TemplateId,
  ThemeSettings,
  VoiceSettings
} from '@shared/types'
import { timelineFor, collectExportClips, buildExportAudio } from './exportAudio'

// v1.5.0: kompozisyon kimlikleri + dosya adı gövdeleri shared/templateMeta
// kayıt defterinden gelir (TEK kaynak; 15 şablonun hepsi otomatik kapsanır)
export const COMPOSITION_IDS: Record<TemplateId, string> = TEMPLATE_IDS.reduce((acc, id) => {
  acc[id] = TEMPLATE_META[id].compositionId
  return acc
}, {} as Record<TemplateId, string>)

// v1.4.0: dosya adı gövdeleri shared/parts FILE_STEM'den gelir (TEK kaynak;
// parçalı dışa aktarmada renderer ile aynı adı kullanmak zorundayız)
const FILE_PREFIX = FILE_STEM

/** Kare dizisi biçimi: JPEG (disk dostu) — kalite yüksek tutulur. */
const FRAME_FORMAT = 'jpeg' as const
/**
 * v1.4.2: kare kalitesi 100 — portre efektleri (nokta baskı tramı, keskin
 * piksel blokları) JPEG artefaktıyla çamurlaşmasın. Kareler geçici klasörde
 * tutulur ve render bitince silinir; disk maliyeti kabul edilebilir.
 */
const FRAME_QUALITY = 100
/**
 * v1.4.2: H.264 kalite sabiti (kullanıcının istediği 18–20 bandının en
 * yükseği) — sıkıştırma kaynaklı bloklaşma olmaz, 1080×1920 korunur.
 */
const ENCODE_CRF = 18
import { binariesInfo, resolveFfmpeg, resolveFfprobe } from './binaries'
import { channelFor } from '@shared/i18n'
import { FILE_STEM } from '@shared/parts'
import { TEMPLATE_META } from '@shared/templateMeta'
import { TEMPLATE_IDS } from '@shared/types'
import { ffmpegStderrTail, killActiveFfmpeg, meaningfulErrorTail, muxFaststart, probeMediaRetry, runFfmpeg } from './mediaTools'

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
  /** v1.1.0: Nesne Taşıma Modu — öğe (x, y) kaymaları (önizlemeyle birebir) */
  layout?: ElementOffsets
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
  const t = timelineFor(job.template, job.content, job.render)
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
    // v1.0.7: DURDUR zinciri — iptal işareti + uçuş halindeki ffmpeg'i öldür
    // + Remotion renderFrames iptali. Her fazdan sonra aborted denetlenir.
    const cancelFns: Array<() => void> = [killActiveFfmpeg]
    job_.cancel = () => {
      job_.aborted = true
      for (const fn of cancelFns) {
        try {
          fn()
        } catch {
          /* adım zaten bitmiş */
        }
      }
    }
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

    const timeline = timelineFor(job.template, job.content, job.render)
    const computed = { total: timeline.totalFrames, fps: timeline.fps }
    const baseName = sanitizeFileName(
      job.fileName || `${FILE_PREFIX[job.template]}-${(job.content as { title?: string }).title || 'Reel'}`
    )
    const stamp = new Date()
      .toISOString()
      .slice(0, 19)
      .replace(/[:T]/g, '-')
    const outputPath = join(outputDir, `${baseName}-${stamp}.mp4`)

    /**
     * Geçici çalışma klasörü: kare dizisi + ara video/ses dosyaları burada
     * tutulur ve render bittiğinde (başarılı/başarısız/iptal) komple silinir.
     */
    const workDir = join(tmpdir(), `prs-render-${stamp}-${process.pid}`)
    const framesDir = join(workDir, 'frames')
    const tmpVideo = join(workDir, 'temp_video.mp4')
    const tmpAudio = join(workDir, 'temp_audio.wav')

    try {
      send({ phase: 'preparing', percent: 0, message: 'Render motoru hazırlanıyor…' })

      // FFmpeg/FFprobe ikilileri: VAR MI + ÇALIŞTIRILABİLİR Mİ (paketlenmiş
      // uygulamada resources/ffmpeg → app.asar.unpacked dışında olmalı)
      assertFfmpegUsable()
      mkdirSync(framesDir, { recursive: true })

      // Dinamik import: ağır modül yalnızca gerektiğinde yüklenir
      const renderer = await import('@remotion/renderer')
      const { selectComposition, renderFrames } = renderer

      send({ phase: 'preparing', percent: 3, message: 'Video paketi servis ediliyor…' })
      const { server, url } = await startBundleServer()

      const inputProps = {
        content: job.content,
        lang: job.lang ?? 'tr',
        channel: (job.channel ?? '').trim() || channelFor(job.lang ?? 'tr'),
        theme: job.theme,
        render: job.render,
        voice: job.voice,
        // v1.1.0: özel öğe konumları render karelerine de işlenir
        layout: { offsets: job.layout ?? {} }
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

      /* ---------------------------------------------------------------- */
      /* 1. AŞAMA — kareler DISKE yazılır (Remotion → FFmpeg ham pipe YOK) */
      /* ---------------------------------------------------------------- */
      send({ phase: 'rendering', percent: 8, message: 'Kareler diske yazılıyor…' })
      let lastPercent = 8
      const framesOut = await renderFrames({
        serveUrl: url,
        composition,
        inputProps,
        imageFormat: FRAME_FORMAT,
        jpegQuality: FRAME_QUALITY,
        outputDir: framesDir,
        imageSequencePattern: 'frame-[frame].[ext]',
        everyNthFrame: 1,
        muted: true,
        concurrency: Math.max(1, Math.min(4, Math.floor(cpus().length / 2))),
        browserExecutable,
        chromiumOptions,
        timeoutInMilliseconds: 180000,
        onStart: () => undefined,
        onFrameUpdate: (framesRendered: number) => {
          const percent = Math.min(78, Math.max(lastPercent, 8 + Math.round((framesRendered / Math.max(1, computed.total)) * 70)))
          if (percent > lastPercent) {
            lastPercent = percent
            send({
              phase: 'rendering',
              percent,
              message: `Kareler diske yazılıyor… (${framesRendered}/${computed.total})`
            })
          }
        },
        cancelSignal: (cb: () => void) => {
          // v1.0.7: iptal, job_.cancel ZİNCİRİNE eklenir (ffmpeg kill ile birlikte)
          cancelFns.push(cb)
        },
        logLevel: 'error'
      })

      try {
        server.close()
      } catch {
        /* sunucu zaten kapanmış */
      }

      const sequence = framesOut?.assetsInfo?.imageSequenceName ?? join(framesDir, 'frame-%05d.jpeg')
      const startNumber = framesOut?.assetsInfo?.firstFrameIndex ?? 0
      if (job_.aborted) throw new Error('Render iptal edildi.')
      if (!existsSync(framesDir)) throw new Error(`Kare klasörü oluşmadı: ${framesDir}`)

      /* 1b. AŞAMA — kare dizisi H.264 videoya kodlanır (dosya girdi/çıktı) */
      send({ phase: 'encoding', percent: 80, message: 'Kareler H.264 olarak kodlanıyor…' })
      const encodeArgs = [
        '-framerate',
        String(computed.fps),
        '-start_number',
        String(startNumber),
        '-i',
        sequence,
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-profile:v',
        'high',
        // v1.4.2: portre/fotoğraf ağırlıklı kareler için x264 'stillimage'
        // ayarı — bantlama ve bloklaşma azalır, önizleme=MP4 görüntü kalitesi
        '-tune',
        'stillimage',
        '-preset',
        'medium',
        '-crf',
        String(ENCODE_CRF),
        '-movflags',
        '+faststart',
        tmpVideo
      ]
      const encode = await runFfmpeg(encodeArgs)
      if (job_.aborted) throw new Error('Render iptal edildi.')
      if (encode.code !== 0 || !existsSync(tmpVideo) || statSync(tmpVideo).size < 1024) {
        throw new Error(ffmpegFailure('Kare dizisi videoya kodlanamadı', encodeArgs, encode.stderr))
      }

      const probe = await probeMediaRetry(tmpVideo)
      if (!probe.ok) {
        throw new Error(
          `Geçici video doğrulanamadı (ffprobe): ${probe.width}x${probe.height} ${probe.videoCodec} süre=${probe.duration.toFixed(1)}s\nFFmpeg logu (son 15 satır):\n${
            probe.stderr || ffmpegStderrTail(15) || 'Bilinmeyen ffprobe hatası.'
          }`
        )
      }
      const videoSeconds = probe.duration > 0 ? probe.duration : computed.total / (computed.fps || 30)

      /* ---------------------------------------------------------------- */
      /* 2. AŞAMA — TTS + SFX tek temp_audio.wav'a mikser (44.1k stereo)  */
      /* ---------------------------------------------------------------- */
      send({ phase: 'audio', percent: 90, message: 'Seslendirme ve efektler miksleniyor…' })
      const bundleDir = resolveBundleDir()
      const clips = collectExportClips({
        template: job.template,
        content: job.content,
        timeline,
        voice: job.voice,
        render: job.render,
        bundleDir,
        durationSeconds: videoSeconds
      })
      let mix = await buildExportAudio(clips, tmpAudio, videoSeconds)
      if (job_.aborted) throw new Error('Render iptal edildi.')
      if (!mix.ok) {
        warnings.push(
          `Ses miksi oluşturulamadı (${clips.length} klip), sessiz stereo ray kullanıldı: ${stderrTail(mix.stderr)}`
        )
        mix = await buildExportAudio([], tmpAudio, videoSeconds)
      }
      if (mix.clips === 0 && job.voice.enabled) {
        warnings.push('Bu projede seslendirme dosyası bulunamadı; video sessiz rayla dışa aktarıldı.')
      }
      if (!existsSync(tmpAudio)) {
        throw new Error('Ses rayı (temp_audio.wav) oluşturulamadı; FFmpeg miksi başarısız.')
      }

      /* ---------------------------------------------------------------- */
      /* 3. AŞAMA — video kopyalanır + ses AAC 192k, faststart ile mux    */
      /* ---------------------------------------------------------------- */
      send({ phase: 'muxing', percent: 96, message: 'MP4 paketleniyor (H.264 + AAC 192k, faststart)…' })
      const mux = await muxFaststart(tmpVideo, outputPath, tmpAudio)
      if (job_.aborted) throw new Error('Render iptal edildi.')
      if (!mux.ok) {
        throw new Error(
          ffmpegFailure('Video ve ses paketlenemedi (mux)', ['-i', tmpVideo, '-i', tmpAudio, outputPath], mux.stderr)
        )
      }

      const size = existsSync(outputPath) ? statSync(outputPath).size : 0
      const finalProbe = await probeMediaRetry(outputPath)
      if (!finalProbe.ok || size < 1024) {
        throw new Error(
          `Hedef dosya doğrulanamadı (${size} B): ${finalProbe.stderr || ffmpegStderrTail(15) || 'ffprobe hatası'}`
        )
      }
      if (!finalProbe.videoCodec) {
        throw new Error(`Çıktıda video akışı yok (ffprobe): ${ffmpegStderrTail(15) || 'video akışı bulunamadı'}`)
      }
      if (!finalProbe.audioCodec) {
        throw new Error(`Çıktıda ses akışı yok (ffprobe): ${ffmpegStderrTail(15) || 'ses akışı bulunamadı'}`)
      }
      send({
        phase: 'done',
        percent: 100,
        message: `Hazır! ${(size / 1024 / 1024).toFixed(1)} MB · ${finalProbe.width}x${finalProbe.height} · ${
          finalProbe.videoCodec
        } + ${finalProbe.audioCodec}`,
        outputPath
      })
      return { ok: true, outputPath, warnings }
    } catch (err) {
      const aborted = job_.aborted
      // v1.0.7: iptal edilmiş render YARIM MP4 bırakmaz
      if (aborted) {
        try {
          rmSync(outputPath, { force: true })
        } catch {
          /* dosya zaten yok */
        }
      }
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
      // Geçici klasör (kare dizisi dahil) her durumda temizlenir
      try {
        rmSync(workDir, { recursive: true, force: true, maxRetries: 3 })
      } catch {
        /* temizlik hatası render sonucunu etkilemez */
      }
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

  /**
   * v1.0.7: KAPAK FOTOĞRAFI (PNG) — videonun TEMİZ açılış karesi (giriş
   * kartı: @kanal künyesi, format şeridi, ayraç, kalın başlık, Konu/Zorluk
   * damgaları) 1080×1920 çözünürlükte diske yazılır. Ekran görüntüsü DEĞİL,
   * gerçek Remotion karesi (renderStill) → yazı tipleri/renkler birebir.
   */
  ipcMain.handle('cover:export', async (_e, job: RenderJob): Promise<{ ok: boolean; outputPath?: string; error?: string }> => {
    try {
      const renderer = await import('@remotion/renderer')
      const { selectComposition, renderStill } = renderer
      const timeline = timelineFor(job.template, job.content, job.render)
      const inputProps = {
        content: job.content,
        lang: job.lang ?? 'tr',
        channel: (job.channel ?? '').trim() || channelFor(job.lang ?? 'tr'),
        theme: job.theme,
        render: job.render,
        voice: job.voice,
        // v1.1.0: kapak PNG'si de özel konumlarla birebir aynı kareyi üretir
        layout: { offsets: job.layout ?? {} }
      }
      const browserExecutable = resolveBrowserExecutable()
      const chromiumOptions = {
        enableMultiProcessOnLinux: process.platform !== 'linux' ? true : undefined,
        gl: 'swangle' as const
      }
      const { server, url } = await startBundleServer()
      try {
        const composition = await selectComposition({
          serveUrl: url,
          id: COMPOSITION_IDS[job.template],
          inputProps,
          browserExecutable,
          chromiumOptions,
          logLevel: 'error'
        })
        // Giriş kartı animasyonu ~0,6 sn'de oturur; kartın TAM göründüğü kare
        const frame = Math.max(1, Math.min(Math.max(1, timeline.introFrames - 1), Math.round(timeline.fps * 1.0)))

        const win = getWindow()
        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
        const defaultName = `${FILE_PREFIX[job.template]}-Kapak-${stamp}.png`
        const baseDir = job.outputDir?.trim() || store.get().lastExportDir || app.getPath('pictures')
        const save = await dialog.showSaveDialog(win ?? undefined!, {
          title: 'Kapak fotoğrafını kaydet (PNG)',
          defaultPath: join(baseDir, defaultName),
          filters: [{ name: 'PNG görsel', extensions: ['png'] }]
        })
        if (save.canceled || !save.filePath) return { ok: false, error: 'Kayıt iptal edildi.' }

        await renderStill({
          serveUrl: url,
          composition,
          inputProps,
          frame,
          output: save.filePath,
          imageFormat: 'png',
          scale: 1,
          browserExecutable,
          chromiumOptions,
          timeoutInMilliseconds: 120000,
          logLevel: 'error'
        })
        if (!existsSync(save.filePath) || statSync(save.filePath).size < 1024) {
          return { ok: false, error: 'Kapak PNG üretilemedi (dosya boş).' }
        }
        return { ok: true, outputPath: save.filePath }
      } finally {
        try {
          server.close()
        } catch {
          /* sunucu zaten kapalı */
        }
      }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })
}


/** FFmpeg stderr kuyruğunu tek satırda özetler (hata mesajı için). */
function stderrTail(stderr: string, lines = 15): string {
  return (stderr || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2)
    .slice(-lines)
    .join('\n')
}

/**
 * FFmpeg hatasında GERÇEK komutu ve logun son 15 satırını birleştirir;
 * kullanıcı neyin çalıştırıldığını ve neden patladığını görebilir.
 */
function ffmpegFailure(what: string, args: string[], stderr: string): string {
  return `${what}.\nKomut: ${resolveFfmpeg()} ${args.map((a) => (a.includes(' ') ? `"${a}"` : a)).join(' ')}\nFFmpeg logu (son 15 satır):\n${
    stderrTail(stderr) || ffmpegStderrTail(15) || '(log yok)'
  }`
}

/** Bir ikilinin varlığını ve (POSIX'ta) çalıştırılabilirliğini tanımlar. */
function describeBinary(path: string): { ok: boolean; detail: string } {
  if (!path) return { ok: false, detail: '(yol boş)' }
  if (path === 'ffmpeg' || path === 'ffprobe') {
    return { ok: false, detail: `${path} → sistem PATH'inde aranacak ama paketle doğrulanamadı` }
  }
  if (!existsSync(path)) return { ok: false, detail: `${path} → DOSYA YOK` }
  try {
    accessSync(path, fsConstants.X_OK)
    return { ok: true, detail: `${path} → var, çalıştırılabilir` }
  } catch {
    if (process.platform === 'win32') {
      return { ok: true, detail: `${path} → var (Windows: izin bit'i kontrol edilmez)` }
    }
    return { ok: false, detail: `${path} → var ama ÇALIŞTIRILAMAZ (izin yok)` }
  }
}

/**
 * FFmpeg + FFprobe ikililerini render'dan ÖNCE doğrular. Paketlenmiş
 * uygulamada dosyalar `resources/ffmpeg` (asar dışı) altında olmalıdır; eksik
 * veya izinsiz ikili, anlaşılır bir hata mesajıyla erkenden yakalanır.
 */
function assertFfmpegUsable(): void {
  const ffmpeg = describeBinary(resolveFfmpeg())
  const ffprobe = describeBinary(resolveFfprobe())
  if (ffmpeg.ok && ffprobe.ok) return
  throw new Error(
    [
      'FFmpeg/FFprobe ikilileri kullanılamıyor:',
      `  ffmpeg : ${ffmpeg.detail}`,
      `  ffprobe: ${ffprobe.detail}`,
      'Kurulumda resources/ffmpeg klasörünün app.asar.unpacked içine açıldığından emin olun;',
      'geliştirme ortamında "npm install" çalıştırın.'
    ].join('\n')
  )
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
