/**
 * v1.6.0 — KELİME TAHMİNİ (5 harf).
 *
 * Ekranda 2-3 HAZIR TAHMIN satırı vardır; her kutunun rengi (yeşil / sarı /
 * gri) KODDA hesaplanır (`shared/wordle.wordleMarks` — resmî mükerrer harf
 * kotasıyla). Süre bitince SON satır doğru kelimeyle YEŞİL açılır.
 *
 * TAHMİNLER CEVABI TEK ANLAMLI BELİRLER: `solveWordleGuesses` pakete gömülü
 * 223 kelimelik Türkçe haznede tahmin zinciriyle uyumlu tek kelime kalana
 * kadar açgözlü arama yapar; tek anlamlı olmayan bulmaca REDDEDİLİR ve asla
 * ekrana gelmez. Kategori ipucu yalnızca editörde görünür, EKRANDA YOKTUR ve
 * SESLENDİRİLMEZ.
 *
 * Türkçe karolar doğrudur: İ ve I ayrı harftir (dilsiz `toUpperCase` yerine
 * `toLocaleUpperCase('tr-TR')` kullanılır; saklanan biçim zaten Türkçe büyük
 * harftir).
 *
 * Seslendirme: öğe sorusu sessizdir (düşünme süresi tahmin satırı sayısından
 * hesaplanır), cevap anında YALNIZCA kelime söylenir.
 */
import React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { labels } from '@shared/i18n'
import { asArray } from '@shared/safe'
import type { RenderSettings, ThemeSettings, VoiceSettings, WordleGuess, WordleItem, WordleProjectContent } from '@shared/types'
import { buildWordleTimeline } from '@shared/timeline'
import { WORDLE_LENGTH } from '@shared/wordle'
import { display, sans } from './styles'
import type { LayoutProps } from './movable'
import { SimpleFrame, type SimpleFrameContext } from './components/SimpleFrame'

/** Karo ölçüleri: 5×130 + 4×14 = 706 px (gövde genişliği 912 px) */
const TILE = 130
const TILE_GAP = 14
const ROW_GAP = 16
/** Son satırın (cevap) karo karo açılma aralığı (kare) */
const FLIP_STAGGER = 5

export interface WordleVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: WordleProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

export const WordleVideo: React.FC<WordleVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const timeline = buildWordleTimeline(content, { render })
  return (
    <SimpleFrame<WordleItem>
      content={content}
      theme={theme}
      render={render}
      voice={voice}
      lang={lang}
      channel={channel}
      layout={layout}
      timeline={timeline}
      audioPrefix="wd"
      formatLabel={T.wordleFormat}
      emptyHint={T.emptyWordle}
      bodyId="wordle"
      promptSfx="paper.wav"
      revealAccentSfx="letter.wav"
      statusText={(phase) => (phase === 'reveal' || phase === 'cta' ? T.wordleDone : T.wordleStatus)}
      body={(ctx) => <WordleBody ctx={ctx} T={T} />}
    />
  )
}

const WordleBody: React.FC<{ ctx: SimpleFrameContext<WordleItem>; T: Record<string, string> }> = ({ ctx, T }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { entry, item, phase } = ctx
  const answer = String(entry?.answer ?? '').slice(0, WORDLE_LENGTH)
  const guesses = asArray<WordleGuess>(entry?.guesses).slice(0, 4)
  const revealed = phase === 'reveal'
  const rowIn = spring({ frame: frame - item.start, fps, config: { damping: 18, mass: 0.8 } })

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: ROW_GAP,
        opacity: Math.max(0.001, rowIn),
        transform: `translateY(${interpolate(rowIn, [0, 1], [24, 0])}px)`
      }}
    >
      {/* soru satırı */}
      <div
        style={{
          ...display,
          fontSize: 40,
          lineHeight: 1,
          color: COLORS.ink,
          borderBottom: `5px solid ${COLORS.red}`,
          paddingBottom: 10,
          marginBottom: 12
        }}
      >
        {T.wordleAsk}
      </div>

      {/* hazır tahmin satırları — renkler KODDA hesaplanmış olarak gelir */}
      {guesses.map((guess, rowIndex) => {
        const rowPop = spring({ frame: frame - item.start, fps, delay: 4 + rowIndex * 7, config: { damping: 16, mass: 0.7 } })
        return (
          <div
            key={`g${rowIndex}`}
            style={{
              display: 'flex',
              gap: TILE_GAP,
              opacity: Math.max(0.001, rowPop),
              transform: `translateX(${interpolate(rowPop, [0, 1], [40, 0])}px)`
            }}
          >
            {Array.from({ length: WORDLE_LENGTH }, (_, i) => {
              const letter = String(guess?.word ?? '')[i] ?? ''
              const mark = asArray<string>(guess?.marks as unknown)[i] ?? 'grey'
              const filled = mark === 'green'
              const partial = mark === 'yellow'
              return (
                <div
                  key={i}
                  style={{
                    width: TILE,
                    height: TILE,
                    boxSizing: 'border-box',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: filled ? COLORS.green : partial ? COLORS.highlight : COLORS.white,
                    border: `6px solid ${COLORS.ink}`,
                    boxShadow: filled ? `7px 7px 0 ${COLORS.greenDeep}` : `7px 7px 0 rgba(30,30,30,0.16)`
                  }}
                >
                  <span
                    style={{
                      ...display,
                      fontSize: 68,
                      lineHeight: 1,
                      color: filled ? COLORS.white : partial ? COLORS.ink : COLORS.inkSoft
                    }}
                  >
                    {letter}
                  </span>
                </div>
              )
            })}
          </div>
        )
      })}

      {/* SON SATIR — cevap anında karo karo YEŞİL açılır */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 10 }}>
        <div
          style={{
            ...sans,
            fontWeight: 800,
            fontSize: 20,
            letterSpacing: '0.18em',
            color: revealed ? COLORS.greenDeep : COLORS.inkSoft,
            width: 96,
            textAlign: 'right'
          }}
        >
          {T.wordleAnswerRow}
        </div>
        <div style={{ display: 'flex', gap: TILE_GAP }}>
          {Array.from({ length: WORDLE_LENGTH }, (_, i) => {
            const flip = revealed
              ? spring({ frame: frame - item.revealStart, fps, delay: 6 + i * FLIP_STAGGER, config: { damping: 13, mass: 0.6, stiffness: 190 } })
              : 0
            const letter = revealed ? (answer[i] ?? '') : ''
            return (
              <div
                key={`a${i}`}
                style={{
                  width: TILE,
                  height: TILE,
                  boxSizing: 'border-box',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: revealed ? COLORS.green : COLORS.paper,
                  border: `6px solid ${COLORS.ink}`,
                  boxShadow: revealed ? `7px 7px 0 ${COLORS.greenDeep}` : `7px 7px 0 ${COLORS.inkSoft}`,
                  transform: `scale(${revealed ? interpolate(flip, [0, 1], [0.7, 1]) : 1}) rotateX(${revealed ? interpolate(flip, [0, 1], [70, 0]) : 0}deg)`,
                  opacity: revealed ? Math.max(0.001, flip) : 1
                }}
              >
                <span style={{ ...display, fontSize: 68, lineHeight: 1, color: revealed ? COLORS.white : COLORS.inkSoft }}>{letter}</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
