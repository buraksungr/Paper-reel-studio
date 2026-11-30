import React from 'react'
import type { CSSProperties } from 'react'
import { COLORS, FONTS } from '@shared/theme'

/**
 * Ekteki referans görseldeki hafif eğimli kırmızı dairesel rozet.
 * "HOW WELL DID YOU DO?" rozetinin birebir karşılığı.
 */
export const RedBadge: React.FC<{
  /** Rozet içinde büyük gösterilen değer (örn. geri sayım sayısı) */
  value?: string | number
  /** Küçük üst etiket */
  label?: string
  /** Küçük alt etiket */
  sublabel?: string
  size?: number
  rotate?: number
  style?: CSSProperties
  /** Sayı değişiminde pop efekti (0–1) */
  pop?: number
  /**
   * v1.0.3: YALNIZCA ortalanmış kalp ikonu çiz (hiç yazı yok).
   * Beğen & takip et fazında kullanılır — eskiden "BEĞEN & TAKİP ET" yazısı
   * kırmızı çemberden taşıyordu; ana CTA kartı mesajı zaten gösterdiği için
   * rozet sadece ikon taşır.
   */
  iconOnly?: boolean
}> = ({ value, label, sublabel, size = 210, rotate = -9, style, pop = 0, iconOnly = false }) => {
  const scale = 1 + Math.sin(Math.min(1, Math.max(0, pop)) * Math.PI) * 0.11
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        backgroundColor: COLORS.red,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        transform: `rotate(${rotate}deg) scale(${scale})`,
        color: COLORS.badgeText,
        textAlign: 'center',
        padding: size * 0.1,
        boxSizing: 'border-box',
        // Çemberden TEK PİKSEL bile taşmasın: içerik kırpılır ve asla
        // çemberin kutusunu büyütmez.
        overflow: 'hidden',
        flex: '0 0 auto',
        ...style
      }}
    >
      {iconOnly ? (
        <span
          aria-hidden
          style={{
            fontFamily: FONTS.sans,
            fontSize: size * 0.4,
            lineHeight: 1,
            color: COLORS.badgeText,
            display: 'block',
            transform: `scale(${1 + Math.sin(Math.min(1, Math.max(0, pop)) * Math.PI) * 0.06})`
          }}
        >
          ♥
        </span>
      ) : null}
      {!iconOnly && label ? (
        <div
          style={{
            fontFamily: FONTS.sans,
            fontWeight: 800,
            fontSize: size * 0.088,
            letterSpacing: '0.06em',
            lineHeight: 1.15,
            textTransform: 'uppercase',
            opacity: 0.95
          }}
        >
          {label}
        </div>
      ) : null}
      {!iconOnly && value !== undefined ? (
        <div
          style={{
            fontFamily: FONTS.display,
            fontWeight: 900,
            fontSize: size * (String(value).length > 2 ? 0.33 : 0.46),
            lineHeight: 1,
            letterSpacing: '-0.03em',
            fontVariationSettings: '"SOFT" 40, "WONK" 1, "opsz" 70'
          }}
        >
          {value}
        </div>
      ) : null}
      {!iconOnly && sublabel ? (
        <div
          style={{
            fontFamily: FONTS.sans,
            fontWeight: 800,
            fontSize: size * 0.082,
            letterSpacing: '0.08em',
            lineHeight: 1.15,
            textTransform: 'uppercase',
            marginTop: size * 0.02,
            opacity: 0.95
          }}
        >
          {sublabel}
        </div>
      ) : null}
    </div>
  )
}

/** Üstteki kağıt şerit başlık (editoryal künye hissi) */
export const TopStrip: React.FC<{ text: string; right?: string; accent?: string }> = ({ text, right, accent }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottom: `5px solid ${COLORS.ink}`,
      paddingBottom: 18
    }}
  >
    <div
      style={{
        fontFamily: FONTS.sans,
        fontWeight: 800,
        fontSize: 34,
        letterSpacing: '0.16em',
        textTransform: 'uppercase',
        color: 'currentColor'
      }}
    >
      {text}
    </div>
    {right ? (
      <div
        style={{
          fontFamily: FONTS.sans,
          fontWeight: 800,
          fontSize: 30,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          color: accent ?? 'currentColor',
          opacity: accent ? 1 : 0.65
        }}
      >
        {right}
      </div>
    ) : null}
  </div>
)

/**
 * Kanal markası etiketi (CluePaperTR / CluePaper).
 * Videolarda "Paper Reel Studio" yazmaz; intro ve kapanışta kanal adı görünür.
 */
export const BrandTag: React.FC<{ name: string; size?: number }> = ({ name, size = 26 }) => {
  if (!name) return null
  return (
    <div
      style={{
        fontFamily: FONTS.sans,
        fontWeight: 800,
        fontSize: size,
        letterSpacing: '0.3em',
        textTransform: 'uppercase',
        color: COLORS.ink,
        borderBottom: `4px solid ${COLORS.ink}`,
        paddingBottom: 10
      }}
    >
      {name}
    </div>
  )
}
