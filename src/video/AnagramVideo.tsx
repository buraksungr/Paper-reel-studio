/**
 * v1.5.0 — KARIŞIK HARFLER (ANAGRAM).
 *
 * Üstte KATEGORİ ipucu ("Meyve"), altta gazete karosu gibi dizilmiş KARŞIK
 * harfler. Süre bitince karolar DOĞRU SIRAYA KAYAR (animasyon) ve kelime
 * YEŞİL vurgulanır.
 *
 * Kurallar (shared/anagram): kelime 4–8 harf; Ç Ğ İ I Ö Ş Ü ayrı ve doğru
 * karolardır, İ ile I asla karışmaz; karışık dizilim kelimenin kendisi olmaz;
 * karışık dizilim İÇERİKTE saklanır → önizleme ile MP4 aynı animasyonu oynatır.
 *
 * Seslendirme: yalnızca kategori okunur; süre bitince SADECE kelime söylenir.
 */
import React from 'react'
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import { COLORS } from '@shared/theme'
import { labels } from '@shared/i18n'
import type { AnagramItem, AnagramProjectContent, RenderSettings, ThemeSettings, VoiceSettings } from '@shared/types'
import { buildAnagramTimeline } from '@shared/timeline'
import { display, sans } from './styles'
import type { LayoutProps } from './movable'
import { SimpleFrame, type SimpleFrameContext } from './components/SimpleFrame'

export interface AnagramVideoProps {
  lang?: 'tr' | 'en'
  /** Kanal markası (CluePaperTR / CluePaper) */
  channel?: string
  content: AnagramProjectContent
  theme: ThemeSettings
  render: RenderSettings
  voice: VoiceSettings
  /** v1.1.0: Nesne Taşıma Modu */
  layout?: LayoutProps
}

export const AnagramVideo: React.FC<AnagramVideoProps> = ({ content, theme, render, voice, lang, channel, layout }) => {
  const T = labels(lang)
  const timeline = buildAnagramTimeline(content, { render })
  return (
    <SimpleFrame<AnagramItem>
      content={content}
      theme={theme}
      render={render}
      voice={voice}
      lang={lang}
      channel={channel}
      layout={layout}
      timeline={timeline}
      audioPrefix="an"
      formatLabel={T.anagramFormat}
      emptyHint={T.emptyAnagram}
      bodyId="anagram"
      promptSfx="slide.wav"
      revealAccentSfx="letter.wav"
      statusText={(phase) => (phase === 'reveal' || phase === 'cta' ? T.anagramDone : T.anagramStatus)}
      body={(ctx) => <AnagramBody ctx={ctx} T={T} />}
    />
  )
}

/** Karo ölçüleri: 8 harf 912 px gövde genişliğine tek satırda sığar */
const TILE_W = 100
const TILE_H = 126
const TILE_GAP = 12

/**
 * Karışık karoları kelimenin doğru konumlarına eşler (birebir eşleme).
 * Yinelenen harflerde sıra korunur: karışık dizideki i. "L", kelimedeki
 * kullanılmamış ilk "L" konumuna gider.
 */
function targetIndexFor(scrambled: string[], word: string[]): number[] {
  const used = new Array(word.length).fill(false)
  return scrambled.map((letter) => {
    for (let i = 0; i < word.length; i++) {
      if (!used[i] && word[i] === letter) {
        used[i] = true
        return i
      }
    }
    // eşleşme bulunamazsa (bozuk veri) yerinde kalır
    return scrambled.indexOf(letter)
  })
}

const AnagramBody: React.FC<{ ctx: SimpleFrameContext<AnagramItem>; T: Record<string, string> }> = ({ ctx, T }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const { entry, item, phase } = ctx
  const word = [...String(entry?.word ?? '').toLocaleUpperCase('tr-TR')]
  const scrambled = [...String(entry?.scrambled ?? '').toLocaleUpperCase('tr-TR')]
  const category = String(entry?.category ?? '')
  const revealed = phase === 'reveal' || phase === 'cta'
  const targets = targetIndexFor(scrambled, word)
  const rowW = Math.max(1, scrambled.length) * (TILE_W + TILE_GAP) - TILE_GAP

  const chipIn = spring({ frame: frame - item.start, fps, config: { damping: 17, mass: 0.7 } })
  const wordIn = revealed ? spring({ frame: frame - item.revealStart, fps, delay: Math.round(0.55 * fps), config: { damping: 15, mass: 0.8 } }) : 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 36 }}>
      {/* kategori ipucu — cevabı İÇERMEZ */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          backgroundColor: COLORS.white,
          border: `6px solid ${COLORS.ink}`,
          boxShadow: `10px 10px 0 ${COLORS.ink}`,
          padding: '20px 34px',
          opacity: Math.max(0.001, chipIn),
          transform: `translateY(${interpolate(chipIn, [0, 1], [22, 0])}px) rotate(-1.2deg)`
        }}
      >
        <span style={{ ...sans, fontWeight: 800, fontSize: 20, letterSpacing: '0.22em', color: COLORS.inkSoft }}>{T.anagramHint}</span>
        <span style={{ ...display, fontSize: 52, lineHeight: 1, color: COLORS.ink }}>{category}</span>
      </div>

      {/* karışık harf karoları — cevap anında doğru sıraya KAYAR */}
      <div style={{ position: 'relative', width: rowW, height: TILE_H + 40 }}>
        {scrambled.map((letter, i) => {
          const enter = spring({ frame: frame - item.start, fps, delay: 4 + i * 4, config: { damping: 16, mass: 0.7 } })
          // kayma: her karo kendi hedef konumuna gecikmeli gider (sırayla dizilir)
          const slide = revealed
            ? spring({ frame: frame - item.revealStart, fps, delay: Math.round(i * 0.09 * fps), config: { damping: 18, mass: 0.9, stiffness: 130 } })
            : 0
          const fromX = i * (TILE_W + TILE_GAP)
          const toX = (targets[i] ?? i) * (TILE_W + TILE_GAP)
          const x = interpolate(slide, [0, 1], [fromX, toX])
          const lift = interpolate(slide, [0, 0.5, 1], [0, -26, 0])
          return (
            <div
              key={`${letter}-${i}`}
              style={{
                position: 'absolute',
                left: 0,
                top: 20,
                width: TILE_W,
                height: TILE_H,
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: revealed ? COLORS.greenSoft : COLORS.white,
                border: `6px solid ${COLORS.ink}`,
                boxShadow: revealed ? `8px 8px 0 ${COLORS.greenDeep}` : `8px 8px 0 ${COLORS.ink}`,
                transform: `translateX(${x}px) translateY(${lift + interpolate(enter, [0, 1], [30, 0])}px) rotate(${interpolate(enter, [0, 1], [i % 2 === 0 ? -3 : 3, 0])}deg)`,
                opacity: Math.max(0.001, enter)
              }}
            >
              <span style={{ ...display, fontSize: 62, lineHeight: 1, color: revealed ? COLORS.greenDeep : COLORS.ink }}>{letter}</span>
            </div>
          )
        })}
      </div>

      {/* tamamlanan kelime (yeşil vurgu) */}
      <div
        style={{
          backgroundColor: COLORS.green,
          border: `6px solid ${COLORS.ink}`,
          boxShadow: `10px 10px 0 ${COLORS.greenDeep}`,
          padding: '18px 40px',
          opacity: Math.max(0.001, wordIn),
          transform: `translateY(${interpolate(wordIn, [0, 1], [24, 0])}px) scale(${interpolate(wordIn, [0, 1], [0.92, 1])})`
        }}
      >
        <span style={{ ...display, fontSize: 58, lineHeight: 1, color: COLORS.white, letterSpacing: '0.06em' }}>{word.join('')}</span>
      </div>
    </div>
  )
}
