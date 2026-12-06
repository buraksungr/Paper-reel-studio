/**
 * v1.6.0 — HARİTA TANI.
 *
 * Ülkenin SİLUETİ baştan görünür (bulanıklaştırma / pikselleştirme / yakın
 * kesit YOKTUR); altındaki ipuçları Ülkeyi Bil ile AYNI motifle sırayla
 * damgalanır (kıta → bölge → nüfus → yüzölçümü → komşu → renkler → para →
 * dil → başkent → telefon kodu → TLD), süre bitince ülke adı YEŞİL etikette
 * açılır ve siluet yeşile döner.
 *
 * VERİ (hepsi pakete gömülü, İNTERNET YOK, API YOK, ₺0):
 *   • siluetler: `shared/mapShapesData` — world-atlas (ISC) + Natural Earth
 *     4.1.0 (KAMU MALI) verisinden `scripts/map-silhouettes/build.mjs` ile
 *     üretilmiştir. Atıf: assets/data/MAP-SILHOUETTES-LICENSE.txt
 *   • ipuçları: `shared/countryClues` ( Ülkeyi Bil ile aynı motor, aynı
 *     CEVAP SIZINTISI denetimi — ülke adını/kökünü içeren ipucu üretilmez)
 *   • ülke kataloğu: `shared/flags` (178 ülke, zorluk kademeleri tier 1-4)
 *
 * Küçük ada ve ince ülkeler için çerçeve OTOMATİK YAKINLAŞIR: her siluet
 * kendi sınırlarına göre 0..1000 karesine oturtulmuştur ve en-boy oranı
 * korunarak çizim alanına ortalanır (`mapShapeSvgPath`).
 *
 * Önizleme ile MP4 aynı kare matematiğini kullanır (`buildMapTimeline` =
 * `buildCountryGuessTimeline`, ipucu damgaları `countryClueStamps`).
 */
import React from 'react'
import { Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { labels } from '@shared/i18n'
import { FACTS_POPULATION_YEAR } from '@shared/countryFacts'
import { clampCountryClues, countryClueStamps, countryCluesFor } from '@shared/countryClues'
import { mapShapeSvgPath } from '@shared/mapShapes'
import type { MapItem, MapProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildMapTimeline, countdownEndOf } from '@shared/timeline'
import { display, sans } from './styles'
import type { LayoutProps } from './movable'
import { SimpleFrame, type SimpleFrameContext } from './components/SimpleFrame'
import { Sfx } from './audio'

/**
 * Siluet çerçevesi: Ülkeyi Bil'in bayrak çerçevesiyle AYNI ölçüler (620×465),
 * böylece ipucu satırlarıyla birlikte güvenli alana sığar
 * (368 + 48 + 465 + 6×68 ≈ 1289 px < 1364 px).
 */
const MEDIA_W = 620
const MEDIA_H = 465
/** Bir ipucu satırının ayırdığı dikey alan */
const CLUE_ROW_H = 68
/** Siluetin çerçeve içindeki iç boşluğu */
const SHAPE_PAD = 34
/** Cevap anında siluetin yeşile dönme süresi */
const TINT_SECONDS = 0.5
/** İpucu damgasında çalan efekt (Ülkeyi Bil ile aynı) */
const CLUE_SFX = 'pencil.wav'

export interface MapVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: MapProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

export const MapVideo: React.FC<MapVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const timeline = buildMapTimeline(content, { render })
  return (
    <SimpleFrame<MapItem>
      content={content}
      theme={theme}
      render={render}
      voice={voice}
      lang={lang}
      channel={channel}
      layout={layout}
      timeline={timeline}
      audioPrefix="mp"
      formatLabel={T.mapFormat}
      emptyHint={T.emptyMap}
      bodyId="map"
      promptSfx="paper.wav"
      revealAccentSfx="shutter.wav"
      statusText={(phase) => (phase === 'reveal' || phase === 'cta' ? T.mapDone : T.mapStatus)}
      body={(ctx) => <MapBody ctx={ctx} T={T} content={content} render={render} voice={voice} lang={lang} />}
    />
  )
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

interface MapBodyProps {
  ctx: SimpleFrameContext<MapItem>
  T: Record<string, string>
  content: MapProjectContent
  render: RenderSettings
  voice: VoiceSettings
  lang?: 'tr' | 'en'
}

const MapBody: React.FC<MapBodyProps> = ({ ctx, T, content, render, voice, lang }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { entry, index, item, phase } = ctx
  const en = lang === 'en'
  const code = String(entry?.code ?? '').toLocaleLowerCase('en-US')
  const country = en ? String(entry?.countryEn ?? entry?.country ?? '') : String(entry?.country ?? '')
  const revealed = phase === 'reveal'

  /**
   * Siluet yolu: koda göre sabittir (kare başına yeniden hesaplanmaz).
   * Her ülke kendi sınırlarına göre normalize edildiği için küçük ada
   * ülkeleri de çerçeveyi doldurur → OTOMATİK YAKINLAŞMA.
   */
  const shapePath = React.useMemo(() => mapShapeSvgPath(code, MEDIA_W - SHAPE_PAD * 2, MEDIA_H - SHAPE_PAD * 2), [code])

  /** İPUÇLARI — Ülkeyi Bil ile aynı motor: genelden özele, sızıntısız. */
  const difficulty = String((content as { introDifficulty?: string })?.introDifficulty ?? 'medium')
  const clues = countryCluesFor(entry, difficulty, en ? 'en' : 'tr', clampCountryClues(render.countryClues))
  const n = index + 1
  const voiced = Boolean(content?.audio?.[`mp${n}-question`])
  const stamps = countryClueStamps(item, countdownEndOf(item), clues.length, fps, voiced)

  const tint = revealed ? clamp01((frame - item.revealStart) / Math.max(1, Math.round(TINT_SECONDS * fps))) : 0
  const plateIn = revealed
    ? spring({ frame: frame - item.revealStart, fps, delay: Math.round(0.22 * fps), config: { damping: 14, mass: 0.7 } })
    : 0
  const gridIn = spring({ frame: frame - item.start, fps, config: { damping: 18, mass: 0.85 } })
  const clueFade = revealed ? clamp01(1 - (frame - item.revealStart) / Math.max(1, Math.round(0.25 * fps))) : 1
  const listHeight = Math.max(150, clues.length * CLUE_ROW_H)
  const factsNote = String(T.mapFactsNote ?? '').replace('{yıl}', String(FACTS_POPULATION_YEAR))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
      {/* soru satırı — cevap anında yerini yeşil etikete bırakır (yükseklik sabit) */}
      <div style={{ height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{
            ...display,
            fontSize: 38,
            lineHeight: 1,
            color: COLORS.ink,
            opacity: Math.max(0.001, 1 - tint),
            borderBottom: `5px solid ${COLORS.red}`,
            paddingBottom: 8
          }}
        >
          {T.mapAsk}
        </div>
      </div>

      {/* siluet çerçevesi — BAŞTAN GÖRÜNÜR, cevap anında yeşile döner */}
      <div
        style={{
          position: 'relative',
          width: MEDIA_W,
          height: MEDIA_H,
          backgroundColor: COLORS.white,
          border: `6px solid ${COLORS.ink}`,
          boxShadow: revealed ? `12px 12px 0 ${COLORS.greenDeep}` : `12px 12px 0 rgba(30,30,30,0.16)`,
          boxSizing: 'border-box',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: Math.max(0.001, gridIn),
          transform: `rotate(-0.8deg) scale(${interpolate(gridIn, [0, 1], [0.96, 1])})`
        }}
      >
        {/* gazete baskısı dokusu: ince nokta deseni (siluetin okunurluğunu bozmaz) */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `repeating-linear-gradient(135deg, ${COLORS.paper} 0 16px, ${COLORS.white} 16px 32px)`,
            opacity: 0.75
          }}
        />
        <svg
          width={MEDIA_W - SHAPE_PAD * 2}
          height={MEDIA_H - SHAPE_PAD * 2}
          viewBox={`0 0 ${MEDIA_W - SHAPE_PAD * 2} ${MEDIA_H - SHAPE_PAD * 2}`}
          style={{ position: 'relative', transform: `scale(${revealed ? interpolate(tint, [0, 1], [1, 1.03]) : 1})` }}
        >
          <path
            d={shapePath}
            fill={revealed ? COLORS.green : COLORS.ink}
            stroke={revealed ? COLORS.greenDeep : COLORS.ink}
            strokeWidth={2.5}
            strokeLinejoin="round"
            fillRule="evenodd"
          />
        </svg>
        {/* çerçeve alt etiketi: siluet künyesi (cevap sızdırmaz) */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            padding: '8px 0',
            textAlign: 'center',
            backgroundColor: revealed ? COLORS.green : COLORS.ink,
            ...sans,
            fontWeight: 800,
            fontSize: 19,
            letterSpacing: '0.22em',
            color: COLORS.white
          }}
        >
          {revealed ? country.toLocaleUpperCase(en ? 'en-US' : 'tr-TR') : T.mapCaption}
        </div>
      </div>

      {/* ipuçları (cevap öncesi) → ülke adı + veri künyesi (cevap anı) */}
      <div
        style={{
          minHeight: listHeight,
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: 10
        }}
      >
        {revealed ? (
          <>
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                opacity: Math.max(0.001, plateIn),
                transform: `translateY(${interpolate(plateIn, [0, 1], [30, 0])}px) scale(${interpolate(plateIn, [0, 1], [0.92, 1])})`
              }}
            >
              <div
                style={{
                  backgroundColor: COLORS.green,
                  border: `6px solid ${COLORS.ink}`,
                  boxShadow: `10px 10px 0 ${COLORS.greenDeep}`,
                  padding: '18px 42px',
                  ...display,
                  fontSize: country.length > 18 ? 42 : 54,
                  lineHeight: 1,
                  color: COLORS.white,
                  textAlign: 'center'
                }}
              >
                {country}
              </div>
            </div>
            <div
              style={{
                ...sans,
                fontWeight: 700,
                fontSize: 19,
                letterSpacing: '0.06em',
                color: COLORS.inkSoft,
                textAlign: 'center',
                opacity: Math.max(0.001, plateIn)
              }}
            >
              {factsNote}
            </div>
          </>
        ) : (
          clues.map((clue, i) => {
            const at = stamps[i] ?? item.start
            const pop = spring({ frame: frame - at, fps, config: { damping: 17, mass: 0.6 } })
            const on = frame >= at
            return (
              <div
                key={`${clue.type}-${i}`}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  backgroundColor: COLORS.white,
                  border: `4px solid ${COLORS.ink}`,
                  boxShadow: `6px 6px 0 rgba(30,30,30,0.14)`,
                  padding: '8px 14px',
                  boxSizing: 'border-box',
                  opacity: Math.max(0.001, (on ? pop : 0) * clueFade),
                  transform: `translateX(${interpolate(on ? pop : 0, [0, 1], [-46, 0])}px)`
                }}
              >
                <span
                  style={{
                    ...display,
                    flex: '0 0 auto',
                    width: 36,
                    height: 36,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: COLORS.red,
                    color: COLORS.badgeText,
                    border: `3px solid ${COLORS.ink}`,
                    fontSize: 20,
                    lineHeight: 1
                  }}
                >
                  {i + 1}
                </span>
                <span style={{ ...sans, fontWeight: 800, fontSize: 25, lineHeight: 1.15, color: COLORS.ink }}>{clue.text}</span>
              </div>
            )
          })
        )}
      </div>

      {/* ipucu damga efektleri — her ipucu kendi anında çalar (SFX açıksa) */}
      {voice.sfxEnabled && !revealed
        ? stamps.map((at, i) => (
            <Sequence key={`sfx-${i}`} from={Math.max(0, at)} layout="none" durationInFrames={Math.max(2, Math.round(0.5 * fps))}>
              <Sfx file={CLUE_SFX} volume={voice.sfxVolume * 0.5} />
            </Sequence>
          ))
        : null}
    </div>
  )
}
