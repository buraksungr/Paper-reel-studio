import React, { useEffect } from 'react'
import { useStudio } from './store'
import { LeftPanel } from './components/LeftPanel'
import { PreviewPanel } from './components/PreviewPanel'
import { RightPanel } from './components/RightPanel'
import { SettingsModal } from './components/SettingsModal'

export const App: React.FC = () => {
  const { init, loaded, setSettingsOpen, settings, toast, notify } = useStudio()

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => notify(null), 4200)
    return () => clearTimeout(t)
  }, [toast, notify])

  if (!loaded) {
    return (
      <div className="app" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div className="logo-badge">PR</div>
        <h1 style={{ fontFamily: 'Fraunces, Georgia, serif', fontWeight: 900 }}>Paper Reel Studio</h1>
        <p className="hint">Yükleniyor…</p>
      </div>
    )
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="logo-badge">PR</div>
        <div>
          <h1>Paper Reel Studio</h1>
          <span className="sub">9:16 Yarışma & Bulmaca Reels Üreticisi</span>
        </div>
        <div className="spacer" />
        <span className="sub" style={{ marginRight: 6 }}>
          Zemin: {settings.theme.background}
        </span>
        <button className="btn" onClick={() => setSettingsOpen(true)}>
          ⚙ Ayarlar
        </button>
      </header>
      <div className="body">
        <LeftPanel />
        <PreviewPanel />
        <RightPanel />
      </div>
      <SettingsModal />
      {toast ? (
        <div
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 22,
            transform: 'translateX(-50%) rotate(-1deg)',
            background: '#1E1E1E',
            color: '#fff',
            padding: '10px 18px',
            fontFamily: "'DM Sans', sans-serif",
            fontWeight: 700,
            fontSize: 13,
            border: '3px solid #F5F3E8',
            zIndex: 200,
            maxWidth: '70vw'
          }}
        >
          {toast}
        </div>
      ) : null}
    </div>
  )
}
