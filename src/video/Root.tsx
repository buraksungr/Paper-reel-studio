import React from 'react'
import { Composition } from 'remotion'
import type {
  AnagramProjectContent,
  ArrowwordProjectContent,
  FlagProjectContent,
  MatchProjectContent,
  MathProjectContent,
  MythProjectContent,
  OddProjectContent,
  ProverbProjectContent,
  ClueProjectContent,
  CrosswordProjectContent,
  DuelProjectContent,
  OrderProjectContent,
  PassaparolaProjectContent,
  QuizProjectContent,
  Language,
  RenderSettings,
  ShellProjectContent,
  ThemeSettings,
  VoiceSettings
} from '@shared/types'

interface BaseCompositionProps {
  lang: Language
  channel: string
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  [key: string]: unknown
}

interface QuizCompositionProps extends BaseCompositionProps {
  content: QuizProjectContent
}
interface CrosswordCompositionProps extends BaseCompositionProps {
  content: CrosswordProjectContent
}
interface DuelCompositionProps extends BaseCompositionProps {
  content: DuelProjectContent
}
interface OrderCompositionProps extends BaseCompositionProps {
  content: OrderProjectContent
}
interface ShellCompositionProps extends BaseCompositionProps {
  content: ShellProjectContent
}
interface ClueCompositionProps extends BaseCompositionProps {
  content: ClueProjectContent
}
interface ArrowwordCompositionProps extends BaseCompositionProps {
  content: ArrowwordProjectContent
}
interface PassaparolaCompositionProps extends BaseCompositionProps {
  content: PassaparolaProjectContent
}
/* v1.5.0 — yedi yeni şablon */
interface ProverbCompositionProps extends BaseCompositionProps {
  content: ProverbProjectContent
}
interface MythCompositionProps extends BaseCompositionProps {
  content: MythProjectContent
}
interface OddCompositionProps extends BaseCompositionProps {
  content: OddProjectContent
}
interface MathCompositionProps extends BaseCompositionProps {
  content: MathProjectContent
}
interface AnagramCompositionProps extends BaseCompositionProps {
  content: AnagramProjectContent
}
interface MatchCompositionProps extends BaseCompositionProps {
  content: MatchProjectContent
}
interface FlagCompositionProps extends BaseCompositionProps {
  content: FlagProjectContent
}

import { QuizVideo } from './QuizVideo'
import { CrosswordVideo } from './CrosswordVideo'
import { DuelVideo } from './DuelVideo'
import { OrderVideo } from './OrderVideo'
import { ShellVideo } from './ShellVideo'
import { ClueVideo } from './ClueVideo'
import { ArrowwordVideo } from './ArrowwordVideo'
import { PassaparolaVideo } from './PassaparolaVideo'
import { ProverbVideo } from './ProverbVideo'
import { MythVideo } from './MythVideo'
import { OddVideo } from './OddVideo'
import { MathVideo } from './MathVideo'
import { AnagramVideo } from './AnagramVideo'
import { MatchVideo } from './MatchVideo'
import { FlagVideo } from './FlagVideo'
import {
  SAMPLE_ANAGRAM,
  SAMPLE_ARROWWORD,
  SAMPLE_FLAG,
  SAMPLE_CLUE,
  SAMPLE_CROSSWORD,
  SAMPLE_DUEL,
  SAMPLE_ORDER,
  SAMPLE_PASSAPAROLA,
  SAMPLE_MATCH,
  SAMPLE_MATH,
  SAMPLE_MYTH,
  SAMPLE_ODD,
  SAMPLE_PROVERB,
  SAMPLE_QUIZ,
  SAMPLE_SHELL,
  DEFAULT_SETTINGS
} from '@shared/demo'
import {
  buildAnagramTimeline,
  buildArrowwordTimeline,
  buildFlagTimeline,
  buildMatchTimeline,
  buildMathTimeline,
  buildMythTimeline,
  buildOddTimeline,
  buildProverbTimeline,
  buildClueTimeline,
  buildCrosswordTimeline,
  buildDuelTimeline,
  buildOrderTimeline,
  buildPassaparolaTimeline,
  buildQuizTimeline,
  buildShellTimeline
} from '@shared/timeline'
import { CHANNEL_DEFAULTS } from '@shared/i18n'
import { prepareCrossword } from '@shared/puzzle'
import { VIDEO } from '@shared/theme'

const baseProps = {
  lang: DEFAULT_SETTINGS.language,
  channel: CHANNEL_DEFAULTS[DEFAULT_SETTINGS.language],
  theme: DEFAULT_SETTINGS.theme,
  render: DEFAULT_SETTINGS.render,
  voice: DEFAULT_SETTINGS.voice
}

const crossPrepared = prepareCrossword(SAMPLE_CROSSWORD)
const crossSample = { ...SAMPLE_CROSSWORD, clues: crossPrepared.clues }

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="QuizReel"
        component={QuizVideo as unknown as React.ComponentType<QuizCompositionProps>}
        durationInFrames={buildQuizTimeline(SAMPLE_QUIZ, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_QUIZ } satisfies QuizCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildQuizTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="CrosswordReel"
        component={CrosswordVideo as unknown as React.ComponentType<CrosswordCompositionProps>}
        durationInFrames={buildCrosswordTimeline(crossSample, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: crossSample } satisfies CrosswordCompositionProps}
        calculateMetadata={({ props }) => {
          const prepared = prepareCrossword(props.content)
          const content = { ...props.content, clues: prepared.clues }
          const t = buildCrosswordTimeline(content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props: { ...props, content } }
        }}
      />
      <Composition
        id="DuelReel"
        component={DuelVideo as unknown as React.ComponentType<DuelCompositionProps>}
        durationInFrames={buildDuelTimeline(SAMPLE_DUEL, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_DUEL } satisfies DuelCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildDuelTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="OrderReel"
        component={OrderVideo as unknown as React.ComponentType<OrderCompositionProps>}
        durationInFrames={buildOrderTimeline(SAMPLE_ORDER, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_ORDER } satisfies OrderCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildOrderTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="ShellReel"
        component={ShellVideo as unknown as React.ComponentType<ShellCompositionProps>}
        durationInFrames={buildShellTimeline(SAMPLE_SHELL, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_SHELL } satisfies ShellCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildShellTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="ArrowwordReel"
        component={ArrowwordVideo as unknown as React.ComponentType<ArrowwordCompositionProps>}
        durationInFrames={buildArrowwordTimeline(SAMPLE_ARROWWORD, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_ARROWWORD } satisfies ArrowwordCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildArrowwordTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="PassaparolaReel"
        component={PassaparolaVideo as unknown as React.ComponentType<PassaparolaCompositionProps>}
        durationInFrames={buildPassaparolaTimeline(SAMPLE_PASSAPAROLA, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_PASSAPAROLA } satisfies PassaparolaCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildPassaparolaTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="ClueReel"
        component={ClueVideo as unknown as React.ComponentType<ClueCompositionProps>}
        durationInFrames={buildClueTimeline(SAMPLE_CLUE, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_CLUE } satisfies ClueCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildClueTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      {/* ---------------- v1.5.0: yedi yeni şablon ---------------- */}
      <Composition
        id="ProverbReel"
        component={ProverbVideo as unknown as React.ComponentType<ProverbCompositionProps>}
        durationInFrames={buildProverbTimeline(SAMPLE_PROVERB, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_PROVERB } satisfies ProverbCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildProverbTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="MythReel"
        component={MythVideo as unknown as React.ComponentType<MythCompositionProps>}
        durationInFrames={buildMythTimeline(SAMPLE_MYTH, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_MYTH } satisfies MythCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildMythTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="OddReel"
        component={OddVideo as unknown as React.ComponentType<OddCompositionProps>}
        durationInFrames={buildOddTimeline(SAMPLE_ODD, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_ODD } satisfies OddCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildOddTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="MathReel"
        component={MathVideo as unknown as React.ComponentType<MathCompositionProps>}
        durationInFrames={buildMathTimeline(SAMPLE_MATH, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_MATH } satisfies MathCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildMathTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="AnagramReel"
        component={AnagramVideo as unknown as React.ComponentType<AnagramCompositionProps>}
        durationInFrames={buildAnagramTimeline(SAMPLE_ANAGRAM, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_ANAGRAM } satisfies AnagramCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildAnagramTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="MatchReel"
        component={MatchVideo as unknown as React.ComponentType<MatchCompositionProps>}
        durationInFrames={buildMatchTimeline(SAMPLE_MATCH, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_MATCH } satisfies MatchCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildMatchTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="FlagReel"
        component={FlagVideo as unknown as React.ComponentType<FlagCompositionProps>}
        durationInFrames={buildFlagTimeline(SAMPLE_FLAG, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_FLAG } satisfies FlagCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildFlagTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
    </>
  )
}
