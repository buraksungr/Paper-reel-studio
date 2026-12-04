/**
 * v1.5.0 — ATASÖZÜ / DEYİM TAMAMLA.
 *
 * Yarım atasözü ekrandadır ("Damlaya damlaya ___ olur"); eksik kelimenin
 * HARFLERİ geri sayım boyunca TEK TEK açılır (Kare Bulmaca'daki harf açma
 * mantığı), süre bitince kelime tamamlanır ve YEŞİL vurgulanır.
 *
 * Seslendirme: yalnızca yarım atasözü okunur; süre bitince SADECE eksik
 * kelime normal yazımla söylenir. Sadece SFX modunda konuşma yoktur — ekran
 * metni ve zamanlama birebir aynıdır (süreler shared/timeline'dan gelir).
 */
import React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { labels } from '@shared/i18n'
import type { ProverbItem, ProverbProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildProverbTimeline, countdownEndOf } from '@shared/timeline'
import { display, sans } from './styles'
import { staggerStep } from './helpers'
import type { LayoutProps } from './movable'
import { SimpleFrame, type SimpleFrameContext } from './components/SimpleFrame'

export interface ProverbVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: ProverbProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

export const ProverbVideo: React.FC<ProverbVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const timeline = buildProverbTimeline(content, { render })
  return (
    <SimpleFrame<ProverbItem>
      content={content}
      theme={theme}
      render={render}
      voice={voice}
      lang={lang}
      channel={channel}
      layout={layout}
      timeline={timeline}
      audioPrefix="pv"
      formatLabel={T.proverbFormat}
      emptyHint={T.emptyProverb}
      bodyId="proverb"
      promptSfx="paper.wav"
      revealAccentSfx="letter.wav"
      statusText={(phase) => (phase === 'reveal' || phase === 'cta' ? T.proverbDone : T.proverbStatus)}
      body={(ctx) => <ProverbBody ctx={ctx} T={T} />}
    />
  )
}

/** Harf kutusu ölçüleri — 12 harfe kadar 1080 genişliğe sığar */
const BOX = 84
const BOX_GAP = 10

const ProverbBody: React.FC<{ ctx: SimpleFrameContext<ProverbItem>; T: Record<string, string> }> = ({ ctx, T }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { entry, item, phase } = ctx
  const prompt = String(entry?.prompt ?? '')
  const answer = String(entry?.answer ?? '').toLocaleUpperCase('tr-TR')
  const letters = [...answer]
  const parts = prompt.split('___')
  const before = (parts[0] ?? '').trim()
  const after = (parts[1] ?? '').trim()

  // Kare Bulmaca ile aynı harf açma matematiği: adım = pencere / harf sayısı
  const windowFrames = Math.max(1, countdownEndOf(item) - item.countdownStart)
  const step = staggerStep(fps, Math.max(1, letters.length), windowFrames)
  const openCount =
    phase === 'reveal' || phase === 'cta'
      ? letters.length
      : Math.max(0, Math.min(letters.length, Math.floor((frame - item.countdownStart) / Math.max(1, step))))
  const done = phase === 'reveal' || phase === 'cta'
  const cardIn = spring({ frame: frame - item.start, fps, config: { damping: 18, mass: 0.8 } })

  return (
    <div
      style={{
        backgroundColor: COLORS.white,
        border: `7px solid ${COLORS.ink}`,
        boxShadow: `12px 12px 0 ${COLORS.ink}`,
        padding: '36px 32px 30px',
        opacity: Math.max(0.001, cardIn),
        transform: `translateY(${interpolate(cardIn, [0, 1], [26, 0])}px)`
      }}
    >
      {/* atasözünün görünen yarısı */}
      <div style={{ ...display, fontSize: before.length > 34 ? 46 : 56, lineHeight: 1.18, textAlign: 'center' }}>
        {before}
      </div>

      {/* eksik kelimenin harf kutuları */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: BOX_GAP,
          marginTop: 30,
          marginBottom: after ? 26 : 6
        }}
      >
        {letters.map((letter, i) => {
          const open = i < openCount
          const pop = open ? spring({ frame: frame - (item.countdownStart + Math.round(i * step)), fps, config: { damping: 13, mass: 0.6 } }) : 0
          return (
            <div
              key={`${letter}-${i}`}
              style={{
                width: BOX,
                height: BOX + 14,
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: done ? COLORS.green : COLORS.white,
                border: `5px solid ${COLORS.ink}`,
                boxShadow: done ? `6px 6px 0 ${COLORS.greenDeep}` : `6px 6px 0 ${COLORS.ink}`,
                transform: `scale(${interpolate(pop, [0, 1], [0.86, 1])})`
              }}
            >
              <span
                style={{
                  ...display,
                  fontSize: 52,
                  lineHeight: 1,
                  color: done ? COLORS.white : COLORS.ink,
                  opacity: open ? 1 : 0
                }}
              >
                {letter}
              </span>
            </div>
          )
        })}
      </div>

      {after ? <div style={{ ...display, fontSize: after.length > 34 ? 46 : 56, lineHeight: 1.18, textAlign: 'center' }}>{after}</div> : null}

      {/* alt şerit: harf sayısı / tamamlanan kelime */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 18,
          marginTop: 30,
          paddingTop: 16,
          borderTop: `4px solid ${COLORS.ink}`
        }}
      >
        <span style={{ ...sans, fontWeight: 800, fontSize: 22, letterSpacing: '0.18em' }}>{T.proverbBlank}</span>
        <span style={{ ...sans, fontWeight: 800, fontSize: 22, letterSpacing: '0.1em', color: COLORS.inkSoft }}>
          {letters.length} {T.proverbLetters}
        </span>
      </div>
    </div>
  )
}
