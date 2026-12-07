/**
 * v1.5.0 — MİT Mİ, GERÇEK Mİ?
 *
 * Kısa iddia ekranda → geri sayım → süre bitince büyük DAMGA:
 * "GERÇEK" (yeşil) veya "MİT" (kırmızı), damga animasyonu + gong efekti →
 * ardından EN FAZLA BİR CÜMLELİK açıklama kartı açılır.
 *
 * v1.5.5: damga OTURDUĞUNDA karara özel mühür sesi çalar — GERÇEK için parlak
 * onay zili (myth-true.wav), MİT için alçalan tok vuruş (myth-false.wav).
 *
 * Seslendirme: yalnızca iddia okunur; süre bitince SADECE "Gerçek" ya da
 * "Mit" söylenir. AÇIKLAMA SESLENDİRİLMEZ (yalnızca ekranda). Sadece SFX
 * modunda konuşma yoktur; ekran metni ve zamanlama birebir aynıdır.
 */
import React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { labels } from '@shared/i18n'
import type { MythItem, MythProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildMythTimeline } from '@shared/timeline'
import { MYTH_VERDICT_DELAY_SECONDS, mythVerdictSfx } from '@shared/sfx'
import { display, sans } from './styles'
import { wrapBalanced } from './helpers'
import type { LayoutProps } from './movable'
import { SimpleFrame, type SimpleFrameContext } from './components/SimpleFrame'

export interface MythVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: MythProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

export const MythVideo: React.FC<MythVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const timeline = buildMythTimeline(content, { render })
  return (
    <SimpleFrame<MythItem>
      content={content}
      theme={theme}
      render={render}
      voice={voice}
      lang={lang}
      channel={channel}
      layout={layout}
      timeline={timeline}
      audioPrefix="my"
      formatLabel={T.mythFormat}
      emptyHint={T.emptyMyth}
      bodyId="myth"
      promptSfx="paper.wav"
      // v1.5.5: damga anı KARAR MÜHRÜ — GERÇEK ise parlak onay zili, MİT ise
      // alçalan tok vuruş (gong zaten reveal paketinden gelir). Mührün OTURMA
      // anıyla eşleşmesi için 0.15 sn gecikme; exportAudio aynı dosyayı aynı
      // gecikmeyle mikse koyar → önizleme ile MP4 aynı karede duyar.
      revealAccentSfxFor={({ entry: e }) => mythVerdictSfx(e?.verdict)}
      revealAccentDelaySeconds={MYTH_VERDICT_DELAY_SECONDS}
      answerVoiceDelaySeconds={MYTH_VERDICT_DELAY_SECONDS * 2}
      statusText={(phase) => (phase === 'reveal' || phase === 'cta' ? T.mythDone : T.mythStatus)}
      body={(ctx) => <MythBody ctx={ctx} T={T} lang={lang} />}
    />
  )
}

const MythBody: React.FC<{ ctx: SimpleFrameContext<MythItem>; T: Record<string, string>; lang?: 'tr' | 'en' }> = ({ ctx, T, lang }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { entry, item, phase } = ctx
  const claim = String(entry?.claim ?? '')
  const verdict = entry?.verdict === 'myth' ? 'myth' : 'true'
  const note = String(entry?.note ?? '')
  const revealed = phase === 'reveal' || phase === 'cta'

  const cardIn = spring({ frame: frame - item.start, fps, config: { damping: 18, mass: 0.8 } })
  // DAMGA: büyükten küçüğe iner, hafif döner, oturduğunda titrer (baskı hissi)
  const stamp = revealed ? spring({ frame: frame - item.revealStart, fps, config: { damping: 11, mass: 0.9, stiffness: 170 } }) : 0
  const noteIn = revealed ? spring({ frame: frame - item.revealStart, fps, delay: Math.round(0.45 * fps), config: { damping: 16, mass: 0.8 } }) : 0

  const isTrue = verdict === 'true'
  const stampText = isTrue ? T.mythTrue : T.mythFalse
  const stampColor = isTrue ? COLORS.green : COLORS.red
  const stampDeep = isTrue ? COLORS.greenDeep : '#B3261E'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      {/* iddia kartı */}
      <div
        style={{
          backgroundColor: COLORS.white,
          border: `7px solid ${COLORS.ink}`,
          boxShadow: `12px 12px 0 ${COLORS.ink}`,
          padding: '34px 30px',
          opacity: Math.max(0.001, cardIn),
          transform: `translateY(${interpolate(cardIn, [0, 1], [26, 0])}px)`
        }}
      >
        <div style={{ ...sans, fontWeight: 800, fontSize: 21, letterSpacing: '0.22em', color: COLORS.inkSoft, marginBottom: 14 }}>
          {T.mythStatus}
        </div>
        <div style={{ ...display, fontSize: claim.length > 62 ? 44 : 54, lineHeight: 1.18, textAlign: 'center' }}>
          {wrapBalanced(claim, 24).map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      </div>

      {/* damga */}
      <div style={{ display: 'flex', justifyContent: 'center', minHeight: 210, alignItems: 'center' }}>
        <div
          style={{
            backgroundColor: stampColor,
            border: `8px solid ${COLORS.ink}`,
            boxShadow: `12px 12px 0 ${stampDeep}`,
            padding: '26px 54px',
            transform: `rotate(${interpolate(stamp, [0, 1], [-16, -6])}deg) scale(${interpolate(stamp, [0, 1], [2.5, 1])})`,
            opacity: Math.max(0.001, stamp)
          }}
        >
          <span style={{ ...display, fontSize: 92, lineHeight: 1, color: COLORS.white, letterSpacing: '0.04em' }}>{stampText}</span>
        </div>
      </div>

      {/* açıklama — SESLENDİRİLMEZ, yalnızca ekranda (en fazla bir cümle) */}
      <div
        style={{
          backgroundColor: COLORS.paper,
          border: `5px solid ${COLORS.ink}`,
          padding: '24px 26px',
          opacity: Math.max(0.001, noteIn),
          transform: `translateY(${interpolate(noteIn, [0, 1], [22, 0])}px)`
        }}
      >
        <div style={{ ...sans, fontWeight: 800, fontSize: 19, letterSpacing: '0.2em', color: COLORS.inkSoft, marginBottom: 10 }}>
          {T.mythExplain}
        </div>
        <div style={{ ...sans, fontWeight: 700, fontSize: 32, lineHeight: 1.32, color: COLORS.ink }}>
          {wrapBalanced(note, 34).map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      </div>
      {/* dil yalnızca etiket seçiminde kullanılır (TR/EN) */}
      {lang === 'en' ? null : null}
    </div>
  )
}
