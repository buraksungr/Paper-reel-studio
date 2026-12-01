import React, { useMemo } from 'react'
import { AbsoluteFill, Img, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { channelFor, labels } from '@shared/i18n'
import { COLORS, FONTS } from '@shared/theme'
import type { ArrowwordProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { resolveSfxFiles, sfxChoiceFor, sfxVolumeFor } from '@shared/sfx'
import { buildArrowwordTimeline, countdownEndOf } from '@shared/timeline'
import { buildArrowword } from '@shared/arrowword'
import { assetUrl, PaperBackground, display, sans } from './styles'
import { BrandTag, RedBadge, TopStrip } from './components/Badge'
import { CtaCard } from './components/CtaCard'
import { TopicCard } from './components/TopicCard'
import { EmptyState } from './components/EmptyState'
import { CountdownTicks, OutroAudio, Sfx, VoiceClip } from './audio'
import { staggerStep, wrapBalanced } from './helpers'

export interface ArrowwordVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: ArrowwordProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
}

const PAD_X = 68 // v1.0.7: kenar boşlukları genişletildi (Reels/Shorts güvenli alan)
type Phase = 'idle' | 'prompt' | 'countdown' | 'cta' | 'reveal'

/**
 * Gazete Kupürü — Çengel Bulmaca.
 *
 * Gazete bulmaca sayfası düzeni: künye başlığı, tarih/editoryal şerit, kompakt
 * ızgara. İpuçları ızgaranın İÇİNDEKİ hücrelerde yazar ve siyah oklarla cevap
 * hücrelerini gösterir; sol üstte isteğe bağlı fotoğraf karesi vardır (okla
 * ilk kelimeye bağlıdır). Harfler geri sayımdan sonra ok yönünde tek tek
 * açılır, kesişim harfleri video sonuna kadar silinmez.
 */
export const ArrowwordVideo: React.FC<ArrowwordVideoProps> = ({ content, theme, render, voice, lang, channel }) => {
  const T = labels(lang)
  const brand = (channel ?? '').trim() || channelFor(lang ?? 'tr')
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const photo = (content?.photo ?? '').trim()
  // Fotoğraf karesi her zaman ayrılır: görsel yoksa yer tutucu desen gösterilir
  const layout = useMemo(() => buildArrowword(content), [content])
  const timeline = useMemo(() => buildArrowwordTimeline(content, { render }), [content, render])

  const { introFrames, items } = timeline
  const lastEnd = items[items.length - 1]?.end ?? introFrames
  const inIntro = frame < introFrames
  const inOutro = !inIntro && frame >= lastEnd

  const activeIdx = items.findIndex((it) => frame >= it.start && frame < it.end)
  const activeItem = activeIdx >= 0 ? items[activeIdx] : undefined
  const activeWord = activeItem ? layout.order[activeItem.index] : undefined

  const phase: Phase =
    inIntro || inOutro || !activeItem
      ? 'idle'
      : frame < activeItem.countdownStart
        ? 'prompt'
        : frame < countdownEndOf(activeItem)
          ? 'countdown'
          : frame < activeItem.revealStart
            ? 'cta'
            : 'reveal'

  const countdownSeconds = Math.max(1, Math.round(render.countdownSeconds))
  const secondsLeft =
    phase === 'countdown' && activeItem ? Math.max(1, Math.ceil((countdownEndOf(activeItem) - frame) / fps)) : 0

  /* ------------------------- ızgara yerleşimi ------------------------- */
  const rows = Math.max(1, layout.rows)
  const cols = Math.max(1, layout.cols)
  const maxBoardW = 1080 - PAD_X * 2
  // 9:16 dikey kadraj: ızgara + aktif ipucu kartı güvenli alana sığmalı
  const maxBoardH = 800
  const cell = Math.max(58, Math.floor(Math.min(maxBoardW / cols, maxBoardH / rows)))
  const boardW = cell * cols
  const boardH = cell * rows
  const BOARD_TOP = 430
  const boardLeft = PAD_X + Math.max(0, (maxBoardW - boardW) / 2)

  /**
   * Şu ana kadar çözülmüş kelimeler — reveal'i başlayan her kelime kalıcıdır;
   * böylece kesişim harfleri video sonuna kadar ASLA silinmez.
   */
  const solvedWordIds = useMemo(() => {
    const out = new Set<string>()
    layout.order.forEach((word, wi) => {
      const it = items[wi]
      if (it && frame >= it.revealStart + 1) out.add(word.id)
    })
    return out
  }, [layout.order, items, frame])

  if (layout.order.length === 0) {
    return (
      <EmptyState
        label={T.arrowFormat}
        hint={T.arrowEmpty}
        waiting={T.waitingContent}
        background={theme.background}
        fontColor={theme.fontColor}
      />
    )
  }

  /** Hücre tipi haritası: ipucu hücresi mi, harf hücresi mi, boş mu? */
  const clueByCell = new Map<string, (typeof layout.clues)[number]>()
  for (const c of layout.clues) clueByCell.set(`${c.row}:${c.col}`, c)
  const letterByCell = new Map<string, (typeof layout.letters)[number]>()
  for (const l of layout.letters) letterByCell.set(`${l.row}:${l.col}`, l)
  const photoCells = new Set<string>()
  if (layout.photo) {
    for (let r = layout.photo.row; r < layout.photo.row + layout.photo.rows; r++) {
      for (let c = layout.photo.col; c < layout.photo.col + layout.photo.cols; c++) photoCells.add(`${r}:${c}`)
    }
  }

  /**
   * Bir harf hücresinin hangi karede açılacağı — kesişimlerde EN ERKEN açılış
   * esas alınır, böylece daha önce çözülmüş harfler asla geri silinmez.
   */
  const appearFrameFor = (row: number, col: number): number => {
    let best = Infinity
    layout.order.forEach((word, wi) => {
      const it = items[wi]
      if (!it) return
      const step = staggerStep(fps, word.cells.length, Math.max(1, it.end - it.revealStart))
      word.cells.forEach((c, i) => {
        if (c.row === row && c.col === col) best = Math.min(best, it.revealStart + i * step)
      })
    })
    return best
  }

  const solvedCount = solvedWordIds.size
  const gridCells: React.ReactNode[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = `${r}:${c}`
      if (photoCells.has(k)) continue
      const clueCell = clueByCell.get(k)
      const letterCell = letterByCell.get(k)
      if (clueCell) {
        const isActive = activeWord?.id === clueCell.id
        const isSolved = solvedWordIds.has(clueCell.id)
        gridCells.push(
          <ClueGridCell
            key={k}
            row={r}
            col={c}
            size={cell}
            clue={clueCell.clue}
            glyph={clueCell.arrowGlyph}
            number={clueCell.number}
            active={isActive}
            solved={isSolved}
          />
        )
        continue
      }
      if (letterCell) {
        const appearAt = appearFrameFor(r, c)
        const isFilled = Number.isFinite(appearAt) && frame >= appearAt
        const isPermanent = layout.order.some(
          (word) => solvedWordIds.has(word.id) && word.cells.some((cc) => cc.row === r && cc.col === c)
        )
        const inActive = !!activeWord && activeWord.cells.some((cc) => cc.row === r && cc.col === c)
        gridCells.push(
          <LetterGridCell
            key={k}
            row={r}
            col={c}
            size={cell}
            letter={letterCell.letter}
            number={letterCell.number}
            filled={isFilled}
            appearFrame={appearAt}
            focus={phase === 'countdown' && inActive}
            tone={isPermanent ? 'greenSoft' : inActive && phase === 'reveal' ? 'green' : 'ink'}
          />
        )
        continue
      }
      // Boş hücre: gazete bulmacasındaki gibi karartılmış kutu
      gridCells.push(<BlankCell key={k} row={r} col={c} size={cell} />)
    }
  }

  return (
    <PaperBackground background={theme.background} fontColor={theme.fontColor}>
      {inIntro ? (
        <TopicCard
          lang={lang}
          channel={brand}
          title={content?.title || T.arrowFormat}
          formatLabel={T.arrowFormat}
          topic={content.introTopic ?? content.topic}
          difficulty={content.introDifficulty}
          theme={theme}
          voice={voice}
        />
      ) : inOutro ? (
        <>
          <ArrowOutro T={T} brand={brand} title={content?.title || T.arrowFormat} words={layout.order.length} />
          {/* Kapanış sunucu anonsu + tamamlama efekti (v1.0.3) */}
          <OutroAudio timeline={timeline} audio={content?.audio?.['outro']} voice={voice} />
        </>
      ) : (
        <AbsoluteFill>
          {/* --- Gazete künyesi --- */}
          <div style={{ position: 'absolute', left: PAD_X, right: PAD_X, top: 118 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                borderBottom: `3px solid ${COLORS.ink}`,
                paddingBottom: 6
              }}
            >
              <span style={{ ...sans, fontWeight: 800, fontSize: 22, letterSpacing: '0.34em' }}>{brand}</span>
              <span style={{ ...sans, fontWeight: 700, fontSize: 19, letterSpacing: '0.2em', opacity: 0.7 }}>
                {T.arrowPage}
              </span>
            </div>
            {/* Başlık kolonu esnek: kırmızı sayaç rozetiyle arasına güvenli
                boşluk bırakılır, uzun başlıkta punto hafifçe ölçeklenir */}
            <div
              style={{
                ...display,
                fontSize: Math.max(46, Math.min(92, 1240 / Math.max(9, (content?.title || T.arrowFormat).length))),
                lineHeight: 0.94,
                marginTop: 14,
                letterSpacing: '-0.03em',
                paddingRight: 200,
                boxSizing: 'border-box',
                overflowWrap: 'break-word'
              }}
            >
              {(content?.title || T.arrowFormat).toUpperCase()}
            </div>
            {/* Editoryal şerit: tarih + bulmaca numarası */}
            <div
              style={{
                marginTop: 12,
                backgroundColor: COLORS.ink,
                color: COLORS.paper,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '9px 16px'
              }}
            >
              <span style={{ ...sans, fontWeight: 800, fontSize: 21, letterSpacing: '0.18em' }}>
                {(content?.dateline ?? '').trim() || T.arrowPage}
              </span>
              <span style={{ ...sans, fontWeight: 800, fontSize: 21, letterSpacing: '0.14em' }}>
                {solvedCount}/{layout.order.length} {T.arrowSolved}
              </span>
            </div>
          </div>

          {/* --- Izgara --- */}
          <div
            style={{
              position: 'absolute',
              left: boardLeft,
              top: BOARD_TOP,
              width: boardW,
              height: boardH,
              backgroundColor: COLORS.white,
              color: COLORS.ink,
              border: `6px solid ${COLORS.ink}`,
              boxShadow: '0 18px 0 rgba(30,30,30,0.10)'
            }}
          >
            {gridCells}
            {layout.photo ? (
              <PhotoBox
                row={layout.photo.row}
                col={layout.photo.col}
                rows={layout.photo.rows}
                cols={layout.photo.cols}
                size={cell}
                src={photo}
                caption={T.arrowPhoto}
                active={activeWord?.id === layout.photo.entryId && (phase === 'prompt' || phase === 'countdown')}
              />
            ) : null}
            {/* Fotoğraf → bağlı kelimenin cevap hücrelerine net yön oku */}
            {layout.photo && layout.order.length ? (
              <ArrowLink
                fromRow={layout.photo.row + layout.photo.rows - 1}
                fromCol={layout.photo.col + layout.photo.cols - 1}
                toRow={layout.photo.targetRow}
                toCol={layout.photo.targetCol}
                size={cell}
                rows={rows}
                cols={cols}
              />
            ) : null}
          </div>

          {/* --- Aktif ipucu kartı (ızgaradaki hücrenin büyütülmüş hali) --- */}
          <div style={{ position: 'absolute', left: PAD_X, right: PAD_X, top: BOARD_TOP + boardH + 26 }}>
            <ActiveClueCard
              T={T}
              key={activeWord?.id ?? 'none'}
              number={activeWord?.number ?? 1}
              glyph={activeWord?.arrowGlyph ?? '→'}
              clue={activeWord?.clue ?? ''}
              answer={activeWord?.answer ?? ''}
              phase={phase}
              length={activeWord?.cells.length ?? 4}
            />
          </div>

          {/* --- Geri sayım rozeti --- */}
          <div style={{ position: 'absolute', right: PAD_X - 10, top: 132 }}>
            <RedBadge
              value={phase === 'countdown' ? String(secondsLeft) : phase === 'cta' ? T.ctaBadge : phase === 'reveal' ? '✓' : String(countdownSeconds)}
              iconOnly={phase === 'cta'}
              label={phase === 'cta' ? T.ctaChip : phase === 'reveal' ? T.badgeDone : T.badgeTime}
              size={152}
              rotate={-8}
              pop={phase === 'countdown' && activeItem ? 1 - ((countdownEndOf(activeItem) - frame) % fps) / fps : 0}
            />
          </div>

          {/* CTA ara ekranı — yalnızca 1. soruda, cevap açıklanmadan hemen önce;
              süre CTA ses klibine birebir senkron (ctaStart → ctaEnd) */}
          {phase === 'cta' && activeItem?.ctaStart !== undefined && activeItem?.ctaEnd !== undefined ? (
            <CtaCard lang={lang} channel={brand} startFrame={activeItem.ctaStart} endFrame={activeItem.ctaEnd} voice={voice} />
          ) : null}
        </AbsoluteFill>
      )}

      {activeItem ? (
        <>
          <Sequence
            from={activeItem.start}
            layout="none"
            durationInFrames={Math.max(2, activeItem.countdownStart - activeItem.start)}
          >
            <VoiceClip audio={content?.audio?.[`a${activeItem.index + 1}-question`]} volume={voice.enabled ? voice.volume : 0} />
            {voice.sfxEnabled ? (
              <Sequence from={0} layout="none" durationInFrames={Math.max(2, Math.round(fps * 0.6))}>
                <Sfx file="pencil.wav" volume={voice.sfxVolume * 0.5} />
              </Sequence>
            ) : null}
          </Sequence>
          {activeItem.ctaStart !== undefined && activeItem.ctaEnd !== undefined ? (
            <Sequence
              from={activeItem.ctaStart}
              layout="none"
              durationInFrames={Math.max(2, activeItem.ctaEnd - activeItem.ctaStart)}
            >
              <VoiceClip audio={content?.audio?.['a1-cta']} volume={voice.enabled ? voice.volume : 0} />
            </Sequence>
          ) : null}
          <Sequence
            from={activeItem.revealStart}
            layout="none"
            durationInFrames={Math.max(2, activeItem.end - activeItem.revealStart)}
          >
            <VoiceClip audio={content?.audio?.[`a${activeItem.index + 1}-answer`]} volume={voice.enabled ? voice.volume : 0} />
          </Sequence>
          <CountdownTicks start={activeItem.countdownStart} seconds={countdownSeconds} fps={fps} voice={voice} />
          <RevealAudio
            revealStart={activeItem.revealStart}
            end={activeItem.end}
            voice={voice}
            letters={activeWord?.cells.length ?? 5}
          />
        </>
      ) : null}
    </PaperBackground>
  )
}

/* ------------------------------------------------------------------ */
/* Izgara hücreleri                                                     */
/* ------------------------------------------------------------------ */

const cellBase = (row: number, col: number, size: number): React.CSSProperties => ({
  position: 'absolute',
  left: col * size,
  top: row * size,
  width: size,
  height: size,
  boxSizing: 'border-box'
})

const BlankCell: React.FC<{ row: number; col: number; size: number }> = ({ row, col, size }) => (
  <div
    style={{
      ...cellBase(row, col, size),
      backgroundColor: COLORS.ink,
      border: `2px solid ${COLORS.ink}`,
      opacity: 0.92
    }}
  />
)

const LetterGridCell: React.FC<{
  row: number
  col: number
  size: number
  letter: string
  number: number | null
  filled: boolean
  appearFrame: number
  focus: boolean
  tone: 'ink' | 'green' | 'greenSoft'
}> = ({ row, col, size, letter, number, filled, appearFrame, focus, tone }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = filled
    ? spring({
        frame: frame - (Number.isFinite(appearFrame) ? appearFrame : 0),
        fps,
        config: { damping: 13, mass: 0.55, stiffness: 200 }
      })
    : 0
  const scale = filled ? interpolate(s, [0, 1], [1.5, 1], { extrapolateRight: 'clamp' }) : 1
  const opacity = filled ? interpolate(s, [0, 0.35, 1], [0, 1, 1], { extrapolateRight: 'clamp' }) : 0
  const inkColor = tone === 'green' ? COLORS.white : tone === 'greenSoft' ? COLORS.greenDeep : COLORS.ink
  return (
    <div
      style={{
        ...cellBase(row, col, size),
        backgroundColor: tone === 'green' ? COLORS.green : tone === 'greenSoft' ? COLORS.greenSoft : focus ? '#FDF6E6' : COLORS.white,
        border: `3px solid ${COLORS.ink}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        zIndex: focus ? 3 : 2
      }}
    >
      {number ? (
        <div
          style={{
            position: 'absolute',
            top: 2,
            left: 5,
            fontFamily: FONTS.sans,
            fontWeight: 800,
            fontSize: Math.max(11, Math.round(size * 0.19)),
            color: inkColor,
            lineHeight: 1
          }}
        >
          {number}
        </div>
      ) : null}
      {filled ? (
        <div
          style={{
            ...display,
            fontSize: Math.round(size * 0.62),
            lineHeight: 1,
            color: inkColor,
            transform: `scale(${scale})`,
            opacity,
            marginTop: size * 0.05
          }}
        >
          {letter}
        </div>
      ) : null}
      {focus ? (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: Math.max(4, size * 0.09),
            backgroundColor: COLORS.red,
            opacity: 0.85
          }}
        />
      ) : null}
    </div>
  )
}

/**
 * İpucu metnini kutuya TAM SIĞDIRAN font boyutunu bulur (auto-fit):
 * en büyük aday boyuttan başlar, satır sayısı × satır yüksekliği (1.08) ve
 * en geniş satır kutuya sığana kadar küçültür. Böylece hiçbir harf/kelime
 * üstten veya alttan kırpılmaz.
 */
export function fitClueText(
  clue: string,
  boxW: number,
  boxH: number
): { lines: string[]; fontSize: number } {
  const text = (clue ?? '').trim()
  const maxFont = Math.max(10, Math.min(30, Math.floor(boxH / 1.6)))
  for (let fs = maxFont; fs >= 9; fs--) {
    const charW = fs * 0.55
    const perLine = Math.max(3, Math.floor(boxW / charW))
    const lines = wrapBalanced(text, perLine)
    const widest = lines.reduce((m, l) => Math.max(m, l.length), 0)
    if (lines.length * fs * 1.08 <= boxH && widest * charW <= boxW) return { lines, fontSize: fs }
  }
  const fs = 9
  const perLine = Math.max(3, Math.floor(boxW / (fs * 0.55)))
  return { lines: wrapBalanced(text, perLine), fontSize: fs }
}

/**
 * İpucu hücresi: metin kutunun İÇİNDE yazar, siyah ok cevap hücrelerini
 * gösterir. Metin uzunluğuna göre dinamik font (auto-fit), sıkı satır aralığı
 * (1.08), kelime kırma (break-word) ve ok için ayrılmış net kenar boşluğu —
 * kutu içindeki hiçbir harf kırpılmaz. Aktif hücre vurgulanır (z-index üstte).
 */
const ClueGridCell: React.FC<{
  row: number
  col: number
  size: number
  clue: string
  glyph: string
  number: number
  active: boolean
  solved: boolean
}> = ({ row, col, size, clue, glyph, number, active, solved }) => {
  const scale = active ? 1.06 : 1
  const borderWidth = active ? 5 : 3
  const pad = Math.max(4, Math.round(size * 0.06))
  const numberH = Math.max(12, Math.round(size * 0.17))
  const arrowReserve = Math.round(size * 0.2)
  const boxW = size - borderWidth * 2 - pad * 2 - 2
  const boxH = size - borderWidth * 2 - pad * 2 - numberH - arrowReserve
  const fit = fitClueText(clue, Math.max(20, boxW), Math.max(16, boxH))
  return (
    <div
      style={{
        ...cellBase(row, col, size),
        backgroundColor: active ? COLORS.highlight : solved ? COLORS.greenSoft : '#EFEAD9',
        border: `${borderWidth}px solid ${COLORS.ink}`,
        padding: pad,
        boxSizing: 'border-box',
        overflow: 'visible',
        transform: `scale(${scale})`,
        transformOrigin: 'center',
        zIndex: active ? 6 : 4,
        boxShadow: active ? '0 8px 0 rgba(30,30,30,0.18)' : 'none',
        position: 'absolute'
      }}
    >
      {/* numara: sol üstte küçük */}
      <div
        style={{
          fontFamily: FONTS.sans,
          fontWeight: 800,
          fontSize: Math.max(9, Math.round(size * 0.12)),
          letterSpacing: '0.04em',
          color: COLORS.ink,
          opacity: 0.55,
          lineHeight: 1,
          height: numberH - pad
        }}
      >
        {number}
      </div>
      {/* ipucu metni: auto-fit font, line-height 1.08, break-word */}
      <div
        style={{
          fontFamily: FONTS.sans,
          fontWeight: active ? 800 : 600,
          fontSize: fit.fontSize,
          lineHeight: 1.08,
          color: COLORS.ink,
          textAlign: 'center',
          overflowWrap: 'break-word',
          wordBreak: 'break-word',
          paddingRight: Math.round(size * 0.08)
        }}
      >
        {fit.lines.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      {/* ok ikonu: sağ altta, kendi ayrılmış alanında */}
      <div
        style={{
          position: 'absolute',
          right: pad + 1,
          bottom: Math.max(1, pad - 2),
          fontFamily: FONTS.sans,
          fontWeight: 900,
          fontSize: Math.round(size * 0.3),
          lineHeight: 1,
          color: COLORS.ink,
          opacity: solved ? 0.5 : 1
        }}
      >
        {glyph || '→'}
      </div>
    </div>
  )
}

/** Fotoğraf kutusu (2×2 hücre) — gazete kupürü hissi için gri tonlu. */
const PhotoBox: React.FC<{
  row: number
  col: number
  rows: number
  cols: number
  size: number
  src: string
  caption: string
  /** v1.0.5: fotoğraf sorusu rotasyonda aktifken çerçeve kırmızı parlar */
  active?: boolean
}> = ({ row, col, rows, cols, size, src, caption, active }) => {
  const w = size * cols
  const h = size * rows
  return (
    <div
      style={{
        position: 'absolute',
        left: col * size,
        top: row * size,
        width: w,
        height: h,
        boxSizing: 'border-box',
        border: active ? `8px solid ${COLORS.red}` : `4px solid ${COLORS.ink}`,
        boxShadow: active ? `0 0 0 6px ${COLORS.red}33, 0 14px 0 rgba(30,30,30,0.14)` : undefined,
        backgroundColor: '#DDD8C8',
        overflow: 'hidden',
        zIndex: 5
      }}
    >
      {src ? (
        <Img
          src={assetUrl(src)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            // Yüz odaklı kırpma: klasik gazete kupürü fotoğrafı gibi
            objectPosition: 'center top',
            filter: 'grayscale(1) contrast(1.08)'
          }}
        />
      ) : (
        <AbsoluteFill
          style={{
            backgroundImage:
              'repeating-linear-gradient(-45deg, rgba(30,30,30,0.16) 0 6px, rgba(30,30,30,0) 6px 14px)',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <span style={{ ...sans, fontWeight: 800, fontSize: Math.round(size * 0.2), letterSpacing: '0.16em' }}>{caption}</span>
        </AbsoluteFill>
      )}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: COLORS.ink,
          color: COLORS.paper,
          ...sans,
          fontWeight: 800,
          fontSize: Math.max(11, Math.round(size * 0.15)),
          letterSpacing: '0.16em',
          padding: '3px 8px',
          textAlign: 'center'
        }}
      >
        {caption}
      </div>
    </div>
  )
}

/** Fotoğraf kutusundan ilk kelimenin başlangıç hücresine ok. */
const ArrowLink: React.FC<{
  fromRow: number
  fromCol: number
  toRow: number
  toCol: number
  size: number
  rows: number
  cols: number
}> = ({ fromRow, fromCol, toRow, toCol, size, rows, cols }) => {
  const w = size * cols
  const h = size * rows
  const x1 = fromCol * size + size * 0.5
  const y1 = fromRow * size + size * 0.5
  const x2 = toCol * size + size * 0.5
  const y2 = toRow * size + size * 0.5
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI
  const len = Math.max(size * 0.6, Math.hypot(x2 - x1, y2 - y1) - size * 0.72)
  const midX = x1 + (x2 - x1) * 0.5 - (Math.cos((angle * Math.PI) / 180) * len) / 2
  const midY = y1 + (y2 - y1) * 0.5 - (Math.sin((angle * Math.PI) / 180) * len) / 2
  return (
    <div
      style={{
        position: 'absolute',
        left: midX - len / 2,
        top: midY - size * 0.14,
        width: len,
        height: size * 0.28,
        transform: `rotate(${angle}deg)`,
        transformOrigin: 'center',
        display: 'flex',
        alignItems: 'center',
        pointerEvents: 'none',
        zIndex: 7
      }}
    >
      <div style={{ flex: 1, height: Math.max(4, size * 0.07), backgroundColor: COLORS.ink }} />
      <div
        style={{
          width: 0,
          height: 0,
          borderLeft: `${Math.round(size * 0.22)}px solid ${COLORS.ink}`,
          borderTop: `${Math.round(size * 0.15)}px solid transparent`,
          borderBottom: `${Math.round(size * 0.15)}px solid transparent`
        }}
      />
    </div>
  )
}

/** Aktif ipucu kartı: ızgaradaki hücrenin okunaklı, büyütülmüş hali. */
const ActiveClueCard: React.FC<{
  T: Record<string, string>
  number: number
  glyph: string
  clue: string
  answer: string
  phase: Phase
  length: number
}> = ({ T, number, glyph, clue, answer, phase, length }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, config: { damping: 20, mass: 0.7 } })
  const lines = wrapBalanced(clue, 26)
  return (
    <div
      style={{
        backgroundColor: COLORS.white,
        color: COLORS.ink,
        border: `6px solid ${COLORS.ink}`,
        padding: '22px 26px 20px',
        minHeight: 168,
        boxSizing: 'border-box',
        transform: `translateY(${interpolate(s, [0, 1], [16, 0])}px)`,
        opacity: Math.max(0.001, s),
        position: 'relative'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            backgroundColor: COLORS.ink,
            color: COLORS.white,
            ...sans,
            fontWeight: 800,
            fontSize: 24,
            letterSpacing: '0.1em',
            padding: '6px 14px'
          }}
        >
          {number}
        </div>
        <div style={{ ...display, fontSize: 46, lineHeight: 1 }}>{glyph || '→'}</div>
        <div style={{ ...sans, fontWeight: 800, fontSize: 20, letterSpacing: '0.2em', opacity: 0.7 }}>{T.arrowClue}</div>
        <div style={{ flex: 1 }} />
        <div style={{ display: 'flex', gap: 6 }}>
          {Array.from({ length: Math.max(1, Math.min(12, length)) }).map((_, i) => {
            const shown = phase === 'reveal' && answer[i]
            return (
              <div
                key={i}
                style={{
                  width: 34,
                  height: 40,
                  border: `3px solid ${COLORS.ink}`,
                  backgroundColor: shown ? COLORS.greenSoft : COLORS.white,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  ...display,
                  fontSize: 24,
                  lineHeight: 1
                }}
              >
                {shown ? answer[i] : ''}
              </div>
            )
          })}
        </div>
      </div>
      <div style={{ ...sans, fontSize: 42, lineHeight: 1.22, fontWeight: 600, marginTop: 12 }}>
        {lines.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      <div
        style={{
          position: 'absolute',
          right: 20,
          bottom: 10,
          ...sans,
          fontWeight: 800,
          fontSize: 17,
          letterSpacing: '0.16em',
          color: COLORS.inkSoft
        }}
      >
        {phase === 'prompt' ? T.think : phase === 'countdown' ? T.timeRunning : phase === 'cta' ? T.ctaChip : T.solved}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Intro / Outro / SFX                                                  */
/* ------------------------------------------------------------------ */

const ArrowIntro: React.FC<{ T: Record<string, string>; brand: string; title: string; dateline: string }> = ({
  T,
  brand,
  title,
  dateline
}) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const demo = ['K', 'U', 'P', 'Ü', 'R']
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 44, padding: 80, boxSizing: 'border-box' }}>
      <BrandTag name={brand} />
      <div style={{ width: '100%', maxWidth: 820 }}>
        <TopStrip text={T.arrowPage} right={dateline || brand} accent={COLORS.red} />
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
        {demo.map((ch, i) => {
          const s = spring({ frame, fps, delay: i * 4, config: { damping: 12, mass: 0.6 } })
          return (
            <div
              key={i}
              style={{
                width: 108,
                height: 108,
                backgroundColor: i === 2 ? COLORS.highlight : COLORS.white,
                color: COLORS.ink,
                border: `6px solid ${COLORS.ink}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transform: `translateY(${interpolate(s, [0, 1], [-46, 0])}px) rotate(${interpolate(s, [0, 1], [-6, 0])}deg)`,
                opacity: s
              }}
            >
              <span style={{ ...display, fontSize: 66, lineHeight: 1 }}>{ch}</span>
            </div>
          )
        })}
      </div>
      <div style={{ ...display, fontSize: 96, lineHeight: 0.95, textAlign: 'center' }}>
        {wrapBalanced(title.toUpperCase(), 13).map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      <div style={{ ...sans, fontWeight: 800, fontSize: 26, letterSpacing: '0.3em' }}>{T.arrowFormat}</div>
      <RedBadge label={T.ready} size={230} rotate={-9} />
    </AbsoluteFill>
  )
}

const ArrowOutro: React.FC<{ T: Record<string, string>; brand: string; title: string; words: number }> = ({
  T,
  brand,
  title,
  words
}) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, config: { damping: 12 } })
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: 80, gap: 32, boxSizing: 'border-box' }}>
      <BrandTag name={brand} />
      <RedBadge label={T.outroBadgeTop} sublabel={T.outroBadgeBottom} size={320} rotate={-9} />
      <div style={{ ...display, fontSize: 84, textAlign: 'center', lineHeight: 1, opacity: s }}>
        {wrapBalanced(title.toUpperCase(), 15).map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      <div
        style={{
          ...sans,
          color: COLORS.ink,
          fontWeight: 800,
          fontSize: 28,
          letterSpacing: '0.14em',
          border: `5px solid ${COLORS.ink}`,
          backgroundColor: COLORS.white,
          padding: '16px 26px'
        }}
      >
        {words} {T.arrowSolved}
      </div>
    </AbsoluteFill>
  )
}

const RevealAudio: React.FC<{ revealStart: number; end: number; voice: VoiceSettings; letters: number }> = ({
  revealStart,
  end,
  voice,
  letters
}) => {
  const frame = useCurrentFrame()
  if (!voice.sfxEnabled) return null
  const spread = Math.max(1, end - revealStart)
  const step = spread / Math.max(1, letters)
  const idx = Math.floor((frame - revealStart) / step)
  const inRange = frame >= revealStart && idx >= 0 && idx < letters
  return (
    <>
      {frame >= revealStart && frame < revealStart + 1 ? (
        <>
          {resolveSfxFiles('reveal', voice.sfxChoices).map((sf) => (
            <Sfx key={sf} file={sf} volume={voice.sfxVolume * sfxVolumeFor(sf)} />
          ))}
        </>
      ) : null}
      {inRange ? <Sfx key={idx} file="letter.wav" volume={voice.sfxVolume * 0.4 * (1 - idx / Math.max(1, letters))} /> : null}
    </>
  )
}

