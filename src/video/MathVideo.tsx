/**
 * v1.5.0 — HIZLI İŞLEM.
 *
 * Matematik işlemi ekranda ("17 × 6 = ?") → geri sayım → sonuç YEŞİL kutuda
 * açılır. Üretim TAMAMEN YERELDİR (API/internet yok); her sonuç kodda
 * hesaplanır ve doğrulanır (`shared/mathGen.evaluateExpression`).
 *
 * Seslendirme: işlem okunur ("on yedi çarpı altı"); süre bitince YALNIZCA
 * sonuç sayısı doğru Türkçe okunuşla söylenir. Sadece SFX modunda konuşma
 * yoktur — ekran ve zamanlama birebir aynıdır.
 */
import React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { labels } from '@shared/i18n'
import type { MathItem, MathProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildMathTimeline } from '@shared/timeline'
import { display, sans } from './styles'
import type { LayoutProps } from './movable'
import { SimpleFrame, type SimpleFrameContext } from './components/SimpleFrame'

export interface MathVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: MathProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

export const MathVideo: React.FC<MathVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const timeline = buildMathTimeline(content, { render })
  return (
    <SimpleFrame<MathItem>
      content={content}
      theme={theme}
      render={render}
      voice={voice}
      lang={lang}
      channel={channel}
      layout={layout}
      timeline={timeline}
      audioPrefix="mt"
      formatLabel={T.mathFormat}
      emptyHint={T.emptyMath}
      bodyId="math"
      promptSfx="pencil.wav"
      revealAccentSfx="correct.wav"
      statusText={(phase) => (phase === 'reveal' || phase === 'cta' ? T.mathDone : T.mathStatus)}
      body={(ctx) => <MathBody ctx={ctx} T={T} />}
    />
  )
}

const MathBody: React.FC<{ ctx: SimpleFrameContext<MathItem>; T: Record<string, string> }> = ({ ctx, T }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { entry, item, phase, countdownProgress } = ctx
  // "= ?" kısmı ayrı kutuda çizilir (sonuç oraya yazılır)
  const expression = String(entry?.expression ?? '').replace(/=\s*\?\s*$/, '').trim()
  const answer = Number(entry?.answer ?? 0)
  const revealed = phase === 'reveal' || phase === 'cta'

  const cardIn = spring({ frame: frame - item.start, fps, config: { damping: 18, mass: 0.8 } })
  const resultIn = revealed ? spring({ frame: frame - item.revealStart, fps, config: { damping: 12, mass: 0.7, stiffness: 180 } }) : 0
  // geri sayımda hafif nabız: süre azaldıkça işlem kutusu vurgulanır
  const pulse = 1 + Math.sin(countdownProgress * Math.PI * 2) * 0.012

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34 }}>
      {/* işlem kartı */}
      <div
        style={{
          width: '100%',
          boxSizing: 'border-box',
          backgroundColor: COLORS.white,
          border: `8px solid ${COLORS.ink}`,
          boxShadow: `14px 14px 0 ${COLORS.ink}`,
          padding: '46px 30px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 26,
          flexWrap: 'wrap',
          opacity: Math.max(0.001, cardIn),
          transform: `translateY(${interpolate(cardIn, [0, 1], [26, 0])}px) scale(${pulse})`
        }}
      >
        <span style={{ ...display, fontSize: expression.length > 14 ? 62 : 78, lineHeight: 1, color: COLORS.ink }}>{expression}</span>
        <span style={{ ...display, fontSize: 78, lineHeight: 1, color: COLORS.ink }}>=</span>
        {/* sonuç kutusu */}
        <span
          style={{
            minWidth: 190,
            boxSizing: 'border-box',
            padding: '10px 26px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: revealed ? COLORS.green : COLORS.paper,
            border: `6px solid ${COLORS.ink}`,
            boxShadow: revealed ? `8px 8px 0 ${COLORS.greenDeep}` : `8px 8px 0 ${COLORS.inkSoft}`,
            transform: `scale(${interpolate(resultIn, [0, 1], [0.82, 1])})`,
            opacity: revealed ? Math.max(0.001, resultIn) : 1
          }}
        >
          <span style={{ ...display, fontSize: 74, lineHeight: 1, color: revealed ? COLORS.white : COLORS.inkSoft }}>
            {revealed ? String(answer) : '?'}
          </span>
        </span>
      </div>

      {/* alt etiket */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          backgroundColor: COLORS.paper,
          border: `5px solid ${COLORS.ink}`,
          padding: '16px 30px'
        }}
      >
        <span style={{ ...sans, fontWeight: 800, fontSize: 21, letterSpacing: '0.2em', color: COLORS.inkSoft }}>
          {revealed ? T.mathResult : T.mathStatus}
        </span>
        <span style={{ ...display, fontSize: 34, lineHeight: 1, color: COLORS.ink }}>
          {revealed ? String(answer) : `${Math.max(1, ctx.secondsLeft || Math.round(ctx.countdownSeconds))} sn`}
        </span>
      </div>
    </div>
  )
}
