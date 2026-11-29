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
  // Hook'lar her zaman aynı sırada çağrılır (erken return'den önce)
  const moves = useMemo(() => (round ? shellMoves(round) : []), [round])
  const ballStart = useMemo(() => (round ? shellBallStart(round) : 0), [round])

  if (!shellRounds.length || !round) {
    return <EmptyState label={T.shellFormat} hint={T.emptyShell} waiting={T.waitingContent} background={theme.background} fontColor={theme.fontColor} />
  }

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

  /**
   * Her bardağın o anki POZU: x konumu + derinlik.
   *
   * Takas sırasında iki bardak aynı hatta kaymaz; biri ÖNDEDİR (yay aşağı,
   * scale > 1, z-index üstte) diğeri ARKADA (yay yukarı, scale < 1). Böylece
   * karıştırma 2.5D bir yay hareketiyle okunur.
   */
  const cupPose = (cup: number): { x: number; y: number; scale: number; z: number; depth: number } => {
    const rest = { x: SLOT_X[cup] ?? 165, y: 0, scale: 1, z: 10, depth: 0 }
    if (!item) return rest
    // başlangıç: cup i slot i'de
    const slotOf: [number, number, number] = [0, 1, 2]
    let x = SLOT_X[cup] ?? 165
    if (shuffleElapsed <= 0) return { ...rest, x }
    for (const m of moves) {
      const t0 = m.at
      const t1 = m.at + m.dur
      if (shuffleElapsed >= t1) {
        // takas tamamlandı: cup'ların slotları değişti
        const sa = slotOf[m.a]
        const sb = slotOf[m.b]
        slotOf[m.a] = sb
        slotOf[m.b] = sa
        x = SLOT_X[slotOf[cup]] ?? x
      } else if (shuffleElapsed > t0) {
        // animasyon sürüyor (smoothstep ease-in-out + yay derinliği)
        const tt = m.dur > 0 ? Math.min(1, Math.max(0, (shuffleElapsed - t0) / m.dur)) : 1
        const p = tt * tt * (3 - 2 * tt)
        const fromSlot = slotOf[cup]
        const toSlot = cup === m.a ? slotOf[m.b] : cup === m.b ? slotOf[m.a] : slotOf[cup]
        const px = interpolate(p, [0, 1], [SLOT_X[fromSlot] ?? x, SLOT_X[toSlot] ?? x])
        const isFront = cup === m.a
        const arc = Math.sin(Math.PI * p)
        return {
          x: px,
          y: isFront ? arc * 52 : -arc * 44,
          scale: isFront ? 1 + arc * 0.13 : 1 - arc * 0.1,
          z: isFront ? 30 : 6,
          depth: isFront ? arc : -arc
        }
      }
    }
    return { ...rest, x }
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

        {/* perspektif masa: bardaklar bir yüzey üzerinde duruyor hissi */}
        <TableSurface top={CUP_TOP + CUP_H - 40} />

        {/* top: 3B küre (radyal gölge + parlama + masa gölgesi) */}
        {phase !== 'reveal' ? (
          <Ball3D
            left={SLOT_X[ballSlotAt()] + CUP_W / 2 - BALL_R}
            top={CUP_TOP + CUP_H - BALL_R * 2 + 26}
            scale={1}
            opacity={
              phase === 'drop'
                ? interpolate(tSec, [0, dropSec * 0.55, dropSec * 0.8], [1, 1, 0], {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp'
                  })
                : 0
            }
          />
        ) : (
          <Ball3D
            left={cupPose(ballSlot).x + CUP_W / 2 - BALL_R}
            top={CUP_TOP + CUP_H - BALL_R * 2 + 26}
            scale={interpolate(revealLift, [0, 1], [0.6, 1])}
            opacity={1}
          />
        )}

        {/* bardaklar: 2.5D silindir gövde, ağız kıvrımı, ince mürekkep kontur */}
        {[0, 1, 2].map((cup) => {
          const isWinnerCup = phase === 'reveal' && cup === ballSlotAt()
          const pose = cupPose(cup)
          const lift = isWinnerCup ? interpolate(revealLift, [0, 1], [0, -210]) : 0
          const drop = phase === 'drop' ? interpolate(spring({ frame: frame - item.start, fps, delay: cup * 3, config: { damping: 13, mass: 0.9 } }), [0, 1], [-420, 0]) : 0
          // Temas gölgesi: bardak yükseldikçe büyür ve solar
          const liftNorm = Math.max(0, Math.min(1, -lift / 210))
          return (
            <React.Fragment key={cup}>
              <ContactShadow
                left={pose.x}
                top={CUP_TOP + CUP_H - 34}
                width={CUP_W}
                grow={liftNorm + Math.max(0, pose.depth) * 0.5}
                fade={liftNorm}
              />
              <Cup25D
                left={pose.x}
                top={CUP_TOP + lift + drop + pose.y}
                width={CUP_W}
                height={CUP_H}
                scale={pose.scale * (isWinnerCup ? interpolate(revealLift, [0, 1], [1, 1.04]) : 1)}
                z={isWinnerCup ? 40 : pose.z}
                number={cup + 1}
                winner={isWinnerCup}
              />
            </React.Fragment>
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

/* ------------------------------------------------------------------ */
/* 2.5D sahne parçaları                                                 */
/* ------------------------------------------------------------------ */

/**
 * Perspektif masa: üstte dar, altta genişleyen yüzey + yumuşak gölgeler.
 * Bardaklar bu yüzey üzerinde duruyor hissi verir.
 */
const TableSurface: React.FC<{ top: number }> = ({ top }) => (
  <>
    <div
      style={{
        position: 'absolute',
        left: -60,
        right: -60,
        top,
        height: 300,
        background:
          'linear-gradient(180deg, rgba(30,30,30,0.16) 0%, rgba(30,30,30,0.06) 22%, rgba(30,30,30,0.02) 60%, rgba(30,30,30,0.10) 100%)',
        clipPath: 'polygon(11% 0%, 89% 0%, 100% 100%, 0% 100%)',
        pointerEvents: 'none'
      }}
    />
    {/* masanın ön kenarı (kalın mürekkep çizgi) */}
    <div
      style={{
        position: 'absolute',
        left: 18,
        right: 18,
        top: top + 44,
        height: 7,
        backgroundColor: COLORS.ink,
        opacity: 0.85,
        transform: 'perspective(600px) rotateX(24deg)',
        transformOrigin: 'center'
      }}
    />
  </>
)

/**
 * Yumuşak temas gölgesi: bardak yükseldikçe büyür ve solar; arkaya giden
 * bardakta küçülür. Zeminle bağlantı hissi böylece korunur.
 */
const ContactShadow: React.FC<{
  left: number
  top: number
  width: number
  /** 0 = bardak zeminde, 1 = tam kalkık */
  grow: number
  fade: number
}> = ({ left, top, width, grow, fade }) => {
  const g = Math.max(0, Math.min(1.4, grow))
  const f = Math.max(0, Math.min(1, fade))
  return (
    <div
      style={{
        position: 'absolute',
        left: left + width * 0.06,
        top,
        width: width * 0.88,
        height: 62,
        borderRadius: '50%',
        background: 'radial-gradient(ellipse at center, rgba(30,30,30,0.45) 0%, rgba(30,30,30,0.22) 45%, rgba(30,30,30,0) 72%)',
        transform: `scale(${1 + g * 0.42}) scaleY(${1 - g * 0.16})`,
        transformOrigin: 'center',
        opacity: Math.max(0.12, 1 - f * 0.62),
        filter: `blur(${4 + g * 7}px)`,
        zIndex: 2,
        pointerEvents: 'none'
      }}
    />
  )
}

/**
 * Silindirik bardak: yatay gradient gövde (sol koyu → orta parlak → sağ koyu),
 * üstte ağız kıvrımı (rim curl), ince mürekkep kontur ve iç gölge.
 */
const Cup25D: React.FC<{
  left: number
  top: number
  width: number
  height: number
  scale: number
  z: number
  number: number
  winner: boolean
}> = ({ left, top, width, height, scale, z, number: n, winner }) => {
  const body = winner
    ? `linear-gradient(90deg, ${COLORS.greenDeep} 0%, ${COLORS.green} 26%, #6EE7A0 46%, ${COLORS.green} 68%, ${COLORS.greenDeep} 100%)`
    : 'linear-gradient(90deg, #B9B2A0 0%, #EDE7D8 16%, #FFFDF6 38%, #F3EEE1 62%, #CFC8B6 84%, #A9A291 100%)'
  const rim = winner
    ? `linear-gradient(180deg, #8BF0B4 0%, ${COLORS.green} 55%, ${COLORS.greenDeep} 100%)`
    : 'linear-gradient(180deg, #FFFDF6 0%, #E7E1D2 55%, #B6AF9D 100%)'
  const inkW = 3
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top,
        width,
        height,
        transform: `scale(${scale})`,
        transformOrigin: '50% 100%',
        zIndex: z
      }}
    >
      {/* gövde: alt kısmı hafifçe genişleyen silindir */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 26,
          width,
          height: height - 26,
          background: body,
          border: `${inkW}px solid ${COLORS.ink}`,
          borderRadius: '26px 26px 44px 44px / 16px 16px 52px 52px',
          boxShadow:
            'inset 10px 0 18px rgba(255,255,255,0.55), inset -14px 0 22px rgba(30,30,30,0.20), inset 0 -22px 26px rgba(30,30,30,0.18)',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <span
          style={{
            ...display,
            fontSize: Math.round(width * 0.5),
            lineHeight: 1,
            color: winner ? COLORS.white : COLORS.ink,
            opacity: winner ? 1 : 0.82,
            textShadow: winner ? 'none' : '0 2px 0 rgba(255,255,255,0.6)'
          }}
        >
          {n}
        </span>
      </div>
      {/* ağız kıvrımı (rim curl): üstte elips halka */}
      <div
        style={{
          position: 'absolute',
          left: -8,
          right: -8,
          top: 0,
          height: 56,
          background: rim,
          border: `${inkW + 1}px solid ${COLORS.ink}`,
          borderRadius: '50%',
          boxShadow: 'inset 0 -8px 14px rgba(30,30,30,0.22), 0 6px 10px rgba(30,30,30,0.12)',
          boxSizing: 'border-box'
        }}
      />
      {/* ağız içi (karanlık elips) */}
      <div
        style={{
          position: 'absolute',
          left: 16,
          right: 16,
          top: 12,
          height: 30,
          borderRadius: '50%',
          background: winner
            ? 'radial-gradient(ellipse at center, rgba(6,60,28,0.85) 0%, rgba(6,60,28,0.35) 70%)'
            : 'radial-gradient(ellipse at center, rgba(30,30,30,0.72) 0%, rgba(30,30,30,0.28) 70%)',
          pointerEvents: 'none'
        }}
      />
      {/* gövde üzerinde ince parlama şeridi */}
      <div
        style={{
          position: 'absolute',
          left: width * 0.24,
          top: 62,
          width: Math.max(10, width * 0.07),
          height: height * 0.56,
          borderRadius: 40,
          background: 'linear-gradient(180deg, rgba(255,255,255,0.85), rgba(255,255,255,0.05))',
          opacity: winner ? 0.5 : 0.75,
          pointerEvents: 'none'
        }}
      />
    </div>
  )
}

/** 3B top: radyal gölgelendirme + speküler parlama + masaya düşen gölge. */
const Ball3D: React.FC<{ left: number; top: number; scale: number; opacity: number }> = ({
  left,
  top,
  scale,
  opacity
}) => {
  const d = BALL_R * 2
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: left + BALL_R * 0.22,
          top: top + d - 26,
          width: d * 0.86,
          height: 30,
          borderRadius: '50%',
          background: 'radial-gradient(ellipse at center, rgba(30,30,30,0.40) 0%, rgba(30,30,30,0) 70%)',
          filter: 'blur(3px)',
          opacity: Math.max(0, opacity),
          zIndex: 3,
          pointerEvents: 'none'
        }}
      />
      <div
        style={{
          position: 'absolute',
          left,
          top,
          width: d,
          height: d,
          borderRadius: '50%',
          background: 'radial-gradient(circle at 32% 26%, #FF9C8C 0%, #F0574A 34%, #D0271D 62%, #8C1710 100%)',
          border: `4px solid ${COLORS.ink}`,
          boxShadow: 'inset -10px -12px 22px rgba(0,0,0,0.38), 0 8px 14px rgba(30,30,30,0.22)',
          transform: `scale(${scale})`,
          transformOrigin: '50% 100%',
          opacity,
          zIndex: 4
        }}
      >
        {/* speküler parlama */}
        <div
          style={{
            position: 'absolute',
            left: '22%',
            top: '14%',
            width: '30%',
            height: '22%',
            borderRadius: '50%',
            background: 'radial-gradient(ellipse at center, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 72%)',
            filter: 'blur(1px)'
          }}
        />
      </div>
    </>
  )
}
