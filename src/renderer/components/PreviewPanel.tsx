import React, { useMemo, useState } from 'react'
import { Player } from '@remotion/player'
import { BACKGROUND_PRESETS, SAFE_ZONE, VIDEO } from '@shared/theme'
import { buildCrosswordTimeline, buildQuizTimeline } from '@shared/timeline'
import { prepareCrossword } from '@shared/puzzle'
import { CrosswordVideo } from '@video/CrosswordVideo'
import { QuizVideo } from '@video/QuizVideo'
import { useStudio } from '../store'

const isHex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v)

export const PreviewPanel: React.FC = () => {
  const { template, quiz, crossword, settings, safeZone, setSafeZone, patchSettings } = useStudio()
  const [hexDraft, setHexDraft] = useState(settings.theme.background)

  const content = template === 'quiz' ? quiz : crossword
  const timeline = useMemo(() => {
    if (template === 'quiz') return buildQuizTimeline(quiz, { render: settings.render })
    const prepared = prepareCrossword(crossword)
    return buildCrosswordTimeline({ ...crossword, clues: prepared.clues }, { render: settings.render })
  }, [template, quiz, crossword, settings.render])

  const inputProps = useMemo(
    () => ({ content, theme: settings.theme, render: settings.render, voice: settings.voice }),
    [content, settings]
  )

  const seconds = (timeline.totalFrames / timeline.fps).toFixed(1)

  return (
    <div className="center">
      <div className="preview-bar">
        <button className={`btn small ${safeZone ? 'dark' : ''}`} onClick={() => setSafeZone(!safeZone)}>
          Güvenli Alan: {safeZone ? 'AÇIK' : 'KAPALI'}
        </button>
        <span className="hint" style={{ margin: 0 }}>
          {VIDEO.width}×{VIDEO.height} · {timeline.fps} fps · {seconds} sn
        </span>
        <div style={{ flex: 1 }} />
        <span className="label" style={{ margin: 0 }}>
          Arka Plan
        </span>
        <div className="swatches">
          {BACKGROUND_PRESETS.map((p) => (
            <button
              key={p.value}
              title={p.name}
              className={`swatch ${settings.theme.background.toLowerCase() === p.value.toLowerCase() ? 'active' : ''}`}
              style={{ background: p.value }}
              onClick={() => {
                patchSettings({ theme: { background: p.value } })
                setHexDraft(p.value)
              }}
            />
          ))}
          <input
            type="color"
            value={isHex(settings.theme.background) ? settings.theme.background : '#F5F3E8'}
            onChange={(e) => {
              patchSettings({ theme: { background: e.target.value.toUpperCase() } })
              setHexDraft(e.target.value.toUpperCase())
            }}
            title="Özel renk seç"
          />
          <input
            className="hex-input"
            type="text"
            value={hexDraft}
            onChange={(e) => {
              const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`
              setHexDraft(v)
              if (isHex(v)) patchSettings({ theme: { background: v.toUpperCase() } })
            }}
            placeholder="#F5F3E8"
            spellCheck={false}
          />
        </div>
      </div>

      <div className="preview-shell">
        <div className="preview-frame">
          <Player
            component={
              (template === 'quiz'
                ? QuizVideo
                : CrosswordVideo) as unknown as React.ComponentType<Record<string, unknown>>
            }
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
        Kesikli kırmızı çerçeve, Reels arayüzünün (beğeni/yorum/paylaş sütunu ve alt açıklama alanı) kapattığı
        bölgedir. Önemli metin ve rozetleri bu alanın içinde tutun.
      </p>
    </div>
  )
}
