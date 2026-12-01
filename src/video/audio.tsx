import React, { useEffect, useState } from 'react'
import { Audio, Sequence, continueRender, delayRender, getRemotionEnvironment } from 'remotion'
import { assetUrl } from './styles'
import type { SyncedAudio, VoiceSettings } from '@shared/types'
import { resolveSfxFiles, sfxChoiceFor, sfxVolumeFor } from '@shared/sfx'

/**
 * Ses miksajı yardımcıları.
 *
 * - Soru/ipucu seslendirmesi: öğe başlangıcında
 * - Geri sayım tik-tak: her saniye
 * - Doğru cevap efekti: reveal anında
 *
 * SFX dosyaları build sırasında sentezlenir (assets/sfx/*.wav) — telifsiz,
 * internetsiz çalışır.
 *
 * GÜVENLİK: ses dosyaları <Audio>'ya doğrudan URL olarak verilmez. Önce
 * fetch ile indirilip blob: URL'ye çevrilir; dosya yoksa/okunamıyorsa bileşen
 * SESSİZCE yok döner — eksik ses hiçbir zaman Remotion sahnesini düşürmez.
 * Bu, paketlenmiş Electron'da (app.asar / özel protokol) medya öğesinin
 * range istekleriyle çökmesini de kökten engeller.
 */

const srcCache = new Map<string, Promise<string | null>>()

/** URL'yi doğrular; moda göre blob: URL veya orijinal URL döner. */
export function resolveAudioSrc(url: string, mode: 'blob' | 'passthrough' = 'blob'): Promise<string | null> {
  const key = `${mode}:${url}`
  const hit = srcCache.get(key)
  if (hit) return hit
  const task = (async (): Promise<string | null> => {
    try {
      const res = await fetch(url)
      if (!res.ok) return null
      const buf = await res.arrayBuffer()
      if (buf.byteLength < 256) return null
      if (mode === 'passthrough') return url
      return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }))
    } catch {
      return null
    }
  })()
  srcCache.set(key, task)
  return task
}

/**
 * Yüklenemezse sessiz kalan güvenli <Audio>.
 *
 * - Player/önizleme (tarayıcı içi): ses fetch edilip blob: URL'ye çevrilir;
 *   paketlenmiş Electron'da özel protokol üzerinden medya öğesinin çökmesi
 *   ve eksik dosyada sahnenin düşmesi böylece imkânsızlaşır.
 * - Render (renderMedia/renderStill): Remotion ses dosyasını zaten Node
 *   tarafında kendisi indirir; blob: URL Node'dan indirilemediği için bu
 *   ortamda orijinal http URL aynen kullanılır.
 */
export const SafeAudio: React.FC<{ src: string; volume?: number }> = ({ src, volume = 1 }) => {
  const inBrowserPlayback = getRemotionEnvironment().isPlayer
  const [ready, setReady] = useState<string | null>(null)
  useEffect(() => {
    if (!src || volume <= 0) return undefined
    let alive = true
    let done = false
    const handle = delayRender(`ses yükleniyor: ${src.slice(-40)}`)
    const finish = (value: string | null) => {
      if (done) return
      done = true
      continueRender(handle)
      if (alive) setReady(value)
    }
    resolveAudioSrc(src, inBrowserPlayback ? 'blob' : 'passthrough')
      .then((u) => {
        if (!u) console.warn('[PaperReel] ses yüklenemedi, atlanıyor:', src)
        finish(u)
      })
      .catch(() => finish(null))
    return () => {
      alive = false
      finish(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, volume, inBrowserPlayback])
  if (volume <= 0 || !ready) return null
  return <Audio src={ready} volume={volume} />
}

export const Sfx: React.FC<{ file: string; volume?: number }> = ({ file, volume = 1 }) => {
  if (volume <= 0) return null
  return <SafeAudio src={assetUrl(`sfx/${file}`)} volume={volume} />
}

export const VoiceClip: React.FC<{ audio?: SyncedAudio; volume?: number }> = ({ audio, volume = 1 }) => {
  if (!audio?.file || volume <= 0) return null
  return <SafeAudio src={assetUrl(audio.file)} volume={volume} />
}

/**
 * Kapanış (Outro) sesi — v1.0.3.
 *
 * Her şablonun kapanış ekranı ("NE KADAR BİLDİN?") artık SESLENDİRİLİYOR:
 * sunucu kapanış anonsu (`outro` klibi) ekranla birlikte başlar, yanında hafif
 * bir tamamlama efekti (finish.wav) çalar. Sequence `timeline.outroStart`'a
 * kilitlidir; ekran süresi de aynı klip süresinden türetildiği için önizleme
 * ile dışa aktarılan MP4 birebir aynı anda duyar.
 */
export const OutroAudio: React.FC<{
  timeline: { outroStart: number; outroEnd: number }
  audio?: SyncedAudio
  voice: VoiceSettings
  /**
   * v1.0.7: `false` → KÖPRÜ kapanışı (Passaparola Part 1): tamamlama mührü
   * (outro paketi/finish) çalmaz; video "DEVAMI PART 2'DE" ile akar.
   */
  finish?: boolean
}> = ({ timeline, audio, voice, finish = true }) => {
  const start = Math.max(0, Math.round(timeline?.outroStart ?? 0))
  const frames = Math.max(2, Math.round((timeline?.outroEnd ?? 0) - start))
  return (
    <Sequence from={start} layout="none" durationInFrames={frames}>
      <VoiceClip audio={audio} volume={voice.enabled ? voice.volume : 0} />
      {voice.sfxEnabled && finish
        ? resolveSfxFiles('outro', voice.sfxChoices).map((f) => (
            <Sfx key={f} file={f} volume={(voice.sfxVolume ?? 0.8) * sfxVolumeFor(f)} />
          ))
        : null}
    </Sequence>
  )
}

/** Bir öğe için geri sayım tik-tak'ları (her saniye bir "tak", son saniye "tik") */
export const CountdownTicks: React.FC<{
  start: number
  seconds: number
  fps: number
  voice: VoiceSettings
}> = ({ start, seconds, fps, voice }) => {
  if (!voice.sfxEnabled) return null
  const ticks = []
  // Her tik YALNIZCA kendi 1 saniyelik penceresinde mount olur: süresiz
  // Sequence'lar ses etiketlerini biriktirip Player'ın eşzamanlı <Audio>
  // limitini (5) aşıyordu. Pencereler bitişik, çakışmasızdır.
  const tickWindow = Math.max(2, Math.round(fps))
  for (let i = 0; i < seconds; i++) {
    const isLast = i === seconds - 1
    ticks.push(
      <Sequence key={i} from={start + Math.round(i * fps)} layout="none" durationInFrames={tickWindow}>
        <Sfx
          file={sfxChoiceFor('countdown', voice.sfxChoices) ?? (isLast ? 'tick-final.wav' : 'tick.wav')}
          volume={voice.sfxVolume * (sfxChoiceFor('countdown', voice.sfxChoices) ? 0.78 : isLast ? 0.9 : 0.62)}
        />
      </Sequence>
    )
  }
  return <>{ticks}</>
}
