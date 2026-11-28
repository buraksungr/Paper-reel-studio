import React from 'react'
import { Composition } from 'remotion'
import type { CrosswordProjectContent, QuizProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'

interface QuizCompositionProps {
  content: QuizProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  [key: string]: unknown
}

interface CrosswordCompositionProps {
  content: CrosswordProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  [key: string]: unknown
}
import { QuizVideo } from './QuizVideo'
import { CrosswordVideo } from './CrosswordVideo'
import { SAMPLE_CROSSWORD, SAMPLE_QUIZ, DEFAULT_SETTINGS } from '@shared/demo'
import { buildCrosswordTimeline, buildQuizTimeline } from '@shared/timeline'
import { VIDEO } from '@shared/theme'

const baseProps = {
  theme: DEFAULT_SETTINGS.theme,
  render: DEFAULT_SETTINGS.render,
  voice: DEFAULT_SETTINGS.voice
}

export const RemotionRoot: React.FC = () => {
  const quizTimeline = buildQuizTimeline(SAMPLE_QUIZ, { render: DEFAULT_SETTINGS.render })
  const crossTimeline = buildCrosswordTimeline(SAMPLE_CROSSWORD, { render: DEFAULT_SETTINGS.render })
  return (
    <>
      <Composition
        id="QuizReel"
        component={QuizVideo as unknown as React.ComponentType<QuizCompositionProps>}
        durationInFrames={quizTimeline.totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_QUIZ } satisfies QuizCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildQuizTimeline(props.content as QuizProjectContent, { render: props.render as RenderSettings })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
      <Composition
        id="CrosswordReel"
        component={CrosswordVideo as unknown as React.ComponentType<CrosswordCompositionProps>}
        durationInFrames={crossTimeline.totalFrames}
        fps={VIDEO.fps}
        width={VIDEO.width}
        height={VIDEO.height}
        defaultProps={{ ...baseProps, content: SAMPLE_CROSSWORD } satisfies CrosswordCompositionProps}
        calculateMetadata={({ props }) => {
          const t = buildCrosswordTimeline(props.content as CrosswordProjectContent, { render: props.render as RenderSettings })
          return { durationInFrames: t.totalFrames, fps: t.fps, props }
        }}
      />
    </>
  )
}
