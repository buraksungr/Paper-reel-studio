/**
 * v1.5.1 — UI sonsuz-döngü kapısı paketi (yalnızca doğrulama; uygulamaya girmez).
 * DEV React (minified değil) + gerçek store + gerçek RightPanel + mock IPC:
 * jsdom altında monte edilip "Maximum update depth exceeded" (React #185) ve
 * "getSnapshot should be cached" üreten seçici kalıpları yakalanır.
 * CJS biçiminde paketlenir (xlsx dinamik require kullanır).
 */
export { useStudio, contentFor, rawSlotFor } from '../../../src/renderer/store'
export { installMockStudio } from '../../../src/renderer/mockStudio'
export { RightPanel } from '../../../src/renderer/components/RightPanel'
export { ErrorBoundary } from '../../../src/renderer/components/ErrorBoundary'
export { TEMPLATE_IDS } from '../../../src/shared/types'
export { APP_VERSION } from '../../../src/shared/version'
export * as React from 'react'
export { createRoot } from 'react-dom/client'
