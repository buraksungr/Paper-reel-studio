import React from 'react'
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { defaultCtaText } from '@shared/quizCta'
import type { VoiceSettings } from '@shared/types'
import { resolveSfxFiles, sfxVolumeFor } from '@shared/sfx'
import { display, sans, FULL_CANVAS_TRANSFORM } from '../styles'
import { wrapBalanced } from '../helpers'
import { Sequence } from 'remotion'
import { Sfx } from '../audio'

export interface CtaCardProps {
  /** Ara ekran dili */
  lang?: 'tr' | 'en'
  /** Kanal adı (@ ile gösterilir): CluePaperTR / CluePaper */
  channel: string
  /** CTA penceresinin başlangıç karesi (mutlak) — giriş animasyonu buradan */
  startFrame: number
  /** CTA penceresinin bitiş karesi (mutlak) — kart tam bu anda kapanır */
  endFrame: number
  /**
   * v1.0.5: ses ayarları — CTA geçiş efekti (whoosh) SFX modunda da çalar.
   * Seslendirme kapalıyken kartın açılışı SESSİZ kalmaz.
   */
  voice?: VoiceSettings
  /** Template-scoped copy override; leaves every other template's CTA unchanged. */
  textOverride?: string
  /** Restored historic card styling/copy for Quiz only. */
  variant?: 'default' | 'quiz'
}

/** Kalp (Beğen) ikonu — retro baskı rozeti */
const HeartIcon: React.FC<{ size: number; pop: number }> = ({ size, pop }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: '50%',
      backgroundColor: COLORS.red,
      border: `6px solid ${COLORS.ink}`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      transform: `scale(${interpolate(pop, [0, 1], [0.4, 1], { extrapolateRight: 'clamp' })})`,
      boxShadow: '0 10px 0 rgba(30,30,30,0.18)'
    }}
  >
    <span style={{ color: COLORS.badgeText, fontSize: size * 0.52, lineHeight: 1 }}>♥</span>
  </div>
)

/** Takip Et ikonu — kişi + artı */
const FollowIcon: React.FC<{ size: number; pop: number }> = ({ size, pop }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: '50%',
      backgroundColor: COLORS.highlight,
      border: `6px solid ${COLORS.ink}`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      transform: `scale(${interpolate(pop, [0, 1], [0.4, 1], { extrapolateRight: 'clamp' })})`,
      boxShadow: '0 10px 0 rgba(30,30,30,0.18)'
    }}
  >
    <span style={{ ...display, color: COLORS.ink, fontSize: size * 0.44, lineHeight: 1 }}>☺</span>
    <span
      style={{
        position: 'absolute',
        right: -10,
        bottom: -6,
        width: size * 0.38,
        height: size * 0.38,
        borderRadius: '50%',
        backgroundColor: COLORS.white,
        border: `4px solid ${COLORS.ink}`,
        color: COLORS.red,
        ...display,
        fontSize: size * 0.26,
        lineHeight: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      +
    </span>
  </div>
)

/**
 * CTA Ara Ekranı — yalnızca 1. soruda, geri sayım bitip doğru cevap
 * açıklanmadan hemen önce; sunucu beğen/takip et çağrısını okurken açılır.
 *
 * Süre CTA ses klibinin gerçek süresine birebir senkron: kart ctaStart'ta
 * pürüzsüzce açılır, ctaEnd'te (sunucu cümleyi bitirir bitirmez) kapanır ve
 * hemen ardından cevap açıklanır. 2. ve sonraki sorularda ASLA görünmez.
 */
export const CtaCard: React.FC<CtaCardProps> = ({ lang, channel, startFrame, endFrame, voice, textOverride, variant = 'default' }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const en = lang === 'en'
  const quizCard = variant === 'quiz'
  const cardHandle = channel

  const enter = spring({
    frame: frame - startFrame,
    fps,
    config: { damping: 15, mass: 0.8, stiffness: 170 }
  })
  const exitFrames = Math.max(4, Math.round(fps * 0.22))
  const exit = interpolate(frame, [endFrame - exitFrames, endFrame], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp'
  })
  const visible = frame >= startFrame && frame <= endFrame
  // v1.0.5: geçiş efekti — kartla aynı pencerede, klibe BAĞLI OLMADAN çalar
  const sfx =
    voice?.sfxEnabled && voice.sfxVolume > 0 ? (
      <Sequence from={startFrame} layout="none" durationInFrames={Math.max(4, Math.round(fps * 0.6))}>
        {resolveSfxFiles('cta', voice.sfxChoices).map((f) => (
          <Sfx key={f} file={f} volume={voice.sfxVolume * sfxVolumeFor(f)} />
        ))}
      </Sequence>
    ) : null
  if (!visible) return null

  const scale = interpolate(enter, [0, 1], [0.82, 1], { extrapolateRight: 'clamp' }) * exit
  const opacity = Math.max(0.001, Math.min(enter, exit))
  const iconPop = spring({
    frame: frame - startFrame - Math.round(fps * 0.12),
    fps,
    config: { damping: 12, mass: 0.6 }
  })

  // v1.0.3: kart metni ile KONUŞULAN CTA cümlesi aynı kaynaktan gelir
  // (shared/i18n hostLines.ctaCardText) — ikisi asla ayrışmaz.
  const text = textOverride ?? defaultCtaText(lang, channel)
  const lines = wrapBalanced(text, 30)
  const messageFontSize = Math.max(24, Math.min(40, Math.floor(40 * Math.min(1, 5 / Math.max(1, lines.length)))))

  return (
    <>
      {sfx}
      <AbsoluteFill
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 60
      }}
    >
      {/* v1.1.1: karartma katmanı TAM TUVAL — iç sahne ölçeğinin (STAGE)
          dışında kalan kenar/alt bantlar da aynı tonla kararır; kartın
          çevresinde açık krem şerit kalmaz */}
      <AbsoluteFill
        style={{
          backgroundColor: 'rgba(30,30,30,0.34)',
          transform: FULL_CANVAS_TRANSFORM,
          opacity: Math.min(1, enter * 1.4) * exit,
          pointerEvents: 'none'
        }}
      />
      <div
        style={{
          width: 860,
          backgroundColor: COLORS.white,
          color: COLORS.ink,
          border: `8px solid ${COLORS.ink}`,
          boxShadow: '0 22px 0 rgba(30,30,30,0.22)',
          padding: '48px 52px 44px',
          boxSizing: 'border-box',
          transform: `scale(${scale})`,
          opacity,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 26
        }}
      >
        {/* üst şerit */}
        <div
          style={{
            ...sans,
            fontWeight: 900,
            fontSize: 26,
            letterSpacing: '0.3em',
            backgroundColor: COLORS.ink,
            color: COLORS.paper,
            padding: '8px 22px'
          }}
        >
          {quizCard ? 'BEĞEN & TAKİP ET' : en ? 'LIKE & FOLLOW' : 'BEĞEN & TAKİP ET'}
        </div>

        {/* ikonlar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 44 }}>
          <HeartIcon size={128} pop={iconPop} />
          <FollowIcon size={128} pop={iconPop} />
        </div>

        {/* mesaj */}
        <div style={{ ...sans, fontSize: messageFontSize, fontWeight: 700, lineHeight: 1.2, textAlign: 'center', maxHeight: 360, overflow: 'hidden', overflowWrap: 'anywhere' }}>
          {lines.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>

        {/* kanal rozeti */}
        <div
          style={{
            ...display,
            fontSize: 44,
            lineHeight: 1,
            backgroundColor: COLORS.highlight,
            border: `5px solid ${COLORS.ink}`,
            padding: '14px 30px',
            letterSpacing: '0.02em'
          }}
        >
          @{cardHandle}
        </div>
      </div>
      </AbsoluteFill>
    </>
  )
}
