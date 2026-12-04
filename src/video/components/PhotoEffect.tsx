/**
 * v1.5.0 — BAYRAK TANI: Ünlü Tanı (v1.4.2) portre efekt ALTYAPISININ
 * parametreli sürümü.
 *
 * `src/shared/clueEffects.ts` içindeki SAF MATEMATİK birebir paylaşılır:
 *   • Nokta baskı (halftone)  : gerçek gazete tramı, hücre 14 → 5 px
 *   • Pikselli (pixel)        : 48 → 24 → 12 → 6 → net, ızgaraya hizalı keskin bloklar
 *   • Yakın kesit (zoom)      : tam çözünürlükten 2.6× → 1× kesit
 *
 * v1.4.2 kalite kuralları KORUNUR:
 *   - işlem kaynak görselin TAM ÇÖZÜNÜRLÜĞÜNDE yapılır; "küçült → büyüt" zinciri YOK
 *   - `imageSmoothingEnabled = false` YALNIZCA piksel efektinde
 *   - blur katmanı `blurOverscanFor` ile hafifçe büyütülür → kenarlarda soluk HÂLE yok
 *   - başlangıç bulanıklığı ORTA (blurPxFor → en çok 9 px), silüet/renk sezilebilir
 *   - cevap anında grayscale=0, contrast=1 → görsele HİÇ dokunulmaz (keskin)
 *   - React #300: TÜM hook'lar koşulsuz ve en üstte (erken return'dan önce)
 *   - çizim `useLayoutEffect` içinde (boya öncesi) → önizleme ile MP4 aynı kare
 *
 * Ünlü Tanı bileşeni (ClueVideo) DEĞİŞTİRİLMEDİ: bu modül yalnızca farklı
 * kaplama boyutuna (4:3 bayrak) ihtiyaç duyan Bayrak Tanı için kullanılır.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { continueRender, delayRender } from 'remotion'
import { COLORS } from '@shared/theme'
import { mulberry32 } from '@shared/shell'
import {
  blockAverage,
  contrastFor,
  coverRect,
  darknessOf,
  grayscaleFor,
  halftoneCellFor,
  halftoneDotRadius,
  halftoneInkAlpha,
  halftonePhotoFade,
  pixelBlockFor,
  zoomCropRectFor,
  zoomScaleFor,
  type ClueEffectId,
  type PixelSource,
  type Rgb
} from '@shared/clueEffects'
import { assetUrl, sans } from '../styles'

/** kâğıt zemini ve mürekkep (gazete tramı) — Ünlü Tanı ile aynı tonlar */
const PAPER = '#EDEAE0'
const INK = '#1C1B19'
const TAU = Math.PI * 2
const HALFTONE_LEVELS = 12

type AvgFn = (bx: number, by: number, bw: number, bh: number) => Rgb

/** Tabanı 1:1 keskin kopyala (yeniden örnekleme YOK → net, yumuşatmasız) */
function drawSharp(ctx: CanvasRenderingContext2D, base: HTMLCanvasElement, w: number, h: number): void {
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.globalAlpha = 1
  ctx.drawImage(base, 0, 0, w, h)
}

/** PİKSELLİ: keskin kare bloklar, ızgaraya hizalı, kenara taşmaz */
function drawPixelEffect(ctx: CanvasRenderingContext2D, base: HTMLCanvasElement, avg: AvgFn, clear: number, w: number, h: number): void {
  const block = pixelBlockFor(clear)
  if (block <= 0) {
    drawSharp(ctx, base, w, h)
    return
  }
  // YALNIZCA bu efekt: yumuşatma kapalı (kare bloklar keskin kalsın)
  ctx.imageSmoothingEnabled = false
  for (let y = 0; y < h; y += block) {
    const bh = Math.min(block, h - y)
    for (let x = 0; x < w; x += block) {
      const bw = Math.min(block, w - x)
      const c = avg(x, y, bw, bh)
      ctx.fillStyle = `rgb(${c.r},${c.g},${c.b})`
      ctx.fillRect(x, y, bw, bh)
    }
  }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
}

/** NOKTA BASKI: gerçek gazete tramı (şaşırtmalı ızgara, karanlığa oranlı nokta) */
function drawHalftoneEffect(ctx: CanvasRenderingContext2D, base: HTMLCanvasElement, avg: AvgFn, clear: number, w: number, h: number): void {
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.filter = 'grayscale(1) contrast(1.05)'
  ctx.globalAlpha = 0.34
  ctx.drawImage(base, 0, 0, w, h)
  ctx.filter = 'none'
  ctx.globalAlpha = 1

  const cell = halftoneCellFor(clear)
  const alpha = halftoneInkAlpha(clear)
  const paths: Path2D[] = []
  const radiusFor: number[] = []
  for (let i = 0; i < HALFTONE_LEVELS; i++) {
    paths.push(new Path2D())
    radiusFor.push(halftoneDotRadius(cell, (i + 0.5) / HALFTONE_LEVELS, clear))
  }
  const win = Math.max(1, cell * 0.6)
  let row = 0
  for (let y = 0; y < h; y += cell, row++) {
    const shift = row % 2 === 0 ? 0 : cell / 2
    for (let x = -cell; x < w + cell; x += cell) {
      const cx = x + cell / 2 + shift
      const cy = y + cell / 2
      if (cx < -cell || cx > w + cell) continue
      const sx = Math.min(w - win, Math.max(0, cx - win / 2))
      const sy = Math.min(h - win, Math.max(0, cy - win / 2))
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

  const fade = halftonePhotoFade(clear)
  if (fade > 0) {
    ctx.globalAlpha = fade
    drawSharp(ctx, base, w, h)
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
  seed: number,
  w: number,
  h: number
): void {
  const zoom = zoomScaleFor(clear)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  if (zoom <= 1.001) {
    const r = coverRect(natW, natH, w, h)
    ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, w, h)
    return
  }
  // kesit merkezi görsele özgü ama deterministik (aynı kare = aynı görüntü)
  const cx = 0.5 + (seed - 0.5) * 0.46
  const cy = 0.44 + (((seed * 7) % 1) - 0.5) * 0.38
  const r = zoomCropRectFor(natW, natH, zoom, cx, cy, w, h)
  ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, w, h)
}

export interface PhotoEffectProps {
  /** statik dosya yolu (örn. flags/tr.png) */
  src: string
  effect: ClueEffectId
  /** 0..1 netleşme ilerlemesi (kare matematiğinden gelir → önizleme = MP4) */
  clear: number
  width: number
  height: number
  /** alt etiket (örn. "BAYRAK") */
  caption?: string
  /** sağ alt efekt etiketi */
  effectLabel?: string
  /** çerçeve başlangıç döndürmesi (gazete kupürü hissi) */
  tilt?: number
}

/**
 * Görseli efekt katmanıyla çizen çerçeve: siyah keskin kenar, kâğıt gölgesi,
 * kâğıt greni ve alt etiket şeridi.
 */
export const PhotoEffectFrame: React.FC<PhotoEffectProps> = ({ src, effect, clear, width, height, caption, effectLabel, tilt = -1.2 }) => {
  const blurPx = useMemo(() => Math.round((1 - Math.min(1, Math.max(0, clear))) * 9 * 10) / 10, [clear])
  // v1.4.2: blur katmanı hafifçe büyütülür → yumuşak kenarlar çerçeve dışında kırpılır (hâle yok)
  const overscan = useMemo(() => Math.round((1 + blurPx * 0.022) * 10000) / 10000, [blurPx])
  return (
    <div
      style={{
        width: width + 48,
        boxSizing: 'border-box',
        backgroundColor: COLORS.white,
        border: `8px solid ${COLORS.ink}`,
        boxShadow: `14px 14px 0 ${COLORS.ink}`,
        padding: 24,
        transform: `rotate(${tilt}deg)`
      }}
    >
      <div style={{ position: 'relative', width, height, overflow: 'hidden', backgroundColor: PAPER, border: `4px solid ${COLORS.ink}` }}>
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
            <PhotoEffectCanvas src={src} effect={effect} clear={clear} width={width} height={height} />
          </div>
        </div>
        {/* kâğıt greni — netleştikçe kaybolur */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            backgroundImage:
              'radial-gradient(circle at 30% 20%, rgba(30,30,30,0.05) 0%, rgba(30,30,30,0) 40%), radial-gradient(circle at 75% 80%, rgba(30,30,30,0.06) 0%, rgba(30,30,30,0) 45%)',
            opacity: 1 - Math.min(1, Math.max(0, clear)) * 0.7
          }}
        />
      </div>
      {caption || effectLabel ? (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 14, color: COLORS.ink }}>
          <span style={{ ...sans, fontWeight: 800, fontSize: 20, letterSpacing: '0.22em' }}>{caption ?? ''}</span>
          <span style={{ ...sans, fontWeight: 700, fontSize: 18, letterSpacing: '0.1em', color: COLORS.inkSoft }}>{effectLabel ?? ''}</span>
        </div>
      ) : null}
    </div>
  )
}

/** Tek canvas, tam çözünürlük — hook'lar koşulsuz ve her çizimde aynı sırada */
export const PhotoEffectCanvas: React.FC<{ src: string; effect: ClueEffectId; clear: number; width: number; height: number }> = ({
  src,
  effect,
  clear,
  width,
  height
}) => {
  const url = assetUrl(src)
  const [handle] = useState(() => delayRender('bayrak görseli yükleniyor'))
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  /** Tam çözünürlüklü taban + piksel verisi (görsel başına BİR kez hesaplanır) */
  const baseRef = useRef<{ key: string; canvas: HTMLCanvasElement; pixels: PixelSource | null } | null>(null)
  /** 1×1 ortalama probu (ImageData okunamazsa yedek örnekleme) */
  const probeRef = useRef<HTMLCanvasElement | null>(null)
  // KOŞULSUZ hook: yakın kesit merkezi deterministik (aynı kare = aynı görüntü)
  const zoomSeed = useMemo(() => mulberry32(src.length * 977 + 13)(), [src])

  useEffect(() => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.src = url
    image.onload = () => {
      setImg(image)
      continueRender(handle)
    }
    image.onerror = () => continueRender(handle)
    return () => continueRender(handle)
  }, [url, handle])

  // görsel değişince taban önbelleği geçersizleşir (bozuk kare kalmaz)
  useEffect(() => {
    baseRef.current = null
  }, [url])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.filter = 'none'
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.clearRect(0, 0, width, height)
    // kâğıt zemini: hiçbir efekt kenarlarda şeffaf/soluk bırakmaz
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, width, height)
    if (!img) return

    // --- TAM ÇÖZÜNÜRLÜKLÜ TABAN (cover-fit, 1:1; küçült→büyüt zinciri YOK) ---
    const natW = img.naturalWidth || img.width
    const natH = img.naturalHeight || img.height
    const key = `${url}|${natW}x${natH}|${width}x${height}`
    if (!baseRef.current || baseRef.current.key !== key) {
      const base = document.createElement('canvas')
      base.width = width
      base.height = height
      const bctx = base.getContext('2d', { willReadFrequently: true })
      let pixels: PixelSource | null = null
      if (bctx) {
        bctx.imageSmoothingEnabled = true
        bctx.imageSmoothingQuality = 'high'
        const r = coverRect(natW, natH, width, height)
        bctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, width, height)
        try {
          const d = bctx.getImageData(0, 0, width, height)
          pixels = { data: d.data, width: d.width, height: d.height }
        } catch {
          pixels = null // canvas tainted → 1×1 prob yedeği kullanılır
        }
      }
      baseRef.current = { key, canvas: base, pixels }
    }
    const baseCanvas = baseRef.current.canvas
    const pixels = baseRef.current.pixels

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
    if (effect === 'pixel') drawPixelEffect(ctx, baseCanvas, avg, c, width, height)
    else if (effect === 'zoom') drawZoomEffect(ctx, img, natW, natH, c, zoomSeed, width, height)
    else drawHalftoneEffect(ctx, baseCanvas, avg, c, width, height)
  }, [img, url, effect, clear, zoomSeed, width, height])

  const gray = grayscaleFor(clear)
  const contrast = contrastFor(clear)
  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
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
