import React from 'react'
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { difficultyLabel, labels } from '@shared/i18n'
import type { ThemeSettings, VoiceSettings } from '@shared/types'
import { display, sans, FULL_CANVAS_TRANSFORM } from '../styles'
import { wrapBalanced } from '../helpers'
import { Sfx } from '../audio'
import { resolveSfxFiles, sfxVolumeFor } from '@shared/sfx'

export interface TopicCardProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  /** Şablon başlığı (büyük punto) */
  title: string
  /** Şablon format etiketi (örn. KARE BULMACA / CROSSWORD) */
  formatLabel: string
  /** v1.0.5: giriş kartı konu satırı (boşsa başlığa düşer) */
  topic?: string
  /** v1.0.5: giriş kartı zorluk değeri (easy/medium/hard/ultra) */
  difficulty?: string
  /** v1.0.7: bölünmüş Passaparola çıktısı rozeti (PART 1 / PART 2) */
  partLabel?: string
  theme: ThemeSettings
  voice: VoiceSettings
}

/**
 * v1.0.5: GİRİŞ KARTI (Konu & Zorluk) — 8 şablonun HEPSİNDE videonun
 * başındaki ~1.8–2.2 sn'lik açılış ekranı.
 *
 * Retro gazete künyesi: kanal markası + format şeridi, büyük başlık ve
 * damga kutularında `Konu: …` / `Zorluk: …` satırları. Konu üretimdeki
 * başlıktan, zorluk seçilen seviyeden otomatik dolar; editörden değiştirile-
 * bilir (boşsa güvenli düşüş: başlık / Orta). Her iki ses modunda da görünür
 * ve hafif bir kağıt efektiyle açılır.
 */
export const TopicCard: React.FC<TopicCardProps> = ({ lang, channel, title, formatLabel, topic, difficulty, partLabel, theme, voice }) => {
  const T = labels(lang)
  const en = lang === 'en'
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const brand = (channel ?? '').trim() || (en ? 'CluePaper' : 'CluePaperTR')

  const enter = spring({ frame, fps, config: { damping: 16, mass: 0.9, stiffness: 150 } })
  const scale = interpolate(enter, [0, 1], [0.9, 1], { extrapolateRight: 'clamp' })
  const tilt = interpolate(enter, [0, 1], [-2.2, 0], { extrapolateRight: 'clamp' })
  const stampIn = spring({ frame: frame - Math.round(fps * 0.25), fps, config: { damping: 11, mass: 0.6 } })

  const topicText = (topic ?? '').trim() || title
  const lines = wrapBalanced((title || formatLabel).toUpperCase(), 14)

  return (
    <AbsoluteFill style={{ backgroundColor: theme.background, color: theme.fontColor }}>
      {/* Hafif kağıt dokusu: dikey lif çizgileri */}
      {/* v1.1.1: kağıt lif dokusu TAM TUVAL — iç sahne sınırında doku
          kopması / ton farkı (çerçeve gibi görünen bant) oluşmaz */}
      <AbsoluteFill
        style={{
          backgroundImage: 'repeating-linear-gradient(90deg, rgba(30,30,30,0.045) 0 2px, transparent 2px 7px)',
          opacity: 0.5,
          transform: FULL_CANVAS_TRANSFORM,
          pointerEvents: 'none'
        }}
      />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: 110, boxSizing: 'border-box' }}>
        <div style={{ transform: `scale(${scale}) rotate(${tilt}deg)`, width: '100%' }}>
          {/* künye şeridi */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: `5px solid ${COLORS.ink}`, paddingBottom: 10 }}>
            <span style={{ ...sans, fontWeight: 900, fontSize: 30, letterSpacing: '0.3em' }}>@{brand}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {partLabel ? (
                <span
                  style={{
                    ...sans,
                    fontWeight: 900,
                    fontSize: 24,
                    letterSpacing: '0.14em',
                    backgroundColor: COLORS.red,
                    color: COLORS.badgeText,
                    border: `4px solid ${COLORS.ink}`,
                    padding: '4px 12px'
                  }}
                >
                  {partLabel}
                </span>
              ) : null}
              <span style={{ ...sans, fontWeight: 800, fontSize: 24, letterSpacing: '0.16em', opacity: 0.75 }}>{formatLabel}</span>
            </span>
          </div>

          {/* başlık */}
          <div style={{ ...display, fontSize: Math.max(64, Math.min(116, 1500 / Math.max(8, lines.join(' ').length / lines.length))), lineHeight: 0.96, marginTop: 40, textAlign: 'center', letterSpacing: '-0.02em' }}>
            {lines.map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>

          {/* Konu & Zorluk damga kutuları */}
          <div
            style={{
              marginTop: 54,
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
              transform: `scale(${interpolate(stampIn, [0, 1], [0.86, 1], { extrapolateRight: 'clamp' })})`,
              opacity: Math.max(0.001, Math.min(1, stampIn * 1.4))
            }}
          >
            <div
              style={{
                border: `6px solid ${COLORS.ink}`,
                backgroundColor: COLORS.white,
                color: COLORS.ink,
                padding: '18px 26px',
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                boxShadow: '0 12px 0 rgba(30,30,30,0.14)'
              }}
            >
              <span style={{ ...sans, fontWeight: 900, fontSize: 30, letterSpacing: '0.12em', backgroundColor: COLORS.ink, color: COLORS.paper, padding: '6px 14px' }}>
                {T.introTopic}
              </span>
              <span style={{ ...sans, fontWeight: 700, fontSize: 34, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{topicText}</span>
            </div>
            <div
              style={{
                border: `6px solid ${COLORS.ink}`,
                // v1.0.6: Zorluk kutusunda renkli dolgu YOK — Konu kutusuyla aynı kağıt zemini
                backgroundColor: COLORS.white,
                color: COLORS.ink,
                padding: '18px 26px',
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                boxShadow: '0 12px 0 rgba(30,30,30,0.14)'
              }}
            >
              <span style={{ ...sans, fontWeight: 900, fontSize: 30, letterSpacing: '0.12em', backgroundColor: COLORS.ink, color: COLORS.paper, padding: '6px 14px' }}>
                {T.introDifficulty}
              </span>
              <span style={{ ...display, fontSize: 40, letterSpacing: '0.02em' }}>{difficultyLabel(lang, difficulty)}</span>
            </div>
          </div>
        </div>
      </AbsoluteFill>
      {/* v1.0.6: INTRO ses paketi — seçim yoksa whoosh + kağıt (v1.0.5 davranışı) */}
      {voice.sfxEnabled
        ? resolveSfxFiles('intro', voice.sfxChoices).map((f) => <Sfx key={f} file={f} volume={voice.sfxVolume * sfxVolumeFor(f)} />)
        : null}
    </AbsoluteFill>
  )
}
