/**
 * Zaman çizelgesi (timeline) motoru.
 *
 * Hem canlı önizleme (Remotion Player) hem de MP4 render'ı aynı fonksiyonu
 * kullanır; böylece önizlemede gördüğünüz kare ile çıkan video birebir aynıdır.
 * Tüm süreler FPS cinsinden tam sayı kareye yuvarlanır.
 */

import { VIDEO } from './theme'
import { asArray, asNumber, asObject, asRecord, asString, sanitizeRender } from './safe'
import type {
  CrosswordClue,
  CrosswordContent,
  DuelContent,
  OrderContent,
  QuizContent,
  RenderSettings,
  ShellContent,
  ShellRound,
  ShellSpeed,
  ClueContent,
  SyncedAudio
} from './types'

export interface ItemTimeline {
  /** 0 tabanlı öğe indeksi */
  index: number
  /** Öğenin mutlak başlangıç karesi */
  start: number
  /** Soru/ipucu okuma fazı bitişi (countdown başlangıcı) */
  countdownStart: number
  /**
   * Tek seferlik "beğen & takip et" anonsu (yalnızca 1. soruda, geri sayım
   * bittikten hemen sonra, cevap açıklanmadan önce). Yoksa undefined.
   */
  ctaStart?: number
  ctaEnd?: number
  /** Geri sayım bitişi / cevap anı */
  revealStart: number
  /** Öğe bitiş karesi (hariç) */
  end: number
}

export interface Timeline {
  fps: number
  totalFrames: number
  introFrames: number
  outroFrames: number
  /**
   * Kapanış (outro) ekranının başlangıç/bitiş kareleri. `outroFrames` artık
   * kapanış sunucu anonsunun GERÇEK klip süresine (+0.4 sn nefes payı)
   * senkronlanır; böylece "NE KADAR BİLDİN?" ekranı asla sessiz/erken kesik olmaz.
   */
  outroStart: number
  outroEnd: number
  /**
   * Eski alan (v1.0.1): Bardakta Top'ta CTA artık 1. turun cevap
   * penceresinde (items[0].ctaStart/ctaEnd) — bu alan her zaman 0.
   */
  introCtaFrames: number
  /** Intro sonrası öğe listesi */
  items: ItemTimeline[]
}

const sec = (frames: number, fps: number) => frames / fps

export { DEFAULT_RENDER } from './safe'

function clampFrames(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)))
}

function audioFrames(audio: SyncedAudio | undefined, fps: number): number {
  if (!audio?.durationSeconds || !Number.isFinite(audio.durationSeconds)) return 0
  return Math.round(audio.durationSeconds * fps)
}

/**
 * v1.0.5: OTOMATİK OKUMA SÜRESİ (ses klibi olmadan).
 *
 * "Sadece SFX" modunda (veya klip henüz üretilmemişken) ekran süreleri ses
 * dosyasından ölçülemez; bunun yerine metnin karakter/kelime uzunluğundan
 * doğal bir okuma süresi tahmin edilir ve güvenli min/max aralığına kırpılır.
 * Böylece soru/cevap ekranları asla "sıfırlanmaz" veya göz açıp kapayıncaya
 * kadar geçip gitmez. Ses klibi VARSA her zaman klip süresi kazanır.
 */
export function autoReadSeconds(text: unknown, minSeconds: number, maxSeconds: number): number {
  const t = asString(text, '').trim()
  if (!t) return minSeconds
  const chars = Array.from(t).length
  const words = t.split(/\s+/).length
  const est = 0.75 + chars * 0.05 + words * 0.12
  return Math.min(maxSeconds, Math.max(minSeconds, est))
}

/** v1.0.5: otomatik okuma süresinin kare karşılığı (tam sayı). */
export function autoReadFrames(text: unknown, fps: number, minSeconds: number, maxSeconds: number): number {
  return Math.round(autoReadSeconds(text, minSeconds, maxSeconds) * fps)
}

/**
 * v1.0.5: CTA ara ekranı SESLENDİRMESİZ MODDA DA GÖRÜNÜR.
 *
 * CTA ses klibi varsa süre GERÇEK klip süresidir (+0.25 sn nefes payı);
 * klip yoksa (örn. "Sadece SFX" modu) sabit CTA_FALLBACK_SECONDS kullanılır
 * — kart yumuşak giriş/çıkış animasyonuyla açılır, geçiş efekti çalar ve
 * cevap açıklaması asla CTA'sız başlamaz.
 */
export const CTA_FALLBACK_SECONDS = 2.9

function ctaFrames(content: unknown, prefix: string, fps: number): number {
  const rec = content as { audio?: Record<string, SyncedAudio> }
  const frames = audioFrames(rec?.audio?.[`${prefix}1-cta`], fps)
  return frames > 0 ? frames + Math.round(0.25 * fps) : Math.round(CTA_FALLBACK_SECONDS * fps)
}

/** Kapanış (outro) sunucu anonsunun `content.audio` anahtarı. */
export const OUTRO_AUDIO_KEY = 'outro'

/** Kapanış ekranına eklenen nefes payı (saniye) — anons biter bitmez kesilmesin. */
export const OUTRO_TAIL_SECONDS = 0.4

/**
 * Kapanış ekranı süresi (kare): outro ses klibi varsa GERÇEK süresi +
 * OUTRO_TAIL_SECONDS; yoksa şablonun temel kapanış süresi.
 */
/** v1.0.5: outro klibi yoksa kapanış ekranının sabit alt sınırı (sn). */
export const OUTRO_SILENT_SECONDS = 3.4

export function outroFramesFor(content: unknown, fps: number, baseFrames: number): number {
  const rec = content as { audio?: Record<string, SyncedAudio> } | undefined
  const clip = audioFrames(rec?.audio?.[OUTRO_AUDIO_KEY], fps)
  if (clip > 0) return clip + Math.round(OUTRO_TAIL_SECONDS * fps)
  return Math.max(baseFrames, Math.round(OUTRO_SILENT_SECONDS * fps))
}

/** Bir öğe için geri sayımın bittiği kare (CTA varsa CTA başlangıcı). */
export function countdownEndOf(item: ItemTimeline | undefined): number {
  if (!item) return 0
  return item.ctaStart ?? item.revealStart
}

export interface TimelineOptions {
  render: RenderSettings
  /** Önizleme performansı için kare sayısını sınırla */
  maxSeconds?: number
}

/** Çoktan seçmeli yarışma zaman çizelgesi */
export function buildQuizTimeline(
  content: QuizContent,
  options: TimelineOptions
): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  const introFrames = Math.round(rs.introSeconds * fps)
  const outroBase = Math.round(2.6 * fps)
  const revealBase = Math.round(rs.revealSeconds * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))

  const items: ItemTimeline[] = []
  let cursor = introFrames

  asArray<unknown>(content?.questions).forEach((_q, index) => {
    const prefix = 'q'
    const qAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `q${index + 1}-question`), fps)
    const aAudio = audioFrames(
      content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `q${index + 1}-answer`),
      fps
    )
    // v1.0.5: ses klibi yoksa ekran süreleri metin uzunluğundan OTOMATİK hesaplanır
    const qRec = asRecord(_q)
    const opts = asArray<Record<string, unknown>>(qRec.options)
    const qText = `${asString(qRec.question)} ${opts.map((o) => asString(asRecord(o).text)).join(' ')}`
    const aText =
      asString(qRec.explanation) || opts.map((o) => (asRecord(o).correct ? asString(asRecord(o).text) : '')).join('')
    const prompt = clampFrames(Math.max(qAudio + Math.round(0.45 * fps), autoReadFrames(qText, fps, 1.9, 9)), Math.round(1.2 * fps), Math.round(22 * fps))
    const reveal = clampFrames(
      Math.max(revealBase, aAudio + Math.round(0.8 * fps), autoReadFrames(aText, fps, rs.revealSeconds, 10)),
      Math.round(1.6 * fps),
      Math.round(22 * fps)
    )

    const start = cursor
    const countdownStart = start + prompt
    // Tek seferlik beğen/takip et anonsu: YALNIZCA 1. soruda, geri sayım
    // bittikten hemen sonra, cevap açıklanmadan önce. Süre gerçek klipten gelir.
    const cta = index === 0 ? ctaFrames(content, prefix, fps) : 0
    const ctaStart = cta > 0 ? countdownStart + countdown : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const revealStart = ctaEnd ?? countdownStart + countdown
    const end = revealStart + reveal
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })

  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return { fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items }
}

/** Kare bulmaca zaman çizelgesi — her ipucu bir "öğe"dir */
export function buildCrosswordTimeline(
  content: CrosswordContent,
  options: TimelineOptions
): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  const introFrames = Math.round(rs.introSeconds * fps)
  const outroBase = Math.round(2.8 * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))

  const items: ItemTimeline[] = []
  let cursor = introFrames

  asArray<CrosswordClue>(content?.clues).forEach((clueRaw, index) => {
    const prefix = 'c'
    const cueAudio = audioFrames(
      content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `c${index + 1}-question`),
      fps
    )
    const ansAudio = audioFrames(
      content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `c${index + 1}-answer`),
      fps
    )
    const clue = asRecord(clueRaw)
    const letters = Math.max(3, asString(clue.answer, 'CEVAP').length)
    // v1.0.5: klipsiz modda ipucu/cevap süreleri metin uzunluğundan gelir
    const prompt = clampFrames(
      Math.max(cueAudio + Math.round(0.5 * fps), autoReadFrames(asString(clue.clue), fps, 1.9, 8)),
      Math.round(1.2 * fps),
      Math.round(20 * fps)
    )
    // Harflerin akıcı yerleşimi: her harf ~1.5 kare, min 1.6sn
    const fill = clampFrames(
      Math.max(
        Math.round((letters * 1.6 + 10) * 1),
        ansAudio + Math.round(0.7 * fps),
        Math.round((rs.revealSeconds + 0.4) * fps),
        autoReadFrames(asString(clue.answer), fps, rs.revealSeconds, 10)
      ),
      Math.round(1.6 * fps),
      Math.round(24 * fps)
    )
    const start = cursor
    const countdownStart = start + prompt
    // Tek seferlik beğen/takip et anonsu: yalnızca 1. ipucunda, geri sayım
    // bittikten hemen sonra, cevap harfleri açılmadan önce.
    const cta = index === 0 ? ctaFrames(content, prefix, fps) : 0
    const ctaStart = cta > 0 ? countdownStart + countdown : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const revealStart = ctaEnd ?? countdownStart + countdown
    const end = revealStart + fill
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })

  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return { fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items }
}

function content2audio(content: { audio?: Record<string, SyncedAudio> }, key: string): SyncedAudio | undefined {
  if (!content?.audio) return undefined
  return content.audio[key] ?? content.audio[key.replace('-question', '').replace('-answer', '')]
}

/** Belirli bir karede hangi öğe aktif? */
export function itemAtFrame(timeline: Timeline, frame: number): { index: number; phase: 'prompt' | 'countdown' | 'reveal' } | null {
  for (const item of timeline.items) {
    if (frame >= item.start && frame < item.end) {
      if (frame < item.countdownStart) return { index: item.index, phase: 'prompt' }
      if (frame < item.revealStart) return { index: item.index, phase: 'countdown' }
      return { index: item.index, phase: 'reveal' }
    }
  }
  if (frame < timeline.introFrames) return null
  return null
}

/** Kare -> mm:ss.dd biçimi */
export function formatTimecode(frame: number, fps: number): string {
  const totalSeconds = frame / fps
  const m = Math.floor(totalSeconds / 60)
  const s = Math.floor(totalSeconds % 60)
  const cs = Math.floor((totalSeconds % 1) * 100)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

export function secondsPerItem(timeline: Timeline, index: number): number {
  const it = timeline.items[index]
  if (!it) return 0
  return (it.end - it.start) / timeline.fps
}

/* ------------------------------------------------------------------ */
/* İkili Düello                                                        */
/* ------------------------------------------------------------------ */

export function buildDuelTimeline(content: DuelContent, options: TimelineOptions): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  const introFrames = Math.round(rs.introSeconds * fps)
  const outroBase = Math.round(2.6 * fps)
  const revealBase = Math.round(rs.revealSeconds * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))

  const items: ItemTimeline[] = []
  let cursor = introFrames
  asArray<unknown>(content?.items).forEach((_item, index) => {
    const prefix = 'd'
    const qAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `d${index + 1}-question`), fps)
    const aAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `d${index + 1}-answer`), fps)
    // v1.0.5: klipsiz modda otomatik okuma süresi
    const dRec = asRecord(_item)
    const dA = asRecord(dRec.a)
    const dB = asRecord(dRec.b)
    const dText = `${asString(dRec.question)} ${asString(dA.label)} ${asString(dB.label)}`
    const dAnswer = `${asString(dA.label)} ${asString(dA.display)} ${asString(dB.label)} ${asString(dB.display)}`
    const prompt = clampFrames(Math.max(qAudio + Math.round(0.5 * fps), autoReadFrames(dText, fps, 2, 9)), Math.round(1.4 * fps), Math.round(22 * fps))
    const reveal = clampFrames(
      Math.max(revealBase, aAudio + Math.round(0.9 * fps), autoReadFrames(dAnswer, fps, rs.revealSeconds, 10)),
      Math.round(1.8 * fps),
      Math.round(22 * fps)
    )
    const start = cursor
    const countdownStart = start + prompt
    const cta = index === 0 ? ctaFrames(content, prefix, fps) : 0
    const ctaStart = cta > 0 ? countdownStart + countdown : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const revealStart = ctaEnd ?? countdownStart + countdown
    const end = revealStart + reveal
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })
  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return { fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items }
}

/* ------------------------------------------------------------------ */
/* Kronolojik Sıralama                                                 */
/* ------------------------------------------------------------------ */

export function buildOrderTimeline(content: OrderContent, options: TimelineOptions): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  const introFrames = Math.round(rs.introSeconds * fps)
  const outroBase = Math.round(2.6 * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))

  const items: ItemTimeline[] = []
  let cursor = introFrames
  asArray<unknown>(content?.items).forEach((_item, index) => {
    const prefix = 'o'
    const qAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `o${index + 1}-question`), fps)
    const aAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `o${index + 1}-answer`), fps)
    // v1.0.5: klipsiz modda otomatik okuma süresi
    const oRec = asRecord(_item)
    const oEntries = asArray<Record<string, unknown>>(oRec.entries)
    const oText = `${asString(oRec.prompt)} ${oEntries.map((e) => asString(asRecord(e).label)).join(' ')}`
    const oAnswer = oEntries.map((e) => `${asString(asRecord(e).label)} ${asString(asRecord(e).display)}`).join(' ')
    const prompt = clampFrames(Math.max(qAudio + Math.round(0.5 * fps), autoReadFrames(oText, fps, 2, 9)), Math.round(1.4 * fps), Math.round(22 * fps))
    // sıralama animasyonu (~1.6 sn) + değerlerin açılması + ses
    const reveal = clampFrames(
      Math.max(
        Math.round(rs.revealSeconds * fps),
        Math.round(1.6 * fps) + aAudio + Math.round(0.6 * fps),
        autoReadFrames(oAnswer, fps, rs.revealSeconds, 11)
      ),
      Math.round(2.2 * fps),
      Math.round(24 * fps)
    )
    const start = cursor
    const countdownStart = start + prompt
    const cta = index === 0 ? ctaFrames(content, prefix, fps) : 0
    const ctaStart = cta > 0 ? countdownStart + countdown : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const revealStart = ctaEnd ?? countdownStart + countdown
    const end = revealStart + reveal
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })
  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return { fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items }
}

/* ------------------------------------------------------------------ */
/* Bardakta Top                                                        */
/* ------------------------------------------------------------------ */

export const SHELL_SWAP_SECONDS: Record<ShellSpeed, number> = {
  slow: 0.95,
  medium: 0.62,
  fast: 0.4
}

/**
 * v1.0.5: KADEMELİ HIZLANMA — her yeni tur bir öncekinden belirgin biçimde
 * hızlıdır (takas aralığı ve takas animasyonu bu çarpanla kısalır).
 * Çarpanlar tur indeksine göredir: 1. tur tam tempo, 2. tur %18 hızlı,
 * 3. tur %34 hızlı. Zaman çizelgesi ile görsel animasyon AYNI çarpanı kullanır.
 */
export const SHELL_ROUND_SPEEDUP: readonly number[] = [1, 0.82, 0.66]

export function shellRoundSpeedFactor(roundIndex: number): number {
  const i = Math.max(0, Math.round(roundIndex) || 0)
  return SHELL_ROUND_SPEEDUP[Math.min(i, SHELL_ROUND_SPEEDUP.length - 1)]
}

export function shellShuffleSeconds(round: ShellRound | undefined, roundIndex = 0): number {
  const per = (SHELL_SWAP_SECONDS[round?.speed ?? 'medium'] ?? 0.62) * shellRoundSpeedFactor(roundIndex)
  return Math.max(0.8, asNumber(round?.swaps, 1)) * per + 0.4
}

export function buildShellTimeline(content: ShellContent, options: TimelineOptions): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  const introFrames = Math.round(rs.introSeconds * fps)
  const outroBase = Math.round(2.8 * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))

  const items: ItemTimeline[] = []
  let cursor = introFrames
  asArray<ShellRound>(content?.rounds).forEach((roundRaw, index) => {
    const qAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `s${index + 1}-question`), fps)
    const aAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `s${index + 1}-answer`), fps)
    // tur girişi + bardakların kapanması + karıştırma
    const round = asObject<ShellRound>(roundRaw, { id: 'r', label: 'TUR', speed: 'medium', swaps: 4, seed: 1 })
    const shuffle = Math.round(shellShuffleSeconds(round, index) * fps)
    const prompt = clampFrames(
      Math.round(1.4 * fps) + shuffle + Math.max(0, qAudio + Math.round(0.3 * fps) - Math.round(1.4 * fps) - shuffle),
      Math.round(1.6 * fps),
      Math.round(30 * fps)
    )
    const reveal = clampFrames(Math.max(Math.round(2.6 * fps), aAudio + Math.round(0.8 * fps)), Math.round(2 * fps), Math.round(20 * fps))
    const start = cursor
    const countdownStart = start + prompt
    // Beğen/takip et ara ekranı YALNIZCA 1. turda: karıştırma + geri sayım
    // biter, cevap açılmadan hemen önce. Süre gerçek CTA klibinden gelir.
    const cta = index === 0 ? ctaFrames(content, 's', fps) : 0
    const ctaStart = cta > 0 ? countdownStart + countdown : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const revealStart = ctaEnd ?? countdownStart + countdown
    const end = revealStart + reveal
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })
  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return { fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items }
}

/* ------------------------------------------------------------------ */
/* Gazete Kupürü                                                       */
/* ------------------------------------------------------------------ */

export function buildClueTimeline(content: ClueContent, options: TimelineOptions): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  const introFrames = Math.round(rs.introSeconds * fps)
  const outroBase = Math.round(2.6 * fps)
  const revealBase = Math.round(rs.revealSeconds * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))

  const items: ItemTimeline[] = []
  let cursor = introFrames
  asArray<unknown>(content?.items).forEach((_item, index) => {
    const prefix = 'k'
    const qAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `k${index + 1}-question`), fps)
    const aAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `k${index + 1}-answer`), fps)
    // v1.0.5: klipsiz modda otomatik okuma süresi
    const kRec = asRecord(_item)
    const prompt = clampFrames(Math.max(qAudio + Math.round(0.6 * fps), autoReadFrames(asString(kRec.hint), fps, 2.2, 9)), Math.round(1.6 * fps), Math.round(22 * fps))
    const reveal = clampFrames(
      Math.max(revealBase, aAudio + Math.round(1 * fps), autoReadFrames(asString(kRec.name), fps, rs.revealSeconds, 10)),
      Math.round(2 * fps),
      Math.round(22 * fps)
    )
    const start = cursor
    const countdownStart = start + prompt
    // Tek seferlik beğen/takip et anonsu: YALNIZCA 1. soruda, geri sayım
    // bittikten hemen sonra, cevap açıklanmadan önce. Süre gerçek klipten gelir.
    const cta = index === 0 ? ctaFrames(content, prefix, fps) : 0
    const ctaStart = cta > 0 ? countdownStart + countdown : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const revealStart = ctaEnd ?? countdownStart + countdown
    const end = revealStart + reveal
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })
  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return { fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items }
}

/* ------------------------------------------------------------------ */
/* Gazete Kupürü — Çengel Bulmaca (Arrowword)                          */
/* ------------------------------------------------------------------ */

/**
 * Çengel bulmaca zaman çizelgesi. Her kelime bir öğedir:
 * ipucu okunur → geri sayım → (yalnızca 1. kelimede CTA) → harfler ok
 * yönünde tek tek açılır. Kesişen harfler bir kez açıldığında video sonuna
 * kadar kalıcıdır (CrosswordVideo ile aynı kural).
 */
export function buildArrowwordTimeline(
  content: { entries?: unknown; audio?: Record<string, SyncedAudio> },
  options: TimelineOptions
): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  const introFrames = Math.round(rs.introSeconds * fps)
  const outroBase = Math.round(2.8 * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))

  const items: ItemTimeline[] = []
  let cursor = introFrames
  asArray<Record<string, unknown>>(content?.entries).forEach((entry, index) => {
    const prefix = 'a'
    const cueAudio = audioFrames(
      content2audio(content as { audio?: Record<string, SyncedAudio> }, `a${index + 1}-question`),
      fps
    )
    const ansAudio = audioFrames(
      content2audio(content as { audio?: Record<string, SyncedAudio> }, `a${index + 1}-answer`),
      fps
    )
    const letters = Math.max(3, asString(entry?.answer, 'CEVAP').length)
    // v1.0.5: klipsiz modda otomatik okuma süresi
    const prompt = clampFrames(
      Math.max(cueAudio + Math.round(0.5 * fps), autoReadFrames(asString(entry?.clue), fps, 1.9, 8)),
      Math.round(1.2 * fps),
      Math.round(20 * fps)
    )
    const fill = clampFrames(
      Math.max(
        Math.round(letters * 1.6 + 10),
        ansAudio + Math.round(0.7 * fps),
        Math.round((rs.revealSeconds + 0.4) * fps),
        autoReadFrames(asString(entry?.answer), fps, rs.revealSeconds, 10)
      ),
      Math.round(1.6 * fps),
      Math.round(24 * fps)
    )
    const start = cursor
    const countdownStart = start + prompt
    const cta = index === 0 ? ctaFrames(content, prefix, fps) : 0
    const ctaStart = cta > 0 ? countdownStart + countdown : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const revealStart = ctaEnd ?? countdownStart + countdown
    const end = revealStart + fill
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })
  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return { fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items }
}

/* ------------------------------------------------------------------ */
/* Bilgi Çarkı (Quiz Wheel)                                            */
/* ------------------------------------------------------------------ */

/**
 * Bilgi Çarkı zaman çizelgesi. Her harf bir turdur:
 * harf + tanım okunur → geri sayım → (yalnızca İLK harfte CTA) → onay SFX'i
 * + cevap seslendirmesiyle kelime açılır, çarktaki harf yeşile döner.
 */
export function buildPassaparolaTimeline(
  content: { rounds?: unknown; audio?: Record<string, SyncedAudio> },
  options: TimelineOptions
): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  const introFrames = Math.round(rs.introSeconds * fps)
  const outroBase = Math.round(2.8 * fps)
  const revealBase = Math.round(rs.revealSeconds * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))

  const items: ItemTimeline[] = []
  let cursor = introFrames
  asArray<Record<string, unknown>>(content?.rounds).forEach((_round, index) => {
    const prefix = 'p'
    const cueAudio = audioFrames(
      content2audio(content as { audio?: Record<string, SyncedAudio> }, `p${index + 1}-question`),
      fps
    )
    const ansAudio = audioFrames(
      content2audio(content as { audio?: Record<string, SyncedAudio> }, `p${index + 1}-answer`),
      fps
    )
    // v1.0.5: klipsiz modda otomatik okuma süresi
    const pRec = asRecord(_round)
    const prompt = clampFrames(
      Math.max(cueAudio + Math.round(0.5 * fps), autoReadFrames(asString(pRec.clue), fps, 2, 9)),
      Math.round(1.4 * fps),
      Math.round(22 * fps)
    )
    const reveal = clampFrames(
      Math.max(revealBase, ansAudio + Math.round(0.9 * fps), autoReadFrames(asString(pRec.answer), fps, rs.revealSeconds, 10)),
      Math.round(1.8 * fps),
      Math.round(22 * fps)
    )
    const start = cursor
    const countdownStart = start + prompt
    const cta = index === 0 ? ctaFrames(content, prefix, fps) : 0
    const ctaStart = cta > 0 ? countdownStart + countdown : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const revealStart = ctaEnd ?? countdownStart + countdown
    const end = revealStart + reveal
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })
  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return { fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items }
}
