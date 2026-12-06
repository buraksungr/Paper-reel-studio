/**
 * v1.6.0 — SIRADAKİ SAYI.
 *
 * Sayı dizisi kâğıt karolarında görünür, sonunda "?" kutusu vardır. Süre
 * bitince "?" kutusu YEŞİLE döner ve doğru sayı açılır.
 *
 * CEVAP KODDA HESAPLANIR (yapay zekâ YOK, ₺0): dizi `shared/sequence`
 * kataloğundaki bir kural ailesinden üretilir ve ardından TÜM ailelerle
 * denetlenir. Birden fazla farklı devam öngörülüyorsa dizi BELİRSİZDİR ve
 * reddedilir — yani ekrana gelen her dizinin tek bir doğru devamı vardır.
 *
 * Seslendirme: dizi okunuşuyla söylenir ("iki, dört, altı, sekiz"), ardından
 * kısa soru; cevap anında YALNIZCA sayı doğru Türkçe/İngilizce okunuşla
 * söylenir. Sadece SFX modunda ekran ve zamanlama birebir aynıdır.
 */
import React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { labels } from '@shared/i18n'
import { asArray } from '@shared/safe'
import type { RenderSettings, SequenceItem, SequenceProjectContent, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildSequenceTimeline } from '@shared/timeline'
import { display, sans } from './styles'
import type { LayoutProps } from './movable'
import { fitText } from './helpers'
import { SimpleFrame, type SimpleFrameContext } from './components/SimpleFrame'

/** Karo ölçüleri: 7 karo (6 sayı + "?") güvenli alana sığar (7×118 + 6×12 = 898 ≤ 912) */
const TILE_W = 118
const TILE_H = 136
const TILE_GAP = 12

export interface SequenceVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: SequenceProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

export const SequenceVideo: React.FC<SequenceVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const timeline = buildSequenceTimeline(content, { render })
  return (
    <SimpleFrame<SequenceItem>
      content={content}
      theme={theme}
      render={render}
      voice={voice}
      lang={lang}
      channel={channel}
      layout={layout}
      timeline={timeline}
      audioPrefix="sq"
      formatLabel={T.sequenceFormat}
      emptyHint={T.emptySequence}
      bodyId="sequence"
      promptSfx="pencil.wav"
      revealAccentSfx="correct.wav"
      statusText={(phase) => (phase === 'reveal' || phase === 'cta' ? T.sequenceDone : T.sequenceStatus)}
      body={(ctx) => <SequenceBody ctx={ctx} T={T} />}
    />
  )
}

const SequenceBody: React.FC<{ ctx: SimpleFrameContext<SequenceItem>; T: Record<string, string> }> = ({ ctx, T }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { entry, item, phase, countdownProgress } = ctx
  const numbers = asArray<unknown>(entry?.numbers).map((n) => Number(n)).filter((n) => Number.isFinite(n))
  const answer = Number(entry?.answer ?? 0)
  const revealed = phase === 'reveal' || phase === 'cta'
  const greenOn = phase === 'reveal'

  const rowIn = spring({ frame: frame - item.start, fps, config: { damping: 18, mass: 0.8 } })
  const answerIn = greenOn ? spring({ frame: frame - item.revealStart, fps, config: { damping: 12, mass: 0.7, stiffness: 180 } }) : 0
  // geri sayımda "?" kutusu nabız gibi vurur (süre azaldıkça belirginleşir)
  const pulse = phase === 'countdown' ? 1 + Math.sin(countdownProgress * Math.PI * 3) * 0.02 * countdownProgress : 1

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 40 }}>
      {/* dizi karoları + cevap kutusu */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          gap: TILE_GAP,
          flexWrap: 'nowrap',
          opacity: Math.max(0.001, rowIn),
          transform: `translateY(${interpolate(rowIn, [0, 1], [26, 0])}px)`
        }}
      >
        {numbers.map((value, i) => {
          const pop = spring({ frame: frame - item.start, fps, delay: 3 + i * 4, config: { damping: 16, mass: 0.7 } })
          const text = fitText(String(value), { maxChars: 5, maxLines: 1, baseSize: 52, minSize: 26, step: 4 })
          return (
            <div
              key={`n${i}`}
              style={{
                width: TILE_W,
                height: TILE_H,
                boxSizing: 'border-box',
                backgroundColor: COLORS.white,
                border: `6px solid ${COLORS.ink}`,
                boxShadow: `8px 8px 0 rgba(30,30,30,0.18)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: Math.max(0.001, pop),
                transform: `translateY(${interpolate(pop, [0, 1], [18, 0])}px) scale(${interpolate(pop, [0, 1], [0.9, 1])})`
              }}
            >
              <span style={{ ...display, fontSize: text.fontSize, lineHeight: 1, color: COLORS.ink }}>{text.lines[0]}</span>
            </div>
          )
        })}

        {/* "?" kutusu → cevap anında YEŞİL */}
        <div
          style={{
            width: TILE_W,
            height: TILE_H,
            boxSizing: 'border-box',
            backgroundColor: greenOn ? COLORS.green : COLORS.paper,
            border: `6px solid ${COLORS.ink}`,
            boxShadow: greenOn ? `8px 8px 0 ${COLORS.greenDeep}` : `8px 8px 0 ${COLORS.inkSoft}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: `scale(${greenOn ? interpolate(answerIn, [0, 1], [0.86, 1]) : pulse})`
          }}
        >
          <span
            style={{
              ...display,
              fontSize: greenOn ? fitText(String(answer), { maxChars: 5, maxLines: 1, baseSize: 52, minSize: 26, step: 4 }).fontSize : 74,
              lineHeight: 1,
              color: greenOn ? COLORS.white : COLORS.red
            }}
          >
            {greenOn ? String(answer) : '?'}
          </span>
        </div>
      </div>

      {/* yönerge / cevap etiketi */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          backgroundColor: greenOn ? COLORS.greenSoft : COLORS.white,
          border: `5px solid ${COLORS.ink}`,
          boxShadow: greenOn ? `8px 8px 0 ${COLORS.greenDeep}` : `8px 8px 0 rgba(30,30,30,0.16)`,
          padding: '18px 34px',
          opacity: Math.max(0.001, greenOn ? answerIn : rowIn)
        }}
      >
        <span
          style={{
            ...sans,
            fontWeight: 800,
            fontSize: 22,
            letterSpacing: '0.18em',
            color: greenOn ? COLORS.greenDeep : COLORS.inkSoft
          }}
        >
          {greenOn ? T.sequenceDone : T.sequenceAsk}
        </span>
        <span style={{ ...display, fontSize: 40, lineHeight: 1, color: COLORS.ink }}>
          {greenOn ? String(answer) : ctx.secondsLeft > 0 ? `${ctx.secondsLeft} sn` : T.sequenceNext}
        </span>
      </div>
    </div>
  )
}
