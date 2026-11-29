import { app, BrowserWindow, shell, ipcMain, protocol, net, nativeImage } from 'electron'
import { join, normalize } from 'node:path'
import { existsSync, statSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolveBundleDir } from './services/render'

protocol.registerSchemesAsPrivileged([
  { scheme: 'studio', privileges: { stream: true, supportFetchAPI: true, corsEnabled: true, standard: false } }
])

/**
 * studio://public/<yol> → <bundle>/public/<yol>
 * Renderer'ın font/sfx/audio dosyalarına paketlenmiş uygulamada erişimi.
 */
function registerStudioProtocol() {
  protocol.handle('studio', (request) => {
    const url = new URL(request.url)
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '')
    const base = join(resolveBundleDir(), 'public')
    const filePath = normalize(join(base, rel))
    if (!filePath.startsWith(base) || !existsSync(filePath) || !statSync(filePath).isFile()) {
      return new Response('not found', { status: 404 })
    }
    return net.fetch(pathToFileURL(filePath).toString())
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
    title: 'Paper Reel Studio',
    autoHideMenuBar: true,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      preload: resolvePreload(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false
    }
  })

  win.on('ready-to-show', () => win.show())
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

