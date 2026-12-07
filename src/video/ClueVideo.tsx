import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig, Sequence, delayRender, continueRender, Easing } from 'remotion'
import { channelFor, labels, partBridgeText } from '@shared/i18n'
import { partBridgeSpeechText, partFinalAsk } from '@shared/parts'
import { COLORS, SAFE_ZONE } from '@shared/theme'
import { asArray } from '@shared/safe'
import type { ClueItem, ClueProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { resolveSfxFiles, sfxChoiceFor, sfxVolumeFor } from '@shared/sfx'
import { buildClueTimeline, countdownEndOf, countdownDigitFor } from '@shared/timeline'
import { PaperBackground, assetUrl, display, sans } from './styles'
import { Movable, type LayoutProps } from './movable'
import { BrandTag, RedBadge  } from './components/Badge'
import { CtaCard } from './components/CtaCard'
import { TopicCard } from './components/TopicCard'
import { EmptyState } from './components/EmptyState'
import { CountdownTicks, OutroAudio, Sfx, VoiceClip } from './audio'
import { mulberry32 } from '@shared/random'
import {
  CLUE_PHOTO_H,
  CLUE_PHOTO_W,
  blurOverscanFor,
  blurPxFor,
  blockAverage,
  contrastFor,
  coverRect,
  darknessOf,
  effectLabelKey,
  grayscaleFor,
  halftoneDotRadius,
  halftoneInkAlpha,
  halftonePhotoFade,
  halftoneCellFor,
  pixelBlockFor,
  zoomCropRect,
  zoomScaleFor,
  type PixelSource,
  type Rgb
} from '@shared/clueEffects'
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
// v1.4.2: kupür ölçüleri shared/clueEffects ile TEK KAYNAK — canvas tabanı
// bu ölçülerle 1:1 çizilir (küçült→büyüt yok), önizleme ile MP4 aynı görüntü
const PHOTO_W = CLUE_PHOTO_W
const PHOTO_H = CLUE_PHOTO_H
/** kâğıt zemini ve mürekkep (gazete tramı) */
const PAPER = '#EDEAE0'
const INK = '#1C1B19'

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
    : frame < item.countdownStart ? 'prompt' : item.ctaStart !== undefined && frame >= item.ctaStart && frame < (item.ctaEnd ?? item.end) ? 'cta' : frame < item.revealStart ? 'countdown' : 'reveal'

  const countdownSeconds = Math.max(1, Math.round(render.countdownSeconds))
  const secondsLeft = phase === 'countdown' && item ? countdownDigitFor(item, frame, render.countdownSeconds) : 0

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
            value={phase === 'countdown' ? String(secondsLeft) : phase === 'cta' ? T.ctaBadge : phase === 'reveal' ? '✓' : '…'}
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
          <CtaCard lang={lang} channel={brand} startFrame={item.ctaStart} endFrame={item.ctaEnd} voice={voice} textOverride={content.ctaMessage} />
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
  // v1.4.2: bulanıklık ORTA seviyede başlar (9 px) — silüet/renk sezilebilir;
  // blur katmanı hafifçe BÜYÜTÜLÜR ki yumuşak kenarlar çerçeve dışında
  // kırpılsın → kenarlarda soluk HÂLE oluşmaz, görüntü çerçeveye tam oturur.
  const blurPx = blurPxFor(clear)
  const overscan = blurOverscanFor(blurPx)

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
        <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              filter: blurPx > 0.05 ? `blur(${blurPx}px)` : undefined,
              transform: `scale(${overscan})`,
              transformOrigin: 'center center'
            }}
          >
            {photo ? (
              <EffectLayer effect={effect} photo={photo} clear={clear} />
            ) : (
              <PlaceholderPhoto T={T} clear={clear} />
            )}
          </div>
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
          {T[effectLabelKey(effect)]}
        </span>
      </div>
    </div>
  )
}


/**
 * v1.4.2 — PORTRE EFEKT KATMANI (tek canvas, tam çözünürlük).
 *
 * Kök nedenler ve çözümler:
 *  - "Pikselli": eski kod fotoğrafı ~26×25 px'lik minik canvas'a çizip 800×760'a
 *    geri büyütüyor, üstüne de yarı saydam net fotoğraf bindiriyordu → buzlu,
 *    çamurlu, düzensiz bloklar. Yeni: bloklar TAM ÇÖZÜNÜRLÜKLÜ tabandan
 *    örneklenen ortalama renkle `fillRect` olarak çizilir (48 → 24 → 12 → 6 → net),
 *    ızgaraya hizalı, keskin kenarlı; `imageSmoothingEnabled = false` YALNIZCA
 *    bu efektte kullanılır.
 *  - "Nokta baskı": eski kod yalnızca ağır CSS blur + soluk gradient bindirmesi
 *    gösteriyordu (etikette NOKTA BASKI yazmasına rağmen nokta yoktu). Yeni:
 *    gerçek gazete tramı — kâğıt zemin + gri altlık + karanlığa oranlı mürekkep
 *    noktaları (şaşırtmalı ızgara), hücre 14 px → 5 px küçülür, sonunda
 *    net fotoğraf üstüne açılır (cross-fade).
 *  - "Yakın kesit": kaynak fotoğrafın TAM çözünürlüğünden kesit alınır
 *    (2.6× → 1×), kenarlara taşmaz, netleşince 1:1 keskin kopya.
 *  - React #300: TÜM hook'lar bileşenin en üstünde, koşulsuz ve her çizimde aynı
 *    sırada; efekt farkı yalnızca çizim fonksiyonlarında (JSX tek `<canvas>`).
 *  - Çizim `useLayoutEffect` içinde (boya öncesi) yapılır → Remotion kareyi
 *    yakaladığında canvas her zaman güncel: önizleme ile MP4 birebir aynı.
 */
const EffectLayer: React.FC<{ effect: ClueItem['effect']; photo: string; clear: number }> = ({ effect, photo, clear }) => {
  const src = assetUrl(photo)
  const [handle] = useState(() => delayRender('fotoğraf yükleniyor'))
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  /** Tam çözünürlüklü taban + piksel verisi (fotoğraf başına BİR kez hesaplanır) */
  const baseRef = useRef<{ key: string; canvas: HTMLCanvasElement; pixels: PixelSource | null } | null>(null)
  /** 1×1 ortalama probu (ImageData okunamazsa yedek örnekleme) */
  const probeRef = useRef<HTMLCanvasElement | null>(null)
  // KOŞULSUZ hook (erken return yok) — efekt değişiminde hook sırası sabit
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

  // Fotoğraf/efekt değişince taban önbelleği geçersizleşir (bozuk kare kalmaz)
  useEffect(() => {
    baseRef.current = null
  }, [src])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    if (canvas.width !== CLUE_PHOTO_W || canvas.height !== CLUE_PHOTO_H) {
      canvas.width = CLUE_PHOTO_W
      canvas.height = CLUE_PHOTO_H
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.filter = 'none'
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.clearRect(0, 0, CLUE_PHOTO_W, CLUE_PHOTO_H)
    // kâğıt zemini: hiçbir efekt kenarlarda şeffaf/soluk bırakmaz
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, CLUE_PHOTO_W, CLUE_PHOTO_H)
    if (!img) return

    // --- TAM ÇÖZÜNÜRLÜKLÜ TABAN (cover-fit, 1:1; küçült→büyüt zinciri YOK) ---
    const natW = img.naturalWidth || img.width
    const natH = img.naturalHeight || img.height
    const key = `${src}|${natW}x${natH}`
    if (!baseRef.current || baseRef.current.key !== key) {
      const base = document.createElement('canvas')
      base.width = CLUE_PHOTO_W
      base.height = CLUE_PHOTO_H
      const bctx = base.getContext('2d', { willReadFrequently: true })
      let pixels: PixelSource | null = null
      if (bctx) {
        bctx.imageSmoothingEnabled = true
        bctx.imageSmoothingQuality = 'high'
        const r = coverRect(natW, natH, CLUE_PHOTO_W, CLUE_PHOTO_H)
        bctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, CLUE_PHOTO_W, CLUE_PHOTO_H)
        try {
          const d = bctx.getImageData(0, 0, CLUE_PHOTO_W, CLUE_PHOTO_H)
          pixels = { data: d.data, width: d.width, height: d.height }
        } catch {
          pixels = null // canvas tainted → 1×1 prob yedeği kullanılır
        }
      }
      baseRef.current = { key, canvas: base, pixels }
    }
    const baseCanvas = baseRef.current.canvas
    const pixels = baseRef.current.pixels

    // --- ortalama renk fonksiyonu: önce tam çözünürlüklü piksel verisi ---
    let avg: AvgFn
    if (pixels) {
      avg = (bx, by, bw, bh) => blockAverage(pixels as PixelSource, bx, by, bw, bh)
    } else {
      if (!probeRef.current) {
        const probe = document.createElement('canvas')
        probe.width = 1
        probe.height = 1
        probeRef.current = probe
      }
      const probe = probeRef.current
      const pctx = probe.getContext('2d', { willReadFrequently: true })
      avg = (bx, by, bw, bh) => {
        if (!pctx) return { r: 237, g: 234, b: 224 }
        pctx.clearRect(0, 0, 1, 1)
        pctx.imageSmoothingEnabled = true
        pctx.imageSmoothingQuality = 'high'
        pctx.drawImage(baseCanvas, bx, by, Math.max(1, bw), Math.max(1, bh), 0, 0, 1, 1)
        const d = pctx.getImageData(0, 0, 1, 1).data
        return { r: d[0], g: d[1], b: d[2] }
      }
    }

    const c = Math.min(1, Math.max(0, clear))
    if (effect === 'pixel') drawPixelEffect(ctx, baseCanvas, avg, c)
    else if (effect === 'zoom') drawZoomEffect(ctx, img, natW, natH, c, zoomSeed)
    else drawHalftoneEffect(ctx, baseCanvas, avg, c)
  }, [img, src, effect, clear, zoomSeed])

  const gray = grayscaleFor(clear)
  const contrast = contrastFor(clear)
  return (
    <canvas
      ref={canvasRef}
      width={CLUE_PHOTO_W}
      height={CLUE_PHOTO_H}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'block',
        // cevap anında gray=0, contrast=1 → görüntüye HİÇ dokunulmaz (keskin, tam çözünürlük)
        filter: gray > 0 || contrast !== 1 ? `grayscale(${gray}) contrast(${contrast})` : undefined
      }}
    />
  )
}

/* ------------------------------------------------------------------ */
/* Efekt çizimleri (modül kapsamında — bileşen hook sırasını etkilemez) */
/* ------------------------------------------------------------------ */

type AvgFn = (bx: number, by: number, bw: number, bh: number) => Rgb

/** Tabanı 1:1 keskin kopyala (yeniden örnekleme YOK → net, yumuşatmasız) */
function drawSharp(ctx: CanvasRenderingContext2D, base: HTMLCanvasElement): void {
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.globalAlpha = 1
  ctx.drawImage(base, 0, 0)
}

/** PİKSELLİ: 48 → 24 → 12 → 6 → net; keskin kare bloklar, ızgaraya hizalı */
function drawPixelEffect(ctx: CanvasRenderingContext2D, base: HTMLCanvasElement, avg: AvgFn, clear: number): void {
  const block = pixelBlockFor(clear)
  if (block <= 0) {
    drawSharp(ctx, base)
    return
  }
  // YALNIZCA bu efekt: yumuşatma kapalı (kare bloklar keskin kalsın)
  ctx.imageSmoothingEnabled = false
  for (let y = 0; y < CLUE_PHOTO_H; y += block) {
    const bh = Math.min(block, CLUE_PHOTO_H - y)
    for (let x = 0; x < CLUE_PHOTO_W; x += block) {
      const bw = Math.min(block, CLUE_PHOTO_W - x)
      const c = avg(x, y, bw, bh)
      ctx.fillStyle = `rgb(${c.r},${c.g},${c.b})`
      ctx.fillRect(x, y, bw, bh) // kenara taşmaz: son blok kırpılır
    }
  }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
}

const TAU = Math.PI * 2
const HALFTONE_LEVELS = 12

/** NOKTA BASKI: gerçek gazete tramı (şaşırtmalı ızgara, karanlığa oranlı nokta) */
function drawHalftoneEffect(ctx: CanvasRenderingContext2D, base: HTMLCanvasElement, avg: AvgFn, clear: number): void {
  // 1) kâğıt üstüne gri tonlamalı hafif altlık (gazete baskısı hissi)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.filter = 'grayscale(1) contrast(1.05)'
  ctx.globalAlpha = 0.34
  ctx.drawImage(base, 0, 0)
  ctx.filter = 'none'
  ctx.globalAlpha = 1

  // 2) tram: hücre 14 → 5 px; noktalar küçülür, mürekkep seviyeleri kovalanır
  const cell = halftoneCellFor(clear)
  const alpha = halftoneInkAlpha(clear)
  const paths: Path2D[] = []
  for (let i = 0; i < HALFTONE_LEVELS; i++) paths.push(new Path2D())
  const radiusFor: number[] = []
  for (let i = 0; i < HALFTONE_LEVELS; i++) {
    const darkness = (i + 0.5) / HALFTONE_LEVELS
    radiusFor.push(halftoneDotRadius(cell, darkness, clear))
  }
  const win = Math.max(1, cell * 0.6)
  let row = 0
  for (let y = 0; y < CLUE_PHOTO_H; y += cell, row++) {
    // şaşırtmalı ızgara: tek satırlar yarım hücre kayar (gerçek tram deseni)
    const shift = row % 2 === 0 ? 0 : cell / 2
    for (let x = -cell; x < CLUE_PHOTO_W + cell; x += cell) {
      const cx = x + cell / 2 + shift
      const cy = y + cell / 2
      if (cx < -cell || cx > CLUE_PHOTO_W + cell) continue
      const sx = Math.min(CLUE_PHOTO_W - win, Math.max(0, cx - win / 2))
      const sy = Math.min(CLUE_PHOTO_H - win, Math.max(0, cy - win / 2))
      const d = darknessOf(avg(sx, sy, win, win))
      const level = Math.min(HALFTONE_LEVELS - 1, Math.max(0, Math.floor(d * HALFTONE_LEVELS)))
      paths[level].moveTo(cx + radiusFor[level], cy)
      paths[level].arc(cx, cy, radiusFor[level], 0, TAU)
    }
  }
  ctx.fillStyle = INK
  ctx.globalAlpha = alpha
  for (let i = 0; i < HALFTONE_LEVELS; i++) ctx.fill(paths[i])
  ctx.globalAlpha = 1

  // 3) netleşme: fotoğraf tramın üstüne açılır (cross-fade) → cevapta tam net
  const fade = halftonePhotoFade(clear)
  if (fade > 0) {
    ctx.globalAlpha = fade
    drawSharp(ctx, base)
    ctx.globalAlpha = 1
  }
}

/** YAKIN KESİT: tam çözünürlükten kesit (2.6× → 1×), kenarlara taşmaz */
function drawZoomEffect(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  natW: number,
  natH: number,
  clear: number,
  seed: number
): void {
  const zoom = zoomScaleFor(clear)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  if (zoom <= 1.001) {
    // tam görüntü: cover-fit 1:1 keskin kopya (taban üzerinden)
    const r = coverRect(natW, natH, CLUE_PHOTO_W, CLUE_PHOTO_H)
    ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, CLUE_PHOTO_W, CLUE_PHOTO_H)
    return
  }
  // kesit merkezi fotoğrafa özgü ama deterministik (aynı kare = aynı görüntü)
  const cx = 0.5 + (seed - 0.5) * 0.46
  const cy = 0.44 + (((seed * 7) % 1) - 0.5) * 0.38
  const r = zoomCropRect(natW, natH, zoom, cx, cy)
  ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, CLUE_PHOTO_W, CLUE_PHOTO_H)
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
