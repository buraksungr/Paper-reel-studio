/**
 * v1.5.4 — ÜLKEYİ BİL (eski ad: Bayrak Tanı).
 *
 * AKIŞ: bayrak başta GİZLİDİR ("?" çerçevesi) → ekrana sırayla İPUÇLARI
 * damgalanır (kıta → bölge → nüfus → yüzölçümü → komşu sayısı → bayrak
 * renkleri → para birimi → dil → başkent → telefon kodu → TLD) → geri sayım →
 * (1. öğede beğen/takip çağrısı) → KESKİN bayrak silme animasyonuyla açılır +
 * ülke adı YEŞİL etikette + veri yılı dipnotu.
 *
 * v1.5.0'daki bulanıklaştırma / pikselleştirme / yakın kesit efektleri bu
 * şablonda KALDIRILDI (Ünlü Tanı efektleri `shared/clueEffects` içinde
 * DEĞİŞMEDEN duruyor ve ClueVideo'da çalışmaya devam ediyor).
 *
 * VERİ: tüm olgular pakete gömülü `shared/countryFactsData.ts` tablosundan
 * (GeoNames CC BY 4.0 + Dünya Bankası WDI 2025 + flag-icons MIT bayrak
 * renkleri) üretilir — `shared/countryClues` motoru ipuçlarını GENELDEN ÖZELE
 * dizer ve CEVAP SIZINTISINI denetler: ülke adını/kökünü içeren ipucu
 * (örn. "Meksika Şehri", "Kuveyt Dinarı", "Hint Rupisi") o ülke için ASLA
 * üretilmez. İNTERNET YOK, API YOK, ₺0.
 *
 * Seslendirme: varsayılan olarak ipuçları KONUŞULMAZ (yalnızca damga SFX'i);
 * "İpuçlarını da seslendir" açıkken `fl{n}-question` klibi tüm ipuçlarını
 * sırayla okur ve soru fazı bu klibin gerçek süresine oturur. Cevap anında
 * ülke adı söylenir. Önizleme Player'ı ile FFmpeg render aynı kare matematiğini
 * kullanır (`countryClueStamps`).
 */
import React from 'react'
import { Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { labels } from '@shared/i18n'
import { flagAssetPath } from '@shared/flags'
import { FLAG_CTA_TEXT_TR } from '@shared/flagSpeech'
import { FACTS_POPULATION_YEAR } from '@shared/countryFacts'
import { clampCountryClues, countryClueStamps, countryCluesFor } from '@shared/countryClues'
import type { FlagItem, FlagProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildFlagTimeline, countdownEndOf } from '@shared/timeline'
import { assetUrl, display, sans } from './styles'
import type { LayoutProps } from './movable'
import { SimpleFrame, type SimpleFrameContext } from './components/SimpleFrame'
import { Sfx } from './audio'

/**
 * Gizli bayrak / açık bayrak çerçevesi (4:3 — resmî bayrak oranı, kırpma yok).
 * Ölçüler GÜVENLİ ALANA sığacak şekilde seçildi: gövde SAFE_ZONE.top+84'te
 * başlar, alt şerit SAFE_ZONE.bottom+36'dadır → 6 ipucu + çerçeve + soru
 * satırı bile alt şeride taşmaz (368 + 48 + 465 + 6×68 ≈ 1289 px < 1364 px).
 */
const MEDIA_W = 620
const MEDIA_H = 465
/** Bir ipucu satırının ayırdığı dikey alan (damga animasyonu payıyla) */
const CLUE_ROW_H = 68
/** Cevap anındaki silme (wipe) süresi */
const WIPE_SECONDS = 0.55
/** İpucu damgasında çalan efekt */
const CLUE_SFX = 'pencil.wav'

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
      ctaTextOverride={FLAG_CTA_TEXT_TR}
      layout={layout}
      timeline={timeline}
      audioPrefix="fl"
      formatLabel={T.flagFormat}
      emptyHint={T.emptyFlag}
      bodyId="flag"
      promptSfx="paper.wav"
      revealAccentSfx="shutter.wav"
      statusText={(phase) => (phase === 'reveal' || phase === 'cta' ? T.flagDone : T.flagStatus)}
      body={(ctx) => <FlagBody ctx={ctx} T={T} content={content} render={render} voice={voice} lang={lang} />}
    />
  )
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

interface FlagBodyProps {
  ctx: SimpleFrameContext<FlagItem>
  T: Record<string, string>
  content: FlagProjectContent
  render: RenderSettings
  voice: VoiceSettings
  lang?: 'tr' | 'en'
}

const FlagBody: React.FC<FlagBodyProps> = ({ ctx, T, content, render, voice, lang }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { entry, index, item, phase } = ctx
  const en = lang === 'en'
  const code = String(entry?.code ?? '').toLocaleLowerCase('en-US')
  const country = en ? String(entry?.countryEn ?? entry?.country ?? '') : String(entry?.country ?? '')
  /**
   * Cevap anı YALNIZCA 'reveal' fazıdır: beğen/takip kartı (cta) sırasında
   * ipuçları EKRANDA KALIR (kart yarı saydam karartmayla açılır); bayrak
   * kart kapandıktan sonra silinerek belirir.
   */
  const revealed = phase === 'reveal'

  /**
   * İPUÇLARI — paketteki olgu tablosundan, zorluğa göre GENELDEN ÖZELE.
   * Ülke adını/kökünü sızdıran türler motor tarafından atlanır.
   */
  const difficulty = String((content as { introDifficulty?: string })?.introDifficulty ?? 'medium')
  const clues = countryCluesFor(entry, difficulty, en ? 'en' : 'tr', clampCountryClues(render.countryClues))
  const n = index + 1
  // ipuçları seslendiriliyorsa damgalar soru fazına, değilse tüm düşünme
  // süresine (soru + geri sayım) eşit aralıklı oturur
  const voiced = Boolean(content?.audio?.[`fl${n}-question`])
  const stamps = countryClueStamps(item, countdownEndOf(item), clues.length, fps, voiced)

  const wipeStart = item.revealStart
  const wipeLinear = revealed ? clamp01((frame - wipeStart) / Math.max(1, Math.round(WIPE_SECONDS * fps))) : 0
  // A mild smoothstep makes the reveal feel less mechanical without shifting its frame window.
  const wipe = wipeLinear * wipeLinear * (3 - 2 * wipeLinear)
  const plateIn = revealed
    ? spring({ frame: frame - wipeStart, fps, delay: Math.round(0.22 * fps), config: { damping: 14, mass: 0.7 } })
    : 0
  const clueFade = revealed ? clamp01(1 - (frame - wipeStart) / Math.max(1, Math.round(0.25 * fps))) : 1
  const listHeight = Math.max(150, clues.length * CLUE_ROW_H)
  const factsNote = String(T.flagFactsNote ?? '').replace('{yıl}', String(FACTS_POPULATION_YEAR))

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
            opacity: Math.max(0.001, 1 - wipe),
            borderBottom: `5px solid ${COLORS.red}`,
            paddingBottom: 8
          }}
        >
          {T.flagAsk}
        </div>
      </div>

      {/* gizli "?" çerçevesi → keskin bayrak (silme animasyonu) */}
      <div
        style={{
          position: 'relative',
          width: MEDIA_W,
          height: MEDIA_H,
          backgroundColor: COLORS.white,
          border: `6px solid ${COLORS.ink}`,
          boxShadow: `12px 12px 0 rgba(30,30,30,0.16)`,
          boxSizing: 'border-box',
          overflow: 'hidden',
          transform: `rotate(-1.1deg) scale(${interpolate(wipe, [0, 1], [1, 1.02])})`
        }}
      >
        {/* 1) cevap öncesi: boş "?" bayrak çerçevesi */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            opacity: Math.max(0.001, 1 - wipe),
            background: `repeating-linear-gradient(135deg, ${COLORS.paper} 0 18px, ${COLORS.white} 18px 36px)`
          }}
        >
          <div style={{ ...display, fontSize: 215, lineHeight: 0.85, color: COLORS.red }}>?</div>
          <div style={{ ...sans, fontWeight: 800, fontSize: 21, letterSpacing: '0.22em', color: COLORS.inkSoft }}>
            {T.flagCaption}
          </div>
        </div>

        {/* 2) cevap anı: KESKİN bayrak (soldan sağa silme ile açılır) */}
        <img
          src={assetUrl(flagAssetPath(code))}
          alt={code}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            objectPosition: 'center',
            backgroundColor: COLORS.white,
            clipPath: `inset(0 ${(1 - wipe) * 100}% 0 0)`,
            opacity: wipe > 0 ? 1 : 0.001
          }}
        />
      </div>

      {/* ipuçları (cevap öncesi) → ülke adı + veri yılı (cevap anı) */}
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
            const pop = spring({ frame: frame - at, fps, config: { damping: 20, mass: 0.65 } })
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
                  transform: `translateX(${interpolate(on ? pop : 0, [0, 1], [-34, 0])}px) translateY(${interpolate(on ? pop : 0, [0, 1], [3, 0])}px)`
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
