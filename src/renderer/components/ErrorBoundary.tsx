import React from 'react'
import { useStudio } from '../store'

/**
 * v1.5.1 — UYGULAMA SEVİYESİNDE HATA SINIRI.
 *
 * Bir bileşen ağacı çökerse pencere SİYAH/BOŞ kalmaz: kısa bir uyarı,
 * hatanın metni ve iki kurtarma eylemi gösterilir:
 *  - "Yeniden dene": ağaç olduğu gibi yeniden monte edilir (state korunur).
 *  - "Ayarları sıfırla (verilerimi koru)": içerik yuvaları fabrika örneklerine
 *    döner; KULLANICI VERİSİ (Kullanıldı geçmişi, pinler, API anahtarları,
 *    ayarlar, tema) SİLİNMEZ.
 *
 * Hata ayrıca console.error ile günlüğe düşer; Electron main süreci
 * render-process-gone / did-fail-load olaylarını userData/renderer-crash.log
 * dosyasına yazar (main/index.ts).
 */
interface Props {
  children: React.ReactNode
}
interface State {
  error: Error | null
  /** "Yeniden dene" her tıklamada artar → alt ağaç temiz remount olur */
  attempt: number
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null, attempt: 0 }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    // Geliştirme modunda tam bileşen yığını; pakette de izlenebilir kayıt
    console.error('[PaperReelStudio] UI çöktü — hata sınırı devrede:', error, info?.componentStack)
    try {
      localStorage.setItem('prs-last-crash', JSON.stringify({ at: Date.now(), message: String(error?.message ?? error) }).slice(0, 2000))
    } catch {
      /* localStorage dolu/erişilemez: yoksay */
    }
  }

  private retry = (): void => {
    this.setState((s) => ({ error: null, attempt: s.attempt + 1 }))
  }

  private resetKeepData = (): void => {
    try {
      // store eylemi: yuvalar fabrika örneklerine; kullanıcı verisi korunur
      useStudio.getState().crashReset()
    } catch (err) {
      console.error('[PaperReelStudio] crashReset başarısız:', err)
    }
    this.setState((s) => ({ error: null, attempt: s.attempt + 1 }))
  }

  render(): React.ReactNode {
    const { error, attempt } = this.state
    if (!error) return <React.Fragment key={attempt}>{this.props.children}</React.Fragment>
    return (
      <div
        role="alert"
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#F5F3E8',
          padding: 24,
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif'
        }}
      >
        <div
          style={{
            maxWidth: 560,
            width: '100%',
            background: '#fff',
            border: '1.5px solid #1E1E1E',
            borderRadius: 14,
            padding: '22px 24px'
          }}
        >
          <div style={{ fontWeight: 800, fontSize: 18, color: '#1E1E1E' }}>⚠️ Arayüz beklenmedik bir hata verdi</div>
          <p style={{ margin: '10px 0 4px', fontSize: 13, color: '#444', lineHeight: 1.5 }}>
            Uygulama çökmedi; yalnızca bu ekran çizilemedi. Önce yeniden denemeyi deneyin — verileriniz (Kullanıldı
            geçmişi, pinler, API anahtarları, ayarlar) her iki durumda da korunur.
          </p>
          <pre
            style={{
              margin: '10px 0 14px',
              padding: 10,
              background: '#F6F5EF',
              border: '1px solid #DDD9C8',
              borderRadius: 8,
              fontSize: 11.5,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              maxHeight: 140,
              overflow: 'auto',
              color: '#8A2B22'
            }}
          >
            {String(error?.message ?? error)}
          </pre>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              onClick={this.retry}
              style={{
                flex: 1,
                minWidth: 160,
                padding: '10px 14px',
                borderRadius: 10,
                border: '1.5px solid #1E1E1E',
                background: '#1E1E1E',
                color: '#fff',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              ↻ Yeniden dene
            </button>
            <button
              onClick={this.resetKeepData}
              style={{
                flex: 1,
                minWidth: 200,
                padding: '10px 14px',
                borderRadius: 10,
                border: '1.5px solid #1E1E1E',
                background: '#fff',
                color: '#1E1E1E',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Ayarları sıfırla (verilerimi koru)
            </button>
          </div>
          <p style={{ margin: '12px 0 0', fontSize: 11, color: '#777' }}>
            Sorun sürerse ayrıntı: %APPDATA%/Paper Reel Studio/renderer-crash.log
          </p>
        </div>
      </div>
    )
  }
}
