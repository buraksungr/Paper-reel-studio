import { AbsoluteFill, staticFile } from 'remotion'
import type { CSSProperties, ReactNode } from 'react'
import { COLORS, FONTS } from '@shared/theme'

declare global {
  interface Window {
    /** Renderer (Electron / web önizleme) statik dosya tabanı; yoksa staticFile. */
    __ASSET_BASE__?: string
  }
}

/**
 * Statik dosya URL'si:
 * - Remotion bundle (gerçek render): staticFile() → bundle sunucusu
 * - Electron paketi: studio://public/ özel şeması
 * - Web önizleme / dev: './' (vite publicDir)
 */
export function assetUrl(path: string): string {
  if (typeof window !== 'undefined' && window.__ASSET_BASE__) {
    return `${window.__ASSET_BASE__}${path}`
  }
  return staticFile(path)
}

/** Yazı tipleri — paketlenmiş dosyalardan yükleniyor (internet gerekmez). */
export function fontCss(): string {
  return `
@font-face {
  font-family: 'Fraunces';
  src: url('${assetUrl('fonts/Fraunces.ttf')}') format('truetype');
  font-weight: 100 900;
  font-style: normal;
  font-display: block;
}
@font-face {
  font-family: 'DM Sans';
  src: url('${assetUrl('fonts/DMSans.ttf')}') format('truetype');
  font-weight: 100 1000;
  font-style: normal;
  font-display: block;
}
`
}

export const FONT_CSS = fontCss()

/**
 * v1.0.7: küresel sahne iç kısım geometrisi — Reels/Shorts arayüzü için
 * güvenli ölçek + dikey kaydırma. Tüm şablonlar PaperBackground üzerinden
 * bunu otomatik uygular (önizleme = MP4).
 */
export const STAGE = {
  /** İç tasarım ölçeği (kenarlardan ~%2,5 ekstra pay) */
  scale: 0.95,
  /** Kompozisyon hafifçe AŞAĞI kayar: üstte nefes payı */
  offsetY: 18
} as const

/**
 * v1.1.1: TAM TUVAL katman dönüşümü — STAGE iç kısmının ölçek/kaydırmasını
 * birebir tersine çevirir. Bu dönüşümü taşıyan katmanlar (CTA karartması,
 * giriş kartı dokusu) 1080×1920 tuvali KENARDAN KENARA kaplar; iç sahne
 * sınırında açık/koyu bant veya doku kopması oluşmaz.
 * Matematik: ebeveyn S_c(s)·T(dy) uyguladığı için çocuk T(−dy)·S_c(1/s)
 * uygularsa bileşke birim dönüşümdür (aynı merkezden ölçekleme).
 */
export const FULL_CANVAS_TRANSFORM = `translateY(${-STAGE.offsetY}px) scale(${1 / STAGE.scale})`

/** Video tuvalinin temel katmanı: düz krem zemin + kağıt dokusu (çok hafif). */
export const PaperBackground: React.FC<{
  background: string
  /** Zemin üzerindeki yazı rengi (varsayılan koyu mürekkep) */
  fontColor?: string
  children?: ReactNode
  style?: CSSProperties
}> = ({ background, fontColor, children, style }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: background, color: fontColor ?? COLORS.ink, ...style }}>
      <style dangerouslySetInnerHTML={{ __html: fontCss() }} />
      <AbsoluteFill
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 12%, rgba(30,30,30,0.035) 0%, rgba(30,30,30,0) 45%), radial-gradient(circle at 82% 88%, rgba(30,30,30,0.045) 0%, rgba(30,30,30,0) 50%)',
          pointerEvents: 'none'
        }}
      />
      {/* v1.0.7: SAHNE İÇ KISMI — tasarım hafifçe küçültülüp aşağı kaydırılır:
          içerik asla sol/sağ kenara yapışmaz, üst başlıklar durum çubuğundan
          nefes payı alır, alt rozetler platform kontrollerinden uzaklaşır.
          Zemin (krem kağıt + doku) tam ölçekte kalır. */}
      <AbsoluteFill
        // v1.1.0: Nesne Taşıma Modu sürüklemesi bu kökün gerçek ekran
        // genişliğini 1080 tasarım pikseline oranlayarak 1:1 çalışır
        data-stage-root="1080"
        style={{ transform: `scale(${STAGE.scale}) translateY(${STAGE.offsetY}px)` }}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

/**
 * Yazı rengi mirası: token'lar `currentColor` kullanır.
 * - Zemin üzerindeki metinler PaperBackground'un `fontColor` değerini miras alır.
 * - Beyaz/kutulu yüzeyler kendi `color` değerini (inkOn) set eder; böylece
 *   beyaz dolgu içindeki yazılar font renginden bağımsız okunaklı kalır.
 */
export const display: CSSProperties = {
  fontFamily: FONTS.display,
  fontWeight: 900,
  color: 'currentColor',
  letterSpacing: '-0.02em',
  fontVariationSettings: '"SOFT" 40, "WONK" 1, "opsz" 60'
}

export const sans: CSSProperties = {
  fontFamily: FONTS.sans,
  color: 'currentColor',
  fontWeight: 500
}

/** Ekteki görseldeki ince siyah çerçeveli beyaz kutular. */
export const box: CSSProperties = {
  backgroundColor: COLORS.white,
  border: `5px solid ${COLORS.ink}`,
  boxShadow: 'none',
  borderRadius: 0
}
