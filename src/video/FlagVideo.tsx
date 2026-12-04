/**
 * v1.5.0 — BAYRAK TANI.
 *
 * Bayrak başta bulanık / pikselli / yakın kesittir ve geri sayım boyunca
 * KADEMELİ NETLEŞİR; süre bitince tam bayrak + ülke adı YEŞİL etikette açılır.
 *
 * Ünlü Tanı (v1.4.2) portre efekt ALTYAPISI yeniden kullanılır: aynı saf
 * matematik (`shared/clueEffects`) — keskin bloklar, kenar hâlesi yok, tam
 * çözünürlük, piksel dışında yumuşatma yüksek. Bayrak görselleri PAKETE
 * GÖMÜLÜDÜR (assets/flags/*.png, MIT lisanslı flag-icons'tan rasterleştirilmiş,
 * LICENSE.flag-icons paketle dağıtılır): İNTERNET YOK, ücret YOK (₺0).
 *
 * Seslendirme: soru KONUŞULMAZ; süre bitince YALNIZCA ülke adı söylenir.
 * İlk parçada beğen/takip çağrısı, son parçada "Sen kaç tanesini bildin?"
 * mevcut davranışla aynıdır.
 */
import React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { labels } from '@shared/i18n'
import { FLAG_PHOTO_H, FLAG_PHOTO_W, effectLabelKey } from '@shared/clueEffects'
import { flagAssetPath } from '@shared/flags'
import type { FlagItem, FlagProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildFlagTimeline } from '@shared/timeline'
import { display, sans } from './styles'
import type { LayoutProps } from './movable'
import { SimpleFrame, type SimpleFrameContext } from './components/SimpleFrame'
import { PhotoEffectFrame } from './components/PhotoEffect'

export interface FlagVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: FlagProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

export const FlagVideo: React.FC<FlagVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const timeline = buildFlagTimeline(content, { render })
  return (
    <SimpleFrame<FlagItem>
      content={content}
      theme={theme}
      render={render}
      voice={voice}
      lang={lang}
      channel={channel}
      layout={layout}
      timeline={timeline}
      audioPrefix="fl"
      formatLabel={T.flagFormat}
      emptyHint={T.emptyFlag}
      bodyId="flag"
      // soru konuşulmaz: yalnızca kağıt efekti
      promptSfx="paper.wav"
      revealAccentSfx="shutter.wav"
      statusText={(phase) => (phase === 'reveal' || phase === 'cta' ? T.flagDone : T.flagStatus)}
      body={(ctx) => <FlagBody ctx={ctx} T={T} render={render} lang={lang} />}
    />
  )
}

const FlagBody: React.FC<{ ctx: SimpleFrameContext<FlagItem>; T: Record<string, string>; render: RenderSettings; lang?: 'tr' | 'en' }> = ({
  ctx,
  T,
  render,
  lang
}) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { entry, item, phase } = ctx
  const code = String(entry?.code ?? '')
  const effect = effectLabelKey(entry?.effect)
  const country = lang === 'en' ? String(entry?.countryEn ?? entry?.country ?? '') : String(entry?.country ?? '')
  const revealed = phase === 'reveal' || phase === 'cta'

  /**
   * Kademeli netleşme — Ünlü Tanı ile AYNI kare matematiği:
   * (frame − başlangıç) / (unblurSeconds × fps). Bayrak Tanı'da soru
   * konuşulmadığı için netleşme penceresi tüm soru fazını kapsar
   * (unblurSeconds alt sınırdır): bayrak tam süre bitiminde netleşir.
   * Önizleme Player'ı ile FFmpeg render'ı aynı frame dizisini ürettiği için
   * netleşme eğrisi ikisinde de BİREBİR aynıdır.
   */
  const unblurSeconds = Math.max(2, Math.min(10, render.unblurSeconds ?? 5))
  const windowFrames = Math.max(Math.round(unblurSeconds * fps), Math.max(1, item.revealStart - item.start))
  const unblur = Math.max(0, Math.min(1, (frame - item.start) / windowFrames))
  // reveal anında 0,9 sn'lik tam netleşme ease'i max() ile bindirilir
  const revealEase = revealed ? Math.max(0, Math.min(1, (frame - item.revealStart) / Math.max(1, Math.round(0.9 * fps)))) : 0
  const clear = Math.max(unblur, revealEase)

  const plateIn = revealed ? spring({ frame: frame - item.revealStart, fps, delay: Math.round(0.2 * fps), config: { damping: 14, mass: 0.7 } }) : 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 30 }}>
      {/* bayrak çerçevesi (paket içi PNG, tam çözünürlükte efekt) */}
      <PhotoEffectFrame
        src={flagAssetPath(code)}
        effect={effect}
        clear={clear}
        width={FLAG_PHOTO_W}
        height={FLAG_PHOTO_H}
        caption={T.flagCaption}
        effectLabel={T[effectLabelKey(effect)]}
        tilt={-1.1}
      />

      {/* ülke adı — yalnızca cevap anında, yeşil etiket */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          opacity: Math.max(0.001, plateIn),
          transform: `translateY(${interpolate(plateIn, [0, 1], [34, 0])}px) scale(${interpolate(plateIn, [0, 1], [0.9, 1])})`
        }}
      >
        <div
          style={{
            backgroundColor: COLORS.green,
            border: `6px solid ${COLORS.ink}`,
            boxShadow: `10px 10px 0 ${COLORS.greenDeep}`,
            padding: '20px 44px',
            ...display,
            fontSize: country.length > 18 ? 46 : 58,
            lineHeight: 1,
            color: COLORS.white,
            textAlign: 'center'
          }}
        >
          {country}
        </div>
      </div>

      {/* netleşme göstergesi (cevap öncesi ilerleme) */}
      {!revealed ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ ...sans, fontWeight: 800, fontSize: 20, letterSpacing: '0.2em', color: COLORS.inkSoft }}>{T.flagStatus}</span>
          <span style={{ width: 240, height: 14, backgroundColor: COLORS.white, border: `4px solid ${COLORS.ink}`, boxSizing: 'border-box' }}>
            <span style={{ display: 'block', width: `${Math.round(clear * 100)}%`, height: '100%', backgroundColor: COLORS.red }} />
          </span>
        </div>
      ) : null}
    </div>
  )
}
