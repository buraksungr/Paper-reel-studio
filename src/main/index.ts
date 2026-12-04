import { APP_VERSION } from '@shared/version'
import { app, BrowserWindow, shell, ipcMain, protocol, nativeImage } from 'electron'
import { join, normalize, extname } from 'node:path'
import { existsSync, statSync, readFileSync, appendFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolveBundleDir } from './services/render'

protocol.registerSchemesAsPrivileged([
  { scheme: 'studio', privileges: { stream: true, supportFetchAPI: true, corsEnabled: true, standard: false } }
])

const STUDIO_MIME: Record<string, string> = {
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
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.css': 'text/css',
  '.js': 'text/javascript'
}

/**
 * studio://public/<yol> → <bundle>/public/<yol>
 * Tampon tabanlı protokol: iptal/seek durumunda "writable stream closed"
 * hatası üreten akış yanıtı yerine tek parça tampon döner.
 */
function registerStudioProtocol() {
  protocol.registerBufferProtocol('studio', (request, callback) => {
    try {
      const url = new URL(request.url)
      const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '')
      const base = join(resolveBundleDir(), 'public')
      const filePath = normalize(join(base, rel))
      if (!filePath.startsWith(base) || !existsSync(filePath) || !statSync(filePath).isFile()) {
        callback({ data: Buffer.from('not found'), mimeType: 'text/plain' })
        return
      }
      callback({
        data: readFileSync(filePath),
        mimeType: STUDIO_MIME[extname(filePath).toLowerCase()] ?? 'application/octet-stream'
      })
    } catch {
      callback({ data: Buffer.from('error'), mimeType: 'text/plain' })
    }
  })
}
import { createSettingsStore } from './store'
import { registerContentHandlers } from './services/gemini'
import { registerTtsHandlers } from './services/tts'
import { registerRenderHandlers } from './services/render'
import { registerAudioHandlers } from './services/audio'
import { registerSystemHandlers } from './services/system'

const isDev = !app.isPackaged

function resolvePreload(): string {
  return join(__dirname, '../preload/index.js')
}

/** CSP: renderer yalnızca uygulama içi + Google AI Studio'ya bağlanır. */
function hardenWindow(win: BrowserWindow) {
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url).catch(() => undefined)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    if (devUrl && url.startsWith(devUrl)) return
    if (url.startsWith('file://')) return
    event.preventDefault()
    shell.openExternal(url).catch(() => undefined)
  })
}

/**
 * v1.5.1: renderer çökme günlüğü — userData/renderer-crash.log (eklemeli).
 * Günlük yazımı ASLA ana süreci çökertmez (try/catch); dosya 1 MB'ı aşarsa
 * sıfırdan başlar (sonsuz büyüme yok).
 */
function logRendererCrash(detail: string) {
  try {
    const dir = app.getPath('userData')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, 'renderer-crash.log')
    if (existsSync(file) && statSync(file).size > 1_000_000) {
      writeFileSync(file, `[${new Date().toISOString()}] log rotated (1 MB aşıldı)\n`, 'utf8')
    }
    appendFileSync(file, `[${new Date().toISOString()}] ${detail}\n`, 'utf8')
  } catch {
    /* günlük ikincildir — yut */
  }
}

/** Özel uygulama ikonu: pakette resources/icon.ico, geliştirmede build/icon.ico */
function resolveAppIcon(): string | undefined {
  const { existsSync } = require('node:fs') as typeof import('node:fs')
  const candidates = [
    join(process.resourcesPath ?? '', 'icon.ico'),
    join(process.resourcesPath ?? '', 'icon.png'),
    join(app.getAppPath(), 'build', 'icon.ico'),
    join(process.cwd(), 'build', 'icon.ico'),
    join(process.cwd(), 'build', 'icon.png')
  ]
  return candidates.find((c) => c && existsSync(c))
}

async function createWindow() {
  const iconPath = resolveAppIcon()
  const win = new BrowserWindow({
    icon: iconPath ? nativeImage.createFromPath(iconPath) : undefined,
    width: 1580,
    height: 980,
    minWidth: 1180,
    minHeight: 760,
    show: false,
    backgroundColor: '#F5F3E8',
    // v1.4.1: pencere başlığında sürüm görünür
    title: `Paper Reel Studio v${APP_VERSION}`,
    autoHideMenuBar: true,
    // v1.0.5: çerçevesiz pencere — macOS tarzı trafik ışığı düğmeleri ve
    // sürüklenebilir üst bar uygulama içinde çizilir (renderer/App.tsx).
    frame: false,
    webPreferences: {
      preload: resolvePreload(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false
    }
  })

  // v1.5.1: renderer çökmeleri KULLANICI KLASÖRÜNDEKİ günlüğe yazılır —
  // siyah ekran raporlarında neden artık tek dosyadan okunabilir.
  win.webContents.on('render-process-gone', (_e, details) => {
    logRendererCrash(`render-process-gone reason=${details.reason} exitCode=${details.exitCode}`)
  })
  win.webContents.on('did-fail-load', (_e, errorCode, errorDescription, validatedURL) => {
    logRendererCrash(`did-fail-load code=${errorCode} desc=${errorDescription} url=${validatedURL}`)
  })
  win.webContents.on('unresponsive', () => logRendererCrash('unresponsive'))
  win.webContents.on('console-message', (event) => {
    // Electron 38: ayrıntılar olay nesnesinde (level 3 = error)
    const lvl = (event as unknown as { level?: number }).level
    if (lvl !== undefined && lvl >= 3) {
      const msg = String((event as unknown as { message?: string }).message ?? '')
      if (/Maximum update depth|getSnapshot|Minified React error/i.test(msg)) logRendererCrash(`console-error ${msg.slice(0, 400)}`)
    }
  })

  win.on('ready-to-show', () => win.show())
  // Üst bardaki yeşil düğmenin simgesi (⤢ / ❐) için durum yayınlanır
  win.on('maximize', () => win.webContents.send('window:maximizedChanged', true))
  win.on('unmaximize', () => win.webContents.send('window:maximizedChanged', false))
  hardenWindow(win)

  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl && isDev) {
    await win.loadURL(devUrl)
  } else {
    await win.loadFile(join(__dirname, '../renderer/index.html'))
  }
  return win
}

app.whenReady().then(async () => {
  registerStudioProtocol()
  const settings = createSettingsStore()
  const win = await createWindow()

  registerSystemHandlers(settings)
  registerContentHandlers(settings)
  registerTtsHandlers(settings)
  registerAudioHandlers(settings)
  registerRenderHandlers(settings, () => win)

  // v1.0.5: pencere kontrolleri (trafik ışıkları) — güvenli preload/IPC
  ipcMain.handle('window:minimize', () => {
    if (!win.isDestroyed()) win.minimize()
  })
  ipcMain.handle('window:toggleMaximize', () => {
    if (win.isDestroyed()) return false
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
    return win.isMaximized()
  })
  ipcMain.handle('window:close', () => {
    if (!win.isDestroyed()) win.close()
  })
  ipcMain.handle('window:isMaximized', () => !win.isDestroyed() && win.isMaximized())

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    platform: process.platform,
    packaged: app.isPackaged,
    userData: app.getPath('userData'),
    resources: process.resourcesPath
  }))

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

process.on('uncaughtException', (err) => {
  console.error('[main] uncaught:', err)
})

