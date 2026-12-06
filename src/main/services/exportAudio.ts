/**
 * Dışa aktarma ses miksi (MP4 render'ı için).
 *
 * Render artık kareleri DISKE yazıp FFmpeg ile kodluyor (ham pipe yok); bu
 * yüzden ses de Remotion tarafından gömülmüyor, burada dosya tabanlı olarak
 * yeniden kuruluyor:
 *
 *   1) Şablonun zaman çizelgesi (shared/timeline) yeniden hesaplanır — önizleme
 *      ile birebir aynı kare zamanları.
 *   2) content.audio haritasındaki TTS klipleri + SFX dosyaları, kendi
 *      başlangıç saniyelerine `adelay` ile yerleştirilir.
 *   3) Video süresi boyunca sessiz bir temel ray (anullsrc) ile `amix`
 *      edilir → 44.1 kHz stereo PCM `temp_audio.wav`.
 *
 * Böylece dışa aktarılan MP4'te sunucu sesi, tik-tak, gong ve doğru cevap
 * efekti her zaman bulunur (seslendirme kapalıysa sessiz ray kalır).
 */

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { MYTH_VERDICT_DELAY_SECONDS, mythVerdictSfx, sfxChoiceFor } from '@shared/sfx'
import { CONCEPT_AUDIO_KEY, conceptLineEnabled } from '@shared/concept'
import { asArray, asRecord } from '@shared/safe'
import type {
  AnyProjectContent,
  CrosswordProjectContent,
  RenderSettings,
  TemplateId,
  VoiceSettings
} from '@shared/types'
import { TEMPLATE_IDS } from '@shared/types'
import { TEMPLATE_META } from '@shared/templateMeta'
import {
  buildAnagramTimeline,
  buildArrowwordTimeline,
  buildClueTimeline,
  buildCrosswordTimeline,
  buildDuelTimeline,
  buildFlagTimeline,
  buildMatchTimeline,
  buildMathTimeline,
  buildMythTimeline,
  buildOddTimeline,
  buildOrderTimeline,
  buildPassaparolaTimeline,
  buildProverbTimeline,
  buildQuizTimeline,
  buildShellTimeline,
  buildSequenceTimeline,
  buildRankTimeline,
  buildWordleTimeline,
  buildSudokuTimeline,
  buildMapTimeline,
  buildFalseOneTimeline,
  type Timeline
} from '@shared/timeline'
import { prepareCrossword } from '@shared/puzzle'
import { runFfmpeg } from './mediaTools'

/** Şablon → ses anahtarı öneki (store.ts voiceItemsFor ile aynı; TEK kaynak). */
export const AUDIO_PREFIX: Record<TemplateId, string> = TEMPLATE_IDS.reduce((acc, id) => {
  acc[id] = TEMPLATE_META[id].audioPrefix
  return acc
}, {} as Record<TemplateId, string>)

/** Şablon için zaman çizelgesini üretir (önizlemeyle aynı fonksiyonlar). */
export function timelineFor(template: TemplateId, content: AnyProjectContent, render: RenderSettings): Timeline {
  const opts = { render }
  switch (template) {
    case 'quiz':
      return buildQuizTimeline(content as never, opts)
    case 'crossword': {
      const prepared = prepareCrossword(content as CrosswordProjectContent)
      return buildCrosswordTimeline({ ...(content as CrosswordProjectContent), clues: prepared.clues }, opts)
    }
    case 'duel':
      return buildDuelTimeline(content as never, opts)
    case 'order':
      return buildOrderTimeline(content as never, opts)
    case 'shell':
      return buildShellTimeline(content as never, opts)
    case 'arrowword':
      return buildArrowwordTimeline(content as never, opts)
    case 'passaparola':
      return buildPassaparolaTimeline(content as never, opts)
    case 'clue':
      return buildClueTimeline(content as never, opts)
    // v1.5.0: yedi yeni şablon
    case 'proverb':
      return buildProverbTimeline(content as never, opts)
    case 'myth':
      return buildMythTimeline(content as never, opts)
    case 'odd':
      return buildOddTimeline(content as never, opts)
    case 'math':
      return buildMathTimeline(content as never, opts)
    case 'anagram':
      return buildAnagramTimeline(content as never, opts)
    case 'match':
      return buildMatchTimeline(content as never, opts)
    case 'flag':
      return buildFlagTimeline(content as never, opts)
    // v1.6.0: altı yeni şablon (hepsi yerel üretim)
    case 'sequence':
      return buildSequenceTimeline(content as never, opts)
    case 'rank':
      return buildRankTimeline(content as never, opts)
    case 'wordle':
      return buildWordleTimeline(content as never, opts)
    case 'sudoku':
      return buildSudokuTimeline(content as never, opts)
    case 'map':
      return buildMapTimeline(content as never, opts)
    case 'falseone':
      return buildFalseOneTimeline(content as never, opts)
    default:
      return buildQuizTimeline(content as never, opts)
  }
}

export interface ExportClip {
  /** Disk üzerindeki gerçek dosya yolu */
  file: string
  /** Video başlangıcına göre saniye */
  startSeconds: number
  volume: number
  /** Ses önceliği: 2 = sunucu sesi, 1 = efekt (gerekirse efektler kırpılır) */
  priority: 1 | 2
}

export interface CollectParams {
  template: TemplateId
  content: AnyProjectContent
  timeline: Timeline
  voice: VoiceSettings
  /** Render ayarları (geri sayım süresi için) */
  render: RenderSettings
  /** Bundle dizini (resources/remotion-bundle) — public/altındaki medya */
  bundleDir: string
  /** Çıktı süresi (saniye) */
  durationSeconds: number
}

const MAX_INPUTS = 96

/**
 * Miks girdilerini toplar. Sunucu sesleri her zaman korunur; giriş sayısı
 * aşılırsa önce düşük öncelikli efektler (tik-tak) kırpılır.
 */
export function collectExportClips(params: CollectParams): ExportClip[] {
  const { template, content, timeline, voice, render, bundleDir, durationSeconds } = params
  const prefix = AUDIO_PREFIX[template] ?? 'q'
  const fps = timeline.fps || 30
  const audioMap = ((content as { audio?: Record<string, { file?: string }> })?.audio ?? {}) as Record<
    string,
    { file?: string }
  >
  const publicDir = join(bundleDir, 'public')
  const clips: ExportClip[] = []

  const pushVoice = (key: string, startFrame: number | undefined, volume: number) => {
    if (startFrame === undefined) return
    // v1.0.5: Sadece SFX modunda (seslendirme kapalı) TTS klipleri mikse GİRMEZ
    if (volume <= 0) return
    const rel = audioMap[key]?.file
    if (!rel) return
    const file = join(publicDir, String(rel).replace(/^\/+/, ''))
    if (!existsSync(file)) return
    const startSeconds = startFrame / fps
    if (startSeconds < 0 || startSeconds > durationSeconds) return
    clips.push({ file, startSeconds, volume, priority: 2 })
  }

  const pushSfx = (name: string, startFrame: number, volume: number, priority: 1 | 2 = 1) => {
    if (!voice.sfxEnabled || volume <= 0) return
    const file = join(publicDir, 'sfx', name)
    if (!existsSync(file)) return
    const startSeconds = startFrame / fps
    if (startSeconds < 0 || startSeconds > durationSeconds) return
    clips.push({ file, startSeconds, volume, priority })
  }

  const voiceVolume = voice.enabled ? Math.max(0.05, Math.min(1.6, voice.volume ?? 1)) : 0
  const sfxVolume = Math.max(0, Math.min(1.4, voice.sfxVolume ?? 0.8))

  // Eski intro-CTA yolu (v1.0.1): artık kullanılmıyor — Bardakta Top'ta da
  // CTA, 1. turun cevap penceresinde (item.ctaStart) aşağıdaki genel dalla çalar.
  if (template === 'shell' && timeline.introCtaFrames > 0) {
    pushVoice(`${prefix}1-cta`, 0, voiceVolume)
  }
  // v1.0.6: INTRO paketi — kullanıcı seçimi TEK ses; seçim yoksa v1.0.5 whoosh + kağıt
  const introSel = sfxChoiceFor('intro', voice.sfxChoices)
  if (introSel) {
    pushSfx(introSel, 0, sfxVolume * 0.85)
  } else {
    pushSfx('whoosh.wav', 0, sfxVolume * (template === 'quiz' ? 1 : 0.7))
    pushSfx('paper.wav', 0, sfxVolume * 0.7)
  }

  // v1.5.5: KAVRAM ŞERİDİ anonsu — giriş kartıyla (kare 0) BİRLİKTE başlar.
  // Kural: klip VARSA ve şerit AÇIKSA çalar (FlagVideo'nun ipucu klibiyle aynı
  // sözleşme). TopicCard önizlemede birebir bu koşula bakar → ses paritesi tam.
  if (conceptLineEnabled(render)) {
    pushVoice(CONCEPT_AUDIO_KEY, 0, voiceVolume)
  }

  const countdownSeconds = Math.max(1, Math.min(12, Math.round(render?.countdownSeconds ?? 3)))

  timeline.items.forEach((item, i) => {
    const n = i + 1
    // 1) Sunucu: soru / ipucu / tanım
    pushVoice(`${prefix}${n}-question`, item.start, voiceVolume)
    // 2) Tek seferlik beğen & takip et anonsu
    if (item.ctaStart !== undefined) pushVoice(`${prefix}1-cta`, item.ctaStart, voiceVolume)
    // v1.0.6: CTA paketi — seslendirme OLMASA DA çalar (Sadece SFX)
    if (item.ctaStart !== undefined) {
      const ctaSel = sfxChoiceFor('cta', voice.sfxChoices)
      if (ctaSel) pushSfx(ctaSel, item.ctaStart, sfxVolume * 0.75)
      else pushSfx('whoosh.wav', item.ctaStart, sfxVolume * 0.6)
    }
    // 3) Sunucu: doğru cevap anonsu (reveal'de HER ZAMAN)
    pushVoice(`${prefix}${n}-answer`, item.revealStart, voiceVolume)

    // Geri sayım tik-tak'ları — v1.0.6: COUNTDOWN paketi seçiliyse her vuruş o ses
    const cdSel = sfxChoiceFor('countdown', voice.sfxChoices)
    const ticks = Math.max(1, Math.min(12, countdownSeconds))
    for (let t = 0; t < ticks; t++) {
      const isLast = t === ticks - 1
      if (cdSel) pushSfx(cdSel, item.countdownStart + Math.round(t * fps), sfxVolume * 0.78)
      else pushSfx(isLast ? 'tick-final.wav' : 'tick.wav', item.countdownStart + Math.round(t * fps), sfxVolume * (isLast ? 0.9 : 0.62))
    }
    // Kalem / kağıt giriş efekti
    pushSfx(template === 'clue' ? 'paper.wav' : 'pencil.wav', item.start, sfxVolume * (template === 'clue' ? 0.8 : 0.5))
    // Doğru cevap anı — v1.0.6: REVEAL paketi seçiliyse TEK o ses çalar
    const revSel = sfxChoiceFor('reveal', voice.sfxChoices)
    if (revSel) {
      pushSfx(revSel, item.revealStart, sfxVolume, 2)
    } else {
      pushSfx('gong.wav', item.revealStart, sfxVolume * 0.85, 2)
      pushSfx('correct.wav', item.revealStart, sfxVolume, 2)
    }
    if (template === 'clue') pushSfx('shutter.wav', item.revealStart, sfxVolume)
    // v1.5.5: MİT Mİ GERÇEK Mİ? — KARAR MÜHRÜ. SimpleFrame aynı dosyayı aynı
    // gecikmeyle (MYTH_VERDICT_DELAY_SECONDS) çalar; buradaki kare karşılığı
    // birebir aynıdır → önizleme ile MP4 mührü aynı anda duyar.
    if (template === 'myth') {
      const verdictEntry = asRecord(asArray<unknown>((content as { items?: unknown }).items)[i])
      pushSfx(mythVerdictSfx(verdictEntry.verdict), item.revealStart + Math.round(MYTH_VERDICT_DELAY_SECONDS * fps), sfxVolume, 2)
    }
    if (template === 'order') {
      // v1.0.6: TRANSITION paketi (sıralama açılış süpürmesi)
      const trSel = sfxChoiceFor('transition', voice.sfxChoices)
      pushSfx(trSel ?? 'whoosh.wav', item.revealStart, sfxVolume * 0.7)
    }
  })

  // 4) Kapanış (outro) sunucu anonsu + hafif tamamlama efekti — v1.0.3:
  //    "NE KADAR BİLDİN?" ekranı artık SESSİZ değil; ekran süresi zaten
  //    klip süresine (+0.4 sn) senkron (shared/timeline outroFramesFor).
  const outroStartFrame =
    timeline.outroStart ?? (timeline.items[timeline.items.length - 1]?.end ?? timeline.introFrames)
  pushVoice('outro', outroStartFrame, voiceVolume)
  // v1.0.6: OUTRO paketi — v1.0.7: Passaparola Part 1 (partNext) KÖPRÜ
  // kapanışıdır: tamamlama mührü çalmaz (önizleme ile birebir aynı miks).
  const bridgeOutro = (content as { partNext?: boolean })?.partNext === true
  if (!bridgeOutro) {
    const outSel = sfxChoiceFor('outro', voice.sfxChoices)
    pushSfx(outSel ?? 'finish.wav', outroStartFrame, sfxVolume * 0.85, 2)
  }

  if (clips.length <= MAX_INPUTS) return clips
  // Önce düşük öncelikli efektleri kırp, sunucu sesleri asla düşmez
  const keep = clips.filter((c) => c.priority === 2)
  const rest = clips.filter((c) => c.priority === 1)
  return [...keep, ...rest.slice(0, Math.max(0, MAX_INPUTS - keep.length))].sort((a, b) => a.startSeconds - b.startSeconds)
}

export interface MixResult {
  ok: boolean
  stderr: string
  clips: number
}

/**
 * Klipleri tek bir 44.1 kHz stereo WAV'a mikser.
 * Video süresi kadar sessiz temel ray eklendiği için çıktı her zaman videoyla
 * aynı uzunluktadır (seslendirme kapalı olsa bile ses rayı vardır).
 */
export async function buildExportAudio(
  clips: ExportClip[],
  output: string,
  durationSeconds: number
): Promise<MixResult> {
  const total = Math.max(1, durationSeconds)
  if (clips.length === 0) {
    const res = await runFfmpeg([
      '-f',
      'lavfi',
      '-t',
      total.toFixed(3),
      '-i',
      'anullsrc=r=44100:cl=stereo',
      '-ar',
      '44100',
      '-ac',
      '2',
      '-c:a',
      'pcm_s16le',
      output
    ])
    return { ok: res.code === 0 && existsSync(output), stderr: res.stderr, clips: 0 }
  }

  const args: string[] = ['-f', 'lavfi', '-t', total.toFixed(3), '-i', 'anullsrc=r=44100:cl=stereo']
  for (const c of clips) args.push('-i', c.file)

  const filters: string[] = ['[0:a]aresample=44100,aformat=channel_layouts=stereo[base]']
  const labels = ['[base]']
  clips.forEach((c, i) => {
    const delayMs = Math.max(0, Math.round(c.startSeconds * 1000))
    filters.push(
      `[${i + 1}:a]volume=${Math.max(0, Math.min(2, c.volume)).toFixed(3)},aresample=44100,aformat=channel_layouts=stereo,adelay=${delayMs}|${delayMs}[a${i}]`
    )
    labels.push(`[a${i}]`)
  })
  filters.push(`${labels.join('')}amix=inputs=${labels.length}:normalize=0:duration=first:dropout_transition=0[aout]`)

  args.push(
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[aout]',
    '-ar',
    '44100',
    '-ac',
    '2',
    '-c:a',
    'pcm_s16le',
    output
  )
  const res = await runFfmpeg(args)
  return { ok: res.code === 0 && existsSync(output), stderr: res.stderr, clips: clips.length }
}
