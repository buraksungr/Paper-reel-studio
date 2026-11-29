import React from 'react'
import {
  AbsoluteFill,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig
} from 'remotion'
import { COLORS, FONTS, SAFE_ZONE } from '@shared/theme'
import { asArray } from '@shared/safe'
import type { QuizOption, QuizProjectContent, QuizQuestion, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildQuizTimeline } from '@shared/timeline'
import type { RenderSettings } from '@shared/types'
import { PaperBackground, display, sans } from './styles'
import { RedBadge, TopStrip } from './components/Badge'
import { EmptyState } from './components/EmptyState'
import { CountdownTicks, Sfx, VoiceClip } from './audio'
import { OPTION_LETTERS, quizCorrectIndex, wrapBalanced } from './helpers'

export interface QuizVideoProps {
  content: QuizProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** Önizleme modunda kırmızı rozet geri sayımı gerçek saniye yerine kare bazlı akar */
  preview?: boolean
}

const PAD_X = 64

export const QuizVideo: React.FC<QuizVideoProps> = ({ content, theme, render, voice }) => {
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
    return <EmptyState label="ÇOKTAN SEÇMELİ" hint="Bu projede henüz soru yok. Sağdaki editörden soru ekleyin veya Gemini ile üretin." background={theme.background} fontColor={theme.fontColor} />
  }

  const inIntro = frame < introFrames
  const inOutro = frame >= (items[items.length - 1]?.end ?? introFrames)

  const phase: 'prompt' | 'countdown' | 'reveal' | 'idle' = !item || inIntro || inOutro
    ? 'idle'
    : frame < item.countdownStart
      ? 'prompt'
      : frame < item.revealStart
        ? 'countdown'
        : 'reveal'

  const correctIndex = quizCorrectIndex(question)
  const countdownSeconds = Math.max(1, Math.round(render.countdownSeconds))
  const secondsLeft =
    phase === 'countdown' && item
      ? Math.max(1, Math.ceil((item.revealStart - frame) / fps))
      : 0

  /* ---------------- giriş ---------------- */
  if (inIntro) {
    return (
      <PaperBackground background={theme.background} fontColor={theme.fontColor}>
        <IntroCard title={content.title} />
        {voice.sfxEnabled && frame < Math.round(fps) ? <Sfx file="whoosh.wav" volume={voice.sfxVolume} /> : null}
      </PaperBackground>
    )
  }

  /* ---------------- kapanış ---------------- */
  if (inOutro) {
    return (
      <PaperBackground background={theme.background} fontColor={theme.fontColor}>
        <OutroCard title={content.title} total={total} />
      </PaperBackground>
    )
  }

  if (!item) return <PaperBackground background={theme.background} />

  const revealProgress = interpolate(frame, [item.revealStart, item.revealStart + 16], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp'
  })

  return (
    <PaperBackground background={theme.background} fontColor={theme.fontColor}>
      <AbsoluteFill>
        {/* üst künye */}
        <div style={{ position: 'absolute', left: PAD_X, right: 260, top: SAFE_ZONE.top - 46 }}>
          <TopStrip text={content.title || 'YARIŞMA'} right={`${activeIndex + 1} / ${total}`} />
        </div>

        {/* soru kartı */}
        <div style={{ position: 'absolute', left: PAD_X, right: PAD_X + 54, top: 380 }}>
          <QuestionCard text={question.question} index={activeIndex} />
        </div>

        {/* şıklar */}
        <div
          style={{
            position: 'absolute',
            left: PAD_X,
            right: PAD_X,
            top: 706,
            display: 'flex',
            flexDirection: 'column',
            gap: 28
          }}
        >
          {asArray<QuizOption>(question.options).map((opt, i) => (
            <OptionCard
              key={`${activeIndex}-${i}`}
              letter={OPTION_LETTERS[i] ?? String(i + 1)}
              text={opt.text}
              index={i}
              itemStart={item.start}
              isCorrect={i === correctIndex}
              phase={phase}
              revealProgress={revealProgress}
            />
          ))}
        </div>

        {/* geri sayım rozeti — sağ üst köşe (Reels üst barı ile sağ ray arasında) */}
        <div style={{ position: 'absolute', right: 44, top: 176 }}>
          <RedBadge
            value={phase === 'countdown' ? String(secondsLeft) : phase === 'reveal' ? '✓' : String(countdownSeconds)}
            label={phase === 'reveal' ? 'TAMAM' : 'SÜRE'}
            size={190}
            rotate={-8}
            pop={phase === 'countdown' && item ? 1 - ((item.revealStart - frame) % fps) / fps : 0}
          />
        </div>
      </AbsoluteFill>

      {/* durum şeridi */}
      <div
        style={{
          position: 'absolute',
          left: PAD_X,
          right: PAD_X,
          bottom: SAFE_ZONE.bottom - 30,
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
          {phase === 'prompt' ? 'OKU & DÜŞÜN' : phase === 'countdown' ? 'GERİ SAYIM' : 'DOĞRU CEVAP'}
        </div>
      </div>

      <Sequence from={item.start} layout="none" durationInFrames={item.countdownStart - item.start}>
        <VoiceClip audio={content.audio?.[`q${activeIndex + 1}-question`]} volume={voice.enabled ? voice.volume : 0} />
        {voice.sfxEnabled ? (
          <Sequence from={0} layout="none" durationInFrames={Math.max(2, Math.round(fps * 0.6))}>
            <Sfx file="pencil.wav" volume={voice.sfxVolume * 0.5} />
          </Sequence>
        ) : null}
      </Sequence>
      <Sequence from={item.revealStart} layout="none" durationInFrames={item.end - item.revealStart}>
        <VoiceClip audio={content.audio?.[`q${activeIndex + 1}-answer`]} volume={voice.enabled ? voice.volume : 0} />
      </Sequence>
      <CountdownTicks start={item.countdownStart} seconds={countdownSeconds} fps={fps} voice={voice} />
      <RevealSfx revealStart={item.revealStart} voice={voice} />
    </PaperBackground>
  )
}

/* ------------------------------------------------------------------ */

const IntroCard: React.FC<{ title: string }> = ({ title }) => {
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
        PAPER REEL STUDIO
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
        <div style={{ ...sans, fontWeight: 700, fontSize: 30, letterSpacing: '0.2em' }}>BAŞLIYOR</div>
        <div style={{ width: 88, height: 6, backgroundColor: COLORS.ink }} />
      </div>
      <RedBadge label="SORU" value="?" size={200} rotate={8} />
    </AbsoluteFill>
  )
}

const OutroCard: React.FC<{ title: string; total: number }> = ({ title, total }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, config: { damping: 12 } })
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: 80, boxSizing: 'border-box', gap: 40 }}>
      <RedBadge label="HOW WELL" sublabel="DID YOU DO?" size={340} rotate={-9} />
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
        {total} SORU TAMAMLANDI
      </div>
    </AbsoluteFill>
  )
}

const QuestionCard: React.FC<{ text: string; index: number }> = ({ text, index }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, delay: 2, config: { damping: 18, mass: 0.9 } })
  const lines = wrapBalanced(text, 22)
  const fontSize = lines.length > 4 ? 50 : lines.length > 3 ? 55 : 62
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
        position: 'relative'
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
        SORU {String(index + 1).padStart(2, '0')}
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
  letter: string
  text: string
  index: number
  itemStart: number
  isCorrect: boolean
  phase: 'prompt' | 'countdown' | 'reveal' | 'idle'
  revealProgress: number
}> = ({ letter, text, index, itemStart, isCorrect, phase, revealProgress }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const delay = 4 + index * 5
  const s = spring({ frame: frame - itemStart, fps, delay, config: { damping: 15, mass: 0.7 } })

  const dimmed = phase === 'reveal' && !isCorrect
  const correctNow = phase === 'reveal' && isCorrect

  const scalePop = correctNow ? interpolate(revealProgress, [0, 0.5, 1], [1, 1.045, 1.02]) : 1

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
          width: 116,
          minHeight: 128,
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
            fontSize: 62,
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
          padding: '24px 30px',
          minHeight: 140,
          marginRight: correctNow ? 0 : 9,
          marginBottom: correctNow ? 0 : 9
        }}
      >
        <span
          style={{
            ...display,
            fontSize: text.length > 22 ? 40 : text.length > 14 ? 46 : 52,
            lineHeight: 1.06,
            color: correctNow ? COLORS.white : COLORS.ink
          }}
        >
          {text}
        </span>
        {correctNow ? (
          <span
            style={{
              marginLeft: 'auto',
              ...sans,
              fontWeight: 800,
              fontSize: 24,
              letterSpacing: '0.16em',
              color: COLORS.white,
              border: `3px solid ${COLORS.white}`,
              padding: '6px 12px',
              opacity: revealProgress
            }}
          >
            DOĞRU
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
        <Sfx file="gong.wav" volume={voice.sfxVolume * 0.85} />
        <Sfx file="correct.wav" volume={voice.sfxVolume} />
      </>
    )
  }
  return null
}
