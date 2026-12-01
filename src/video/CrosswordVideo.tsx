import React, { useMemo } from 'react'
import { AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { channelFor, labels } from '@shared/i18n'
import { COLORS, FONTS, SAFE_ZONE } from '@shared/theme'
import { asArray } from '@shared/safe'
import type { CrosswordProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { resolveSfxFiles, sfxChoiceFor, sfxVolumeFor } from '@shared/sfx'
import { buildCrosswordTimeline, countdownEndOf } from '@shared/timeline'
import { prepareCrossword } from '@shared/puzzle'
import type { PlacedEntry } from '@shared/types'
import { PaperBackground, display, sans } from './styles'
import { BrandTag, RedBadge  } from './components/Badge'
import { CtaCard } from './components/CtaCard'
import { TopicCard } from './components/TopicCard'
import { EmptyState } from './components/EmptyState'
import { CountdownTicks, OutroAudio, Sfx, VoiceClip } from './audio'
import { staggerStep, wrapBalanced } from './helpers'

export interface CrosswordVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: CrosswordProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
}

const PAD_X = 76 // v1.0.7: kenar boşlukları genişletildi (Reels/Shorts güvenli alan)

type Phase = 'idle' | 'prompt' | 'countdown' | 'cta' | 'reveal'

export const CrosswordVideo: React.FC<CrosswordVideoProps> = ({ content, theme, render, voice, lang, channel }) => {
  const T = labels(lang)
  const brand = (channel ?? '').trim() || channelFor(lang ?? 'tr')
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const prepared = useMemo(() => prepareCrossword(content), [content])
  const { validation, clues, grid } = prepared

  // timeline yalnızca gerçekten yerleşen ipuçları için üretilir
  const timeline = useMemo(
    () => buildCrosswordTimeline({ ...content, clues }, { render }),
    [content, clues, render]
  )

  const { introFrames, items } = timeline
  const lastEnd = items[items.length - 1]?.end ?? introFrames
  const inIntro = frame < introFrames
  const inOutro = frame >= lastEnd && !inIntro

  const activeIdx = items.findIndex((it) => frame >= it.start && frame < it.end)
  const activeItem = activeIdx >= 0 ? items[activeIdx] : undefined
  const activeClue = activeItem ? clues[activeItem.index] : undefined
  const activeEntry: PlacedEntry | undefined = activeClue
    ? validation.entries.find((e) => e.id === activeClue.id)
    : undefined

  const phase: Phase = inIntro || inOutro || !activeItem
    ? 'idle'
    : frame < activeItem.countdownStart
      ? 'prompt'
      : frame < countdownEndOf(activeItem)
        ? 'countdown'
        : frame < activeItem.revealStart
          ? 'cta'
          : 'reveal'

  const countdownSeconds = Math.max(1, Math.round(render.countdownSeconds))
  const secondsLeft = phase === 'countdown' && activeItem
    ? Math.max(1, Math.ceil((countdownEndOf(activeItem) - frame) / fps))
    : 0

  /* ---------------- ızgara yerleşimi ---------------- */
  // v1.0.8: başlık çizgisi ile ızgara arası açıldı (+62 → +92); ızgara
  // yüksekliği buna göre yeniden dengelendi (alt liste güvenli alanda kalır)
  const BOARD_TOP = SAFE_ZONE.top + 92
  const maxBoardH = 588
  // v1.0.7: ızgara asla sağ üstteki SÜRE rozetinin ALTINA girmez — sağdaki
  // rozet kolonu (rozet genişliği + pay) ızgara genişliğinden düşülür.
  const BADGE_CLEARANCE = 170
  const maxBoardW = 1080 - PAD_X * 2 - BADGE_CLEARANCE
  const cellSize = Math.max(
    34,
    Math.floor(Math.min(maxBoardW / Math.max(1, grid.cols), maxBoardH / Math.max(1, grid.rows)))
  )
  const boardW = cellSize * grid.cols
  const boardH = cellSize * grid.rows

  /**
   * KALICI HARF PLANI — kesişim düzeltmesi.
   *
   * Eski sürümde bir hücrenin dolu görünmesi "aktif kelime" hesabına
   * bağlıydı; aktif kelime listede bulunamayınca daha önce açılmış harfler
   * (özellikle kesişimler) ekrandan SİLİNİYORDU. Artık her hücre için
   * "hangi karede açıldı" değeri TÜM öğeler üzerinden bir kez hesaplanır ve
   * kesişimlerde en erken açılış esas alınır → harf bir kez geldiyse video
   * sonuna kadar kalır.
   */
  const revealPlan = useMemo(() => {
    const map = new Map<string, number>()
    items.forEach((it, idx) => {
      const id = clues[idx]?.id
      const entry = id ? validation.entries.find((e) => e.id === id) : undefined
      if (!it || !entry) return
      const dr = entry.direction === 'down' ? 1 : 0
      const dc = entry.direction === 'across' ? 1 : 0
      const step = staggerStep(fps, entry.answer.length, Math.max(1, it.end - it.revealStart))
      for (let i = 0; i < entry.answer.length; i++) {
        const key = `${entry.row + dr * i}:${entry.col + dc * i}`
        const at = it.revealStart + i * step
        const prev = map.get(key)
        if (prev === undefined || at < prev) map.set(key, at)
      }
    })
    return map
  }, [items, clues, validation.entries, fps])

  /** Çözülmüş ipuçları (reveal'i geçmiş öğeler) — listede ✓ ile soluk gösterilir */
  const solvedIds = useMemo(() => {
    const out = new Set<string>()
    items.forEach((it, idx) => {
      const id = clues[idx]?.id
      if (id && frame >= it.revealStart + 2) out.add(id)
    })
    return out
  }, [items, clues, frame])

  if (!clues.length) {
    return <EmptyState label={T.crossFormat} hint={T.emptyCross} waiting={T.waitingContent} background={theme.background} fontColor={theme.fontColor} />
  }

  /** Hücrenin açılma karesi (hiç açılmıyorsa Infinity) */
  const letterAppearFrame = (row: number, col: number): number => revealPlan.get(`${row}:${col}`) ?? Infinity

  /**
   * Hücre daha önceki bir öğede çözüldü mü? (yumuşak yeşil + kalıcı)
   * Aktif öğenin reveal'i başlamadıysa bile önceki harfler ekranda kalır.
   */
  const completedBefore = (row: number, col: number): boolean => {
    const at = revealPlan.get(`${row}:${col}`)
    if (at === undefined) return false
    if (!activeItem) return frame >= at
    return at < activeItem.revealStart
  }

  return (
    <PaperBackground background={theme.background} fontColor={theme.fontColor}>
      {inIntro ? (
        <TopicCard
          lang={lang}
          channel={brand}
          title={content.title || T.crossFormat}
          formatLabel={T.crossFormat}
          topic={content.introTopic ?? content.topic}
          difficulty={content.introDifficulty}
          theme={theme}
          voice={voice}
        />
      ) : inOutro ? (
        <>
          <CrosswordOutro T={T} brand={brand} title={content.title} words={validation.entries.length} />
          {/* Kapanış sunucu anonsu + tamamlama efekti (v1.0.3) */}
          <OutroAudio timeline={timeline} audio={content?.audio?.['outro']} voice={voice} />
        </>
      ) : (
        <AbsoluteFill>
          {/* Başlık */}
          <div
            style={{
              position: 'absolute',
              left: PAD_X,
              right: PAD_X,
              top: SAFE_ZONE.top - 40,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 22,
              borderBottom: `6px solid ${COLORS.ink}`,
              paddingBottom: 14
            }}
          >
            {/* v1.0.7: uzun başlık asla sağdaki KARE BULMACA etiketine taşmaz —
                punto uzunluğa göre küçülür, sığmazsa temiz kırılır (minWidth:0) */}
            <div
              style={{
                ...display,
                flex: 1,
                minWidth: 0,
                overflowWrap: 'anywhere',
                fontSize: Math.max(38, Math.min(64, 1050 / Math.max(8, (content.title || T.crossFormat).length))),
                lineHeight: 0.95
              }}
            >
              {content.title || T.crossFormat}
            </div>
            <div style={{ ...sans, fontWeight: 800, fontSize: 21, letterSpacing: '0.16em', paddingBottom: 8, flexShrink: 0, whiteSpace: 'nowrap' }}>
              {T.crossFormat}
            </div>
          </div>

          {/* Izgara */}
          <div
            style={{
              position: 'absolute',
              left: PAD_X + (maxBoardW - boardW) / 2,
              top: BOARD_TOP,
              width: boardW,
              height: boardH
            }}
          >
            {grid.cells.map((cell) => {
              const appearAt = letterAppearFrame(cell.row, cell.col)
              const permanent = completedBefore(cell.row, cell.col)
              const activeDone =
                phase === 'reveal' && !!activeEntry && cell.entries.includes(activeEntry.id)
              const focus =
                !!activeEntry &&
                phase === 'countdown' &&
                cell.entries.includes(activeEntry.id)
              return (
                <GridCell
                  key={`${cell.row}:${cell.col}`}
                  row={cell.row}
                  col={cell.col}
                  size={cellSize}
                  letter={cell.letter}
                  number={cell.number}
                  filled={permanent || frame >= appearAt}
                  appearFrame={appearAt}
                  focus={focus}
                  phase={phase}
                  tone={activeDone ? 'green' : permanent ? 'greenSoft' : 'ink'}
                />
              )
            })}
          </div>

          {/* İpucu kartı */}
          <div
            style={{
              position: 'absolute',
              left: PAD_X,
              right: PAD_X,
              top: BOARD_TOP + boardH + 28
            }}
          >
            <ClueCard
              T={T}
              key={activeClue?.id ?? 'none'}
              clue={activeClue?.clue ?? ''}
              direction={activeEntry?.direction ?? activeClue?.direction ?? 'across'}
              number={activeEntry?.number ?? 1}
              phase={phase}
            />
          </div>

          {/* Cevap şeridi */}
          <div
            style={{
              position: 'absolute',
              left: PAD_X,
              right: PAD_X,
              top: BOARD_TOP + boardH + 212,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTop: `4px solid ${COLORS.ink}`,
              paddingTop: 12,
              opacity: phase === 'reveal' ? 1 : 0.35
            }}
          >
            <div style={{ ...sans, fontWeight: 800, fontSize: 19, letterSpacing: '0.2em' }}>
              {phase === 'reveal' ? T.answer : T.answerHidden}
            </div>
            <div style={{ ...display, fontSize: 34, letterSpacing: '0.22em' }}>
              {phase === 'reveal'
                ? activeEntry?.answer ?? ''
                : '* '.repeat(4).trim()}
            </div>
          </div>

          {/* İpucu dizini — 9:16 için büyük punto, yüksek kontrast */}
          <ClueIndex
            T={T}
            clues={clues}
            validation={validation}
            activeId={activeClue?.id}
            solvedIds={solvedIds}
            top={BOARD_TOP + boardH + 286}
          />

          {/* Geri sayım rozeti */}
          {/* v1.0.8: SÜRE rozeti başlık şeridinin ÜSTÜNÜ kapatmasın diye
              çizginin ALTINA indirildi; ızgara yatayda zaten rozet kolonundan
              uzak tutulduğu için (BADGE_CLEARANCE) çakışma oluşmaz */}
          <div style={{ position: 'absolute', right: PAD_X - 14, top: SAFE_ZONE.top + 56 }}>
            <RedBadge
              value={phase === 'countdown' ? String(secondsLeft) : phase === 'cta' ? T.ctaBadge : phase === 'reveal' ? '✓' : String(countdownSeconds)}
              iconOnly={phase === 'cta'}
              label={phase === 'cta' ? T.ctaChip : phase === 'reveal' ? T.badgeDone : T.badgeTime}
              size={158}
              rotate={-8}
              pop={
                phase === 'countdown' && activeItem
                  ? 1 - ((countdownEndOf(activeItem) - frame) % fps) / fps
                  : 0
              }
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
          <Sequence from={activeItem.start} layout="none" durationInFrames={activeItem.countdownStart - activeItem.start}>
            <VoiceClip audio={content.audio?.[`c${activeItem.index + 1}-question`]} volume={voice.enabled ? voice.volume : 0} />
            {voice.sfxEnabled ? (
          <Sequence from={0} layout="none" durationInFrames={Math.max(2, Math.round(fps * 0.6))}>
            <Sfx file="pencil.wav" volume={voice.sfxVolume * 0.5} />
          </Sequence>
        ) : null}
          </Sequence>
          {activeItem.ctaStart !== undefined && activeItem.ctaEnd !== undefined ? (
            <Sequence from={activeItem.ctaStart} layout="none" durationInFrames={Math.max(2, activeItem.ctaEnd - activeItem.ctaStart)}>
              <VoiceClip audio={content.audio?.['c1-cta']} volume={voice.enabled ? voice.volume : 0} />
            </Sequence>
          ) : null}
          <Sequence from={activeItem.revealStart} layout="none" durationInFrames={activeItem.end - activeItem.revealStart}>
            <VoiceClip audio={content.audio?.[`c${activeItem.index + 1}-answer`]} volume={voice.enabled ? voice.volume : 0} />
          </Sequence>
          <CountdownTicks
            start={activeItem.countdownStart}
            seconds={countdownSeconds}
            fps={fps}
            voice={voice}
          />
          <RevealAudio
            revealStart={activeItem.revealStart}
            end={activeItem.end}
            voice={voice}
            letters={activeEntry?.answer.length ?? 5}
          />
        </>
      ) : null}
    </PaperBackground>
  )
}

/* ------------------------------------------------------------------ */
/* Parçalar                                                            */
/* ------------------------------------------------------------------ */

const GridCell: React.FC<{
  row: number
  col: number
  size: number
  letter: string
  number: number | null
  filled: boolean
  appearFrame: number
  focus: boolean
  phase: Phase
  tone: 'ink' | 'green' | 'greenSoft'
}> = ({ row, col, size, letter, number, filled, appearFrame, focus, phase, tone }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = filled
    ? spring({
        frame: frame - (Number.isFinite(appearFrame) ? appearFrame : 0),
        fps,
        config: { damping: 13, mass: 0.55, stiffness: 200 }
      })
    : 0
  const letterScale = filled ? interpolate(s, [0, 1], [1.45, 1], { extrapolateRight: 'clamp' }) : 1
  const letterOpacity = filled ? interpolate(s, [0, 0.35, 1], [0, 1, 1], { extrapolateRight: 'clamp' }) : 0

  return (
    <div
      style={{
        position: 'absolute',
        left: col * size,
        top: row * size,
        width: size,
        height: size,
        boxSizing: 'border-box',
        backgroundColor:
          tone === 'green'
            ? COLORS.green
            : tone === 'greenSoft'
              ? COLORS.greenSoft
              : focus && phase === 'countdown'
                ? '#FDF6E6'
                : COLORS.white,
        border: `4px solid ${COLORS.ink}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden'
      }}
    >
      {number ? (
        <div
          style={{
            position: 'absolute',
            top: 1,
            left: 4,
            fontFamily: FONTS.sans,
            fontWeight: 800,
            fontSize: Math.max(9, Math.round(size * 0.2)),
            color: tone === 'green' ? COLORS.white : tone === 'greenSoft' ? COLORS.greenDeep : COLORS.ink,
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
            fontSize: Math.round(size * 0.64),
            lineHeight: 1,
            color: tone === 'green' ? COLORS.white : tone === 'greenSoft' ? COLORS.greenDeep : COLORS.ink,
            transform: `scale(${letterScale})`,
            opacity: letterOpacity,
            marginTop: size * 0.06
          }}
        >
          {letter}
        </div>
      ) : null}
      {focus && phase === 'countdown' ? (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: Math.max(3, size * 0.08),
            backgroundColor: COLORS.red,
            opacity: 0.8
          }}
        />
      ) : null}
    </div>
  )
}

const ClueCard: React.FC<{
  T: Record<string, string>
  clue: string
  direction: 'across' | 'down'
  number: number
  phase: Phase
}> = ({ T, clue, direction, number, phase }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, config: { damping: 20, mass: 0.7 } })
  return (
    <div
      style={{
        backgroundColor: COLORS.white,
        color: COLORS.ink,
        border: `6px solid ${COLORS.ink}`,
        padding: '26px 32px 24px',
        position: 'relative',
        minHeight: 150,
        boxSizing: 'border-box',
        transform: `translateY(${interpolate(s, [0, 1], [18, 0])}px)`,
        opacity: Math.max(0.001, s)
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: -22,
          left: 26,
          ...sans,
          backgroundColor: COLORS.ink,
          color: COLORS.white,
          fontWeight: 800,
          fontSize: 21,
          letterSpacing: '0.14em',
          padding: '6px 15px'
        }}
      >
        {number} {direction === 'across' ? `${T.across} →` : `${T.down} ↓`}
      </div>
      <div style={{ ...sans, fontSize: 40, lineHeight: 1.24, fontWeight: 500, marginTop: 8 }}>
        {wrapBalanced(clue, 30).map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      <div
        style={{
          position: 'absolute',
          right: 22,
          bottom: 14,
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

/** Listede sütun başına gösterilecek azami satır (9:16'da okunaklı kalsın) */
const MAX_CLUE_ROWS = 5

const ClueIndex: React.FC<{
  T: Record<string, string>
  clues: Array<{ id: string; direction: 'across' | 'down'; clue: string }>
  validation: { entries: Array<{ id: string; number: number; direction: 'across' | 'down' }> }
  activeId?: string
  solvedIds: Set<string>
  top: number
}> = ({ T, clues, validation, activeId, solvedIds, top }) => {
  const numberFor = (id: string) => validation.entries.find((e) => e.id === id)?.number ?? 0
  const across = clues.filter((c) => c.direction === 'across')
  const down = clues.filter((c) => c.direction === 'down')
  return (
    <div
      style={{
        position: 'absolute',
        left: PAD_X,
        right: PAD_X,
        top,
        display: 'flex',
        gap: 26,
        borderTop: `5px solid ${COLORS.ink}`,
        paddingTop: 14
      }}
    >
      <ClueColumn title={T.across} items={across} numberFor={numberFor} activeId={activeId} solvedIds={solvedIds} />
      <ClueColumn title={T.down} items={down} numberFor={numberFor} activeId={activeId} solvedIds={solvedIds} />
    </div>
  )
}

/**
 * YATAY / DİKEY ipucu listesi.
 * - Punto 9:16 dikey ekranda okunacak kadar büyük (26 px), satır aralığı 1.42.
 * - Aktif satır: kalın + sarı vurgu zemini + sol kenarda kırmızı şerit.
 * - Çözülmüş satır: soluk + ✓ işareti (kaybolmaz, üstü çizilmez).
 */
const ClueColumn: React.FC<{
  title: string
  items: Array<{ id: string; clue: string }>
  numberFor: (id: string) => number
  activeId?: string
  solvedIds: Set<string>
}> = ({ title, items, numberFor, activeId, solvedIds }) => {
  const shown = items.slice(0, MAX_CLUE_ROWS)
  const hidden = Math.max(0, items.length - shown.length)
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div
        style={{
          ...sans,
          fontWeight: 900,
          fontSize: 22,
          letterSpacing: '0.2em',
          marginBottom: 8,
          borderBottom: `3px solid ${COLORS.ink}`,
          paddingBottom: 6,
          color: COLORS.ink
        }}
      >
        {title}
      </div>
      {shown.map((c) => {
        const isActive = c.id === activeId
        const isSolved = solvedIds.has(c.id)
        return (
          <div
            key={c.id}
            style={{
              ...sans,
              fontSize: 25,
              fontWeight: isActive ? 900 : isSolved ? 600 : 500,
              lineHeight: 1.34,
              marginBottom: 5,
              paddingLeft: 10,
              paddingRight: 8,
              paddingTop: 2,
              paddingBottom: 2,
              display: 'flex',
              gap: 9,
              alignItems: 'baseline',
              backgroundColor: isActive ? COLORS.highlight : 'transparent',
              borderLeft: isActive ? `6px solid ${COLORS.red}` : '6px solid transparent',
              color: COLORS.ink,
              opacity: isActive ? 1 : isSolved ? 0.55 : 0.86
            }}
          >
            <span style={{ fontWeight: 900, minWidth: 40, fontVariantNumeric: 'tabular-nums' }}>
              {isSolved ? '✓' : `${numberFor(c.id)}.`}
            </span>
            <span
              style={{
                flex: 1,
                minWidth: 0,
                overflow: 'hidden',
                display: '-webkit-box',
                WebkitLineClamp: 1,
                WebkitBoxOrient: 'vertical',
                textDecoration: isSolved ? 'line-through' : 'none'
              }}
            >
              {c.clue}
            </span>
          </div>
        )
      })}
      {hidden > 0 ? (
        <div style={{ ...sans, fontWeight: 800, fontSize: 20, letterSpacing: '0.1em', opacity: 0.7, paddingLeft: 10 }}>
          +{hidden} {title}
        </div>
      ) : null}
    </div>
  )
}

const CrosswordIntro: React.FC<{ T: Record<string, string>; brand: string; title: string }> = ({ T, brand, title }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const demo = T.demoWord.split('')
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 52, padding: 80, boxSizing: 'border-box' }}>
      <BrandTag name={brand} />
      <div style={{ display: 'flex', gap: 10 }}>
        {demo.map((ch, i) => {
          const cellSpring = spring({ frame, fps, delay: i * 4, config: { damping: 12, mass: 0.6 } })
          return (
            <div
              key={i}
              style={{
                width: 112,
                height: 112,
                backgroundColor: COLORS.white,
                color: COLORS.ink,
                border: `6px solid ${COLORS.ink}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transform: `translateY(${interpolate(cellSpring, [0, 1], [-50, 0])}px) rotate(${interpolate(cellSpring, [0, 1], [-6, 0])}deg)`,
                opacity: cellSpring,
                position: 'relative'
              }}
            >
              <span style={{ ...display, fontSize: 70, lineHeight: 1 }}>{ch}</span>
              {i === 0 ? (
                <span style={{ position: 'absolute', top: 2, left: 6, ...sans, fontWeight: 800, fontSize: 20 }}>1</span>
              ) : null}
            </div>
          )
        })}
      </div>
      <div style={{ ...display, fontSize: 100, lineHeight: 0.95, textAlign: 'center' }}>
        {wrapBalanced(title, 13).map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      <div style={{ ...sans, fontWeight: 800, fontSize: 26, letterSpacing: '0.3em' }}>{T.crossFormat}</div>
      <RedBadge label={T.ready} size={240} rotate={-9} />
    </AbsoluteFill>
  )
}

const CrosswordOutro: React.FC<{ T: Record<string, string>; brand: string; title: string; words: number }> = ({ T, brand, title, words }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, config: { damping: 12 } })
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: 80, gap: 34, boxSizing: 'border-box' }}>
      <BrandTag name={brand} />
      <RedBadge label={T.outroBadgeTop} sublabel={T.outroBadgeBottom} size={320} rotate={-9} />
      <div style={{ ...display, fontSize: 88, textAlign: 'center', lineHeight: 1, opacity: s }}>
        {wrapBalanced(title, 15).map((line, i) => (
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
        {words} {T.wordsSolved}
      </div>
    </AbsoluteFill>
  )
}

const RevealAudio: React.FC<{
  revealStart: number
  end: number
  voice: VoiceSettings
  letters: number
}> = ({ revealStart, end, voice, letters }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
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
      {inRange ? (
        <Sfx key={idx} file="letter.wav" volume={voice.sfxVolume * 0.4 * (1 - idx / Math.max(1, letters))} />
      ) : null}
      {frame >= revealStart && frame < revealStart + Math.round(0.4 * fps) ? null : null}
    </>
  )
}
