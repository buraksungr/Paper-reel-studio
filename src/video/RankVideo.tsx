/**
 * v1.6.0 — BÜYÜKTEN KÜÇÜĞE SIRALA.
 *
 * YENİ BİR ANİMA SİSTEMİ YOKTUR: bu bileşen, Kronolojik Sırala'nın kanıtlanmış
 * şerit akışını (`OrderVideo`) AYNEN kullanır. Fark yalnızca veridedir:
 *   • satırlar tarih/komut yerine SAYISAL DEĞER taşır,
 *   • doğru sıra KODDA hesaplanır (`shared/rank.rankOrder`) — dosyadan gelen
 *     sıraya asla güvenilmez,
 *   • yakın beraberlikler (belirsiz sıralama) öğeyi düşürür,
 *   • YÖNERGE EKRANDADIR: alt durum şeridi her fazda yönü yazar
 *     ("BÜYÜKTEN KÜÇÜĞE" / "KÜÇÜKTEN BÜYÜĞE").
 *
 * Zaman çizelgesi de ortaktır: `buildRankTimeline` → `buildOrderTimeline`
 * (yalnızca audio öneki 'rk'). Böylece önizleme ile MP4 aynı kare matematiğini
 * kullanır ve parça bölme/CTA/kapanış davranışı birebir aynıdır.
 */
import React from 'react'
import { labels } from '@shared/i18n'
import { asArray } from '@shared/safe'
import { rankDirectionChip, rankToOrderContent } from '@shared/rank'
import type { OrderProjectContent, RankItem, RankProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import type { LayoutProps } from './movable'
import { OrderVideo } from './OrderVideo'

export interface RankVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: RankProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

export const RankVideo: React.FC<RankVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const language = lang === 'en' ? 'en' : 'tr'
  const items = asArray<RankItem>(content?.items)
  /**
   * Sıralama içeriği order biçimine çevrilir; `audio`, `introTopic`,
   * `introDifficulty`, parça alanları ve kavram şeridi AYEN KORUNUR
   * (yalnızca `items` ve `title` dönüştürülür).
   */
  const orderContent = React.useMemo<OrderProjectContent>(
    () => ({ ...(content as unknown as OrderProjectContent), ...rankToOrderContent(content, language) }),
    [content, language]
  )
  return (
    <OrderVideo
      content={orderContent}
      theme={theme}
      render={render}
      voice={voice}
      lang={lang}
      channel={channel}
      layout={layout}
      audioPrefix="rk"
      formatLabelOverride={T.rankFormat}
      emptyHintOverride={T.emptyRank}
      statusHint={(index) => rankDirectionChip(items[index]?.direction ?? 'desc', language)}
    />
  )
}
