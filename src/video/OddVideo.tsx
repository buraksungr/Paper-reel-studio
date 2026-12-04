/**
 * v1.5.0 — FARKLI OLANI BUL.
 *
 * 2×2 dört kelime kartı: üçü aynı gruba aittir, biri farklıdır. Süre bitince
 * FARKLI olan kart KIRMIZI ✗ alır, diğer üçü YEŞİL ✓ olur ve grubun adı
 * etiket olarak görünür ("Besteciler").
 *
 * Seslendirme: dört kelime sırayla kısa biçimde okunur; süre bitince YALNIZCA
 * farklı olan kelime söylenir. Sadece SFX modunda konuşma yoktur — ekran ve
 * zamanlama birebir aynıdır.
 */
import React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { labels } from '@shared/i18n'
import type { OddItem, OddProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildOddTimeline } from '@shared/timeline'
import { display, sans } from './styles'
import type { LayoutProps } from './movable'
import { SimpleFrame, type SimpleFrameContext } from './components/SimpleFrame'

export interface OddVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: OddProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

export const OddVideo: React.FC<OddVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const timeline = buildOddTimeline(content, { render })
  return (
    <SimpleFrame<OddItem>
      content={content}
      theme={theme}
      render={render}
      voice={voice}
      lang={lang}
      channel={channel}
      layout={layout}
      timeline={timeline}
      audioPrefix="od"
      formatLabel={T.oddFormat}
      emptyHint={T.emptyOdd}
      bodyId="odd"
      promptSfx="slide.wav"
      revealAccentSfx="shutter.wav"
      statusText={(phase) => (phase === 'reveal' || phase === 'cta' ? T.oddDone : T.oddStatus)}
      body={(ctx) => <OddBody ctx={ctx} T={T} />}
    />
  )
}

/** 2×2 ızgara ölçüleri (1080 sahne, 84 px kenar boşluğu) */
const CELL_W = 428
const CELL_H = 250
const GAP = 26

const OddBody: React.FC<{ ctx: SimpleFrameContext<OddItem>; T: Record<string, string> }> = ({ ctx, T }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { entry, item, phase } = ctx
  const words = Array.isArray(entry?.words) ? entry.words.map((w) => String(w ?? '')) : []
  const oddIndex = Math.max(0, Math.min(3, Number(entry?.oddIndex ?? 0)))
  const group = String(entry?.group ?? '')
  const revealed = phase === 'reveal' || phase === 'cta'

  const groupIn = revealed ? spring({ frame: frame - item.revealStart, fps, delay: Math.round(0.5 * fps), config: { damping: 15, mass: 0.7 } }) : 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 30 }}>
      {/* 2×2 kelime kartları */}
      <div style={{ display: 'grid', gridTemplateColumns: `${CELL_W}px ${CELL_W}px`, gap: GAP }}>
        {words.slice(0, 4).map((word, i) => {
          const enter = spring({ frame: frame - item.start, fps, delay: 3 + i * 5, config: { damping: 17, mass: 0.8 } })
          const isOdd = revealed && i === oddIndex
          const isSame = revealed && i !== oddIndex
          const mark = revealed ? spring({ frame: frame - item.revealStart, fps, delay: Math.round(0.12 * fps) + i * 4, config: { damping: 12, mass: 0.6 } }) : 0
          return (
            <div
              key={`${word}-${i}`}
              style={{
                width: CELL_W,
                height: CELL_H,
                boxSizing: 'border-box',
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0 22px',
                textAlign: 'center',
                backgroundColor: isOdd ? COLORS.red : isSame ? COLORS.green : COLORS.white,
                border: `6px solid ${COLORS.ink}`,
                boxShadow: `10px 10px 0 ${isOdd ? '#B3261E' : isSame ? COLORS.greenDeep : COLORS.ink}`,
                opacity: Math.max(0.001, enter),
                transform: `translateY(${interpolate(enter, [0, 1], [26, 0])}px) scale(${interpolate(mark, [0, 1], [1, 1.03])})`
              }}
            >
              <span
                style={{
                  ...display,
                  fontSize: word.length > 14 ? 34 : word.length > 10 ? 40 : 46,
                  lineHeight: 1.1,
                  color: isOdd || isSame ? COLORS.white : COLORS.ink
                }}
              >
                {word}
              </span>
              {/* işaret: farklı olana ✗, diğerlerine ✓ */}
              {revealed ? (
                <span
                  style={{
                    position: 'absolute',
                    top: -22,
                    right: -18,
                    width: 76,
                    height: 76,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: COLORS.white,
                    border: `5px solid ${COLORS.ink}`,
                    color: isOdd ? COLORS.red : COLORS.greenDeep,
                    ...display,
                    fontSize: 44,
                    lineHeight: 1,
                    transform: `scale(${interpolate(mark, [0, 1], [0.3, 1])}) rotate(${interpolate(mark, [0, 1], [-24, -8])}deg)`,
                    opacity: Math.max(0.001, mark)
                  }}
                >
                  {isOdd ? '✗' : '✓'}
                </span>
              ) : null}
            </div>
          )
        })}
      </div>

      {/* grup adı etiketi (yalnızca cevap anında) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          backgroundColor: COLORS.paper,
          border: `5px solid ${COLORS.ink}`,
          padding: '18px 30px',
          opacity: Math.max(0.001, groupIn),
          transform: `translateY(${interpolate(groupIn, [0, 1], [20, 0])}px)`
        }}
      >
        <span style={{ ...sans, fontWeight: 800, fontSize: 20, letterSpacing: '0.22em', color: COLORS.inkSoft }}>{T.oddGroup}</span>
        <span style={{ ...display, fontSize: 44, lineHeight: 1, color: COLORS.ink }}>{group}</span>
      </div>
    </div>
  )
}
