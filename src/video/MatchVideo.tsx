/**
 * v1.5.0 — EŞLEŞTİR (1 set = 1 soru).
 *
 * Sol sütunda 4 öğe, sağ sütunda KARŞIK 4 eş (ülke–başkent, eser–sanatçı,
 * bilim insanı–buluş, element–sembol…). Süre bitince ÇİZGİLER SIRAYLA çizilir
 * ve her eşleşme YEŞİL vurgulanır.
 *
 * Kurallar (shared/matching): her öğenin TEK doğru eşi vardır; sağ sütun
 * öyle karıştırılır ki HİÇBİR öğe kendi eşinin tam karşısında başlamaz;
 * karışık sıra içerikte saklanır → önizleme ile MP4 aynı dizilimi oynatır.
 *
 * Seslendirme: başta kategori + sol öğeler okunur; cevap anında her çift kısa
 * biçimde söylenir ("Fransa, Paris"). Sadece SFX'te konuşma yoktur.
 */
import React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { labels } from '@shared/i18n'
import type { MatchItem, MatchProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildMatchTimeline } from '@shared/timeline'
import { display, sans } from './styles'
import { wrapBalanced } from './helpers'
import type { LayoutProps } from './movable'
import { SimpleFrame, type SimpleFrameContext } from './components/SimpleFrame'
import { derangement, isValidRightOrder, rightSlotForPair } from '@shared/matching'

export interface MatchVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: MatchProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

export const MatchVideo: React.FC<MatchVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const timeline = buildMatchTimeline(content, { render })
  return (
    <SimpleFrame<MatchItem>
      content={content}
      theme={theme}
      render={render}
      voice={voice}
      lang={lang}
      channel={channel}
      layout={layout}
      timeline={timeline}
      audioPrefix="ma"
      formatLabel={T.matchFormat}
      emptyHint={T.emptyMatch}
      bodyId="match"
      promptSfx="paper.wav"
      revealAccentSfx="pencil.wav"
      statusText={(phase) => (phase === 'reveal' || phase === 'cta' ? T.matchDone : T.matchStatus)}
      body={(ctx) => <MatchBody ctx={ctx} T={T} />}
    />
  )
}

/** sütun/satır geometrisi (912 px gövde genişliği) */
const COL_W = 400
const ROW_H = 128
const ROW_GAP = 22
const GUTTER = 112
const BOARD_W = COL_W * 2 + GUTTER
const BOARD_H = ROW_H * 4 + ROW_GAP * 3

const MatchBody: React.FC<{ ctx: SimpleFrameContext<MatchItem>; T: Record<string, string> }> = ({ ctx, T }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { entry, item, phase, revealProgress } = ctx
  const pairs = Array.isArray(entry?.pairs) ? entry.pairs.slice(0, 4) : []
  const category = String(entry?.category ?? '')
  const order = isValidRightOrder(entry?.rightOrder, pairs.length) ? (entry.rightOrder as number[]) : derangement(pairs.length || 4)
  const revealed = phase === 'reveal' || phase === 'cta'

  const chipIn = spring({ frame: frame - item.start, fps, config: { damping: 17, mass: 0.7 } })
  // çizgiler SIRAYLA çizilir: her çift cevap penceresinin bir diliminde tamamlanır
  const slice = 1 / Math.max(1, pairs.length)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 32 }}>
      {/* kategori */}
      <div
        style={{
          backgroundColor: COLORS.white,
          border: `6px solid ${COLORS.ink}`,
          boxShadow: `10px 10px 0 ${COLORS.ink}`,
          padding: '18px 34px',
          opacity: Math.max(0.001, chipIn),
          transform: `translateY(${interpolate(chipIn, [0, 1], [22, 0])}px) rotate(-1deg)`
        }}
      >
        <span style={{ ...display, fontSize: category.length > 20 ? 40 : 50, lineHeight: 1, color: COLORS.ink }}>{category}</span>
      </div>

      {/* eşleştirme tahtası */}
      <div style={{ position: 'relative', width: BOARD_W, height: BOARD_H }}>
        {/* çizgiler (kartların altında) */}
        <svg width={BOARD_W} height={BOARD_H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          {pairs.map((pair, i) => {
            const slot = rightSlotForPair({ rightOrder: order }, i)
            const y = i * (ROW_H + ROW_GAP) + ROW_H / 2
            const yRight = slot * (ROW_H + ROW_GAP) + ROW_H / 2
            const x1 = COL_W
            const x2 = COL_W + GUTTER
            const len = Math.hypot(x2 - x1, yRight - y)
            // kendi diliminde 0 → 1
            const p = Math.max(0, Math.min(1, (revealProgress - i * slice) / Math.max(0.0001, slice * 0.9)))
            const drawn = revealed ? p : 0
            return (
              <g key={`line-${pair?.left ?? i}-${i}`}>
                <line
                  x1={x1}
                  y1={y}
                  x2={x2}
                  y2={yRight}
                  stroke={COLORS.ink}
                  strokeWidth={9}
                  strokeLinecap="round"
                  strokeDasharray={len}
                  strokeDashoffset={len * (1 - drawn)}
                  opacity={drawn > 0 ? 1 : 0}
                />
                <line
                  x1={x1}
                  y1={y}
                  x2={x2}
                  y2={yRight}
                  stroke={COLORS.greenDeep}
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeDasharray={len}
                  strokeDashoffset={len * (1 - drawn)}
                  opacity={drawn > 0 ? 0.9 : 0}
                />
              </g>
            )
          })}
        </svg>

        {/* sol sütun: öğeler kendi sırasında */}
        {pairs.map((pair, i) => {
          const enter = spring({ frame: frame - item.start, fps, delay: 3 + i * 4, config: { damping: 17, mass: 0.8 } })
          const p = Math.max(0, Math.min(1, (revealProgress - i * slice) / Math.max(0.0001, slice * 0.9)))
          const on = revealed && p > 0.55
          return (
            <RowCard
              key={`L-${pair?.left ?? i}`}
              x={0}
              y={i * (ROW_H + ROW_GAP)}
              text={String(pair?.left ?? '')}
              enter={enter}
              active={on}
              side="left"
            />
          )
        })}

        {/* sağ sütun: karışık sıra (hiçbir öğe kendi karşısında başlamaz) */}
        {order.map((pairIndex, slot) => {
          const pair = pairs[pairIndex]
          const enter = spring({ frame: frame - item.start, fps, delay: 5 + slot * 4, config: { damping: 17, mass: 0.8 } })
          const p = Math.max(0, Math.min(1, (revealProgress - pairIndex * slice) / Math.max(0.0001, slice * 0.9)))
          const on = revealed && p > 0.55
          return (
            <RowCard
              key={`R-${pair?.right ?? slot}`}
              x={COL_W + GUTTER}
              y={slot * (ROW_H + ROW_GAP)}
              text={String(pair?.right ?? '')}
              enter={enter}
              active={on}
              side="right"
            />
          )
        })}
      </div>

      {/* set etiketi */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <span style={{ ...sans, fontWeight: 800, fontSize: 20, letterSpacing: '0.22em', color: COLORS.inkSoft }}>{T.matchSet}</span>
        <span style={{ ...display, fontSize: 34, lineHeight: 1, color: COLORS.ink }}>
          {ctx.index + 1} / {ctx.total}
        </span>
      </div>
    </div>
  )
}

const RowCard: React.FC<{ x: number; y: number; text: string; enter: number; active: boolean; side: 'left' | 'right' }> = ({
  x,
  y,
  text,
  enter,
  active,
  side
}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      width: COL_W,
      height: ROW_H,
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      justifyContent: side === 'left' ? 'flex-start' : 'flex-end',
      padding: '0 22px',
      textAlign: side === 'left' ? 'left' : 'right',
      backgroundColor: active ? COLORS.green : COLORS.white,
      border: `6px solid ${COLORS.ink}`,
      boxShadow: active ? `9px 9px 0 ${COLORS.greenDeep}` : `9px 9px 0 ${COLORS.ink}`,
      opacity: Math.max(0.001, enter),
      transform: `translateX(${interpolate(enter, [0, 1], [side === 'left' ? -46 : 46, 0])}px)`
    }}
  >
    <span
      style={{
        ...display,
        fontSize: text.length > 22 ? 28 : text.length > 16 ? 33 : 38,
        lineHeight: 1.1,
        color: active ? COLORS.white : COLORS.ink
      }}
    >
      {wrapBalanced(text, side === 'left' ? 18 : 18).join(' ')}
    </span>
  </div>
)
