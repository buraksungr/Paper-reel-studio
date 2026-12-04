import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig, Sequence, delayRender, continueRender, Easing } from 'remotion'
import { channelFor, labels, partBridgeText } from '@shared/i18n'
import { partBridgeSpeechText, partFinalAsk } from '@shared/parts'
import { COLORS, SAFE_ZONE } from '@shared/theme'
import { asArray } from '@shared/safe'
import type { ClueItem, ClueProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { resolveSfxFiles, sfxChoiceFor, sfxVolumeFor } from '@shared/sfx'
import { buildClueTimeline , countdownEndOf } from '@shared/timeline'
import { PaperBackground, assetUrl, display, sans } from './styles'
import { Movable, type LayoutProps } from './movable'
import { BrandTag, RedBadge  } from './components/Badge'
import { CtaCard } from './components/CtaCard'
import { TopicCard } from './components/TopicCard'
import { EmptyState } from './components/EmptyState'
import { CountdownTicks, OutroAudio, Sfx, VoiceClip } from './audio'
import { mulberry32 } from '@shared/shell'
import { wrapBalanced } from './helpers'

export interface ClueVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: ClueProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

const PAD_X = 84 // v1.0.7: kenar boşlukları genişletildi (Reels/Shorts güvenli alan)
const PHOTO_W = 800
// v1.0.9: kupür yüksekliği kısaltıldı (800 → 680); ipucu satırı ve isim
// plakası böylece güvenli alan tabanının (1450) üstünde kalır
const PHOTO_H = 760

export const ClueVideo: React.FC<ClueVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const brand = (channel ?? '').trim() || channelFor(lang ?? 'tr')
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const timeline = buildClueTimeline(content, { render })
  const { introFrames, items } = timeline
  const lastEnd = items[items.length - 1]?.end ?? introFrames

  const inIntro = frame < introFrames
  const inOutro = !inIntro && frame >= lastEnd
  const activeIndex = items.findIndex((it) => frame >= it.start && frame < it.end)
  const item = activeIndex >= 0 ? items[activeIndex] : undefined
  const clueItems = asArray<ClueItem>(content?.items)
  const entry: ClueItem | undefined = clueItems[activeIndex] ?? clueItems[0]
  if (!clueItems.length || !entry) {
    return <EmptyState label={T.clueFormat} hint={T.emptyClue} waiting={T.waitingContent} background={theme.background} fontColor={theme.fontColor} />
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
  const secondsLeft = phase === 'countdown' && item ? Math.max(1, Math.ceil((countdownEndOf(item) - frame) / fps)) : 0

  /**
   * v1.1.0: KADEMELİ NETLEŞME — ilerleme tamamen KARE matematiğidir:
   * (frame - başlangıç) / (unblurSeconds × fps). Önizleme Player'ı ile
   * FFmpeg render'ı aynı frame dizisini ürettiği için netleşme eğrisi
   * ikisinde de BİREBİR aynıdır. Reveal anında 0,9 sn'lik tam netleşme
   * ease'i max() ile bindirilir.
   */
  const unblurSeconds = Math.max(2, Math.min(10, render.unblurSeconds ?? 5))
  const unblurStart = item?.countdownStart ?? item?.start ?? 0
  const unblur = item
    ? Math.max(0, Math.min(1, (frame - unblurStart) / Math.max(1, Math.round(unblurSeconds * fps))))
    : 0
  const revealEase =
    phase === 'reveal' && item
      ? Math.max(0, Math.min(1, (frame - item.revealStart) / Math.max(1, Math.round(0.9 * fps))))
      : 0
  const photoClear = Math.max(unblur, revealEase)

  if (inIntro) {
    return (
      <PaperBackground background={theme.background} fontColor={theme.fontColor}>
        <TopicCard
          lang={lang}
          channel={brand}
          title={content.title || T.clueFormat}
          formatLabel={T.clueFormat}
          partLabel={content.partLabel}
          topic={content.introTopic ?? content.topic}
          difficulty={content.introDifficulty}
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
        {/* v1.4.0: köprü parçada tamamlama mührü çalmaz (partNext) */}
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
        </AbsoluteFill>
      </PaperBackground>
    )
  }

  if (!item || !entry) return <PaperBackground background={theme.background} />

  return (
    <PaperBackground background={theme.background} fontColor={theme.fontColor}>
      <AbsoluteFill>
        <Movable id="title" layout={layout} style={{ position: 'absolute', left: PAD_X, right: 260, top: SAFE_ZONE.top - 46, borderBottom: `6px solid ${COLORS.ink}`, paddingBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ ...display, fontSize: 54, lineHeight: 0.9 }}>{content.title || T.clueFormat}</div>
          <div style={{ ...sans, fontWeight: 800, fontSize: 21, letterSpacing: '0.16em', paddingBottom: 6 }}>
            {activeIndex + 1} / {clueItems.length}
          </div>
        </Movable>

        {/* kupür çerçevesi */}
        {/* v1.0.8: başlık ile kupür/foto bloğu arası açıldı (+40 → +84) */}
        <Movable id="photo" layout={layout} style={{ position: 'absolute', left: (1080 - PHOTO_W - 48) / 2, top: SAFE_ZONE.top + 84 }}>
          <NewspaperFrame T={T} effect={entry.effect} photo={entry.photo} clear={photoClear} />
        </Movable>

        {/* v1.1.0: yazılı ipucu kutusu TAMAMEN kaldırıldı — ipuçsuz mod.
            Fotoğraf kademeli netleşir; isim plakası ipucun eski yerine alındı. */}
        {/* isim plakası */}
        <Movable id="name" layout={layout} style={{ position: 'absolute', left: PAD_X, right: PAD_X, top: SAFE_ZONE.top + 84 + PHOTO_H + 118 }}>
          <NamePlate name={entry.name} revealed={phase === 'reveal'} revealFrame={frame - item.revealStart} fps={fps} />
        </Movable>

        <Movable id="badge" layout={layout} style={{ position: 'absolute', right: 44, top: 176 }}>
          <RedBadge
            value={phase === 'countdown' ? String(secondsLeft) : phase === 'cta' ? T.ctaBadge : phase === 'reveal' ? '✓' : String(countdownSeconds)}
            iconOnly={phase === 'cta'}
            label={phase === 'cta' ? T.ctaChip : phase === 'reveal' ? T.badgeDone : T.badgeTime}
            size={190}
            rotate={-8}
            pop={phase === 'countdown' ? 1 - ((item.revealStart - frame) % fps) / fps : 0}
          />
        </Movable>

        {/* CTA ara ekranı — yalnızca 1. soruda, cevap açıklanmadan hemen önce;
            süre CTA ses klibine birebir senkron (ctaStart → ctaEnd) */}
        {phase === 'cta' && item?.ctaStart !== undefined && item?.ctaEnd !== undefined ? (
          <CtaCard lang={lang} channel={brand} startFrame={item.ctaStart} endFrame={item.ctaEnd} voice={voice} />
        ) : null}
      </AbsoluteFill>

      <Sequence from={item.start} layout="none" durationInFrames={item.countdownStart - item.start}>
        <VoiceClip audio={content.audio?.[`k${activeIndex + 1}-question`]} volume={voice.enabled ? voice.volume : 0} />
        {voice.sfxEnabled ? (
          <Sequence from={0} layout="none" durationInFrames={Math.max(2, Math.round(fps * 0.6))}>
            <Sfx file="paper.wav" volume={voice.sfxVolume * 0.8} />
          </Sequence>
        ) : null}
      </Sequence>
      {item.ctaStart !== undefined && item.ctaEnd !== undefined ? (
        <Sequence from={item.ctaStart} layout="none" durationInFrames={Math.max(2, item.ctaEnd - item.ctaStart)}>
          <VoiceClip audio={content.audio?.['k1-cta']} volume={voice.enabled ? voice.volume : 0} />
        </Sequence>
      ) : null}
      <Sequence from={item.revealStart} layout="none" durationInFrames={item.end - item.revealStart}>
        <VoiceClip audio={content.audio?.[`k${activeIndex + 1}-answer`]} volume={voice.enabled ? voice.volume : 0} />
      </Sequence>
      {voice.sfxEnabled && frame >= item.revealStart && frame < item.revealStart + 2 ? (
        <>
          <Sfx file="shutter.wav" volume={voice.sfxVolume} />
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
/* Gazete kupürü çerçevesi + efektler                                  */
/* ------------------------------------------------------------------ */

const NewspaperFrame: React.FC<{
  T: Record<string, string>
  effect: ClueItem['effect']
  photo: string
  /** v1.1.0: 0..1 netleşme ilerlemesi (kademeli unblur + reveal ease) */
  clear: number
}> = ({ T, effect, photo, clear }) => {
  const f = useCurrentFrame()
  const { fps } = useVideoConfig()
  const enter = spring({ frame: f, fps, config: { damping: 18, mass: 0.8 } })
  // v1.1.0: gerçek gauss bulanıklığı katmanı — netleştikçe 22px → 0
  const blurPx = Math.round((1 - clear) * 22 * 10) / 10

  return (
    <div
      style={{
        width: PHOTO_W + 48,
        boxSizing: 'border-box',
        backgroundColor: COLORS.white,
        border: `8px solid ${COLORS.ink}`,
        boxShadow: `14px 14px 0 ${COLORS.ink}`,
        padding: 24,
        transform: `rotate(${interpolate(enter, [0, 1], [-2.4, -1.2])}deg) translateY(${interpolate(enter, [0, 1], [40, 0])}px)`,
        opacity: Math.max(0.001, enter)
      }}
    >
      <div style={{ position: 'relative', width: PHOTO_W, height: PHOTO_H, overflow: 'hidden', backgroundColor: '#EDEAE0', border: `4px solid ${COLORS.ink}` }}>
        <div style={{ position: 'absolute', inset: 0, filter: `blur(${blurPx}px)` }}>
          {photo ? (
            <EffectLayer effect={effect} photo={photo} clear={clear} />
          ) : (
            <PlaceholderPhoto T={T} clear={clear} />
          )}
        </div>
        {/* kağıt greni */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            backgroundImage: 'radial-gradient(circle at 30% 20%, rgba(30,30,30,0.05) 0%, rgba(30,30,30,0) 40%), radial-gradient(circle at 75% 80%, rgba(30,30,30,0.06) 0%, rgba(30,30,30,0) 45%)',
            opacity: 1 - clear * 0.7
          }}
        />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 14, color: COLORS.ink }}>
        <span style={{ ...sans, fontWeight: 800, fontSize: 20, letterSpacing: '0.22em' }}>{T.clipping}</span>
        <span style={{ ...sans, fontWeight: 700, fontSize: 18, letterSpacing: '0.1em', color: COLORS.inkSoft }}>
          {effect === 'halftone' ? T.halftone : effect === 'pixel' ? T.pixel : T.zoom}
        </span>
      </div>
    </div>
  )
}


/**
 * Fotoğraf efekt katmanı: halftone / pixel / zoom.
 *
 * v1.4.1 kök neden fixi (React #300): eski sürümde 'pixel' dalı erken
 * return yaptığı için zoom'un `useMemo` hook'u efekt moduna göre BAZEN
 * çalışıyordu → hook sayısı çizimler arasında değişiyor ve
 * "Rendered fewer hooks than expected" (minified #300) fırlıyordu.
 * Artık TÜM hook'lar koşulsuz, her çizimde aynı sırada çağrılır; efekt
 * farkı yalnızca JSX dallarında ele alınır.
 */
const EffectLayer: React.FC<{ effect: ClueItem['effect']; photo: string; clear: number }> = ({ effect, photo, clear }) => {
  const src = assetUrl(photo)
  const [handle] = useState(() => delayRender('fotoğraf yükleniyor'))
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // v1.4.1: KOŞULSUZ hook — erken return'den ÖNCE (eski kodda pixel dalı bunu atlıyordu)
  const zoomSeed = useMemo(() => mulberry32(photo.length * 977 + 13)(), [photo])

  useEffect(() => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.src = src
    image.onload = () => {
      setImg(image)
      continueRender(handle)
    }
    image.onerror = () => continueRender(handle)
    return () => continueRender(handle)
  }, [src, handle])

  // pixel efekti: kare bazlı canvas çizimi
  useEffect(() => {
    if (effect !== 'pixel' || !img || !canvasRef.current) return
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const pixel = Math.max(2, Math.round(interpolate(clear, [0, 1], [30, 2])))
    const w = PHOTO_W
    const h = PHOTO_H
    canvas.width = w
    canvas.height = h
    const small = document.createElement('canvas')
    const sw = Math.max(4, Math.round(w / pixel))
    const sh = Math.max(4, Math.round(h / pixel))
    small.width = sw
    small.height = sh
    const sctx = small.getContext('2d')
    if (!sctx) return
    sctx.imageSmoothingEnabled = true
    // kare kırpma (cover)
    const scale = Math.max(sw / img.width, sh / img.height)
    const dw = img.width * scale
    const dh = img.height * scale
    sctx.drawImage(img, (sw - dw) / 2, (sh - dh) / 2, dw, dh)
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(small, 0, 0, sw, sh, 0, 0, w, h)
    if (clear > 0.02) {
      ctx.globalAlpha = clear
      ctx.imageSmoothingEnabled = true
      const scale2 = Math.max(w / img.width, h / img.height)
      ctx.drawImage(img, (w - img.width * scale2) / 2, (h - img.height * scale2) / 2, img.width * scale2, img.height * scale2)
      ctx.globalAlpha = 1
    }
  }, [effect, img, clear])

  const gray = interpolate(clear, [0, 1], [1, 0])

  if (effect === 'pixel') {
    return <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
  }

  if (effect === 'zoom') {
    const seed = zoomSeed
    const ox = (seed - 0.5) * 30
    const oy = ((seed * 7) % 1 - 0.5) * 30
    const scale = interpolate(clear, [0, 1], [2.7, 1])
    return (
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
        <Img
          src={src}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `scale(${scale}) translate(${ox * (1 - clear)}%, ${oy * (1 - clear)}%)`,
            filter: `grayscale(${gray * 0.75}) contrast(${1 + gray * 0.25})`
          }}
        />
      </div>
    )
  }

  // halftone: gri tonlu fotoğraf + nokta ızgarası
  const dot = interpolate(clear, [0, 1], [9, 0.5])
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <Img
        src={src}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          filter: `grayscale(${0.35 + gray * 0.65}) contrast(${1 + gray * 0.3}) brightness(1.02)`
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `radial-gradient(circle, rgba(30,30,30,${0.85 * (1 - clear * 0.9)}) ${Math.max(0.4, dot * 0.42)}px, rgba(245,243,232,${0.9 * (1 - clear)}) ${Math.max(0.5, dot * 0.5)}px)`,
          backgroundSize: `${dot}px ${dot}px`,
          mixBlendMode: 'normal'
        }}
      />
    </div>
  )
}

const PlaceholderPhoto: React.FC<{ T: Record<string, string>; clear: number }> = ({ T, clear }) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundImage:
        'repeating-linear-gradient(-45deg, rgba(30,30,30,0.16) 0 6px, rgba(245,243,232,0.9) 6px 14px)'
    }}
  >
    <div style={{ backgroundColor: COLORS.white, color: COLORS.ink, border: `5px solid ${COLORS.ink}`, padding: '18px 26px', ...sans, fontWeight: 800, fontSize: 30, letterSpacing: '0.14em', opacity: 1 - clear * 0.6 }}>
      {T.uploadPhoto}
    </div>
  </div>
)

const NamePlate: React.FC<{ name: string; revealed: boolean; revealFrame: number; fps: number }> = ({ name, revealed, revealFrame, fps }) => {
  const s = revealed ? spring({ frame: revealFrame, fps, delay: Math.round(0.35 * fps), config: { damping: 14, mass: 0.7 } }) : 0
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        opacity: Math.max(0.001, s),
        transform: `translateY(${interpolate(s, [0, 1], [40, 0])}px) scale(${interpolate(s, [0, 1], [0.9, 1])})`
      }}
    >
      <div style={{ backgroundColor: COLORS.green, border: `6px solid ${COLORS.ink}`, boxShadow: `10px 10px 0 ${COLORS.greenDeep}`, padding: '18px 40px', ...display, fontSize: 58, lineHeight: 1, color: COLORS.white, textAlign: 'center' }}>
        {name}
      </div>
    </div>
  )
}
