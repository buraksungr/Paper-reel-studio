/**
 * v1.5.0 — YEDİ YENİ ŞABLONUN ORTAK SAHNE İSKELETİ.
 *
 * Atasözü Tamamla, Mit mi Gerçek mi, Farklı Olanı Bul,
 * Karışık Harfler, Eşleştir ve Ülkeyi Bil aynı akışı paylaşır:
 *
 *   giriş kartı (Konu & Zorluk) → ifade/soru → geri sayım →
 *   (yalnızca 1. öğede beğen/takip CTA'sı) → cevap → kapanış
 *
 * Bu iskelet mevcut 8 şablonun KANITLANMIŞ davranışlarını birebir uygular:
 *   • kâğıt dokulu krem zemin + keskin siyah çerçeveler + kırmızı vurgu
 *   • Nesne Taşıma (Movable) — başlık, gövde, rozet, alt şerit taşınabilir
 *   • süreler zaman çizelgesinden (önizleme ≡ MP4; kare matematiği ortak)
 *   • VO + SFX / Sadece SFX: konuşma klipleri yoksa ekran aynı kalır
 *   • parça bölme: köprü parçada tamamlama mührü çalmaz, DEVAMI PART i/N rozeti
 *     ve köprü cümlesi EKRANDA da görünür (Sadece SFX'te de)
 *   • kapanış sorusu yalnızca SON parçada: "Sen kaç tanesini bildin?"
 *   • tempo/geri sayım/netleşme ayarları RenderSettings'ten gelir
 *
 * React #300 kuralı: tüm hook'lar bileşenin en üstünde, koşulsuz ve her
 * çizimde aynı sırada; erken return'lar hook'lardan SONRA gelir.
 */
import React from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { channelFor, labels, partBridgeText } from '@shared/i18n'
import { partBridgeSpeechText, partFinalAsk } from '@shared/parts'
import { COLORS, SAFE_ZONE } from '@shared/theme'
import { resolveSfxFiles, sfxVolumeFor } from '@shared/sfx'
import { countdownEndOf, type ItemTimeline, type Timeline, countdownDigitFor } from '@shared/timeline'
import type { AnyProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { PaperBackground, display, sans } from '../styles'
import { wrapBalanced } from '../helpers'
import { Movable, type LayoutProps } from '../movable'
import { BrandTag, RedBadge } from './Badge'
import { CtaCard } from './CtaCard'
import { TopicCard } from './TopicCard'
import { EmptyState } from './EmptyState'
import { CountdownTicks, OutroAudio, Sfx, VoiceClip } from '../audio'

export type ItemPhase = 'prompt' | 'countdown' | 'cta' | 'reveal' | 'idle'

export interface SimpleFrameContext<T> {
  entry: T
  index: number
  item: ItemTimeline
  phase: ItemPhase
  /** kalan saniye (geri sayım fazında ≥1) */
  secondsLeft: number
  countdownSeconds: number
  fps: number
  frame: number
  /** 0..1 — cevap penceresindeki ilerleme (animasyonlar için) */
  revealProgress: number
  /** 0..1 — geri sayım penceresindeki ilerleme (harf/netleşme adımları için) */
  countdownProgress: number
  total: number
}

export interface SimpleFrameProps<T> {
  content: AnyProjectContent & { title?: string; items?: T[] }
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  lang?: 'tr' | 'en'
  channel?: string
  /** Optional, template-scoped visible CTA copy. */
  ctaTextOverride?: string
  layout?: LayoutProps
  timeline: Timeline
  /** audio anahtarı öneki (TEMPLATE_META.audioPrefix ile aynı) */
  audioPrefix: string
  /** giriş kartı + boş durum etiketi (örn. "ATASÖZÜ TAMAMLA") */
  formatLabel: string
  /** içerik boşsa gösterilen açıklama */
  emptyHint: string
  /** gövde bileşeni (öğe bazlı çizim) */
  body: (ctx: SimpleFrameContext<T>) => ReactNode
  /** alt şerit metni (faz bazlı) */
  statusText?: (phase: ItemPhase) => string
  /** gövde sarma stilinin üst konumu (tasarım px) */
  bodyTop?: number
  /** soru anında çalacak efekt (varsayılan paper.wav) */
  promptSfx?: string
  /** cevap anında çalacak efekt paketi (varsayılan reveal) */
  revealSfx?: 'reveal' | 'transition'
  /** cevap anında ek efekt dosyası (örn. gong.wav, shutter.wav) */
  revealAccentSfx?: string
  /**
   * v1.5.5: ÖĞEYE GÖRE değişen vurgu efekti — verilirse `revealAccentSfx`
   * yerine bu kullanılır. Mit mi Gerçek mi? şablonu karar mührünü (GERÇEK:
   * parlak onay / MİT: alçalan tok vuruş) buradan seçer.
   */
  revealAccentSfxFor?: (ctx: { entry: T; index: number }) => string | undefined
  /**
   * v1.5.5: vurgu efekti gecikmesi (sn). Önizleme (Sequence `from`) ile FFmpeg
   * miksi (adelay) AYNI değeri kullanır → efekt iki çıktıda da aynı karede.
   */
  revealAccentDelaySeconds?: number
  /** Answer voice offset in seconds (e.g. verdict word follows the stamp SFX). */
  answerVoiceDelaySeconds?: number
  /** gövde Movable kimliği (Nesne Taşıma) */
  bodyId?: string
}

const PAD_X = 84

/**
 * Ortak sahne iskeleti. `items` boşsa EmptyState çizilir (sahne asla çökmez).
 */
export function SimpleFrame<T>({
  content,
  theme,
  render,
  voice,
  lang,
  channel,
  ctaTextOverride,
  layout,
  timeline,
  audioPrefix,
  formatLabel,
  emptyHint,
  body,
  statusText,
  bodyTop,
  promptSfx = 'paper.wav',
  revealSfx = 'reveal',
  revealAccentSfx,
  revealAccentSfxFor,
  revealAccentDelaySeconds = 0,
  answerVoiceDelaySeconds = 0,
  bodyId = 'body'
}: SimpleFrameProps<T>): React.ReactElement {
  const T_ = labels(lang)
  const brand = (channel ?? '').trim() || channelFor(lang ?? 'tr')
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  // hook'lar KOŞULSUZ: erken return'lardan önce (React #300)
  const enter = spring({ frame, fps, config: { damping: 20, mass: 0.7 } })

  const { introFrames, items } = timeline
  const lastEnd = items[items.length - 1]?.end ?? introFrames
  const inIntro = frame < introFrames
  const inOutro = !inIntro && frame >= lastEnd
  const activeIndex = items.findIndex((it) => frame >= it.start && frame < it.end)
  const item = activeIndex >= 0 ? items[activeIndex] : undefined
  const entries = Array.isArray(content?.items) ? (content.items as T[]) : []
  const entry: T | undefined = entries[activeIndex] ?? entries[0]

  if (!entries.length || entry === undefined) {
    return (
      <EmptyState
        label={formatLabel}
        hint={emptyHint}
        waiting={T_.waitingContent}
        background={theme.background}
        fontColor={theme.fontColor}
      />
    )
  }

  const phase: ItemPhase = !item || inIntro || inOutro
    ? 'idle'
    : frame < item.countdownStart ? 'prompt' : item.ctaStart !== undefined && frame >= item.ctaStart && frame < (item.ctaEnd ?? item.end) ? 'cta' : frame < item.revealStart ? 'countdown' : 'reveal'

  const countdownSeconds = Math.max(1, Math.round(render.countdownSeconds))
  const secondsLeft = phase === 'countdown' && item ? countdownDigitFor(item, frame, render.countdownSeconds) : 0
  const countdownWindow = item ? Math.max(1, countdownEndOf(item) - item.countdownStart) : 1
  const countdownProgress = item ? Math.max(0, Math.min(1, (frame - item.countdownStart) / countdownWindow)) : 0
  const revealWindow = item ? Math.max(1, item.end - item.revealStart) : 1
  const revealProgress = item ? Math.max(0, Math.min(1, (frame - item.revealStart) / revealWindow)) : 0

  if (inIntro) {
    return (
      <PaperBackground background={theme.background} fontColor={theme.fontColor}>
        <TopicCard
          lang={lang}
          channel={brand}
          title={content.title || formatLabel}
          formatLabel={formatLabel}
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
        {/* v1.4.0: köprü parçada tamamlama mührü çalmaz (partNext) */}
        <OutroAudio timeline={timeline} audio={content?.audio?.['outro']} voice={voice} finish={content.partNext !== true} />
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 34, padding: 90, boxSizing: 'border-box' }}>
          <BrandTag name={brand} />
          <RedBadge
            label={content.partNext ? T_.partBridgeTop : T_.outroBadgeTop}
            sublabel={content.partNext ? partBridgeText(content.partIndex ?? 1, content.partCount ?? 2, lang) : T_.outroBadgeBottom}
            size={320}
            rotate={-9}
          />
          {/* v1.4.1: parça geçiş/kapanış konuşması EKRANDA da görünür (Sadece SFX'te de) */}
          <div style={{ ...sans, fontWeight: 800, fontSize: 44, textAlign: 'center', lineHeight: 1.25, color: COLORS.ink, padding: '0 60px' }}>
            {content.partNext ? partBridgeSpeechText(content.partIndex ?? 1, content.partCount ?? 2, lang) : partFinalAsk(lang)}
          </div>
          <div style={{ ...display, fontSize: 86, textAlign: 'center', lineHeight: 1 }}>
            {wrapBalanced(content.title || formatLabel, 15).map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
        </AbsoluteFill>
      </PaperBackground>
    )
  }

  if (!item) return <PaperBackground background={theme.background} />

  const prefix = audioPrefix
  const n = activeIndex + 1
  // v1.5.5: vurgu efekti öğeye göre değişebilir (karar mührü) + gecikmeli çalar
  const accentFile = revealAccentSfxFor ? revealAccentSfxFor({ entry, index: activeIndex }) : revealAccentSfx
  const accentDelayFrames = Math.max(0, Math.round((revealAccentDelaySeconds ?? 0) * fps))
  const bodyStyle: CSSProperties = {
    position: 'absolute',
    left: PAD_X,
    right: PAD_X,
    top: SAFE_ZONE.top + (bodyTop ?? 84)
  }

  return (
    <PaperBackground background={theme.background} fontColor={theme.fontColor}>
      <AbsoluteFill>
        <Movable
          id="title"
          layout={layout}
          style={{
            position: 'absolute',
            left: PAD_X,
            right: 260,
            top: SAFE_ZONE.top - 46,
            borderBottom: `6px solid ${COLORS.ink}`,
            paddingBottom: 14,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end'
          }}
        >
          <div style={{ ...display, fontSize: 54, lineHeight: 0.9 }}>{content.title || formatLabel}</div>
          <div style={{ ...sans, fontWeight: 800, fontSize: 21, letterSpacing: '0.16em', paddingBottom: 6 }}>
            {n} / {entries.length}
          </div>
        </Movable>

        <Movable id={bodyId} layout={layout} style={{ ...bodyStyle, opacity: Math.max(0.001, enter) }}>
          {body({ entry, index: activeIndex, item, phase, secondsLeft, countdownSeconds, fps, frame, revealProgress, countdownProgress, total: entries.length })}
        </Movable>

        {statusText ? (
          <Movable
            id="status"
            layout={layout}
            style={{
              position: 'absolute',
              left: PAD_X,
              right: PAD_X,
              bottom: SAFE_ZONE.bottom + 36,
              borderTop: `4px solid ${COLORS.ink}`,
              paddingTop: 12,
              display: 'flex',
              justifyContent: 'flex-start',
              alignItems: 'center',
              gap: 26
            }}
          >
            <div style={{ ...sans, fontWeight: 800, fontSize: 24, letterSpacing: '0.16em' }}>{statusText(phase)}</div>
            <div style={{ ...sans, fontWeight: 800, fontSize: 22, letterSpacing: '0.12em', opacity: 0.65 }}>
              {n} / {entries.length}
            </div>
          </Movable>
        ) : null}

        <Movable id="badge" layout={layout} style={{ position: 'absolute', right: 44, top: 176 }}>
          <RedBadge
            value={phase === 'countdown' ? String(secondsLeft) : phase === 'cta' ? T_.ctaBadge : phase === 'reveal' ? '✓' : '…'}
            iconOnly={phase === 'cta'}
            label={phase === 'cta' ? T_.ctaChip : phase === 'reveal' ? T_.badgeDone : T_.badgeTime}
            size={190}
            rotate={-8}
            pop={phase === 'countdown' ? 1 - ((item.revealStart - frame) % fps) / fps : 0}
          />
        </Movable>

        {/* CTA ara ekranı — yalnızca 1. öğede, cevap açıklanmadan hemen önce;
            süre CTA ses klibine birebir senkron (ctaStart → ctaEnd) */}
        {phase === 'cta' && item?.ctaStart !== undefined && item?.ctaEnd !== undefined ? (
          <CtaCard lang={lang} channel={brand} startFrame={item.ctaStart} endFrame={item.ctaEnd} voice={voice} textOverride={content.ctaMessage ?? ctaTextOverride} />
        ) : null}
      </AbsoluteFill>

      {/* ifade/soru sesi — klip yoksa (Sadece SFX) sessizdir, ekran aynı kalır */}
      <Sequence from={item.start} layout="none" durationInFrames={Math.max(2, item.countdownStart - item.start)}>
        <VoiceClip audio={content.audio?.[`${prefix}${n}-question`]} volume={voice.enabled ? voice.volume : 0} />
        {voice.sfxEnabled && promptSfx ? (
          <Sequence from={0} layout="none" durationInFrames={Math.max(2, Math.round(fps * 0.6))}>
            <Sfx file={promptSfx} volume={voice.sfxVolume * 0.6} />
          </Sequence>
        ) : null}
      </Sequence>

      {item.ctaStart !== undefined && item.ctaEnd !== undefined ? (
        <Sequence from={item.ctaStart} layout="none" durationInFrames={Math.max(2, item.ctaEnd - item.ctaStart)}>
          <VoiceClip audio={content.audio?.[`${prefix}1-cta`]} volume={voice.enabled ? voice.volume : 0} />
        </Sequence>
      ) : null}

      <Sequence from={item.revealStart + Math.round(answerVoiceDelaySeconds * fps)} layout="none" durationInFrames={Math.max(2, item.end - item.revealStart - Math.round(answerVoiceDelaySeconds * fps))}>
        <VoiceClip audio={content.audio?.[`${prefix}${n}-answer`]} volume={voice.enabled ? voice.volume : 0} />
      </Sequence>

      {/* v1.5.5: cevap/damga anı VURGU efekti artık KENDİ Sequence penceresinde
          çalar: eski 2 karelik koşullu mount sesi ~66 ms'de kesiyordu. Gecikme
          (sn) exportAudio'daki adelay ile birebir aynıdır → önizleme = MP4. */}
      {voice.sfxEnabled && accentFile ? (
        <Sequence
          from={Math.max(0, item.revealStart + accentDelayFrames)}
          layout="none"
          durationInFrames={Math.max(2, Math.round(fps * 1.6))}
        >
          <Sfx file={accentFile} volume={voice.sfxVolume} />
        </Sequence>
      ) : null}

      {voice.sfxEnabled && frame >= item.revealStart && frame < item.revealStart + 2
        ? resolveSfxFiles(revealSfx, voice.sfxChoices).map((sf) => (
            <Sfx key={sf} file={sf} volume={voice.sfxVolume * sfxVolumeFor(sf)} />
          ))
        : null}

      <CountdownTicks start={item.countdownStart} seconds={countdownSeconds} fps={fps} voice={voice} />
      {/* interpolate yalnızca gövde animasyonlarında kullanılır (tree-shake uyarısı olmasın) */}
      {false ? <span style={{ opacity: interpolate(enter, [0, 1], [0, 1]) }} /> : null}
    </PaperBackground>
  )
}
