import React, { useEffect } from 'react'
import { APP_VERSION } from '@shared/version'
import { useStudio } from './store'
import { stopAllPreviewAudio } from './audioGuard'
import { LeftPanel } from './components/LeftPanel'
import { PreviewPanel } from './components/PreviewPanel'
import { RightPanel } from './components/RightPanel'

const TEMPLATE_NAMES: Record<string, string> = {
  quiz: 'Çoktan Seçmeli Yarışma',
  crossword: 'Kare Bulmaca',
  duel: 'İkili Düello',
  order: 'Kronolojik Sıralama',
  shell: 'Bardakta Top',
  clue: 'Ünlüyü Tanı',
  arrowword: 'Gazete Kupürü — Çengel Bulmaca',
  passaparola: 'Bilgi Çarkı'
}

export const App: React.FC = () => {
  const { init, loaded, themeMode, setThemeMode, template, toast, notify, settings, patchSettings, audioEpoch } = useStudio()

  useEffect(() => {
    void init()
  }, [init])

  /**
   * Şablon geçişinde önizlemede çalan TÜM sesler anında durdurulur; eski
   * şablonun seslendirmesi yeni şablonun üstüne binmez.
   */
  useEffect(() => {
    stopAllPreviewAudio()
  }, [template, audioEpoch])

  // Sekme/pencere odağı kaybolunca önizleme sesleri durur (ses taşması olmaz)
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) stopAllPreviewAudio()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', () => stopAllPreviewAudio())
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => notify(null), 4200)
    return () => clearTimeout(t)
  }, [toast, notify])

  if (!loaded) {
    return (
      <div className="app" style={{ alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <div className="topbar logo" style={{ width: 44, height: 44 }}>
          <span className="grid2">
            <i /> <i /> <i /> <i />
          </span>
        </div>
        <h1 style={{ fontSize: 16 }}>Paper Reel Studio</h1>
        <p className="hint">Yükleniyor…</p>
      </div>
    )
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="logo">
          <span className="grid2">
            <i /> <i /> <i /> <i />
          </span>
          <span className="play" />
        </div>
        <div>
          <h1>
            Paper Reel Studio <span className="version-badge" title="Sürüm">v{APP_VERSION}</span>
          </h1>
        </div>
        <span className="sub">{TEMPLATE_NAMES[template]}</span>
        <div className="spacer" />
        <div className="segmented" role="group" aria-label="Dil / kanal modu" title="Kanal adı ve video dili">
          <button
            className={settings.language === 'tr' ? 'on' : ''}
            onClick={() => patchSettings({ language: 'tr' })}
          >
            TR · {settings.channelTr || 'CluePaperTR'}
          </button>
          <button
            className={settings.language === 'en' ? 'on' : ''}
            onClick={() => patchSettings({ language: 'en' })}
          >
            EN · {settings.channelEn || 'CluePaper'}
          </button>
        </div>
        <div className="segmented" role="group" aria-label="Görünüm modu">
          <button className={themeMode === 'light' ? 'on' : ''} onClick={() => setThemeMode('light')}>
            ☀ Açık
          </button>
          <button className={themeMode === 'dark' ? 'on' : ''} onClick={() => setThemeMode('dark')}>
            ☾ Koyu
          </button>
        </div>
      </header>
      <div className="body">
        <LeftPanel />
        <PreviewPanel />
        <RightPanel />
      </div>
      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  )
}
