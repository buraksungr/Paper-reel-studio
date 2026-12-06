/**
 * v1.6.0 — YANLIŞ HANGİSİ?
 *
 * Üç kısa ifade (A/B/C) gazete satırları gibi görünür; süre bitince YANLIŞ
 * olan kırmızı ✗ alır, diğer ikisi yeşil ✓ olur ve tek cümlelik düzeltme açılır.
 *
 * DOĞRULUK: ifadeler pakete gömülü, elle denetlenmiş havuzdan gelir
 * (`shared/falseOneData`) — yapay zekâ YOKTUR, çünkü bu şablonun tüm değeri
 * tartışmasız doğruluktur. `shared/falseOne` şunları KODDA denetler:
 *   • tam 3 ifade, her biri ≤10 kelime, birbirinden farklı,
 *   • yanlışın indeksi geçerli ve tek,
 *   • düzeltme cümlesi dolu ve ≤90 karakter,
 *   • YASAKLI KONU YOK: siyaset, din, sağlık/tedavi tavsiyesi, tartışmalı
 *     güncel başlıklar ve yıl/tarih iddiaları reddedilir.
 * Yanlışın KONUMU üretimde karıştırılır: hep aynı harfte durmaz.
 *
 * Seslendirme: üç ifade sırayla okunur; cevap anında YALNIZCA harf söylenir
 * ("C."). Düzeltme cümlesi SESLENDİRİLMEZ, yalnızca ekranda görünür.
 */
import React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { labels } from '@shared/i18n'
import { asArray, asNumber } from '@shared/safe'
import type { FalseOneItem, FalseOneProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildFalseOneTimeline } from '@shared/timeline'
import { display, sans } from './styles'
import type { LayoutProps } from './movable'
import { fitText } from './helpers'
import { SimpleFrame, type SimpleFrameContext } from './components/SimpleFrame'

/** Satır ölçüleri: 3 satır + düzeltme bloğu güvenli alana sığar (3×150 + 2×20 + 150 ≈ 640) */
const ROW_H = 150
const ROW_GAP = 20
/** Cevap anında satırların işaretleme aralığı (kare) */
const MARK_STAGGER = 6
/** Düzeltme cümlesinin gecikmesi (saniye) */
const CORRECTION_DELAY_SECONDS = 0.55

const LETTERS = ['A', 'B', 'C']

export interface FalseOneVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: FalseOneProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

export const FalseOneVideo: React.FC<FalseOneVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const timeline = buildFalseOneTimeline(content, { render })
  return (
    <SimpleFrame<FalseOneItem>
      content={content}
      theme={theme}
      render={render}
      voice={voice}
      lang={lang}
      channel={channel}
      layout={layout}
      timeline={timeline}
      audioPrefix="fo"
      formatLabel={T.falseOneFormat}
      emptyHint={T.emptyFalseOne}
      bodyId="falseone"
      promptSfx="paper.wav"
      revealAccentSfx="myth-false.wav"
      statusText={(phase) => (phase === 'reveal' || phase === 'cta' ? T.falseOneDone : T.falseOneStatus)}
      body={(ctx) => <FalseOneBody ctx={ctx} T={T} />}
    />
  )
}

const FalseOneBody: React.FC<{ ctx: SimpleFrameContext<FalseOneItem>; T: Record<string, string> }> = ({ ctx, T }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { entry, item, phase, countdownProgress } = ctx
  const statements = asArray<unknown>(entry?.statements).map((s) => String(s ?? '').trim())
  const falseIndex = Math.max(0, Math.min(statements.length - 1, Math.round(asNumber(entry?.falseIndex, 0))))
  const correction = String(entry?.correction ?? '').trim()
  const revealed = phase === 'reveal'

  const rowsIn = spring({ frame: frame - item.start, fps, config: { damping: 18, mass: 0.8 } })
  const pulse = phase === 'countdown' ? 1 + Math.sin(countdownProgress * Math.PI * 3) * 0.008 * countdownProgress : 1
  const correctionAt = item.revealStart + Math.round(CORRECTION_DELAY_SECONDS * fps)
  const correctionIn = revealed && frame >= correctionAt ? spring({ frame: frame - correctionAt, fps, config: { damping: 15, mass: 0.7 } }) : 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: ROW_GAP }}>
      {/* soru başlığı */}
      <div
        style={{
          ...display,
          fontSize: 42,
          lineHeight: 1,
          color: COLORS.ink,
          borderBottom: `5px solid ${COLORS.red}`,
          paddingBottom: 12,
          marginBottom: 6,
          alignSelf: 'center',
          opacity: Math.max(0.001, rowsIn)
        }}
      >
        {T.falseOneAsk}
      </div>

      {statements.map((text, i) => {
        const rowIn = spring({ frame: frame - item.start, fps, delay: 4 + i * 5, config: { damping: 16, mass: 0.75 } })
        const markAt = item.revealStart + i * MARK_STAGGER
        const marked = revealed && frame >= markAt
        const mark = marked ? spring({ frame: frame - markAt, fps, config: { damping: 12, mass: 0.6, stiffness: 190 } }) : 0
        const isFalse = i === falseIndex
        const fit = fitText(text, { maxChars: 26, maxLines: 2, baseSize: 44, minSize: 28, step: 3 })
        return (
          <div
            key={`s${i}`}
            style={{
              height: ROW_H,
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'stretch',
              gap: 18,
              opacity: Math.max(0.001, rowIn),
              transform: `translateX(${interpolate(rowIn, [0, 1], [56, 0])}px) scale(${pulse})`
            }}
          >
            {/* harf rozeti → cevap anında ✓ / ✗ */}
            <div
              style={{
                width: 116,
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: marked ? (isFalse ? COLORS.red : COLORS.green) : COLORS.white,
                border: `6px solid ${COLORS.ink}`,
                boxShadow: marked ? `8px 8px 0 ${isFalse ? '#8f1d16' : COLORS.greenDeep}` : `8px 8px 0 rgba(30,30,30,0.18)`,
                transform: `scale(${marked ? interpolate(mark, [0, 1], [0.82, 1]) : 1})`
              }}
            >
              <span
                style={{
                  ...display,
                  fontSize: marked ? 62 : 56,
                  lineHeight: 1,
                  color: marked ? COLORS.white : COLORS.ink
                }}
              >
                {marked ? (isFalse ? '✗' : '✓') : LETTERS[i]}
              </span>
            </div>

            {/* ifade */}
            <div
              style={{
                flex: 1,
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                padding: '0 28px',
                backgroundColor: marked ? (isFalse ? '#FBE3E0' : COLORS.greenSoft) : COLORS.white,
                border: `6px solid ${COLORS.ink}`,
                boxShadow: marked ? `8px 8px 0 ${isFalse ? '#8f1d16' : COLORS.greenDeep}` : `8px 8px 0 rgba(30,30,30,0.18)`
              }}
            >
              <div style={{ width: '100%' }}>
                {fit.lines.map((line, li) => (
                  <div
                    key={li}
                    style={{
                      ...display,
                      fontSize: fit.fontSize,
                      lineHeight: 1.16,
                      textAlign: 'center',
                      color: marked ? (isFalse ? '#8f1d16' : COLORS.greenDeep) : COLORS.ink
                    }}
                  >
                    {line}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      })}

      {/* düzeltme cümlesi — yalnızca ekranda (SESLENDİRİLMEZ) */}
      <div
        style={{
          minHeight: 118,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          padding: '16px 26px',
          backgroundColor: COLORS.paper,
          border: `5px solid ${COLORS.ink}`,
          borderLeft: `16px solid ${COLORS.red}`,
          opacity: Math.max(0.001, correctionIn),
          transform: `translateY(${interpolate(correctionIn, [0, 1], [22, 0])}px)`
        }}
      >
        <span style={{ ...sans, fontWeight: 800, fontSize: 20, letterSpacing: '0.18em', color: COLORS.red, flex: '0 0 auto' }}>
          {T.falseOneCorrection}
        </span>
        <span style={{ ...sans, fontWeight: 700, fontSize: 27, lineHeight: 1.25, color: COLORS.ink }}>{correction}</span>
      </div>
    </div>
  )
}
