import React, { useMemo } from 'react'
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Sequence } from 'remotion'
import { channelFor, labels } from '@shared/i18n'
import { COLORS, SAFE_ZONE } from '@shared/theme'
import { asArray } from '@shared/safe'
import type { RenderSettings, ShellProjectContent, ShellRound, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildShellTimeline, shellShuffleSeconds } from '@shared/timeline'
import { shellBallStart, shellMoves, shellSwapDuration } from '@shared/shell'
import { PaperBackground, display, sans } from './styles'
import { BrandTag, RedBadge  } from './components/Badge'
import { EmptyState } from './components/EmptyState'
import { CountdownTicks, Sfx, VoiceClip } from './audio'
import { wrapBalanced } from './helpers'

export interface ShellVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: ShellProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
}

const PAD_X = 64
const CUP_W = 250
const CUP_H = 300
const SLOT_X = [165, 415, 665] // sol kenar konumları
const CUP_TOP = 760
const BALL_R = 62

export const ShellVideo: React.FC<ShellVideoProps> = ({ content, theme, render, voice, lang, channel }) => {
  const T = labels(lang)
  const brand = (channel ?? '').trim() || channelFor(lang ?? 'tr')
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const timeline = buildShellTimeline(content, { render })
  const { introFrames, introCtaFrames, items } = timeline
  const lastEnd = items[items.length - 1]?.end ?? introFrames

  const inIntro = frame < introFrames
  const inOutro = !inIntro && frame >= lastEnd
  const activeIndex = items.findIndex((it) => frame >= it.start && frame < it.end)
  const item = activeIndex >= 0 ? items[activeIndex] : undefined
  const shellRounds = asArray<ShellRound>(content?.rounds)
  const round = shellRounds[activeIndex] ?? shellRounds[0]

  if (!shellRounds.length || !round) {
    return <EmptyState label={T.shellFormat} hint={T.emptyShell} waiting={T.waitingContent} background={theme.background} fontColor={theme.fontColor} />
  }
  const moves = useMemo(() => (round ? shellMoves(round) : []), [round])
  const ballStart = useMemo(() => (round ? shellBallStart(round) : 0), [round])

  // faz zamanları (item içi, saniye)
  const dropSec = 0.9 // bardaklar topun üstüne iner
  const shuffleStartSec = dropSec + 0.3
  const shuffleSec = round ? shellShuffleSeconds(round) : 2

  const tSec = item ? (frame - item.start) / fps : 0
  const phase: 'drop' | 'shuffle' | 'countdown' | 'reveal' | 'idle' = !item || inIntro || inOutro
    ? 'idle'
    : tSec < dropSec
      ? 'drop'
      : frame < item.countdownStart
        ? 'shuffle'
        : frame < item.revealStart
          ? 'countdown'
          : 'reveal'

  const countdownSeconds = item ? Math.max(1, Math.round((item.revealStart - item.countdownStart) / fps)) : 5
  const secondsLeft = phase === 'countdown' && item ? Math.max(1, Math.ceil((item.revealStart - frame) / fps)) : 0

  // karıştırma başlangıç karesi
  const shuffleStartFrame = item ? item.start + Math.round(shuffleStartSec * fps) : 0
  const shuffleElapsed = (frame - shuffleStartFrame) / fps

  /** her bardağın o anki x konumu */
  const cupX = (cup: number): number => {
    if (!item) return SLOT_X[cup]
    // başlangıç: cup i slot i'de
    const slotOf: [number, number, number] = [0, 1, 2]
    let x = SLOT_X[cup]
    if (shuffleElapsed <= 0) return x
    for (const m of moves) {
      const t0 = m.at
      const t1 = m.at + m.dur
      if (shuffleElapsed >= t1) {
        // takas tamamlandı: cup'ların slotları değişti
        const sa = slotOf[m.a]
        const sb = slotOf[m.b]
        slotOf[m.a] = sb
        slotOf[m.b] = sa
        x = SLOT_X[slotOf[cup]]
      } else if (shuffleElapsed > t0) {
        // animasyon sürüyor (smoothstep ease-in-out)
        const tt = m.dur > 0 ? Math.min(1, Math.max(0, (shuffleElapsed - t0) / m.dur)) : 1
        const p = tt * tt * (3 - 2 * tt)
        const fromSlot = slotOf[cup]
        const toSlot = cup === m.a ? slotOf[m.b] : cup === m.b ? slotOf[m.a] : slotOf[cup]
        x = interpolate(p, [0, 1], [SLOT_X[fromSlot], SLOT_X[toSlot]])
        return x
      }
    }
    return x
  }

  /** topun slot'u (zamanla) */
  const ballSlotAt = (): number => {
    let ball = ballStart
    if (shuffleElapsed <= 0) return ball
    for (const m of moves) {
      if (shuffleElapsed >= m.at + m.dur) {
        if (ball === m.a) ball = m.b
        else if (ball === m.b) ball = m.a
      }
    }
    return ball
  }

  if (inIntro) {
    // Beğen/takip et çağrısı YALNIZCA videonun en başında, ilk karıştırmadan
    // önce konuşulur; klip gerçek süresi kadar (introCtaFrames) mount olur.
    const ctaOn = introCtaFrames > 0 && frame < introCtaFrames
    return (
      <PaperBackground background={theme.background} fontColor={theme.fontColor}>
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 46, padding: 90, boxSizing: 'border-box' }}>
          <BrandTag name={brand} />
          {ctaOn ? (
            <div
              style={{
                ...sans,
                fontWeight: 800,
                fontSize: 30,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: COLORS.ink,
                backgroundColor: COLORS.white,
                border: `5px solid ${COLORS.ink}`,
                padding: '14px 26px'
              }}
            >
              {T.ctaBadge} {T.ctaChip}
            </div>
          ) : null}
          <div style={{ display: 'flex', gap: 26 }}>
            {[1, 2, 3].map((n) => (
              <div key={n} style={{ width: 160, height: 190, backgroundColor: COLORS.white, color: COLORS.ink, border: `7px solid ${COLORS.ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ ...display, fontSize: 92 }}>{n}</span>
              </div>
            ))}
          </div>
          <div style={{ width: 110, height: 110, borderRadius: '50%', backgroundColor: COLORS.red, border: `6px solid ${COLORS.ink}` }} />
          <div style={{ ...display, fontSize: 92, lineHeight: 0.98, textAlign: 'center' }}>
            {wrapBalanced(content.title || T.shellTitle, 13).map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
          <div style={{ ...sans, fontWeight: 800, fontSize: 26, letterSpacing: '0.28em' }}>{T.shellFormat}</div>
        </AbsoluteFill>
        {ctaOn ? (
          <Sequence from={0} layout="none" durationInFrames={Math.max(2, introCtaFrames)}>
            <VoiceClip audio={content.audio?.['s1-cta']} volume={voice.enabled ? voice.volume : 0} />
          </Sequence>
        ) : null}
      </PaperBackground>
    )
  }

  if (inOutro) {
    return (
      <PaperBackground background={theme.background} fontColor={theme.fontColor}>
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 34, padding: 90, boxSizing: 'border-box' }}>
          <BrandTag name={brand} />
          <RedBadge label={T.outroBadgeTop} sublabel={T.outroBadgeBottom} size={320} rotate={-9} />
          <div style={{ ...display, fontSize: 86, textAlign: 'center', lineHeight: 1 }}>
            {wrapBalanced(content.title, 15).map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
          <div style={{ ...sans, fontWeight: 800, fontSize: 28, letterSpacing: '0.14em', color: COLORS.ink, border: `5px solid ${COLORS.ink}`, backgroundColor: COLORS.white, padding: '16px 26px' }}>
            {shellRounds.length} {T.roundsDone}
          </div>
        </AbsoluteFill>
      </PaperBackground>
    )
  }

  if (!item || !round) return <PaperBackground background={theme.background} />

  const ballSlot = phase === 'reveal' ? ballSlotAt() : -1
  const revealLift = spring({ frame: frame - item.revealStart, fps, config: { damping: 14, mass: 0.8 } })

  return (
    <PaperBackground background={theme.background} fontColor={theme.fontColor}>
      <AbsoluteFill>
        <div style={{ position: 'absolute', left: PAD_X, right: 260, top: SAFE_ZONE.top - 46, borderBottom: `6px solid ${COLORS.ink}`, paddingBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ ...display, fontSize: 54, lineHeight: 0.9 }}>{content.title || T.shellFormat}</div>
          <div style={{ ...sans, fontWeight: 800, fontSize: 21, letterSpacing: '0.16em', paddingBottom: 6 }}>
            {activeIndex + 1} / {shellRounds.length}
          </div>
        </div>

        {/* tur etiketi */}
        <div style={{ position: 'absolute', left: PAD_X, top: SAFE_ZONE.top + 46 }}>
          <div style={{ ...sans, fontWeight: 800, fontSize: 30, letterSpacing: '0.2em', backgroundColor: COLORS.ink, color: COLORS.white, padding: '10px 20px' }}>
            {round.label}
          </div>
        </div>
        <div style={{ position: 'absolute', left: PAD_X, top: SAFE_ZONE.top + 118, right: 260 }}>
          <div style={{ ...sans, fontSize: 34, fontWeight: 500, lineHeight: 1.3 }}>
            {phase === 'reveal' ? T.ballWas : T.followBall}
          </div>
        </div>

        {/* masa çizgisi */}
        <div style={{ position: 'absolute', left: PAD_X - 10, right: PAD_X - 10, top: CUP_TOP + CUP_H + 8, height: 8, backgroundColor: COLORS.ink }} />

        {/* top */}
        {phase !== 'reveal' ? (
          <div
            style={{
              position: 'absolute',
              left: SLOT_X[ballSlotAt()] + CUP_W / 2 - BALL_R,
              top: CUP_TOP + CUP_H - BALL_R * 2 + 26,
              width: BALL_R * 2,
              height: BALL_R * 2,
              borderRadius: '50%',
              backgroundColor: COLORS.red,
              border: `6px solid ${COLORS.ink}`,
              opacity: phase === 'drop' ? interpolate(tSec, [0, dropSec * 0.55, dropSec * 0.8], [1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 0
            }}
          />
        ) : (
          <div
            style={{
              position: 'absolute',
              left: cupX(ballSlot) + CUP_W / 2 - BALL_R,
              top: CUP_TOP + CUP_H - BALL_R * 2 + 26,
              width: BALL_R * 2,
              height: BALL_R * 2,
              borderRadius: '50%',
              backgroundColor: COLORS.red,
              border: `6px solid ${COLORS.ink}`,
              transform: `scale(${interpolate(revealLift, [0, 1], [0.6, 1])})`
            }}
          />
        )}

        {/* bardaklar */}
        {[0, 1, 2].map((cup) => {
          const isWinnerCup = phase === 'reveal' && cup === ballSlotAt()
          const lift = isWinnerCup ? interpolate(revealLift, [0, 1], [0, -210]) : 0
          const drop = phase === 'drop' ? interpolate(spring({ frame: frame - item.start, fps, delay: cup * 3, config: { damping: 13, mass: 0.9 } }), [0, 1], [-420, 0]) : 0
          return (
            <div
              key={cup}
              style={{
                position: 'absolute',
                left: cupX(cup),
                top: CUP_TOP + lift + drop,
                width: CUP_W,
                height: CUP_H,
                backgroundColor: isWinnerCup ? COLORS.green : COLORS.white,
                border: `7px solid ${COLORS.ink}`,
                boxShadow: isWinnerCup ? `10px 10px 0 ${COLORS.greenDeep}` : `10px 10px 0 ${COLORS.ink}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '18px 18px 6px 6px'
              }}
            >
              <span style={{ ...display, fontSize: 130, lineHeight: 1, color: isWinnerCup ? COLORS.white : COLORS.ink }}>{cup + 1}</span>
            </div>
          )
        })}

        {/* tahmin şeridi */}
        <div style={{ position: 'absolute', left: PAD_X, right: PAD_X, top: CUP_TOP + CUP_H + 90, display: 'flex', gap: 26, justifyContent: 'center' }}>
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              style={{
                width: 150,
                height: 96,
                boxSizing: 'border-box',
                backgroundColor: phase === 'reveal' && n - 1 === ballSlot ? COLORS.green : COLORS.white,
                border: `5px solid ${COLORS.ink}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: phase === 'countdown' ? 1 : phase === 'reveal' ? 1 : 0.5
              }}
            >
              <span style={{ ...display, fontSize: 52, color: phase === 'reveal' && n - 1 === ballSlot ? COLORS.white : COLORS.ink }}>{n}</span>
            </div>
          ))}
        </div>
        <div style={{ position: 'absolute', left: PAD_X, right: PAD_X, top: CUP_TOP + CUP_H + 200, textAlign: 'center', ...sans, fontWeight: 800, fontSize: 24, letterSpacing: '0.2em' }}>
          {phase === 'countdown' ? T.pickGuess : phase === 'reveal' ? T.correctCup : T.watch}
        </div>

        <div style={{ position: 'absolute', right: 44, top: 176 }}>
          <RedBadge
            value={phase === 'countdown' ? String(secondsLeft) : phase === 'reveal' ? '✓' : String(countdownSeconds)}
            label={phase === 'reveal' ? T.badgeDone : T.badgeTime}
            size={190}
            rotate={-8}
            pop={phase === 'countdown' ? 1 - ((item.revealStart - frame) % fps) / fps : 0}
          />
        </div>
      </AbsoluteFill>

      <Sequence from={item.start} layout="none" durationInFrames={item.countdownStart - item.start}>
        <VoiceClip audio={content.audio?.[`s${activeIndex + 1}-question`]} volume={voice.enabled ? voice.volume : 0} />
      </Sequence>
      <Sequence from={item.revealStart} layout="none" durationInFrames={item.end - item.revealStart}>
        <VoiceClip audio={content.audio?.[`s${activeIndex + 1}-answer`]} volume={voice.enabled ? voice.volume : 0} />
      </Sequence>
      {/* her takasta kayma sesi */}
      {voice.sfxEnabled
        ? moves.map((m, i) => {
            const at = shuffleStartFrame + Math.round(m.at * fps)
            return frame >= at && frame < at + 2 ? <Sfx key={i} file="slide.wav" volume={voice.sfxVolume * 0.75} /> : null
          })
        : null}
      {voice.sfxEnabled && frame >= item.revealStart && frame < item.revealStart + 2 ? (
        <>
          <Sfx file="gong.wav" volume={voice.sfxVolume * 0.85} />
          <Sfx file="correct.wav" volume={voice.sfxVolume} />
        </>
      ) : null}
      <CountdownTicks start={item.countdownStart} seconds={countdownSeconds} fps={fps} voice={voice} />
    </PaperBackground>
  )
}
