/**
 * v1.6.0 — MİNİ SUDOKU (4×4).
 *
 * Gazete ızgarası görünümü: kalın siyah çerçeve, 2×2 kutuları ayıran belirgin
 * çizgiler, verilen rakamlar mürekkep siyahı. Süre bitince BOŞ HÜCRELER SIRAYLA
 * dolar, ızgara tamamlanınca YEŞİLE döner.
 *
 * ÇÖZÜM KODDA KANITLI: her bulmaca `shared/sudoku` üreticisinden gelir ve
 * `countSolutions()` ile TEK çözümü olduğu doğrulanır; çok çözümlü (belirsiz)
 * bulmaca reddedilir. Zorluk yalnızca ipucu sayısını değiştirir
 * (Kolay 9 → Ultra 6). Yapay zekâ YOK, internet YOK, ₺0.
 *
 * SESLENDİRME YOKTUR: bu şablonda öğe başına konuşma üretilmez (kavram şeridi
 * + beğen/takip çağrısı + kapanış hariç). Süreler animasyondan hesaplanır
 * (`buildSudokuTimeline`): soru fazı okuma zemini, cevap fazı hücre sayısı ×
 * dolma süresi + oturma + yeşil mühür.
 */
import React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { labels } from '@shared/i18n'
import { asArray, asNumber } from '@shared/safe'
import type { RenderSettings, SudokuItem, SudokuProjectContent, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildSudokuTimeline } from '@shared/timeline'
import { SUDOKU_BOX, SUDOKU_CELLS, SUDOKU_FILL_SECONDS, SUDOKU_SETTLE_SECONDS, SUDOKU_SIZE, sudokuRowOf, sudokuColOf } from '@shared/sudoku'
import { display, sans } from './styles'
import type { LayoutProps } from './movable'
import { SimpleFrame, type SimpleFrameContext } from './components/SimpleFrame'

/** Hücre kenarı: 4×150 + iç çizgiler ≈ 620 px (gövde genişliği 912 px) */
const CELL = 150
/** Dış çerçeve kalınlığı */
const BORDER = 8

export interface SudokuVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: SudokuProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

export const SudokuVideo: React.FC<SudokuVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const timeline = buildSudokuTimeline(content, { render })
  return (
    <SimpleFrame<SudokuItem>
      content={content}
      theme={theme}
      render={render}
      voice={voice}
      lang={lang}
      channel={channel}
      layout={layout}
      timeline={timeline}
      audioPrefix="sd"
      formatLabel={T.sudokuFormat}
      emptyHint={T.emptySudoku}
      bodyId="sudoku"
      promptSfx="paper.wav"
      revealAccentSfx="pencil.wav"
      statusText={(phase) => (phase === 'reveal' || phase === 'cta' ? T.sudokuDone : T.sudokuAsk)}
      body={(ctx) => <SudokuBody ctx={ctx} T={T} />}
    />
  )
}

const SudokuBody: React.FC<{ ctx: SimpleFrameContext<SudokuItem>; T: Record<string, string> }> = ({ ctx, T }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { entry, item, phase } = ctx
  const puzzle = asArray<unknown>(entry?.puzzle).slice(0, SUDOKU_CELLS).map((v) => asNumber(v, 0))
  const solution = asArray<unknown>(entry?.solution).slice(0, SUDOKU_CELLS).map((v) => asNumber(v, 0))
  const revealed = phase === 'reveal'

  /** Boş hücrelerin dolma sırası (satır satır) — zaman çizelgesiyle AYNI model */
  const fillOrder: number[] = []
  for (let i = 0; i < SUDOKU_CELLS; i++) {
    const v = puzzle[i] ?? 0
    if (!(v >= 1 && v <= SUDOKU_SIZE)) fillOrder.push(i)
  }
  const fillStep = Math.max(1, Math.round(SUDOKU_FILL_SECONDS * fps))
  const settleFrames = Math.round(SUDOKU_SETTLE_SECONDS * fps)
  const completeAt = item.revealStart + fillOrder.length * fillStep + settleFrames
  const complete = revealed && frame >= completeAt
  const completeIn = complete ? spring({ frame: frame - completeAt, fps, config: { damping: 16, mass: 0.8 } }) : 0

  const gridIn = spring({ frame: frame - item.start, fps, config: { damping: 18, mass: 0.85 } })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 34 }}>
      {/* 4×4 gazete ızgarası */}
      <div
        style={{
          position: 'relative',
          width: CELL * SUDOKU_SIZE + BORDER * 2,
          boxSizing: 'border-box',
          backgroundColor: complete ? COLORS.greenSoft : COLORS.white,
          border: `${BORDER}px solid ${COLORS.ink}`,
          boxShadow: complete ? `14px 14px 0 ${COLORS.greenDeep}` : `14px 14px 0 rgba(30,30,30,0.18)`,
          display: 'grid',
          gridTemplateColumns: `repeat(${SUDOKU_SIZE}, ${CELL}px)`,
          gridTemplateRows: `repeat(${SUDOKU_SIZE}, ${CELL}px)`,
          opacity: Math.max(0.001, gridIn),
          transform: `translateY(${interpolate(gridIn, [0, 1], [24, 0])}px) scale(${complete ? interpolate(completeIn, [0, 1], [1, 1.015]) : 1})`
        }}
      >
        {Array.from({ length: SUDOKU_CELLS }, (_, index) => {
          const given = puzzle[index] ?? 0
          const isGiven = given >= 1 && given <= SUDOKU_SIZE
          const fillIndex = fillOrder.indexOf(index)
          const fillAt = fillIndex >= 0 ? item.revealStart + fillIndex * fillStep : Number.POSITIVE_INFINITY
          const on = revealed && frame >= fillAt
          const pop = on ? spring({ frame: frame - fillAt, fps, config: { damping: 12, mass: 0.6, stiffness: 200 } }) : 0
          const digit = isGiven ? given : solution[index] ?? 0
          // 2×2 kutu çizgileri: kutu sınırında kalın kenarlık
          const row = sudokuRowOf(index)
          const col = sudokuColOf(index)
          const thickRight = col % SUDOKU_BOX === SUDOKU_BOX - 1 && col !== SUDOKU_SIZE - 1
          const thickBottom = row % SUDOKU_BOX === SUDOKU_BOX - 1 && row !== SUDOKU_SIZE - 1
          return (
            <div
              key={`c${index}`}
              style={{
                width: CELL,
                height: CELL,
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRight: `${thickRight ? 6 : 2}px solid ${COLORS.ink}`,
                borderBottom: `${thickBottom ? 6 : 2}px solid ${COLORS.ink}`,
                backgroundColor: isGiven ? (complete ? COLORS.greenSoft : COLORS.paper) : complete ? COLORS.greenSoft : COLORS.white
              }}
            >
              {isGiven ? (
                <span style={{ ...display, fontSize: 76, lineHeight: 1, color: complete ? COLORS.greenDeep : COLORS.ink }}>{digit}</span>
              ) : (
                <span
                  style={{
                    ...display,
                    fontSize: 76,
                    lineHeight: 1,
                    color: complete ? COLORS.greenDeep : COLORS.red,
                    opacity: on ? Math.max(0.001, pop) : 0.16,
                    transform: `scale(${on ? interpolate(pop, [0, 1], [0.6, 1]) : 1})`
                  }}
                >
                  {on ? digit : '·'}
                </span>
              )}
            </div>
          )
        })}
      </div>

      {/* kural şeridi — ızgara tamamlanınca yeşil mühür */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          backgroundColor: complete ? COLORS.green : COLORS.white,
          border: `5px solid ${COLORS.ink}`,
          boxShadow: complete ? `8px 8px 0 ${COLORS.greenDeep}` : `8px 8px 0 rgba(30,30,30,0.16)`,
          padding: '16px 30px',
          opacity: Math.max(0.001, complete ? completeIn : gridIn)
        }}
      >
        <span
          style={{
            ...sans,
            fontWeight: 800,
            fontSize: 21,
            letterSpacing: '0.16em',
            color: complete ? COLORS.white : COLORS.inkSoft,
            textAlign: 'center'
          }}
        >
          {complete ? T.sudokuDone : T.sudokuStatus}
        </span>
      </div>
    </div>
  )
}
