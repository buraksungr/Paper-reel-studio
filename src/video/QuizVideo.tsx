import React from 'react'
import {
  AbsoluteFill,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig
} from 'remotion'
import { channelFor, labels } from '@shared/i18n'
import { COLORS, FONTS, SAFE_ZONE, VIDEO } from '@shared/theme'
import { asArray } from '@shared/safe'
import type { QuizOption, QuizProjectContent, QuizQuestion, ThemeSettings, VoiceSettings } from '@shared/types'
import { resolveSfxFiles, sfxChoiceFor, sfxVolumeFor } from '@shared/sfx'
import { buildQuizTimeline, countdownEndOf, countdownDigitFor } from '@shared/timeline'
import type { RenderSettings } from '@shared/types'
import { PaperBackground, display, sans } from './styles'
import { Movable, type LayoutProps } from './movable'
import { BrandTag, RedBadge, TopStrip } from './components/Badge'
import { CtaCard } from './components/CtaCard'
import { TopicCard } from './components/TopicCard'
import { EmptyState } from './components/EmptyState'
import { CountdownTicks, OutroAudio, Sfx, VoiceClip } from './audio'
import { partBridgeText } from '@shared/i18n'
import { partBridgeSpeechText, partFinalAsk } from '@shared/parts'
import { resolveQuizCtaText } from '@shared/quizCta'
import { OPTION_LETTERS, quizCorrectIndex, wrapBalanced } from './helpers'

export interface QuizVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) — videoda "Paper Reel Studio" yazmaz */
  channel?: string
  content: QuizProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** Önizleme modunda kırmızı rozet geri sayımı gerçek saniye yerine kare bazlı akar */
  preview?: boolean
  /** v1.1.0: Nesne Taşıma Modu — özel (x, y) kaymaları + sürükleme durumu */
  layout?: LayoutProps
}

const PAD_X = 84 // v1.0.7: kenar boşlukları genişletildi (Reels/Shorts güvenli alan)

export const QuizVideo: React.FC<QuizVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const brand = (channel ?? '').trim() || channelFor(lang ?? 'tr')
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const questions = asArray<QuizQuestion>(content?.questions)
  const timeline = buildQuizTimeline(content, { render })
  const { introFrames, outroFrames, items } = timeline
  const totalFrames = timeline.totalFrames

  const total = Math.max(1, questions.length)
  const currentIndex = items.findIndex((it) => frame >= it.start && frame < it.end)
  const activeIndex = currentIndex === -1 ? (frame >= (items[items.length - 1]?.end ?? 0) ? total - 1 : 0) : currentIndex
  const item = items[activeIndex]
  const question = questions[activeIndex] ?? questions[0]
  if (!questions.length || !question) {
    return <EmptyState label={T.quizChip} hint={T.emptyQuiz} waiting={T.waitingContent} background={theme.background} fontColor={theme.fontColor} />
  }

  const inIntro = frame < introFrames
  const inOutro = frame >= (items[items.length - 1]?.end ?? introFrames)

  const phase: 'prompt' | 'countdown' | 'cta' | 'reveal' | 'idle' = !item || inIntro || inOutro
    ? 'idle'
    : frame < item.countdownStart ? 'prompt' : frame < item.revealStart ? 'countdown' : item.ctaStart !== undefined && frame >= item.ctaStart && frame < (item.ctaEnd ?? item.end) ? 'cta' : 'reveal'

  const correctIndex = quizCorrectIndex(question)
  const countdownSeconds = Math.max(1, Math.round(render.countdownSeconds))
  const secondsLeft =
    phase === 'countdown' && item
      ? countdownDigitFor(item, frame, render.countdownSeconds)
      : 0

  /* ---------------- giriş ---------------- */
  if (inIntro) {
    return (
      <PaperBackground background={theme.background} fontColor={theme.fontColor}>
        <TopicCard
          lang={lang}
          channel={brand}
          title={content.title || T.quizFallbackTitle}
          formatLabel={T.quizFallbackTitle}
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

  /* ---------------- kapanış ---------------- */
  if (inOutro) {
    return (
      <PaperBackground background={theme.background} fontColor={theme.fontColor}>
        {/* Kapanış sunucu anonsu + tamamlama efekti (v1.0.3) */}
        <OutroAudio timeline={timeline} audio={content?.audio?.['outro']} voice={voice} finish={content.partNext !== true} />
        <OutroCard T={T} brand={brand} title={content.title} total={total} lang={lang} partNext={content.partNext === true} partIndex={content.partIndex} partCount={content.partCount} />
      </PaperBackground>
    )
  }

  if (!item) return <PaperBackground background={theme.background} />

  const answerStart = item.ctaEnd ?? item.revealStart
  const revealProgress = interpolate(frame, [answerStart, answerStart + 16], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp'
  })

  /* ------------------------------------------------------------------ */
  /* Esnek dikey yerleşim                                                */
  /* ------------------------------------------------------------------ */
  /**
   * Eski sürümde soru kartı ve şıklar SABİT `top` değerleriyle konumlanıyordu;
   * uzun bir soru 4. satıra taşınca A şıkkının üstüne biniyordu. Artık tek bir
   * flex sütunu var: soru yüksekliği satır sayısından hesaplanır, kalan alan
   * şıklara eşit dağıtılır ve aralarındaki boşluk ASLA sıfırlanmaz.
   */
  // v1.0.8: başlık şeridi ile soru kutusu arasına nefes payı (356→398)
  const COLUMN_TOP = 398
  // v1.0.9: sütun tabanı, yükseltilmiş durum şeridinin (~1368) üstünde kalır;
  // son şık ile şerit asla çakışmaz (1424 → 1340)
  const COLUMN_BOTTOM = VIDEO.height - SAFE_ZONE.bottom - 110
  const columnHeight = Math.max(560, COLUMN_BOTTOM - COLUMN_TOP)
  const options = asArray<QuizOption>(question.options)
  const optionCount = Math.max(1, options.length)
  const qLines = wrapBalanced(question.question ?? '', 22)
  const questionFont = qLines.length >= 6 ? 38 : qLines.length === 5 ? 42 : qLines.length === 4 ? 48 : qLines.length === 3 ? 55 : 62
  const questionHeight = Math.round(qLines.length * questionFont * 1.12 + 96)
  const mainGap = 28
  const remaining = Math.max(optionCount * 104, columnHeight - questionHeight - mainGap)
  const optionGap = Math.max(
    14,
    Math.min(28, Math.floor((remaining - optionCount * 104) / Math.max(1, optionCount - 1)) || 14)
  )
  const optionHeight = Math.max(
    96,
    Math.floor((remaining - optionGap * Math.max(0, optionCount - 1)) / optionCount)
  )

  return (
    <PaperBackground background={theme.background} fontColor={theme.fontColor}>
      <AbsoluteFill>
        {/* üst künye */}
        <Movable id="title" layout={layout} style={{ position: 'absolute', left: PAD_X, right: 260, top: SAFE_ZONE.top - 46 }}>
          <TopStrip text={content.title || T.quizFallbackTitle} right={`${activeIndex + 1} / ${total}`} />
        </Movable>

        {/* soru + şıklar: TEK esnek sütun (sabit top yok → taşma/örtüşme yok) */}
        <Movable
          id="column"
          layout={layout}
          style={{
            position: 'absolute',
            left: PAD_X,
            right: PAD_X,
            top: COLUMN_TOP,
            height: columnHeight,
            display: 'flex',
            flexDirection: 'column',
            gap: mainGap,
            boxSizing: 'border-box'
          }}
        >
          <div style={{ flex: '0 0 auto', paddingRight: 54 }}>
            <QuestionCard
              tag={`${T.questionNo} ${String(activeIndex + 1).padStart(2, '0')}`}
              text={question.question ?? ''}
              fontSize={questionFont}
              minHeight={questionHeight}
            />
          </div>

          <div
            style={{
              flex: '1 1 auto',
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: optionGap,
              justifyContent: 'flex-start'
            }}
          >
            {options.map((opt, i) => (
              <OptionCard
                key={`${activeIndex}-${i}`}
                T={T}
                letter={OPTION_LETTERS[i] ?? String(i + 1)}
                text={opt?.text ?? ''}
                index={i}
                itemStart={item.start}
                isCorrect={i === correctIndex}
                phase={phase}
                revealProgress={revealProgress}
                height={optionHeight}
              />
            ))}
          </div>
        </Movable>

        {/* geri sayım rozeti — sağ üst köşe (Reels üst barı ile sağ ray arasında) */}
        {phase !== 'cta' ? <Movable id="badge" layout={layout} style={{ position: 'absolute', right: 44, top: 176 }}>
          <RedBadge
            value={phase === 'countdown' ? String(secondsLeft) : phase === 'reveal' ? '✓' : '…'}
            label={phase === 'reveal' ? T.badgeDone : T.badgeTime}
            size={190}
            rotate={-8}
            pop={phase === 'countdown' && item ? 1 - ((countdownEndOf(item) - frame) % fps) / fps : 0}
          />
        </Movable> : null}

        {/* CTA ara ekranı — yalnızca 1. soruda, cevap açıklanmadan hemen önce;
            süre CTA ses klibine birebir senkron (ctaStart → ctaEnd) */}
        {phase === 'cta' && item?.ctaStart !== undefined && item?.ctaEnd !== undefined ? (
          <CtaCard lang={lang} channel={brand} startFrame={item.ctaStart} endFrame={item.ctaEnd} voice={voice} variant="quiz" textOverride={resolveQuizCtaText(content.ctaMessage)} />
        ) : null}
      </AbsoluteFill>

      {/* durum şeridi */}
      {phase !== 'cta' ? <Movable
        id="status"
        layout={layout}
        style={{
          position: 'absolute',
          left: PAD_X,
          right: PAD_X,
          // v1.0.8: durum şeridi alt kontrollerden uzak (düello ile aynı hizada)
          bottom: SAFE_ZONE.bottom + 36,
          display: 'flex',
          alignItems: 'center',
          gap: 18
        }}
      >
        <div
          style={{
            ...sans,
            fontWeight: 800,
            fontSize: 27,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: COLORS.ink,
            border: `4px solid ${COLORS.ink}`,
            padding: '10px 18px',
            backgroundColor: COLORS.white
          }}
        >
          {phase === 'prompt' ? T.quizChip : phase === 'countdown' ? T.countdown : T.correctAnswer}
        </div>
      </Movable> : null}

      <Sequence from={item.start} layout="none" durationInFrames={item.countdownStart - item.start}>
        <VoiceClip audio={content.audio?.[`q${activeIndex + 1}-question`]} volume={voice.enabled ? voice.volume : 0} />
        {voice.sfxEnabled ? (
          <Sequence from={0} layout="none" durationInFrames={Math.max(2, Math.round(fps * 0.6))}>
            <Sfx file="pencil.wav" volume={voice.sfxVolume * 0.5} />
          </Sequence>
        ) : null}
      </Sequence>
      {item.ctaStart !== undefined && item.ctaEnd !== undefined ? (
        <Sequence from={item.ctaStart} layout="none" durationInFrames={Math.max(2, item.ctaEnd - item.ctaStart)}>
          <VoiceClip audio={content.audio?.['q1-cta']} volume={voice.enabled ? voice.volume : 0} />
        </Sequence>
      ) : null}
      <Sequence from={answerStart} layout="none" durationInFrames={item.end - answerStart}>
        <VoiceClip audio={content.audio?.[`q${activeIndex + 1}-answer`]} volume={voice.enabled ? voice.volume : 0} />
      </Sequence>
      <CountdownTicks start={item.countdownStart} seconds={countdownSeconds} fps={fps} voice={voice} />
      <RevealSfx revealStart={answerStart} voice={voice} />
    </PaperBackground>
  )
}

/* ------------------------------------------------------------------ */

const IntroCard: React.FC<{ T: Record<string, string>; brand: string; title: string }> = ({ T, brand, title }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, config: { damping: 14, mass: 0.8 } })
  return (
    <AbsoluteFill
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        gap: 48,
        padding: 90,
        boxSizing: 'border-box'
      }}
    >
      <div
        style={{
          ...sans,
          fontWeight: 800,
          fontSize: 30,
          letterSpacing: '0.32em',
          textTransform: 'uppercase',
          borderBottom: `5px solid ${COLORS.ink}`,
          paddingBottom: 14
        }}
      >
        {brand}
      </div>
      <div
        style={{
          ...display,
          fontSize: 118,
          lineHeight: 0.98,
          textAlign: 'center',
          transform: `scale(${interpolate(s, [0, 1], [0.86, 1])})`,
          opacity: s
        }}
      >
        {wrapBalanced(title, 15).map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 22, alignItems: 'center' }}>
        <div style={{ width: 88, height: 6, backgroundColor: COLORS.ink }} />
        <div style={{ ...sans, fontWeight: 700, fontSize: 30, letterSpacing: '0.2em' }}>{T.starting}</div>
        <div style={{ width: 88, height: 6, backgroundColor: COLORS.ink }} />
      </div>
      <RedBadge label={T.questionNo} value="?" size={200} rotate={8} />
    </AbsoluteFill>
  )
}

const OutroCard: React.FC<{ T: Record<string, string>; brand: string; title: string; total: number; lang?: 'tr' | 'en'; partNext?: boolean; partIndex?: number; partCount?: number }> = ({ T, brand, title, total, lang, partNext, partIndex, partCount }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, config: { damping: 12 } })
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: 80, boxSizing: 'border-box', gap: 40 }}>
      <BrandTag name={brand} />
      <RedBadge
        label={partNext ? T.partBridgeTop : T.outroBadgeTop}
        sublabel={partNext ? partBridgeText(partIndex ?? 1, partCount ?? 2, lang) : T.outroBadgeBottom}
        size={340}
        rotate={-9}
      />
          {/* v1.4.1: parça geçiş/kapanış konuşması EKRANDA da görünür (Sadece SFX'te de) */}
          <div style={{ ...sans, fontWeight: 800, fontSize: 44, textAlign: 'center', lineHeight: 1.25, color: COLORS.ink, padding: '0 60px' }}>
            {partNext ? partBridgeSpeechText(partIndex ?? 1, partCount ?? 2, lang) : partFinalAsk(lang)}
          </div>
      <div style={{ ...display, fontSize: 96, textAlign: 'center', lineHeight: 1, opacity: s, transform: `translateY(${interpolate(s, [0, 1], [30, 0])}px)` }}>
        {wrapBalanced(title, 16).map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      <div
        style={{
          ...sans,
          fontWeight: 800,
          fontSize: 32,
          letterSpacing: '0.14em',
          color: COLORS.ink,
          border: `5px solid ${COLORS.ink}`,
          backgroundColor: COLORS.white,
          padding: '18px 30px',
          textTransform: 'uppercase'
        }}
      >
        {total} {T.questionsDone}
      </div>
    </AbsoluteFill>
  )
}

const QuestionCard: React.FC<{ text: string; tag: string; fontSize?: number; minHeight?: number }> = ({
  text,
  tag,
  fontSize: fontSizeProp,
  minHeight = 0
}) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, delay: 2, config: { damping: 18, mass: 0.9 } })
  const lines = wrapBalanced(text, 22)
  // Yazı boyutu satır sayısına göre kendiliğinden küçülür (min 34px)
  const fontSize = Math.max(34, fontSizeProp ?? (lines.length > 4 ? 50 : lines.length > 3 ? 55 : 62))
  return (
    <div
      style={{
        backgroundColor: COLORS.white,
        color: COLORS.ink,
        border: `7px solid ${COLORS.ink}`,
        padding: '44px 40px 40px',
        boxShadow: `12px 12px 0 ${COLORS.ink}`,
        transform: `translateY(${interpolate(s, [0, 1], [26, 0])}px)`,
        opacity: s,
        position: 'relative',
        minHeight: minHeight > 0 ? minHeight : undefined,
        boxSizing: 'border-box'
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: -26,
          left: 34,
          backgroundColor: COLORS.ink,
          color: COLORS.white,
          fontFamily: FONTS.sans,
          fontWeight: 800,
          fontSize: 24,
          letterSpacing: '0.18em',
          padding: '8px 16px'
        }}
      >
        {tag}
      </div>
      <div style={{ ...display, fontSize, lineHeight: 1.1, letterSpacing: '-0.02em' }}>
        {lines.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
    </div>
  )
}

const OptionCard: React.FC<{
  T: Record<string, string>
  letter: string
  text: string
  index: number
  itemStart: number
  isCorrect: boolean
  phase: 'prompt' | 'countdown' | 'cta' | 'reveal' | 'idle'
  revealProgress: number
  /** Esnek sütunun verdiği satır yüksekliği (px) */
  height?: number
}> = ({ T, letter, text, index, itemStart, isCorrect, phase, revealProgress, height = 140 }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const delay = 4 + index * 5
  const s = spring({ frame: frame - itemStart, fps, delay, config: { damping: 15, mass: 0.7 } })

  const dimmed = phase === 'reveal' && !isCorrect
  const correctNow = phase === 'reveal' && isCorrect

  const scalePop = correctNow ? interpolate(revealProgress, [0, 0.5, 1], [1, 1.045, 1.02]) : 1

  // Harf kutusu ve yazı boyutu satır yüksekliğine uyum sağlar (asla 0 boşluk)
  const rowHeight = Math.max(88, Math.min(190, height))
  const letterBox = Math.round(Math.max(78, Math.min(116, rowHeight * 0.78)))
  const letterFont = Math.round(Math.max(38, Math.min(62, rowHeight * 0.44)))
  const baseFont = text.length > 30 ? 30 : text.length > 22 ? 36 : text.length > 14 ? 42 : 50
  const textFont = Math.max(26, Math.min(baseFont, Math.round(rowHeight * 0.34)))
  const padY = Math.max(10, Math.round(rowHeight * 0.14))

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'stretch',
        gap: 22,
        opacity: s * (dimmed ? 0.34 : 1),
        transform: `translateX(${interpolate(s, [0, 1], [60, 0])}px) scale(${scalePop})`,
        transition: 'none'
      }}
    >
      <div
        style={{
          width: letterBox,
          minHeight: rowHeight - 12,
          boxSizing: 'border-box',
          backgroundColor: correctNow ? COLORS.greenDeep : COLORS.white,
          border: `6px solid ${COLORS.ink}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flex: '0 0 auto'
        }}
      >
        <span
          style={{
            ...display,
            fontSize: letterFont,
            lineHeight: 1,
            color: correctNow ? COLORS.white : COLORS.ink
          }}
        >
          {letter}
        </span>
      </div>
      <div
        style={{
          flex: 1,
          boxSizing: 'border-box',
          backgroundColor: correctNow ? COLORS.green : COLORS.white,
          border: `6px solid ${COLORS.ink}`,
          boxShadow: correctNow ? `9px 9px 0 ${COLORS.greenDeep}` : `9px 9px 0 ${COLORS.ink}`,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          padding: `${padY}px 26px`,
          minHeight: rowHeight - 12,
          marginRight: correctNow ? 0 : 9,
          marginBottom: correctNow ? 0 : 9
        }}
      >
        <span
          style={{
            ...display,
            fontSize: textFont,
            lineHeight: 1.08,
            color: correctNow ? COLORS.white : COLORS.ink,
            flex: '1 1 auto',
            minWidth: 0
          }}
        >
          {wrapBalanced(text, textFont > 40 ? 20 : textFont > 32 ? 24 : 30).map((line, li) => (
            <span key={li} style={{ display: 'block' }}>
              {line}
            </span>
          ))}
        </span>
        {correctNow ? (
          <span
            style={{
              marginLeft: 'auto',
              ...sans,
              fontWeight: 800,
              fontSize: Math.max(18, Math.min(24, Math.round(rowHeight * 0.16))),
              letterSpacing: '0.16em',
              color: COLORS.white,
              border: `3px solid ${COLORS.white}`,
              padding: '6px 12px',
              opacity: revealProgress,
              flex: '0 0 auto'
            }}
          >
            {T.correct}
          </span>
        ) : null}
      </div>
    </div>
  )
}

const RevealSfx: React.FC<{ revealStart: number; voice: VoiceSettings }> = ({ revealStart, voice }) => {
  const frame = useCurrentFrame()
  if (!voice.sfxEnabled) {
    return null
  }
  if (frame >= revealStart && frame < revealStart + 2) {
    return (
      <>
        {resolveSfxFiles('reveal', voice.sfxChoices).map((sf) => (
          <Sfx key={sf} file={sf} volume={voice.sfxVolume * sfxVolumeFor(sf)} />
        ))}
      </>
    )
  }
  return null
}
