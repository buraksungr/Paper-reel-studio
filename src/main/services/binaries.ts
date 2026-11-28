import { app } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

/**
 * FFmpeg / FFprobe ikili dosyalarının konumunu çözer.
 *
 * Paketlenmiş Windows uygulamasında ikililer `resources/ffmpeg/{ffmpeg,ffprobe}.exe`
 * altındadır (electron-builder `extraResources` ile kopyalanır). Geliştirme
 * ortamında npm paketlerindeki statik derlemeler kullanılır.
 */
function resourcesRoot(): string {
  if (app?.isPackaged) return join(process.resourcesPath, 'ffmpeg')
  return join(process.cwd(), 'resources', 'ffmpeg')
}

function binaryName(name: 'ffmpeg' | 'ffprobe'): string {
  return process.platform === 'win32' ? `${name}.exe` : name
}

function tryRequirePath(mod: string): string | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const resolved = require(mod) as string | { path?: string }
    const p = typeof resolved === 'string' ? resolved : resolved?.path
    if (p && existsSync(p)) return p
  } catch {
    /* yoksay */
  }
  return null
}

export function resolveFfmpeg(): string {
  const candidates = [join(resourcesRoot(), binaryName('ffmpeg'))]
  const fromPkg = tryRequirePath('ffmpeg-static')
  if (fromPkg) candidates.push(fromPkg)
  for (const c of candidates) if (existsSync(c)) return c
  return 'ffmpeg'
}

export function resolveFfprobe(): string {
  const candidates = [join(resourcesRoot(), binaryName('ffprobe'))]
  const fromPkg = tryRequirePath('ffprobe-static')
  if (fromPkg) candidates.push(fromPkg)
  for (const c of candidates) if (existsSync(c)) return c
  return 'ffprobe'
}

export function binariesInfo() {
  const ffmpeg = resolveFfmpeg()
  const ffprobe = resolveFfprobe()
  return {
    ffmpeg,
    ffprobe,
    ffmpegFound: existsSync(ffmpeg) || ffmpeg !== 'ffmpeg',
    ffprobeFound: existsSync(ffprobe) || ffprobe !== 'ffprobe'
  }
}
