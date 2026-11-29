import React, { useMemo } from 'react'
import { Player } from '@remotion/player'
import { SAFE_ZONE, VIDEO } from '@shared/theme'
import { channelFor } from '@shared/i18n'
import {
  buildClueTimeline,
  buildCrosswordTimeline,
  buildDuelTimeline,
  buildOrderTimeline,
  buildQuizTimeline,
  buildShellTimeline
} from '@shared/timeline'
import { prepareCrossword } from '@shared/puzzle'
import { CrosswordVideo } from '@video/CrosswordVideo'
import { QuizVideo } from '@video/QuizVideo'
import { DuelVideo } from '@video/DuelVideo'
import { OrderVideo } from '@video/OrderVideo'
import { ShellVideo } from '@video/ShellVideo'
import { ClueVideo } from '@video/ClueVideo'
import { contentFor, useStudio } from '../store'

type AnyComp = React.ComponentType<Record<string, unknown>>

const COMPOSITIONS: Record<string, AnyComp> = {
  quiz: QuizVideo as unknown as AnyComp,
  crossword: CrosswordVideo as unknown as AnyComp,
  duel: DuelVideo as unknown as AnyComp,
  order: OrderVideo as unknown as AnyComp,
  shell: ShellVideo as unknown as AnyComp,
  clue: ClueVideo as unknown as AnyComp
}

export const PreviewPanel: React.FC = () => {
  const state = useStudio()
  const { template, settings, safeZone, setSafeZone } = state

  const content = contentFor(state)

  const timeline = useMemo(() => {
    const opts = { render: settings.render }
    if (template === 'quiz') return buildQuizTimeline(state.quiz, opts)
    if (template === 'crossword') {
      const prepared = prepareCrossword(state.crossword)
      return buildCrosswordTimeline({ ...state.crossword, clues: prepared.clues }, opts)
    }
    if (template === 'duel') return buildDuelTimeline(state.duel, opts)
    if (template === 'order') return buildOrderTimeline(state.order, opts)
    if (template === 'shell') return buildShellTimeline(state.shell, opts)
    return buildClueTimeline(state.clue, opts)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template, state.quiz, state.crossword, state.duel, state.order, state.shell, state.clue, settings.render])

  const inputProps = useMemo(
    () => ({
      content,
      lang: settings.language,
      channel: channelFor(settings.language, settings.channelTr, settings.channelEn),
      theme: settings.theme,
      render: settings.render,
      voice: settings.voice
    }),
    [content, settings]
  )

  const seconds = (timeline.totalFrames / timeline.fps).toFixed(1)

  return (
    <div className="center">
      <div className="preview-bar">
        <div className="segmented">
          <button className={safeZone ? 'on' : ''} onClick={() => setSafeZone(true)}>
            Güvenli Alan Açık
          </button>
          <button className={!safeZone ? 'on' : ''} onClick={() => setSafeZone(false)}>
            Kapalı
          </button>
        </div>
        <span className="hint" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>
          {VIDEO.width}×{VIDEO.height} · {timeline.fps} fps · {seconds} sn
        </span>
      </div>

      <div className="preview-shell">
        <div className="preview-frame">
          <Player
            component={COMPOSITIONS[template]}
            inputProps={inputProps}
            durationInFrames={timeline.totalFrames}
            fps={timeline.fps}
            compositionWidth={VIDEO.width}
            compositionHeight={VIDEO.height}
            style={{ width: '100%', height: '100%' }}
            controls
            loop
            doubleClickToFullscreen
            spaceKeyToPlayOrPause
            numberOfSharedAudioTags={24}
            errorFallback={({ error }) => (
              <div className="player-error">
                <div className="pe-title">⚠ Önizleme Hatası</div>
                <div className="pe-msg">{error?.message ?? 'Bilinmeyen hata'}</div>
                <pre className="pe-stack">{error?.stack ?? ''}</pre>
                <div className="pe-hint">
                  Bu panel artık sarı üçgen yerine gerçek hatayı gösterir. Mesajı kopyalayıp geliştiriciye iletebilirsiniz.
                </div>
              </div>
            )}
          />
          {safeZone ? (
            <div
              className="safezone"
              style={{
                top: `${(SAFE_ZONE.top / VIDEO.height) * 100}%`,
                bottom: `${(SAFE_ZONE.bottom / VIDEO.height) * 100}%`,
                left: `${(SAFE_ZONE.left / VIDEO.width) * 100}%`,
                right: `${(SAFE_ZONE.right / VIDEO.width) * 100}%`
              }}
            >
              <span className="tag">GÜVENLİ ALAN</span>
            </div>
          ) : null}
        </div>
      </div>
      <p className="hint" style={{ margin: 0 }}>
        Kesikli kırmızı çerçeve Reels arayüzünün kapattığı bölgedir; önemli metin ve rozetleri içinde tutun. Önizleme ile
        dışa aktarılan MP4 aynı zaman çizelgesini kullanır.
      </p>
    </div>
  )
}
