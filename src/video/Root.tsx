import React from 'react'
import { Composition } from 'remotion'
import type {
  AnagramProjectContent,
  FlagProjectContent,
  MatchProjectContent,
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
  ThemeSettings,
  VoiceSettings,
  SequenceProjectContent,
  MapProjectContent,
  FalseOneProjectContent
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
interface ClueCompositionProps extends BaseCompositionProps {
  content: ClueProjectContent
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
interface AnagramCompositionProps extends BaseCompositionProps {
  content: AnagramProjectContent
}
interface MatchCompositionProps extends BaseCompositionProps {
  content: MatchProjectContent
}
interface FlagCompositionProps extends BaseCompositionProps {
  content: FlagProjectContent
}
/* v1.6.0 — altı yeni şablon */
interface SequenceCompositionProps extends BaseCompositionProps {
  content: SequenceProjectContent
}
interface MapCompositionProps extends BaseCompositionProps {
  content: MapProjectContent
}
interface FalseOneCompositionProps extends BaseCompositionProps {
  content: FalseOneProjectContent
}

import { QuizVideo } from './QuizVideo'
import { CrosswordVideo } from './CrosswordVideo'
import { DuelVideo } from './DuelVideo'
import { OrderVideo } from './OrderVideo'
import { ClueVideo } from './ClueVideo'
import { PassaparolaVideo } from './PassaparolaVideo'
import { ProverbVideo } from './ProverbVideo'
import { MythVideo } from './MythVideo'
import { OddVideo } from './OddVideo'
import { AnagramVideo } from './AnagramVideo'
import { MatchVideo } from './MatchVideo'
import { FlagVideo } from './FlagVideo'
import { SequenceVideo } from './SequenceVideo'
import { MapVideo } from './MapVideo'
import { FalseOneVideo } from './FalseOneVideo'
import {
  SAMPLE_ANAGRAM,
  SAMPLE_FLAG,
  SAMPLE_CLUE,
  SAMPLE_CROSSWORD,
  SAMPLE_DUEL,
  SAMPLE_ORDER,
  SAMPLE_PASSAPAROLA,
  SAMPLE_MATCH,
  SAMPLE_MYTH,
  SAMPLE_ODD,
  SAMPLE_PROVERB,
  SAMPLE_QUIZ,
  SAMPLE_SEQUENCE,
  SAMPLE_MAP,
  SAMPLE_FALSE_ONE,
  DEFAULT_SETTINGS
} from '@shared/demo'
import {
  buildAnagramTimeline,
  buildFlagTimeline,
  buildMatchTimeline,
  buildMythTimeline,
  buildOddTimeline,
  buildProverbTimeline,
  buildClueTimeline,
  buildCrosswordTimeline,
  buildDuelTimeline,
  buildOrderTimeline,
  buildPassaparolaTimeline,
  buildQuizTimeline,
  buildSequenceTimeline,
  buildMapTimeline,
  buildFalseOneTimeline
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

      {/* -------- v1.6.0: altı yeni şablon -------- */}
      <Composition
        id="SequenceReel"
        component={SequenceVideo as unknown as React.ComponentType<SequenceCompositionProps>}
        durationInFrames={buildSequenceTimeline(SAMPLE_SEQUENCE, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_SEQUENCE } satisfies SequenceCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildSequenceTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="MapReel"
        component={MapVideo as unknown as React.ComponentType<MapCompositionProps>}
        durationInFrames={buildMapTimeline(SAMPLE_MAP, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_MAP } satisfies MapCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildMapTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="FalseOneReel"
        component={FalseOneVideo as unknown as React.ComponentType<FalseOneCompositionProps>}
        durationInFrames={buildFalseOneTimeline(SAMPLE_FALSE_ONE, { render: DEFAULT_SETTINGS.render }).totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_FALSE_ONE } satisfies FalseOneCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildFalseOneTimeline(props.content, { render: props.render })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
    </>
  )
}
