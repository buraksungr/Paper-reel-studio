import React, { useEffect, useState } from 'react'
import { APP_VERSION } from '@shared/version'
import { useStudio } from './store'
import { stopAllPreviewAudio } from './audioGuard'
import { LeftPanel } from './components/LeftPanel'
import { PreviewPanel } from './components/PreviewPanel'
import { RightPanel } from './components/RightPanel'

/**
 * v1.6.0: üst bardaki alt başlık. Kaldırılan altı şablon (Bardakta Top,
 * Çengel Bulmaca, Hızlı İşlem, Büyükten Küçüğe, Kelime Tahmini, Mini Sudoku)
 * bu listede yok — adlar `TEMPLATE_META` ile aynıdır.
 */
const TEMPLATE_NAMES: Record<string, string> = {
  quiz: 'Çoktan Seçmeli Yarışma',
  crossword: 'Kare Bulmaca',
  duel: 'İkili Düello',
  order: 'Kronolojik Sıralama',
  clue: 'Ünlüyü Tanı',
  passaparola: 'Bilgi Çarkı',
  // v1.5.0
  proverb: 'Atasözü Tamamla',
  myth: 'Mit mi Gerçek mi?',
  odd: 'Farklı Olanı Bul',
  anagram: 'Karışık Harfler',
  match: 'Eşleştir',
  flag: 'Ülkeyi Bil',
  // v1.6.0
  sequence: 'Sıradaki Sayı',
  map: 'Harita Tanı',
  falseone: 'Yanlış Hangisi?'
}

/** v1.0.5: gerçek şeffaf PNG logo (build/icon.png ile aynı çizim). */
const LOGO_SRC = `${(typeof window !== 'undefined' && window.__ASSET_BASE__) || './'}logo.png`

export const App: React.FC = () => {
  const { init, loaded, themeMode, setThemeMode, template, toast, notify, settings, patchSettings, audioEpoch, legacyRemoved, dismissLegacyRemoved } = useStudio()

  /**
   * v1.0.5: macOS tarzı pencere kontrolleri (trafik ışıkları).
   * Yalnızca Electron'da görünür (preload `window.native: true`); web
   * önizlemede kontroller gizlenir ve hiçbir çağrı hata üretmez.
   */
  const winCtl = typeof window !== 'undefined' ? window.studio?.window : undefined
  const nativeWin = Boolean(winCtl?.native)
  const [maximized, setMaximized] = useState(false)
  const [winFocused, setWinFocused] = useState(true)

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    if (!nativeWin || !winCtl) return undefined
    let unsub: (() => void) | undefined
    winCtl.isMaximized().then(setMaximized).catch(() => undefined)
    try {
      unsub = winCtl.onMaximizeChange(setMaximized)
    } catch {
      /* web/eksik köprü: yoksay */
    }
    const onFocus = () => setWinFocused(true)
    const onBlur = () => setWinFocused(false)
    window.addEventListener('focus', onFocus)
    window.addEventListener('blur', onBlur)
    return () => {
      unsub?.()
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('blur', onBlur)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nativeWin])

  const toggleMaximize = () => {
    if (!winCtl) return
    winCtl.toggleMaximize().then(setMaximized).catch(() => undefined)
  }

  /** Üst barda çift tıklama: boş alanlarda büyüt/küçült (kontrollerde değil). */
  const onTopbarDoubleClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!nativeWin) return
    const t = e.target as HTMLElement
    if (t.closest('button, input, select, a, .segmented, .traffic-lights')) return
    toggleMaximize()
  }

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
        <img className="logo-img" style={{ width: 44, height: 44 }} src={LOGO_SRC} alt="" draggable={false} />
        <h1 style={{ fontSize: 16 }}>Paper Reel Studio</h1>
        <p className="hint">Yükleniyor…</p>
      </div>
    )
  }

  return (
    <div className="app">
      <header className="topbar" onDoubleClick={onTopbarDoubleClick}>
        {/* v1.0.5: Apple/macOS trafik ışıkları — kapat / küçült / büyüt */}
        {nativeWin ? (
          <div className={`traffic-lights${winFocused ? '' : ' blurred'}`}>
            <button className="tl tl-close" title="Kapat" aria-label="Pencereyi kapat" onClick={() => winCtl?.close().catch(() => undefined)}>
              <span>×</span>
            </button>
            <button className="tl tl-min" title="Simge durumuna küçült" aria-label="Küçült" onClick={() => winCtl?.minimize().catch(() => undefined)}>
              <span>−</span>
            </button>
            <button
              className="tl tl-max"
              title={maximized ? 'Önceki boyut' : 'Tam ekran'}
              aria-label={maximized ? 'Önceki boyut' : 'Tam ekran'}
              onClick={toggleMaximize}
            >
              <span>⤢</span>
            </button>
          </div>
        ) : null}
        <img className="logo-img" src={LOGO_SRC} alt="Paper Reel Studio" draggable={false} />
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
      {/*
        v1.6.0 GÖÇ UYARISI: eski kayıtlarda kaldırılan bir şablon bulunduysa
        kullanıcıya AÇIKÇA söylenir (çökme yok, Kullanıldı geçmişi korunur).
      */}
      {legacyRemoved.length > 0 ? (
        <div className="legacy-removed" role="status">
          <b>Bu şablon kaldırıldı:</b> {legacyRemoved.join(', ')} — v1.6.0 ile bu şablonlar
          uygulamadan çıkarıldı. Eski kayıtlarınız çökmez: “Kullanıldı” geçmişiniz aynen
          korundu, ilgili öğeleri dışa aktarmaya/kopyalamaya devam edebilirsiniz. Yeni üretim
          için soldaki listeden kalan şablonlardan birini seçin.
          <button className="btn tiny ghost" onClick={dismissLegacyRemoved}>
            Anladım
          </button>
        </div>
      ) : null}
      <div className="body">
        <LeftPanel />
        <PreviewPanel />
        <RightPanel />
      </div>
      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  )
}
