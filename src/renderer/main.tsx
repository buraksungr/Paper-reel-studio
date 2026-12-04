import React from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { installMockStudio } from './mockStudio'
import './styles.css'

/**
 * Statik dosya tabanı:
 * - Paketlenmiş Electron (file://): studio://public/ özel şeması
 * - Dev / web önizleme: './' (vite publicDir)
 */
if (!window.studio) {
  installMockStudio()
  window.__ASSET_BASE__ = './'
} else if (window.location.protocol === 'file:') {
  window.__ASSET_BASE__ = 'studio://public/'
} else {
  window.__ASSET_BASE__ = './'
}

const container = document.getElementById('root')
if (container) {
  createRoot(container).render(
    <React.StrictMode>
      {/* v1.5.1: bir bileşen çökerse pencere siyah kalmaz — uyarı + kurtarma */}
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>
  )
}
