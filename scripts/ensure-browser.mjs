/**
 * Render için gereken headless Chromium'u Remotion'un kendi indiricisiyle
 * hazırlar (node_modules/.remotion/...). CI'da prepare-chromium.mjs bu
 * ikiliyi pakete gömülecek klasöre kopyalar.
 */
import { ensureBrowser } from '@remotion/renderer'

const status = await ensureBrowser({ browser: 'chrome-headless-shell', logLevel: 'info' })
console.log('[ensure-browser] durum:', status)
