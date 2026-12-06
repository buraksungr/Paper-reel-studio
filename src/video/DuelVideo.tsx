import React from 'react'
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { channelFor, labels } from '@shared/i18n'
import { COLORS, SAFE_ZONE } from '@shared/theme'
import { asArray, asNumber, asString } from '@shared/safe'
import type { DuelItem, DuelProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { resolveSfxFiles, sfxChoiceFor, sfxVolumeFor } from '@shared/sfx'
import { buildDuelTimeline, countdownEndOf, countdownDigitFor } from '@shared/timeline'
import { PaperBackground, display, sans } from './styles'
import { Movable, type LayoutProps } from './movable'
import { BrandTag, RedBadge  } from './components/Badge'
import { CtaCard } from './components/CtaCard'
import { TopicCard } from './components/TopicCard'
import { EmptyState } from './components/EmptyState'
import { CountdownTicks, OutroAudio, Sfx, VoiceClip } from './audio'
import { partBridgeText } from '@shared/i18n'
import { partBridgeSpeechText, partFinalAsk } from '@shared/parts'
import { fitText, wrapBalanced } from './helpers'
import { Sequence } from 'remotion'

export interface DuelVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: DuelProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

const PAD_X = 84 // v1.0.7: kenar boşlukları genişletildi (Reels/Shorts güvenli alan)

export const DuelVideo: React.FC<DuelVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const brand = (channel ?? '').trim() || channelFor(lang ?? 'tr')
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const timeline = buildDuelTimeline(content, { render })
  const { introFrames, items } = timeline
  const lastEnd = items[items.length - 1]?.end ?? introFrames

  const inIntro = frame < introFrames
  const inOutro = !inIntro && frame >= lastEnd
  const activeIndex = items.findIndex((it) => frame >= it.start && frame < it.end)
  const item = activeIndex >= 0 ? items[activeIndex] : undefined
  const duelItems = asArray<DuelItem>(content?.items)
  const duel = duelItems[activeIndex] ?? duelItems[0]
  /**
   * GÜVENLİ ERİŞİM: şablon geçişinde içerik yarım/boş gelebilir. Eski sürümde
   * `duel.a.value` doğrudan okunduğu için "Cannot read properties of undefined
   * (reading 'value')" hatası tüm şablonları kilitliyordu; artık her alan
   * varsayılanıyla okunur.
   */
  const sideA = {
    label: asString(duel?.a?.label, 'A'),
    display: asString(duel?.a?.display, ''),
    value: asNumber(duel?.a?.value, 0)
  }
  const sideB = {
    label: asString(duel?.b?.label, 'B'),
    display: asString(duel?.b?.display, ''),
    value: asNumber(duel?.b?.value, 0)
  }
  const title = asString(content?.title, '') || T.duelFormat
  const titleFit = fitText(title, { maxChars: 22, maxLines: 2, baseSize: 58, minSize: 34 })
  const compare = duel?.compare === 'lower' ? 'lower' : 'higher'
  if (!duelItems.length || !duel) {
    return <EmptyState label={T.duelFormat} hint={T.emptyDuel} waiting={T.waitingContent} background={theme.background} fontColor={theme.fontColor} />
  }

  const phase: 'prompt' | 'countdown' | 'cta' | 'reveal' | 'idle' = !item || inIntro || inOutro
    ? 'idle'
    : frame < item.countdownStart
      ? 'prompt'
      : frame < countdownEndOf(item)
        ? 'countdown'
        : frame < item.revealStart
          ? 'cta'
          : 'reveal'

  const countdownSeconds = Math.max(1, Math.round(render.countdownSeconds))
  const secondsLeft = phase === 'countdown' && item ? countdownDigitFor(item, frame, render.countdownSeconds) : 0

  const winner: 'a' | 'b' | null = duel
    ? compare === 'higher'
      ? sideA.value >= sideB.value
        ? 'a'
        : 'b'
      : sideA.value <= sideB.value
        ? 'a'
        : 'b'
    : null

  if (inIntro) {
    return (
      <PaperBackground background={theme.background} fontColor={theme.fontColor}>
        <TopicCard
          lang={lang}
          channel={brand}
          title={title || T.duelFormat}
          formatLabel={T.duelFormat}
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
            {wrapBalanced(title, 15).map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
          <div style={{ ...sans, fontWeight: 800, fontSize: 28, letterSpacing: '0.14em', color: COLORS.ink, border: `5px solid ${COLORS.ink}`, backgroundColor: COLORS.white, padding: '16px 26px' }}>
            {duelItems.length} {T.duelsDone}
          </div>
        </AbsoluteFill>
      </PaperBackground>
    )
  }

  if (!item || !duel) return <PaperBackground background={theme.background} />

  return (
    <PaperBackground background={theme.background} fontColor={theme.fontColor}>
      <AbsoluteFill>
        {/* üst künye */}
        <Movable id="title" layout={layout} style={{ position: 'absolute', left: PAD_X, right: 260, top: SAFE_ZONE.top - 46, borderBottom: `6px solid ${COLORS.ink}`, paddingBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          {/* v1.6.0: uzun başlık künyeyi taşırır → punto küçülür, 2 satır, "…" */}
          <div style={{ ...display, fontSize: titleFit.fontSize, lineHeight: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
            {titleFit.lines.map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
          <div style={{ ...sans, fontWeight: 800, fontSize: 21, letterSpacing: '0.16em', paddingBottom: 6 }}>
            {activeIndex + 1} / {duelItems.length}
          </div>
        </Movable>

        {/* soru */}
        {/* v1.0.8: başlık çizgisi ile soru plakası arası açıldı (+40 → +84) */}
        <Movable id="question" layout={layout} style={{ position: 'absolute', left: PAD_X, right: PAD_X, top: SAFE_ZONE.top + 84 }}>
          <QuestionPlate text={asString(duel?.question, '')} />
        </Movable>

        {/* iki kart + VS */}
        <Movable id="cards" layout={layout} style={{ position: 'absolute', left: PAD_X, right: PAD_X, top: 640, height: 700 }}>
          <div style={{ display: 'flex', gap: 34, height: '100%', position: 'relative' }}>
            {/* Geri sayım sırasında kartlar SAKİN ve sabit durur: yanıp sönen
                sarı ton kaldırıldı, sonuç yalnızca reveal anında renklenir. */}
            <DuelCard
              side="A"
              label={sideA.label}
              display={sideA.display}
              phase={phase}
              revealStart={item.revealStart}
              isWinner={winner === 'a'}
              winnerLabel={T.duelWinner}
            />
            <DuelCard
              side="B"
              label={sideB.label}
              display={sideB.display}
              phase={phase}
              revealStart={item.revealStart}
              isWinner={winner === 'b'}
              winnerLabel={T.duelWinner}
            />
            <div style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}>
              <RedBadge value="VS" size={150} rotate={-10} />
            </div>
          </div>
        </Movable>

        {/* alt bant — v1.0.7: sağ alttaki platform butonları (beğeni/yorum/
            paylaşım) ve açıklama bölgesinden UZAK: bant daha yukarıda ve iki
            etiket de SOLA hizalı; sağ alt köşe tamamen boş bırakılır. */}
        <Movable id="status" layout={layout} style={{ position: 'absolute', left: PAD_X, right: PAD_X, bottom: SAFE_ZONE.bottom + 36, borderTop: `4px solid ${COLORS.ink}`, paddingTop: 12, display: 'flex', justifyContent: 'flex-start', alignItems: 'center', gap: 26 }}>
          <div style={{ ...sans, fontWeight: 800, fontSize: 24, letterSpacing: '0.16em' }}>
            {phase === 'prompt' ? T.decide : phase === 'countdown' ? T.countdown : phase === 'cta' ? T.ctaChip : T.result}
          </div>
          <div style={{ ...sans, fontWeight: 800, fontSize: 20, letterSpacing: '0.12em', opacity: 0.85, border: `3px solid ${COLORS.ink}`, backgroundColor: COLORS.white, padding: '6px 14px', whiteSpace: 'nowrap' }}>
            {compare === 'higher' ? T.biggerWins : T.smallerWins}
          </div>
        </Movable>

        {/* rozet */}
        <Movable id="badge" layout={layout} style={{ position: 'absolute', right: 44, top: 176 }}>
          <RedBadge
            value={phase === 'countdown' ? String(secondsLeft) : phase === 'cta' ? T.ctaBadge : phase === 'reveal' ? '✓' : '…'}
            iconOnly={phase === 'cta'}
            label={phase === 'cta' ? T.ctaChip : phase === 'reveal' ? T.badgeDone : T.badgeTime}
            size={190}
            rotate={-8}
            pop={phase === 'countdown' && item ? 1 - ((countdownEndOf(item) - frame) % fps) / fps : 0}
          />
        </Movable>

        {/* CTA ara ekranı — yalnızca 1. soruda, cevap açıklanmadan hemen önce;
            süre CTA ses klibine birebir senkron (ctaStart → ctaEnd) */}
        {phase === 'cta' && item?.ctaStart !== undefined && item?.ctaEnd !== undefined ? (
          <CtaCard lang={lang} channel={brand} startFrame={item.ctaStart} endFrame={item.ctaEnd} voice={voice} />
        ) : null}
      </AbsoluteFill>

      <Sequence from={item.start} layout="none" durationInFrames={item.countdownStart - item.start}>
        <VoiceClip audio={content.audio?.[`d${activeIndex + 1}-question`]} volume={voice.enabled ? voice.volume : 0} />
        {voice.sfxEnabled ? (
          <Sequence from={0} layout="none" durationInFrames={Math.max(2, Math.round(fps * 0.6))}>
            <Sfx file="pencil.wav" volume={voice.sfxVolume * 0.5} />
          </Sequence>
        ) : null}
      </Sequence>
      {item.ctaStart !== undefined && item.ctaEnd !== undefined ? (
        <Sequence from={item.ctaStart} layout="none" durationInFrames={Math.max(2, item.ctaEnd - item.ctaStart)}>
          <VoiceClip audio={content.audio?.['d1-cta']} volume={voice.enabled ? voice.volume : 0} />
        </Sequence>
      ) : null}
      <Sequence from={item.revealStart} layout="none" durationInFrames={item.end - item.revealStart}>
        <VoiceClip audio={content.audio?.[`d${activeIndex + 1}-answer`]} volume={voice.enabled ? voice.volume : 0} />
      </Sequence>
      <CountdownTicks start={item.countdownStart} seconds={countdownSeconds} fps={fps} voice={voice} />
      {voice.sfxEnabled && frame >= item.revealStart && frame < item.revealStart + 2 ? (
        <>
          {resolveSfxFiles('reveal', voice.sfxChoices).map((sf) => (
            <Sfx key={sf} file={sf} volume={voice.sfxVolume * sfxVolumeFor(sf)} />
          ))}
        </>
      ) : null}
    </PaperBackground>
  )
}

const QuestionPlate: React.FC<{ text: string }> = ({ text }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, config: { damping: 20, mass: 0.7 } })
  /**
   * v1.6.0: SABİT PLAKA — uzun soru metni plakayı BÜYÜTMEZ. Punto otomatik
   * küçülür (52 → 30), en fazla 3 satır yazılır, kalanı "…" ile kısaltılır.
   * Böylece plaka hiçbir zaman altındaki düello kartlarıyla çakışmaz.
   */
  const fit = fitText(text, { maxChars: 24, maxLines: 3, baseSize: 52, minSize: 30 })
  return (
    <div
      style={{
        backgroundColor: COLORS.white,
        color: COLORS.ink,
        border: `7px solid ${COLORS.ink}`,
        boxShadow: `12px 12px 0 ${COLORS.ink}`,
        padding: '34px 36px',
        height: 264,
        boxSizing: 'border-box',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        transform: `translateY(${interpolate(s, [0, 1], [26, 0])}px)`,
        opacity: Math.max(0.001, s)
      }}
    >
      <div style={{ ...display, fontSize: fit.fontSize, lineHeight: 1.12, textAlign: 'center', width: '100%', overflowWrap: 'anywhere' }}>
        {fit.lines.map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>
    </div>
  )
}

const DuelMiniCard: React.FC<{ letter: string }> = ({ letter }) => (
  <div
    style={{
      width: 150,
      height: 190,
      backgroundColor: COLORS.white,
      color: COLORS.ink,
      border: `6px solid ${COLORS.ink}`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }}
  >
    <span style={{ ...display, fontSize: 90 }}>{letter}</span>
  </div>
)

const DuelCard: React.FC<{
  side: 'A' | 'B'
  label: string
  display: string
  phase: 'prompt' | 'countdown' | 'cta' | 'reveal' | 'idle'
  revealStart: number
  isWinner: boolean
  /** "KAZANAN" / "WINNER" — dil moduna göre */
  winnerLabel: string
}> = ({ side, label, display: displayText, phase, revealStart, isWinner, winnerLabel }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, delay: side === 'A' ? 3 : 9, config: { damping: 16, mass: 0.8 } })
  const valueSpring = spring({ frame: frame - revealStart, fps, config: { damping: 12, mass: 0.6 } })
  const win = phase === 'reveal' && isWinner
  const lose = phase === 'reveal' && !isWinner

  /**
   * v1.6.0: KART BOYUTU SABİTTİR (439 × 700 px). Uzun ad/değer metni kartı
   * BÜYÜTMEZ ve komşu kartın üstüne TAŞMAZ:
   *  • punto otomatik küçülür (ad 48→26, değer 92→34) — alt sınırın altına inilmez
   *  • metin en fazla 2 satıra sarılır
   *  • sığmayan kısım kesilmez, "…" ile kısaltılır
   *  • her blok SABİT yükseklik alır → kazanan etiketi açılınca düzen kaymaz
   * Şablondan yüklenen düellolar ile yapay zekâ üretimi düellolar aynı
   * bileşeni kullandığı için birebir aynı görünür.
   */
  const labelFit = fitText(label || side, { maxChars: 14, maxLines: 2, baseSize: 48, minSize: 26 })
  const valueFit = fitText(displayText, { maxChars: 8, maxLines: 2, baseSize: 92, minSize: 34 })

  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        width: '50%',
        height: '100%',
        boxSizing: 'border-box',
        backgroundColor: win ? COLORS.green : COLORS.white,
        border: `7px solid ${COLORS.ink}`,
        boxShadow: win ? `10px 10px 0 ${COLORS.greenDeep}` : `10px 10px 0 ${COLORS.ink}`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 20,
        padding: '56px 24px 26px',
        opacity: s * (lose ? 0.45 : 1),
        transform: `translateY(${interpolate(s, [0, 1], [70, 0])}px)${win ? ` scale(${interpolate(valueSpring, [0, 1], [1, 1.03])})` : ''}`,
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 18,
          left: 20,
          ...sans,
          fontWeight: 800,
          fontSize: 26,
          letterSpacing: '0.1em',
          color: win ? COLORS.white : COLORS.inkSoft,
          border: `3px solid ${win ? COLORS.white : COLORS.ink}`,
          padding: '2px 12px',
          backgroundColor: 'transparent'
        }}
      >
        {side}
      </div>
      {/* AD BLOĞU — sabit 190 px, en fazla 2 satır */}
      <div
        style={{
          height: 190,
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            ...display,
            fontSize: labelFit.fontSize,
            lineHeight: 1.1,
            textAlign: 'center',
            width: '100%',
            overflowWrap: 'anywhere',
            color: win ? COLORS.white : COLORS.ink
          }}
        >
          {labelFit.lines.map((l, i) => (
            <div key={i}>{l}</div>
          ))}
        </div>
      </div>
      {/* DEĞER BLOĞU — sabit 200 px, reveal'de açılır (yer ayrılmış) */}
      <div
        style={{
          height: 200,
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderTop: `5px solid ${win ? COLORS.white : COLORS.ink}`,
          paddingTop: 14,
          boxSizing: 'border-box',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            ...display,
            fontSize: valueFit.fontSize,
            lineHeight: 1.05,
            textAlign: 'center',
            width: '100%',
            overflowWrap: 'anywhere',
            color: win ? COLORS.white : COLORS.ink,
            opacity: phase === 'reveal' ? valueSpring : 0,
            transform: `scale(${interpolate(valueSpring, [0, 1], [1.35, 1])})`
          }}
        >
          {phase === 'reveal'
            ? valueFit.lines.map((l, i) => <div key={i}>{l}</div>)
            : ['\u00a0', '\u00a0'].map((l, i) => <div key={i}>{l}</div>)}
        </div>
      </div>
      {/* KAZANAN ETİKETİ — yer her zaman ayrılmış (opacity ile görünür) */}
      <div
        style={{
          height: 34,
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            ...sans,
            fontWeight: 800,
            fontSize: 24,
            letterSpacing: '0.18em',
            color: COLORS.white,
            whiteSpace: 'nowrap',
            opacity: win ? valueSpring : 0
          }}
        >
          {winnerLabel}
        </div>
      </div>
    </div>
  )
}
