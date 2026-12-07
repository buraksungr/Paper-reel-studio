import React, { useMemo } from 'react'
import { AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { channelFor, labels, partBridgeText } from '@shared/i18n'
import { partBridgeSpeechText, partFinalAsk } from '@shared/parts'
import { COLORS, SAFE_ZONE } from '@shared/theme'
import type { PassaparolaProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { resolveSfxFiles, sfxChoiceFor, sfxVolumeFor } from '@shared/sfx'
import { buildPassaparolaTimeline, countdownEndOf, countdownDigitFor } from '@shared/timeline'
import { sanitizeRounds, wheelLetters, wheelPositions } from '@shared/passaparola'
import { PaperBackground, display, sans } from './styles'
import { Movable, type LayoutProps } from './movable'
import { BrandTag, RedBadge } from './components/Badge'
import { CtaCard } from './components/CtaCard'
import { TopicCard } from './components/TopicCard'
import { EmptyState } from './components/EmptyState'
import { CountdownTicks, OutroAudio, Sfx, VoiceClip } from './audio'
import { staggerStep, wrapBalanced } from './helpers'

export interface PassaparolaVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: PassaparolaProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

const PAD_X = 68 // v1.0.7: kenar boşlukları genişletildi (Reels/Shorts güvenli alan)
type Phase = 'idle' | 'prompt' | 'countdown' | 'cta' | 'reveal'

/**
 * Çark geometrisi — TEK ortak merkez (CX, CY):
 * kesikli kılavuz çember, harf daireleri ve ortadaki aktif harf rozeti
 * aynı matematiksel merkezden hesaplanır; hiçbir öğe birbirine göre kaymaz.
 * 28 harf (TR, Ğ hariç) / 26 harf (EN) halkaya eşit açılarla dizilir
 * (360°/N, saat 12 yönünden başlayıp saat yönünde).
 */
const CX = 540
// v1.0.8: çark biraz küçültülüp aşağı alındı — iki satırlık başlıklarda bile
// harf halkası üst künye çizgisine DEĞMEZ; tanım kutusu güvenli alanda kalır.
const CY = 768
// v1.1.0: R ve düğüm boyutu birlikte küçüldü — 28 harfte bile ardışık
// düğümler arası yay boşluğu ≥ 6px (2πR/N − LETTER_BOX·1.14 ≥ 6)
const R = 352
const LETTER_BOX = 64

/**
 * Bilgi Çarkı (Quiz Wheel).
 *
 * Çark HER ZAMAN tam alfabeyi gösterir: TR modda Ğ hariç 28 harf (A B C Ç D
 * E F G H I İ J K L M N O Ö P R S Ş T U Ü V Y Z), EN modda 26 harf (A–Z).
 * Turu olan harf aktif halka olarak büyütülüp vurgulanır, cevaplanan harf
 * yeşile döner. Çarkın tam geometrik merkezinde aktif harf rozeti ve altında
 * yönlendirme etiketi ("B harfiyle başlar" / "Starts with B") durur; altında
 * tanım kutusu ve geri sayım çubuğu yer alır.
 */
export const PassaparolaVideo: React.FC<PassaparolaVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const brand = (channel ?? '').trim() || channelFor(lang ?? 'tr')
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()

  const rounds = useMemo(() => sanitizeRounds(content, lang), [content, lang])
  const letters = useMemo(() => wheelLetters(content, lang), [content, lang])
  const positions = useMemo(() => wheelPositions(letters, rounds), [letters, rounds])
  const timeline = useMemo(() => buildPassaparolaTimeline(content, { render }), [content, render])

  const { introFrames, items } = timeline
  const lastEnd = items[items.length - 1]?.end ?? introFrames
  const inIntro = frame < introFrames
  const inOutro = !inIntro && frame >= lastEnd

  const activeIdx = items.findIndex((it) => frame >= it.start && frame < it.end)
  const activeItem = activeIdx >= 0 ? items[activeIdx] : undefined
  const activeRound = activeItem ? rounds[activeItem.index] : undefined

  /** Cevaplanmış turlar — çarkta yeşile dönen harfler (kalıcı). */
  const doneLetters = useMemo(() => {
    const out = new Set<string>()
    rounds.forEach((r, i) => {
      const it = items[i]
      // v1.1.0: sayaç / yeşil harf / ✓ rozeti ÜÇÜ de aynı karede döner:
      // harf ancak turu tamamen bitince (reveal sonu) "bitti" sayılır
      if (it && frame >= it.end - 1) out.add(r.letter)
    })
    return out
  }, [rounds, items, frame])

  const phase: Phase =
    inIntro || inOutro || !activeItem
      ? 'idle'
      : frame < activeItem.countdownStart ? 'prompt' : activeItem.ctaStart !== undefined && frame >= activeItem.ctaStart && frame < (activeItem.ctaEnd ?? activeItem.end) ? 'cta' : frame < activeItem.revealStart ? 'countdown' : 'reveal'

  const countdownSeconds = Math.max(1, Math.round(render.countdownSeconds))
  const secondsLeft =
    phase === 'countdown' && activeItem ? countdownDigitFor(activeItem, frame, render.countdownSeconds) : 0
  const countdownProgress =
    phase === 'countdown' && activeItem
      ? Math.max(0, Math.min(1, (countdownEndOf(activeItem) - frame) / Math.max(1, countdownEndOf(activeItem) - activeItem.countdownStart)))
      : phase === 'prompt'
        ? 1
        : 0

  const answer = activeRound?.answer ?? ''
  const step = activeItem ? staggerStep(fps, Math.max(1, answer.length), Math.max(1, activeItem.end - activeItem.revealStart)) : 4
  const shownLetters = phase === 'reveal' && activeItem ? Math.min(answer.length, Math.floor((frame - activeItem.revealStart) / step) + 1) : 0

  // v1.1.1: tek kural — "harfle başlar" (contains dalları kaldırıldı)
  const ruleText = activeRound
    ? lang === 'en'
      ? `${T.passStartsEn} ${activeRound.letter}`
      : `${activeRound.letter} ${T.passStarts}`
    : T.passWheel

  if (rounds.length === 0) {
    return (
      <EmptyState
        label={T.passFormat}
        hint={T.passEmpty}
        waiting={T.waitingContent}
        background={theme.background}
        fontColor={theme.fontColor}
      />
    )
  }

  return (
    <PaperBackground background={theme.background} fontColor={theme.fontColor}>
      {inIntro ? (
        <TopicCard
          lang={lang}
          channel={brand}
          title={content?.title || T.passFormat}
          formatLabel={T.passFormat}
          topic={content.introTopic ?? content.topic}
          difficulty={content.introDifficulty}
          partLabel={content.partLabel}
          render={render}
          audio={content?.audio}
          theme={theme}
          voice={voice}
        />
      ) : inOutro ? (
        <>
          <WheelOutro T={T} brand={brand} title={content?.title || T.passFormat} done={doneLetters.size} total={rounds.length} partNext={content.partNext === true} lang={lang} partIndex={content.partIndex} partCount={content.partCount} />
          {/* Kapanış sunucu anonsu + tamamlama efekti (v1.0.3) — v1.0.7:
              Part 1 köprü kapanışında finish mührü çalmaz */}
          <OutroAudio timeline={timeline} audio={content?.audio?.['outro']} voice={voice} finish={content.partNext !== true} />
        </>
      ) : (
        <AbsoluteFill>
          {/* --- Başlık şeridi --- */}
          <Movable
            id="title"
            layout={layout}
            style={{
              position: 'absolute',
              left: PAD_X,
              right: PAD_X,
              top: SAFE_ZONE.top - 110,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              paddingRight: 190,
              borderBottom: `6px solid ${COLORS.ink}`,
              paddingBottom: 12
            }}
          >
            <div
              style={{
                ...display,
                fontSize: Math.max(48, Math.min(84, 1100 / Math.max(9, (content?.title || T.passFormat).length))),
                lineHeight: 0.92
              }}
            >
              {(content?.title || T.passFormat).toUpperCase()}
            </div>
            <div style={{ ...sans, fontWeight: 800, fontSize: 22, letterSpacing: '0.16em', paddingBottom: 6 }}>
              {doneLetters.size}/{rounds.length} {T.passDone}
            </div>
          </Movable>

          {/* --- Harf çarkı: kesikli kılavuz çember (tam merkezli) --- */}
          <div
            style={{
              position: 'absolute',
              left: CX - R,
              top: CY - R,
              width: R * 2,
              height: R * 2,
              borderRadius: '50%',
              border: `5px dashed ${COLORS.ink}`,
              opacity: 0.35,
              boxSizing: 'border-box'
            }}
          />
          {/* Harf daireleri: 360°/N eşit açı, saat 12'den saat yönüne,
              hepsi translate(-50%,-50%) ile tam kendi merkezinden konumlanır */}
          {positions.map((p) => (
            <WheelLetter
              key={p.letter}
              letter={p.letter}
              x={CX + p.x * R}
              y={CY + p.y * R}
              active={activeRound?.letter === p.letter}
              done={doneLetters.has(p.letter)}
              passive={!p.active}
              phase={phase}
            />
          ))}
          {/* Çark merkezi: aktif harf rozeti + yönlendirme — tam (CX, CY) */}
          <div
            style={{
              position: 'absolute',
              left: CX,
              top: CY,
              transform: 'translate(-50%, -50%)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 14,
              zIndex: 9
            }}
          >
            <div
              style={{
                width: 216,
                height: 216,
                borderRadius: '50%',
                backgroundColor: phase === 'reveal' ? COLORS.green : COLORS.highlight,
                border: `7px solid ${COLORS.ink}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: phase === 'reveal' ? COLORS.white : COLORS.ink,
                boxShadow: '0 14px 0 rgba(30,30,30,0.12)'
              }}
            >
              <span style={{ ...display, fontSize: 122, lineHeight: 1 }}>{activeRound?.letter ?? '?'}</span>
            </div>
            <div
              style={{
                ...sans,
                fontWeight: 800,
                fontSize: 26,
                letterSpacing: '0.12em',
                textAlign: 'center',
                backgroundColor: COLORS.ink,
                color: COLORS.paper,
                padding: '8px 18px',
                maxWidth: 420
              }}
            >
              {ruleText}
            </div>
          </div>

          {/* --- Alt yığın (v1.1.0): tanım kartı + geri sayım çubuğu TEK
              flow kolonunda — kart kaç satıra büyürse büyüsün çubuk hemen
              altında kalır; çubuğun ALTINDA asla metin/artık öğe yoktur ve
              yığın tavanı çark altı + 24 ile güvenli tabanın üstündedir --- */}
          <Movable
            id="stack"
            layout={layout}
            style={{
              position: 'absolute',
              left: PAD_X,
              right: PAD_X,
              top: CY + R + LETTER_BOX / 2 + 24,
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <DefinitionCard
              T={T}
              key={activeRound?.id ?? 'none'}
              clue={activeRound?.clue ?? ''}
              answer={answer}
              shown={shownLetters}
              phase={phase}
              roundNo={(activeItem?.index ?? 0) + 1}
              total={rounds.length}
            />
            <div
              style={{
                height: 22,
                border: `4px solid ${COLORS.ink}`,
                backgroundColor: COLORS.white,
                overflow: 'hidden',
                flexShrink: 0
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${Math.round(countdownProgress * 100)}%`,
                  backgroundColor: phase === 'countdown' ? COLORS.red : COLORS.highlight
                }}
              />
            </div>
          </Movable>

          {/* --- Rozet --- */}
          <Movable id="badge" layout={layout} style={{ position: 'absolute', right: PAD_X - 10, top: SAFE_ZONE.top - 150 }}>
            <RedBadge
              value={phase === 'countdown' ? String(secondsLeft) : phase === 'cta' ? T.ctaBadge : phase === 'reveal' ? '✓' : '…'}
              iconOnly={phase === 'cta'}
              label={phase === 'cta' ? T.ctaChip : phase === 'reveal' ? T.badgeDone : T.badgeTime}
              size={152}
              rotate={-8}
              pop={phase === 'countdown' && activeItem ? 1 - ((countdownEndOf(activeItem) - frame) % fps) / fps : 0}
            />
          </Movable>

          {/* CTA ara ekranı — yalnızca 1. soruda, cevap açıklanmadan hemen önce;
              süre CTA ses klibine birebir senkron (ctaStart → ctaEnd) */}
          {phase === 'cta' && activeItem?.ctaStart !== undefined && activeItem?.ctaEnd !== undefined ? (
            <CtaCard lang={lang} channel={brand} startFrame={activeItem.ctaStart} endFrame={activeItem.ctaEnd} voice={voice} textOverride={content.ctaMessage} />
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
            <VoiceClip audio={content?.audio?.[`p${activeItem.index + 1}-question`]} volume={voice.enabled ? voice.volume : 0} />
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
              <VoiceClip audio={content?.audio?.['p1-cta']} volume={voice.enabled ? voice.volume : 0} />
            </Sequence>
          ) : null}
          <Sequence
            from={activeItem.revealStart}
            layout="none"
            durationInFrames={Math.max(2, activeItem.end - activeItem.revealStart)}
          >
            <VoiceClip audio={content?.audio?.[`p${activeItem.index + 1}-answer`]} volume={voice.enabled ? voice.volume : 0} />
          </Sequence>
          <CountdownTicks start={activeItem.countdownStart} seconds={countdownSeconds} fps={fps} voice={voice} />
          {voice.sfxEnabled && frame >= activeItem.revealStart && frame < activeItem.revealStart + 1 ? (
            <>
              {resolveSfxFiles('reveal', voice.sfxChoices).map((sf) => (
                <Sfx key={sf} file={sf} volume={voice.sfxVolume * sfxVolumeFor(sf)} />
              ))}
            </>
          ) : null}
          {voice.sfxEnabled && shownLetters > 0 && shownLetters <= answer.length ? (
            <Sfx key={shownLetters} file="letter.wav" volume={voice.sfxVolume * 0.36} />
          ) : null}
        </>
      ) : null}
    </PaperBackground>
  )
}

/* ------------------------------------------------------------------ */
/* Parçalar                                                             */
/* ------------------------------------------------------------------ */

const WheelLetter: React.FC<{
  letter: string
  x: number
  y: number
  active: boolean
  done: boolean
  passive: boolean
  phase: Phase
}> = ({ letter, x, y, active, done, passive, phase }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, config: { damping: 15, mass: 0.7, stiffness: 170 } })
  // v1.1.0: aktif büyüme 1.14'e indirildi — 28 harfte bile komşu düğüme değmez
  const scale = active ? interpolate(s, [0, 1], [0.7, 1.14], { extrapolateRight: 'clamp' }) : done ? 1.04 : 1
  const bg = done ? COLORS.green : active ? COLORS.highlight : passive ? '#E4DFCE' : COLORS.white
  const fg = done ? COLORS.white : COLORS.ink
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: LETTER_BOX,
        height: LETTER_BOX,
        borderRadius: '50%',
        backgroundColor: bg,
        color: fg,
        border: `${active ? 5 : 3}px solid ${COLORS.ink}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        // ortak geometrik merkez: her daire TAM kendi (x, y) noktasında ortalanır
        transform: `translate(-50%, -50%) scale(${scale})`,
        opacity: passive ? 0.72 : 1,
        zIndex: active ? 8 : done ? 5 : 3,
        boxShadow: active ? '0 10px 0 rgba(30,30,30,0.16)' : 'none',
        boxSizing: 'border-box'
      }}
    >
      <span style={{ ...display, fontSize: active ? 38 : 32, lineHeight: 1 }}>{letter}</span>
      {done && phase !== 'idle' ? (
        <span
          style={{
            position: 'absolute',
            bottom: -4,
            right: -2,
            ...sans,
            fontWeight: 900,
            fontSize: 16,
            color: COLORS.greenDeep,
            backgroundColor: COLORS.white,
            border: `3px solid ${COLORS.ink}`,
            borderRadius: '50%',
            width: 24,
            height: 24,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          ✓
        </span>
      ) : null}
    </div>
  )
}

const DefinitionCard: React.FC<{
  T: Record<string, string>
  clue: string
  answer: string
  shown: number
  phase: Phase
  roundNo: number
  total: number
}> = ({ T, clue, answer, shown, phase, roundNo, total }) => {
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
        // v1.1.0: kart yüksekliği içeriğe göre SERBEST ama kompakt —
        // alt yığın flow'da olduğu için çubuk her zaman kartın altında
        padding: '14px 22px 12px',
        boxSizing: 'border-box',
        transform: `translateY(${interpolate(s, [0, 1], [16, 0])}px)`,
        opacity: Math.max(0.001, s),
        position: 'relative'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            backgroundColor: COLORS.ink,
            color: COLORS.white,
            ...sans,
            fontWeight: 800,
            fontSize: 20,
            letterSpacing: '0.12em',
            padding: '4px 11px'
          }}
        >
          {T.passRound} {roundNo}/{total}
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ ...sans, fontWeight: 800, fontSize: 16, letterSpacing: '0.18em', color: COLORS.inkSoft }}>
          {phase === 'prompt' ? T.think : phase === 'countdown' ? T.timeRunning : phase === 'cta' ? T.ctaChip : T.solved}
        </div>
      </div>
      <div style={{ ...sans, fontSize: lines.length >= 3 ? 26 : 36, lineHeight: 1.18, fontWeight: 600, marginTop: 10 }}>
        {lines.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      {/* Cevap kutucukları + durum göstergesi AYNI satırda (artık metin
          çubuğun altına sarkmaz) */}
      <div style={{ display: 'flex', gap: 6, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        {Array.from({ length: Math.max(1, Math.min(14, answer.length)) }).map((_, i) => {
          const on = i < shown
          return (
            <div
              key={i}
              style={{
                width: 40,
                height: 48,
                border: `4px solid ${COLORS.ink}`,
                backgroundColor: on ? COLORS.greenSoft : COLORS.white,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                ...display,
                fontSize: 28,
                lineHeight: 1
              }}
            >
              {on ? answer[i] : ''}
            </div>
          )
        })}
        <div
          style={{
            marginLeft: 'auto',
            ...sans,
            fontWeight: 800,
            fontSize: 16,
            letterSpacing: '0.16em',
            color: COLORS.inkSoft
          }}
        >
          {phase === 'reveal' ? `${T.passAnswer}: ${answer}` : T.answerHidden}
        </div>
      </div>
    </div>
  )
}

const WheelIntro: React.FC<{ T: Record<string, string>; brand: string; title: string; letters: string[] }> = ({
  T,
  brand,
  title,
  letters
}) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const shown = letters.slice(0, 7)
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 40, padding: 80, boxSizing: 'border-box' }}>
      <BrandTag name={brand} />
      <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
        {shown.map((ch, i) => {
          const s = spring({ frame, fps, delay: i * 4, config: { damping: 12, mass: 0.6 } })
          return (
            <div
              key={i}
              style={{
                width: 104,
                height: 104,
                borderRadius: '50%',
                backgroundColor: i === 3 ? COLORS.highlight : COLORS.white,
                color: COLORS.ink,
                border: `6px solid ${COLORS.ink}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transform: `translateY(${interpolate(s, [0, 1], [-46, 0])}px) rotate(${interpolate(s, [0, 1], [-8, 0])}deg)`,
                opacity: s
              }}
            >
              <span style={{ ...display, fontSize: 58, lineHeight: 1 }}>{ch}</span>
            </div>
          )
        })}
      </div>
      <div style={{ ...display, fontSize: 100, lineHeight: 0.94, textAlign: 'center' }}>
        {wrapBalanced(title.toUpperCase(), 13).map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      <div style={{ ...sans, fontWeight: 800, fontSize: 26, letterSpacing: '0.3em' }}>{T.passWheel}</div>
      <RedBadge label={T.ready} size={230} rotate={-9} />
    </AbsoluteFill>
  )
}

const WheelOutro: React.FC<{ T: Record<string, string>; brand: string; title: string; done: number; total: number; partNext?: boolean; lang?: 'tr' | 'en'; partIndex?: number; partCount?: number }> = ({
  T,
  brand,
  title,
  done,
  total,
  partNext,
  lang,
  partIndex,
  partCount
}) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, config: { damping: 12 } })
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: 80, gap: 32, boxSizing: 'border-box' }}>
      <BrandTag name={brand} />
      {/* v1.0.7: Part 1 kapanışı köprüdür — "DEVAMI PART 2'DE" */}
      <RedBadge
        label={partNext ? T.partBridgeTop : T.outroBadgeTop}
        sublabel={partNext ? partBridgeText(partIndex ?? 1, partCount ?? 2, lang) : T.outroBadgeBottom}
        size={320}
        rotate={-9}
      />
      {/* v1.4.1: parça geçiş/kapanış konuşması EKRANDA da görünür (Sadece SFX'te de) */}
      <div style={{ ...sans, fontWeight: 800, fontSize: 44, textAlign: 'center', lineHeight: 1.25, color: COLORS.ink, padding: '0 60px' }}>
        {partNext ? partBridgeSpeechText(partIndex ?? 1, partCount ?? 2, lang) : partFinalAsk(lang)}
      </div>
      <div style={{ ...display, fontSize: 88, textAlign: 'center', lineHeight: 1, opacity: s }}>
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
        {Math.max(done, total)} {T.passDone}
      </div>
    </AbsoluteFill>
  )
}

