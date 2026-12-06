import React, { useMemo } from 'react'
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Sequence } from 'remotion'
import { channelFor, labels } from '@shared/i18n'
import { COLORS, SAFE_ZONE } from '@shared/theme'
import { asArray } from '@shared/safe'
import type { RenderSettings, ShellProjectContent, ShellRound, ThemeSettings, VoiceSettings } from '@shared/types'
import { resolveSfxFiles, sfxChoiceFor, sfxVolumeFor } from '@shared/sfx'
import { buildShellTimeline, countdownEndOf, shellShuffleSeconds, countdownDigitFor } from '@shared/timeline'
import { shellBallCup, shellMoves, shellRoundChain, shellSlotsFrom, type ShellSlots } from '@shared/shell'
import { PaperBackground, display, sans } from './styles'
import { Movable, type LayoutProps } from './movable'
import { BrandTag, RedBadge } from './components/Badge'
import { CtaCard } from './components/CtaCard'
import { TopicCard } from './components/TopicCard'
import { EmptyState } from './components/EmptyState'
import { CountdownTicks, OutroAudio, Sfx, VoiceClip } from './audio'
import { partBridgeText } from '@shared/i18n'
import { partBridgeSpeechText, partFinalAsk } from '@shared/parts'
import { wrapBalanced } from './helpers'

export interface ShellVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: ShellProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

const PAD_X = 84 // v1.0.7: kenar boşlukları genişletildi (Reels/Shorts güvenli alan)
const CUP_W = 250
const CUP_H = 320
/** Slot konumları (0=Sol, 1=Orta, 2=Sağ) — bardakların sol kenarı */
const SLOT_X = [115, 415, 715]
const CUP_TOP = 700
const BALL_R = 62
/** Bardağın masaya bastığı ağız çizgisi */
const TABLE_Y = CUP_TOP + CUP_H - 6

/**
 * Bardakta Top — 2.5D, ters kapatılmış numarasız bardaklar.
 *
 * TEK GERÇEKLIK KAYNAĞI: slot dizisi (`slots[slot] = cupId`).
 *  - Tur başında cupA/cupB/cupC sırayla Sol/Orta/Sağ slotlarındadır; top
 *    açıkça `ballCup` bardağının altına konur (bardaklar kalkık, top görünür,
 *    sonra bardaklar topun üstüne iner).
 *  - Her swap(i,j) hem görsel animasyonda hem slot dizisinde AYNI sırayla
 *    uygulanır.
 *  - Kazanan konum HER ZAMAN `slots.indexOf(ballCup)`; finalde yalnızca
 *    ballCup kalkar, top tam o slotun altında belirir, SOL/ORTA/SAĞ etiketi
 *    yeşil parlar ve sunucu aynı konum adını söyler.
 */
export const ShellVideo: React.FC<ShellVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const brand = (channel ?? '').trim() || channelFor(lang ?? 'tr')
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const timeline = buildShellTimeline(content, { render })
  const { introFrames, items } = timeline
  const lastEnd = items[items.length - 1]?.end ?? introFrames

  const inIntro = frame < introFrames
  const inOutro = !inIntro && frame >= lastEnd
  const activeIndex = items.findIndex((it) => frame >= it.start && frame < it.end)
  const item = activeIndex >= 0 ? items[activeIndex] : undefined
  const shellRounds = asArray<ShellRound>(content?.rounds)
  const round = shellRounds[activeIndex] ?? shellRounds[0]
  // Hook'lar her zaman aynı sırada çağrılır (erken return'den önce)
  // v1.0.5: TURLAR ARASI KESİNTİSİZ DEVAM — zincir slot dizisini ve topun
  // bardağını turlar boyunca TAŞIR (açılan bardak yerinde kapanır, sonraki
  // tur bir öncekinin bittiği diziden karışmaya başlar, her tur daha hızlı).
  const chain = useMemo(() => shellRoundChain(content), [content])
  const chainRound = chain[Math.max(0, activeIndex)]
  const moves = useMemo(() => chainRound?.moves ?? (round ? shellMoves(round, Math.max(0, activeIndex)) : []), [chainRound, round, activeIndex])
  const ballCup = useMemo(() => chainRound?.ballCup ?? (round ? shellBallCup(round) : 0), [chainRound, round])
  const startSlots: ShellSlots = chainRound?.startSlots ?? [0, 1, 2]

  if (!shellRounds.length || !round) {
    return <EmptyState label={T.shellFormat} hint={T.emptyShell} waiting={T.waitingContent} background={theme.background} fontColor={theme.fontColor} />
  }

  // faz zamanları (item içi, saniye)
  const dropSec = 0.9 // bardaklar topun üstüne iner
  const shuffleStartSec = dropSec + 0.3

  const tSec = item ? (frame - item.start) / fps : 0
  const phase: 'drop' | 'shuffle' | 'countdown' | 'cta' | 'reveal' | 'idle' = !item || inIntro || inOutro
    ? 'idle'
    : tSec < dropSec
      ? 'drop'
      : frame < item.countdownStart
        ? 'shuffle'
        : frame < countdownEndOf(item)
          ? 'countdown'
          : frame < item.revealStart
            ? 'cta'
            : 'reveal'

  const countdownSeconds = item ? Math.max(1, Math.round((countdownEndOf(item) - item.countdownStart) / fps)) : 5
  const secondsLeft = phase === 'countdown' && item ? countdownDigitFor(item, frame, render.countdownSeconds) : 0

  // karıştırma başlangıç karesi ve geçen süre
  const shuffleStartFrame = item ? item.start + Math.round(shuffleStartSec * fps) : 0
  const shuffleElapsed = (frame - shuffleStartFrame) / fps

  /** Karıştırma bittiğindeki kesin slot dizisi (final açılışın tek kaynağı) */
  const finalSlots = chainRound?.endSlots ?? shellSlotsFrom(startSlots, moves, Number.POSITIVE_INFINITY)
  /** Kazanan KONUM: her zaman slots.indexOf(ballCup) — zincirde %100 tutarlı */
  const winningSlot = chainRound?.winningSlot ?? Math.max(0, finalSlots.indexOf(ballCup))

  /**
   * Her bardağın o anki POZU — slot dizisinden türetilir (tek kaynak).
   * Takas sırasında iki bardak aynı hatta kaymaz; slot değiştiren bardaklardan
   * biri ÖNDEDİR (yay aşağı, scale > 1, z üstte), diğeri ARKADA (yay yukarı).
   */
  const cupPose = (cup: number): { x: number; y: number; scale: number; z: number; depth: number } => {
    const initialX = SLOT_X[startSlots.indexOf(cup) >= 0 ? startSlots.indexOf(cup) : cup] ?? 415
    if (!item || shuffleElapsed <= 0) return { x: initialX, y: 0, scale: 1, z: 10, depth: 0 }
    // v1.0.5: karıştırma turun TAŞIDIĞI slot dizisinden başlar (reset yok)
    const slots: [number, number, number] = [startSlots[0], startSlots[1], startSlots[2]]
    for (const m of moves) {
      const t0 = m.at
      const t1 = m.at + m.dur
      if (shuffleElapsed >= t1) {
        // takas tamamlandı: slot dizisi güncellenir (görselle birebir aynı sıra)
        const tmp = slots[m.a]
        slots[m.a] = slots[m.b]
        slots[m.b] = tmp
        continue
      }
      if (shuffleElapsed > t0) {
        // animasyon sürüyor: bu iki slottaki FİZİKSEL bardaklar yer değiştirir
        const cupA = slots[m.a]
        const cupB = slots[m.b]
        const tt = m.dur > 0 ? Math.min(1, Math.max(0, (shuffleElapsed - t0) / m.dur)) : 1
        const p = tt * tt * (3 - 2 * tt)
        const arc = Math.sin(Math.PI * p)
        if (cup === cupA) {
          return {
            x: interpolate(p, [0, 1], [SLOT_X[m.a], SLOT_X[m.b]]),
            y: arc * 52,
            scale: 1 + arc * 0.13,
            z: 30,
            depth: arc
          }
        }
        if (cup === cupB) {
          return {
            x: interpolate(p, [0, 1], [SLOT_X[m.b], SLOT_X[m.a]]),
            y: -arc * 44,
            scale: 1 - arc * 0.1,
            z: 6,
            depth: -arc
          }
        }
        break
      }
      break
    }
    const slot = slots.indexOf(cup)
    return { x: SLOT_X[slot >= 0 ? slot : cup] ?? initialX, y: 0, scale: 1, z: 10, depth: 0 }
  }

  if (inIntro) {
    return (
      <PaperBackground background={theme.background} fontColor={theme.fontColor}>
        <TopicCard
          lang={lang}
          channel={brand}
          title={content.title || T.shellTitle}
          formatLabel={T.shellFormat}
          topic={content.introTopic ?? content.topic}
          difficulty={content.introDifficulty}
          render={render}
          audio={content?.audio}
          theme={theme}
          voice={voice}
        />
      </PaperBackground>
    )
  }

  if (inOutro) {
    return (
      <PaperBackground background={theme.background} fontColor={theme.fontColor}>
        {/* Kapanış sunucu anonsu + tamamlama efekti (v1.0.3) */}
        <OutroAudio timeline={timeline} audio={content?.audio?.['outro']} voice={voice} finish={content.partNext !== true} />
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 34, padding: 90, boxSizing: 'border-box' }}>
          <BrandTag name={brand} />
          <RedBadge
            label={content.partNext ? T.partBridgeTop : T.outroBadgeTop}
            sublabel={content.partNext ? partBridgeText(content.partIndex ?? 1, content.partCount ?? 2, lang) : T.outroBadgeBottom}
            size={320}
            rotate={-9}
          />
          {/* v1.4.1: parça geçiş/kapanış konuşması EKRANDA da görünür (Sadece SFX'te de) */}
          <div style={{ ...sans, fontWeight: 800, fontSize: 44, textAlign: 'center', lineHeight: 1.25, color: COLORS.ink, padding: '0 60px' }}>
            {content.partNext ? partBridgeSpeechText(content.partIndex ?? 1, content.partCount ?? 2, lang) : partFinalAsk(lang)}
          </div>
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

  const revealLift = spring({ frame: frame - item.revealStart, fps, config: { damping: 14, mass: 0.8 } })
  const positionLabels = [T.shellPosLeft, T.shellPosMiddle, T.shellPosRight]
  const showPositions = phase === 'countdown' || phase === 'cta' || phase === 'reveal'
  /** top şu an hangi slotta? (shuffle sırasında bardağın altında gizli) */
  const ballSlotNow =
    phase === 'reveal' ? winningSlot : Math.max(0, shellSlotsFrom(startSlots, moves, shuffleElapsed).indexOf(ballCup))

  return (
    <PaperBackground background={theme.background} fontColor={theme.fontColor}>
      <AbsoluteFill>
        <Movable id="title" layout={layout} style={{ position: 'absolute', left: PAD_X, right: 260, top: SAFE_ZONE.top - 46, borderBottom: `6px solid ${COLORS.ink}`, paddingBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ ...display, fontSize: 54, lineHeight: 0.9 }}>{content.title || T.shellFormat}</div>
          <div style={{ ...sans, fontWeight: 800, fontSize: 21, letterSpacing: '0.16em', paddingBottom: 6 }}>
            {activeIndex + 1} / {shellRounds.length}
          </div>
        </Movable>

        {/* tur etiketi */}
        {/* v1.0.8: başlık çizgisi ile ilk kutu arası açıldı (+46 → +90) */}
        <Movable id="tag" layout={layout} style={{ position: 'absolute', left: PAD_X, top: SAFE_ZONE.top + 90 }}>
          <div style={{ ...sans, fontWeight: 800, fontSize: 30, letterSpacing: '0.2em', backgroundColor: COLORS.ink, color: COLORS.white, padding: '10px 20px' }}>
            {round.label}
          </div>
        </Movable>
        <Movable id="hint" layout={layout} style={{ position: 'absolute', left: PAD_X, top: SAFE_ZONE.top + 162, right: 260 }}>
          <div style={{ ...sans, fontSize: 34, fontWeight: 500, lineHeight: 1.3 }}>
            {phase === 'reveal' ? T.ballWas : T.followBall}
          </div>
        </Movable>

        {/* perspektif masa */}
        <TableSurface top={TABLE_Y + 34} />

        {/* top: 3B küre — drop fazında görünür, shuffle'da bardağın altında gizli,
            finalde YALNIZCA kazanan slotun altında belirir */}
        {phase !== 'reveal' ? (
          <Ball3D
            left={(SLOT_X[ballSlotNow] ?? 415) + CUP_W / 2 - BALL_R}
            top={TABLE_Y - BALL_R * 2 + 20}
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
            left={(SLOT_X[winningSlot] ?? 415) + CUP_W / 2 - BALL_R}
            top={TABLE_Y - BALL_R * 2 + 20}
            scale={interpolate(revealLift, [0, 1], [0.6, 1])}
            opacity={1}
          />
        )}

        {/* bardaklar: ters kapatılmış (ağzı masaya basan), numarasız, birebir aynı */}
        {[0, 1, 2].map((cup) => {
          const isWinnerCup = phase === 'reveal' && cup === ballCup
          const pose = cupPose(cup)
          const lift = isWinnerCup ? interpolate(revealLift, [0, 1], [0, -230]) : 0
          // drop: 1. turda tüm bardaklar kalkık başlar, top görünür, sırayla
          // inerler. v1.0.5: 2.+ turlarda bardaklar ZATEN yerinde kapalıdır;
          // yalnızca cevap anında açılan bardak TOPUN ÜSTÜNE YERİNDE kapanır.
          const drop =
            phase === 'drop'
              ? activeIndex > 0
                ? cup === ballCup
                  ? interpolate(spring({ frame: frame - item.start, fps, delay: 4, config: { damping: 13, mass: 0.9 } }), [0, 1], [-230, 0])
                  : 0
                : interpolate(spring({ frame: frame - item.start, fps, delay: 6 + cup * 3, config: { damping: 13, mass: 0.9 } }), [0, 1], [-260, 0])
              : 0
          const liftNorm = Math.max(0, Math.min(1, (-lift - drop) / 230))
          return (
            <React.Fragment key={cup}>
              <ContactShadow
                left={pose.x}
                top={TABLE_Y - 14}
                width={CUP_W}
                grow={liftNorm + Math.max(0, pose.depth) * 0.5}
                fade={liftNorm}
              />
              <CupUpsideDown
                left={pose.x}
                top={CUP_TOP + lift + drop + pose.y}
                width={CUP_W}
                height={CUP_H}
                scale={pose.scale * (isWinnerCup ? interpolate(revealLift, [0, 1], [1, 1.04]) : 1)}
                z={isWinnerCup ? 40 : pose.z}
                uid={`cup${cup}`}
                winner={isWinnerCup}
              />
            </React.Fragment>
          )
        })}

        {/* SOL / ORTA / SAĞ — YALNIZCA tahmin (geri sayım) ve cevap anında;
            karıştırma sürerken altta hiçbir pozisyon etiketi görünmez */}
        {showPositions ? (
          <>
            {positionLabels.map((label, slot) => {
              const isWin = phase === 'reveal' && slot === winningSlot
              const pop = isWin ? spring({ frame: frame - item.revealStart - 4, fps, config: { damping: 11, mass: 0.7 } }) : 1
              const enter = spring({ frame: frame - (item.countdownStart), fps, config: { damping: 15, mass: 0.7 } })
              return (
                <div
                  key={label}
                  style={{
                    position: 'absolute',
                    left: SLOT_X[slot],
                    top: TABLE_Y + 96,
                    width: CUP_W,
                    height: 96,
                    boxSizing: 'border-box',
                    backgroundColor: isWin ? COLORS.green : COLORS.white,
                    border: `${isWin ? 7 : 5}px solid ${COLORS.ink}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: `scale(${interpolate(pop, [0, 1], [1, 1.08], { extrapolateRight: 'clamp' })}) translateY(${interpolate(enter, [0, 1], [26, 0])}px)`,
                    opacity: Math.max(0.001, enter),
                    boxShadow: isWin ? '0 12px 0 rgba(30,30,30,0.18)' : 'none',
                    zIndex: isWin ? 12 : 8
                  }}
                >
                  <span style={{ ...display, fontSize: 46, letterSpacing: '0.08em', color: isWin ? COLORS.white : COLORS.ink }}>{label}</span>
                </div>
              )
            })}
          </>
        ) : null}
        <Movable id="status" layout={layout} style={{ position: 'absolute', left: PAD_X, right: PAD_X, top: TABLE_Y + 210, textAlign: 'center', ...sans, fontWeight: 800, fontSize: 24, letterSpacing: '0.2em' }}>
          {phase === 'countdown' || phase === 'cta' ? T.pickGuess : phase === 'reveal' ? T.correctCup : T.watch}
        </Movable>

        <Movable id="badge" layout={layout} style={{ position: 'absolute', right: 44, top: 176 }}>
          <RedBadge
            value={phase === 'countdown' ? String(secondsLeft) : phase === 'cta' ? T.ctaBadge : phase === 'reveal' ? '✓' : '…'}
            iconOnly={phase === 'cta'}
            label={phase === 'cta' ? T.ctaChip : phase === 'reveal' ? T.badgeDone : T.badgeTime}
            size={190}
            rotate={-8}
            pop={phase === 'countdown' ? 1 - ((countdownEndOf(item) - frame) % fps) / fps : 0}
          />
        </Movable>

        {/* CTA ara ekranı — yalnızca 1. turun karıştırması bitip cevap
            açılmadan önce, CTA ses klibine birebir senkron */}
        {phase === 'cta' && item.ctaStart !== undefined && item.ctaEnd !== undefined ? (
          <CtaCard lang={lang} channel={brand} startFrame={item.ctaStart} endFrame={item.ctaEnd} voice={voice} />
        ) : null}
      </AbsoluteFill>

      <Sequence from={item.start} layout="none" durationInFrames={Math.max(2, item.countdownStart - item.start)}>
        <VoiceClip audio={content.audio?.[`s${activeIndex + 1}-question`]} volume={voice.enabled ? voice.volume : 0} />
      </Sequence>
      {item.ctaStart !== undefined && item.ctaEnd !== undefined ? (
        <Sequence from={item.ctaStart} layout="none" durationInFrames={Math.max(2, item.ctaEnd - item.ctaStart)}>
          <VoiceClip audio={content.audio?.['s1-cta']} volume={voice.enabled ? voice.volume : 0} />
        </Sequence>
      ) : null}
      <Sequence from={item.revealStart} layout="none" durationInFrames={Math.max(2, item.end - item.revealStart)}>
        <VoiceClip audio={content.audio?.[`s${activeIndex + 1}-answer`]} volume={voice.enabled ? voice.volume : 0} />
      </Sequence>
      {/* her takasta kayma sesi */}
      {voice.sfxEnabled
        ? moves.map((m, i) => {
            const at = shuffleStartFrame + Math.round(m.at * fps)
            return frame >= at && frame < at + 2 ? <Sfx
                key={i}
                file={sfxChoiceFor('transition', voice.sfxChoices) ?? 'slide.wav'}
                volume={voice.sfxVolume * sfxVolumeFor(sfxChoiceFor('transition', voice.sfxChoices) ?? 'slide.wav')}
              /> : null
          })
        : null}
      {voice.sfxEnabled && frame >= item.revealStart && frame < item.revealStart + 2 ? (
        <>
          {resolveSfxFiles('reveal', voice.sfxChoices).map((sf) => (
            <Sfx key={sf} file={sf} volume={voice.sfxVolume * sfxVolumeFor(sf)} />
          ))}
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
 * Yumuşak temas gölgesi: bardak yükseldikçe büyür ve solar.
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
 * Ters kapatılmış bardak (SVG): geniş açık ağzı MASAYA BASAR, dar kapalı
 * tabanı yukarıdadır. Üç bardak birebir aynıdır — numara/işaret YOKTUR.
 * Kazanan bardak yeşil varyantla çizilir.
 */
export const MiniCup: React.FC<{ winner: boolean; uid: string }> = ({ winner, uid }) => {
  const bodyId = `body-${uid}`
  const rimId = `rim-${uid}`
  const specId = `spec-${uid}`
  return (
    <g>
      <defs>
        <linearGradient id={bodyId} x1="0" y1="0" x2="1" y2="0">
          {winner ? (
            <>
              <stop offset="0%" stopColor={COLORS.greenDeep} />
              <stop offset="26%" stopColor={COLORS.green} />
              <stop offset="46%" stopColor="#6EE7A0" />
              <stop offset="68%" stopColor={COLORS.green} />
              <stop offset="100%" stopColor={COLORS.greenDeep} />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#A9A291" />
              <stop offset="16%" stopColor="#DDD7C7" />
              <stop offset="38%" stopColor="#FFFDF6" />
              <stop offset="62%" stopColor="#F0EBDD" />
              <stop offset="84%" stopColor="#C6BFAE" />
              <stop offset="100%" stopColor="#97907F" />
            </>
          )}
        </linearGradient>
        <linearGradient id={rimId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={winner ? '#8BF0B4' : '#FFFDF6'} />
          <stop offset="55%" stopColor={winner ? COLORS.green : '#E7E1D2'} />
          <stop offset="100%" stopColor={winner ? COLORS.greenDeep : '#B0A996'} />
        </linearGradient>
        <linearGradient id={specId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.85)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.05)" />
        </linearGradient>
      </defs>
      {/* gövde: üstte dar (kapalı taban), altta geniş (açık ağız) */}
      <path
        d="M 66 26 L 184 26 L 236 288 L 14 288 Z"
        fill={`url(#${bodyId})`}
        stroke={COLORS.ink}
        strokeWidth={6}
        strokeLinejoin="round"
      />
      {/* specular parlama şeridi */}
      <path d="M 92 40 L 108 40 L 84 272 L 62 272 Z" fill={`url(#${specId})`} opacity={winner ? 0.5 : 0.8} />
      {/* kapalı taban (yukarıda, dar elips) */}
      <ellipse cx={125} cy={26} rx={59} ry={13} fill={winner ? COLORS.greenDeep : '#C9C2B0'} stroke={COLORS.ink} strokeWidth={5} />
      <ellipse cx={125} cy={24} rx={40} ry={7} fill="rgba(255,255,255,0.35)" />
      {/* açık ağız (aşağıda, masaya basan geniş elips) */}
      <ellipse cx={125} cy={292} rx={113} ry={21} fill={`url(#${rimId})`} stroke={COLORS.ink} strokeWidth={6} />
      {/* ağız içi karanlık (bardak kalktığında görünür) */}
      <ellipse cx={125} cy={294} rx={92} ry={13} fill={winner ? 'rgba(6,60,28,0.85)' : 'rgba(30,30,30,0.72)'} />
    </g>
  )
}

const CupUpsideDown: React.FC<{
  left: number
  top: number
  width: number
  height: number
  scale: number
  z: number
  uid: string
  winner: boolean
}> = ({ left, top, width, height, scale, z, uid, winner }) => (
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
    <svg width={width} height={height} viewBox="0 0 250 320">
      <MiniCup winner={winner} uid={uid} />
    </svg>
  </div>
)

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
          top: top + d - 22,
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
