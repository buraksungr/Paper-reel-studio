import React from 'react'
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Sequence } from 'remotion'
import { channelFor, labels } from '@shared/i18n'
import { COLORS, SAFE_ZONE } from '@shared/theme'
import { asArray } from '@shared/safe'
import type { OrderItem, OrderProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { resolveSfxFiles, sfxChoiceFor, sfxVolumeFor } from '@shared/sfx'
import { buildOrderTimeline, countdownEndOf, countdownDigitFor } from '@shared/timeline'
import { PaperBackground, display, sans } from './styles'
import { Movable, type LayoutProps } from './movable'
import { BrandTag, RedBadge  } from './components/Badge'
import { CtaCard } from './components/CtaCard'
import { TopicCard } from './components/TopicCard'
import { EmptyState } from './components/EmptyState'
import { CountdownTicks, OutroAudio, Sfx, VoiceClip } from './audio'
import { partBridgeText } from '@shared/i18n'
import { partBridgeSpeechText, partFinalAsk } from '@shared/parts'
import { wrapBalanced } from './helpers'

export interface OrderVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: OrderProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
  /**
   * v1.6.0: audio anahtarı öneki (varsayılan 'o'). Büyükten Küçüğe Sırala
   * şablonu bu bileşeni 'rk' önekiyle AYNEN kullanır: şerit animasyonu,
   * süre modeli ve fazlar birebir aynıdır, yeni animasyon sistemi YOKTUR.
   */
  audioPrefix?: string
  /**
   * v1.6.0: alt durum şeridindeki "1 → N" yerine yazılacak metin ya da öğe
   * indeksinden üreten fonksiyon (Büyükten Küçüğe Sırala'da yön etiketi:
   * "BÜYÜKTEN KÜÇÜĞE" / "KÜÇÜKTEN BÜYÜĞE").
   */
  statusHint?: string | ((index: number) => string)
  /** v1.6.0: giriş kartı/boş durum format etiketi (varsayılan KRONOLOJİK SIRALA) */
  formatLabelOverride?: string
  /** v1.6.0: boş içerik açıklaması (varsayılan emptyOrder) */
  emptyHintOverride?: string
}

const PAD_X = 84 // v1.0.7: kenar boşlukları genişletildi (Reels/Shorts güvenli alan)
// v1.0.9: satırlar, alttaki DOĞRU SIRALAMA şeridinin ÜSTÜNDE kalacak biçimde
// yeniden boyutlandı (168/26 → 150/24): liste tabanı 1332, şerit tavanı ~1368.
const ROW_H = 150
const ROW_GAP = 24
const LIST_TOP = 660

export const OrderVideo: React.FC<OrderVideoProps> = ({
  content,
  theme,
  render,
  voice,
  lang,
  channel,
  layout,
  audioPrefix,
  statusHint,
  formatLabelOverride,
  emptyHintOverride
}) => {
  const T = labels(lang)
  const brand = (channel ?? '').trim() || channelFor(lang ?? 'tr')
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  // v1.6.0: önek seçilebilir (Kronolojik Sıra 'o', Büyükten Küçüğe 'rk')
  const prefix = (audioPrefix ?? 'o').trim() || 'o'
  const formatLabel = (formatLabelOverride ?? '').trim() || T.orderFormat
  const timeline = buildOrderTimeline(content, { render, audioPrefix: prefix })
  const { introFrames, items } = timeline
  const lastEnd = items[items.length - 1]?.end ?? introFrames

  const inIntro = frame < introFrames
  const inOutro = !inIntro && frame >= lastEnd
  const activeIndex = items.findIndex((it) => frame >= it.start && frame < it.end)
  const item = activeIndex >= 0 ? items[activeIndex] : undefined
  const orderItems = asArray<OrderItem>(content?.items)
  const order = orderItems[activeIndex] ?? orderItems[0]
  if (!orderItems.length || !order) {
    return <EmptyState label={formatLabel} hint={emptyHintOverride || T.emptyOrder} waiting={T.waitingContent} background={theme.background} fontColor={theme.fontColor} />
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
  const secondsLeft = phase === 'countdown' && item ? countdownDigitFor(item, frame, render.countdownSeconds) : 0

  if (inIntro) {
    return (
      <PaperBackground background={theme.background} fontColor={theme.fontColor}>
        <TopicCard
          lang={lang}
          channel={brand}
          title={content.title || formatLabel}
          formatLabel={formatLabel}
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

  if (!item || !order) return <PaperBackground background={theme.background} />

  return (
    <PaperBackground background={theme.background} fontColor={theme.fontColor}>
      <AbsoluteFill>
        <Movable id="title" layout={layout} style={{ position: 'absolute', left: PAD_X, right: 260, top: SAFE_ZONE.top - 46, borderBottom: `6px solid ${COLORS.ink}`, paddingBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ ...display, fontSize: 54, lineHeight: 0.9 }}>{content.title || formatLabel}</div>
          <div style={{ ...sans, fontWeight: 800, fontSize: 21, letterSpacing: '0.16em', paddingBottom: 6 }}>
            {activeIndex + 1} / {orderItems.length}
          </div>
        </Movable>

        {/* v1.0.8: başlık çizgisi ile komut plakası arası açıldı (+40 → +84) */}
        <Movable id="prompt" layout={layout} style={{ position: 'absolute', left: PAD_X, right: PAD_X, top: SAFE_ZONE.top + 84 }}>
          <PromptPlate text={order.prompt} />
        </Movable>

        {/* satırlar */}
        <Movable id="list" layout={layout} style={{ position: 'absolute', left: PAD_X, right: PAD_X, top: LIST_TOP, height: ROW_H * 4 + ROW_GAP * 3 }}>
          {order.entries.map((entry, displayIndex) => (
            <OrderRow
              key={entry.id}
              label={entry.label}
              valueText={entry.display}
              rank={entry.rank}
              displayIndex={displayIndex}
              itemStart={item.start}
              revealStart={item.revealStart}
              phase={phase}
            />
          ))}
        </Movable>

        {/* v1.0.8: alt şerit yükseltildi ve sola hizalandı (sağ alt tehlike bölgesi boş) */}
        <Movable id="status" layout={layout} style={{ position: 'absolute', left: PAD_X, right: PAD_X, bottom: SAFE_ZONE.bottom + 36, borderTop: `4px solid ${COLORS.ink}`, paddingTop: 12, display: 'flex', justifyContent: 'flex-start', alignItems: 'center', gap: 26 }}>
          <div style={{ ...sans, fontWeight: 800, fontSize: 24, letterSpacing: '0.16em' }}>
            {phase === 'reveal' ? T.correctOrder : phase === 'cta' ? T.ctaChip : T.mixedOrder}
          </div>
          <div style={{ ...sans, fontWeight: 800, fontSize: 22, letterSpacing: '0.12em', opacity: 0.65 }}>
            {(typeof statusHint === 'function' ? statusHint(Math.max(0, activeIndex)) : statusHint) ||
              `1 → ${order.entries.length}`}
          </div>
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
          <CtaCard lang={lang} channel={brand} startFrame={item.ctaStart} endFrame={item.ctaEnd} voice={voice} />
        ) : null}
      </AbsoluteFill>

      <Sequence from={item.start} layout="none" durationInFrames={item.countdownStart - item.start}>
        <VoiceClip audio={content.audio?.[`${prefix}${activeIndex + 1}-question`]} volume={voice.enabled ? voice.volume : 0} />
        {voice.sfxEnabled ? (
          <Sequence from={0} layout="none" durationInFrames={Math.max(2, Math.round(fps * 0.6))}>
            <Sfx file="pencil.wav" volume={voice.sfxVolume * 0.5} />
          </Sequence>
        ) : null}
      </Sequence>
      {voice.sfxEnabled && frame >= item.revealStart && frame < item.revealStart + 2 ? (
        <>
          {resolveSfxFiles('transition', voice.sfxChoices).map((sf) => (
            <Sfx key={sf} file={sf} volume={voice.sfxVolume * sfxVolumeFor(sf)} />
          ))}
        </>
      ) : null}
      {voice.sfxEnabled && frame >= item.revealStart + Math.round(1.5 * fps) && frame < item.revealStart + Math.round(1.5 * fps) + 2 ? (
        <>
          {resolveSfxFiles('reveal', voice.sfxChoices).map((sf) => (
            <Sfx key={sf} file={sf} volume={voice.sfxVolume * sfxVolumeFor(sf)} />
          ))}
        </>
      ) : null}
      {item.ctaStart !== undefined && item.ctaEnd !== undefined ? (
        <Sequence from={item.ctaStart} layout="none" durationInFrames={Math.max(2, item.ctaEnd - item.ctaStart)}>
          <VoiceClip audio={content.audio?.[`${prefix}1-cta`]} volume={voice.enabled ? voice.volume : 0} />
        </Sequence>
      ) : null}
      <Sequence from={item.revealStart} layout="none" durationInFrames={item.end - item.revealStart}>
        <VoiceClip audio={content.audio?.[`${prefix}${activeIndex + 1}-answer`]} volume={voice.enabled ? voice.volume : 0} />
      </Sequence>
      <CountdownTicks start={item.countdownStart} seconds={countdownSeconds} fps={fps} voice={voice} />
    </PaperBackground>
  )
}

const PromptPlate: React.FC<{ text: string }> = ({ text }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const s = spring({ frame, fps, config: { damping: 20, mass: 0.7 } })
  return (
    <div style={{ backgroundColor: COLORS.white, color: COLORS.ink, border: `7px solid ${COLORS.ink}`, boxShadow: `12px 12px 0 ${COLORS.ink}`, padding: '30px 34px', opacity: Math.max(0.001, s), transform: `translateY(${interpolate(s, [0, 1], [24, 0])}px)` }}>
      <div style={{ ...display, fontSize: 48, lineHeight: 1.12 }}>
        {wrapBalanced(text, 26).map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>
    </div>
  )
}

const OrderRow: React.FC<{
  label: string
  valueText: string
  rank: number
  displayIndex: number
  itemStart: number
  revealStart: number
  phase: 'prompt' | 'countdown' | 'cta' | 'reveal' | 'idle'
}> = ({ label, valueText, rank, displayIndex, itemStart, revealStart, phase }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const enter = spring({ frame: frame - itemStart, fps, delay: 4 + displayIndex * 5, config: { damping: 16, mass: 0.75 } })

  // reveal: satır doğru sırasına kayar
  const targetIndex = rank - 1
  const moveDelay = targetIndex * 4
  const move = spring({ frame: frame - revealStart, fps, delay: moveDelay, config: { damping: 18, mass: 1, stiffness: 120 } })
  const y =
    phase === 'reveal'
      ? interpolate(move, [0, 1], [displayIndex * (ROW_H + ROW_GAP), targetIndex * (ROW_H + ROW_GAP)])
      : displayIndex * (ROW_H + ROW_GAP)

  const settled = phase === 'reveal' && move > 0.85
  const valueIn = spring({ frame: frame - revealStart, fps, delay: moveDelay + 12, config: { damping: 14 } })

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        height: ROW_H,
        transform: `translateY(${y}px) translateX(${interpolate(enter, [0, 1], [70, 0])}px)`,
        opacity: enter,
        display: 'flex',
        gap: 22,
        alignItems: 'stretch'
      }}
    >
      {/* sol numara kutusu */}
      <div
        style={{
          width: 132,
          boxSizing: 'border-box',
          backgroundColor: settled ? COLORS.green : COLORS.white,
          border: `6px solid ${COLORS.ink}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <span style={{ ...display, fontSize: 74, lineHeight: 1, color: settled ? COLORS.white : COLORS.ink }}>
          {phase === 'reveal' ? rank : '?'}
        </span>
      </div>
      {/* etiket */}
      <div
        style={{
          flex: 1,
          boxSizing: 'border-box',
          backgroundColor: settled ? COLORS.greenSoft : COLORS.white,
          border: `6px solid ${COLORS.ink}`,
          boxShadow: settled ? `8px 8px 0 ${COLORS.greenDeep}` : `8px 8px 0 ${COLORS.ink}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 30px',
          gap: 20
        }}
      >
        <span style={{ ...display, fontSize: label.length > 26 ? 34 : 42, lineHeight: 1.1, color: settled ? COLORS.greenDeep : COLORS.ink }}>
          {label}
        </span>
        <span
          style={{
            ...display,
            fontSize: 52,
            lineHeight: 1,
            color: settled ? COLORS.greenDeep : COLORS.ink,
            opacity: phase === 'reveal' ? valueIn : 0,
            transform: `translateY(${interpolate(valueIn, [0, 1], [26, 0])}px)`,
            borderLeft: `4px solid ${settled ? COLORS.greenDeep : COLORS.ink}`,
            paddingLeft: 22,
            whiteSpace: 'nowrap'
          }}
        >
          {phase === 'reveal' ? valueText : ''}
        </span>
      </div>
    </div>
  )
}
