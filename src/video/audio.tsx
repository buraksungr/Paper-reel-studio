import React from 'react'
import { Audio, Sequence } from 'remotion'
import { assetUrl } from './styles'
import type { SyncedAudio, VoiceSettings } from '@shared/types'

/**
 * Ses miksajı yardımcıları.
 *
 * - Soru/ipucu seslendirmesi: öğe başlangıcında
 * - Geri sayım tik-tak: her saniye
 * - Doğru cevap efekti: reveal anında
 *
 * SFX dosyaları build sırasında sentezlenir (assets/sfx/*.wav) — telifsiz,
 * internetsiz çalışır.
 */

export const Sfx: React.FC<{ file: string; volume?: number }> = ({ file, volume = 1 }) => {
  if (volume <= 0) return null
  return <Audio src={assetUrl(`sfx/${file}`)} volume={volume} />
}

export const VoiceClip: React.FC<{ audio?: SyncedAudio; volume?: number }> = ({ audio, volume = 1 }) => {
  if (!audio?.file || volume <= 0) return null
  return <Audio src={assetUrl(audio.file)} volume={volume} />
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
  for (let i = 0; i < seconds; i++) {
    const isLast = i === seconds - 1
    ticks.push(
      <Sequence key={i} from={start + Math.round(i * fps)} layout="none">
        <Sfx file={isLast ? 'tick-final.wav' : 'tick.wav'} volume={voice.sfxVolume * (isLast ? 0.9 : 0.62)} />
      </Sequence>
    )
  }
  return <>{ticks}</>
}
