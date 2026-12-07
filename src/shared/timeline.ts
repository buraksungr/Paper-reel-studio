/**
 * Zaman çizelgesi (timeline) motoru.
 *
 * Hem canlı önizleme (Remotion Player) hem de MP4 render'ı aynı fonksiyonu
 * kullanır; böylece önizlemede gördüğünüz kare ile çıkan video birebir aynıdır.
 * Tüm süreler FPS cinsinden tam sayı kareye yuvarlanır.
 */

import { VIDEO } from './theme'
import { asArray, asNumber, asObject, asRecord, asString, sanitizeRender } from './safe'
import { duelWinner } from './duelBalance'
import { clampCountryClues, countryIntroFrames, countryQuestionPhases } from './countryClues'
import { conceptClipSeconds, conceptExtraFrames } from './concept'
import { estimateQuizCtaSeconds, resolveQuizCtaText } from './quizCta'
import type {
  CrosswordClue,
  CrosswordContent,
  DuelContent,
  OrderContent,
  QuizContent,
  RenderSettings,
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
   * Eski alan (v1.0.1): CTA artık ilgili öğenin cevap penceresinde
   * (items[n].ctaStart/ctaEnd) — bu alan her zaman 0.
   */
  introCtaFrames: number
  /** Intro sonrası öğe listesi */
  items: ItemTimeline[]
}

const sec = (frames: number, fps: number) => frames / fps

export { DEFAULT_RENDER } from './safe'

/** Insert the CTA as an additive phase: preserve each answer window and shift later scenes/audio anchors. */
export function insertCtaPhase(timeline: Timeline): Timeline {
  const first = timeline.items.find((item) => item.ctaStart !== undefined && item.ctaEnd !== undefined)
  if (!first || !timeline.items.length) return timeline
  const revealFrames = Math.max(1, first.ctaStart! - first.revealStart)
  const ctaFrames = first.ctaEnd! - first.ctaStart!
  const originalRevealStart = first.revealStart
  const delta = revealFrames
  const items = timeline.items.map((item) => {
    if (item.index === first.index) return { ...item, ctaStart: originalRevealStart, ctaEnd: originalRevealStart + ctaFrames, revealStart: originalRevealStart + ctaFrames, end: item.end + revealFrames }
    const shift = item.start >= first.end ? delta : 0
    return shift ? { ...item, start: item.start + shift, countdownStart: item.countdownStart + shift, revealStart: item.revealStart + shift, ...(item.ctaStart !== undefined ? { ctaStart: item.ctaStart + shift, ctaEnd: item.ctaEnd! + shift } : {}), end: item.end + shift } : item
  })
  const outroStart = timeline.outroStart + delta
  const outroEnd = timeline.outroEnd + delta
  return { ...timeline, items, outroStart, outroEnd, totalFrames: timeline.totalFrames + delta }
}

function clampFrames(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)))
}

function audioFrames(audio: SyncedAudio | undefined, fps: number): number {
  if (!audio?.durationSeconds || !Number.isFinite(audio.durationSeconds)) return 0
  return Math.round(audio.durationSeconds * fps)
}

/**
 * v1.5.5: GİRİŞ (konu kartı) SÜRESİ — 15 şablonun HEPSİ bu fonksiyonu kullanır.
 *
 * Temel süre `render.introSeconds`'tır (v1.5.4 davranışı). KAVRAM ŞERİDİ
 * seslendirilmişse (`concept` klibi varsa) giriş, klibin GERÇEK süresi +
 * `CONCEPT_PAD_SECONDS` kadar uzar; böylece kanal konsepti cümlesi şerit
 * ekrandayken yarıda kesilmez. Klip yoksa / şerit kapalıysa ek süre 0'dır ve
 * zaman çizelgesi eskisiyle BİREBİR aynıdır. Fonksiyon saf/deterministiktir
 * (aynı girdi → aynı kare sayısı).
 */
export function introFramesFor(content: unknown, rs: RenderSettings, fps: number): number {
  const base = Math.round(rs.introSeconds * fps)
  const audio = asRecord(content).audio as Record<string, SyncedAudio> | undefined
  return base + conceptExtraFrames(conceptClipSeconds(audio), fps, rs)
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
  // v1.0.6: Shorts/Reels temposu — kısa sorular ~1.2–1.6 sn, uzun metinler
  // güvenli üst sınıra (varsayılan 2.2 sn) yaslanır; 5–6 sn'lik bekleme YOK.
  const est = 0.4 + chars * 0.02 + words * 0.06
  return Math.min(maxSeconds, Math.max(minSeconds, est))
}

/* ------------------------------------------------------------------ */
/* v1.0.6: TEMPO SEÇİCİ + SIKI OTOMATİK SÜRE PENCERELERİ                */
/* ------------------------------------------------------------------ */

export type TempoMode = 'fast' | 'balanced' | 'slow'

/** Hızlı ~%20 kısaltır, Yavaş ~%25 uzatır (otomatik ekran sürelerinde). */
export const TEMPO_FACTOR: Record<TempoMode, number> = {
  fast: 0.8,
  balanced: 1,
  slow: 1.25
}

export function tempoFactor(render: { tempo?: string } | undefined): number {
  const t = render?.tempo
  return t === 'fast' || t === 'slow' ? TEMPO_FACTOR[t] : TEMPO_FACTOR.balanced
}

/** Geri sayım öncesi soru okuma beklemesi (ses klibi yokken): 1.1–2.2 sn. */
export const AUTO_PROMPT_SECONDS = { min: 1.1, max: 2.2 }

/** Doğru cevap / sonuç ekranı kalışı (ses klibi yokken): 1.7–2.2 sn. */
export const AUTO_REVEAL_SECONDS = { min: 1.7, max: 2.2 }

/** v1.0.5: otomatik okuma süresinin kare karşılığı (tam sayı). */
export function autoReadFrames(text: unknown, fps: number, minSeconds: number, maxSeconds: number, tf = 1): number {
  // v1.0.6: tempo çarpanı TAHMİNİ DE ölçekler (Hızlı ~-%20, Yavaş ~+%25) —
  // yalnızca min/max pencereleri değil, ortadaki metinler de hızlanır/yavaşlar.
  return Math.round(autoReadSeconds(text, minSeconds, maxSeconds) * tf * fps)
}

/**
 * v1.0.5: CTA ara ekranı SESLENDİRMESİZ MODDA DA GÖRÜNÜR.
 *
 * CTA ses klibi varsa süre GERÇEK klip süresidir (+0.25 sn nefes payı);
 * klip yoksa (örn. "Sadece SFX" modu) sabit CTA_FALLBACK_SECONDS kullanılır
 * — kart yumuşak giriş/çıkış animasyonuyla açılır, geçiş efekti çalar ve
 * cevap açıklaması asla CTA'sız başlamaz.
 */
export const CTA_FALLBACK_SECONDS = 2.45

function ctaFrames(content: unknown, prefix: string, fps: number, tf = 1): number {
  const rec = content as { audio?: Record<string, SyncedAudio> }
  const frames = audioFrames(rec?.audio?.[`${prefix}1-cta`], fps)
  const desired = frames > 0 ? frames + Math.round(0.1 * fps) : Math.round(CTA_FALLBACK_SECONDS * tf * fps)
  return clampFrames(desired, Math.round(2 * fps), Math.round(2.5 * fps))
}

/** Quiz's full-message card uses its complete TTS duration, not the legacy 2.5s cap. */
function quizCtaFrames(content: unknown, fps: number, tf: number): number {
  const rec = asRecord(content)
  const audio = asRecord(rec.audio) as Record<string, SyncedAudio>
  const spokenFrames = audioFrames(audio['q1-cta'], fps)
  if (spokenFrames > 0) return spokenFrames + Math.round(0.1 * fps)
  const text = resolveQuizCtaText(undefined, asString(rec.ctaMessage))
  return Math.round(estimateQuizCtaSeconds(text) * tf * fps)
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

/** Bir öğe için geri sayımın bittiği kare; CTA cevaptan sonra gelir. */
export function countdownEndOf(item: ItemTimeline | undefined): number {
  return item?.ctaStart ?? item?.revealStart ?? 0
}

/**
 * v1.5.3 SAHNE-MERKEZLİ GERİ SAYIM RAKAMI.
 *
 * Sayaç YALNIZCA sahnenin kendi geri sayım penceresine bağlıdır:
 *  - Pencere dışındaysa (soru okunurken / cevap açıldıktan sonra) 0 döner —
 *    ekranda rakam DONMAZ (eski sürümde soru okuma fazında statik "3"
 *    görünüyor, uzun sesli sorularda sayaç bozulmuş izlenimi veriyordu).
 *  - Rakamlar pencere boyunca EŞİT aralıklıdır: configuredSeconds adet rakam,
 *    her biri pencerenin tam 1/N'i. Ses kliplerinin süresi, biriken zaman
 *    veya kare yuvarlaması rakamları KAYDIRAMAZ.
 *  - Önizleme ve MP4 render aynı bileşenleri (dolayısıyla bu fonksiyonu)
 *    kullandığı için sayaç her sahnede birebir aynıdır.
 */
export function countdownDigitFor(
  item: ItemTimeline | undefined,
  frame: number,
  configuredSeconds: number
): number {
  if (!item) return 0
  const start = item.countdownStart
  const end = countdownEndOf(item)
  const window = end - start
  const nominal = Math.max(1, Math.round(Number(configuredSeconds) || 1))
  if (window <= 0 || frame < start || frame >= end) return 0
  // Eşit aralık: pencere nominal*fps'ten saparsa bile rakamlar eşit paylaşılır
  const idx = Math.floor(((frame - start) * nominal) / window)
  return Math.max(1, nominal - Math.min(nominal - 1, idx))
}

export interface TimelineOptions {
  render: RenderSettings
  /** Önizleme performansı için kare sayısını sınırla */
  maxSeconds?: number
  /**
   * v1.6.0: audio anahtarı öneki. Yalnızca aynı zaman çizelgesini paylaşan
   * şablonlarda kullanılır (Harita Tanı → Ülkeyi Bil çizelgesi, önek 'mp').
   * Verilmezse şablonun kendi öneki kullanılır.
   */
  audioPrefix?: string
}

/** Çoktan seçmeli yarışma zaman çizelgesi */
export function buildQuizTimeline(
  content: QuizContent,
  options: TimelineOptions
): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  const introFrames = introFramesFor(content, rs, fps) // v1.5.5: + kavram şeridi payı
  const outroBase = Math.round(2.6 * fps)
  const revealBase = Math.round(rs.revealSeconds * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))
  const tf = tempoFactor(rs) // v1.0.6 tempo çarpanı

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
    // v1.0.6: otomatik bekleme tahmini YALNIZCA soru metninden — şıklar ekranda
    // görünür ve 5 sn'lik geri sayım boyunca da okunabilir (1.2–1.6 sn hedefi)
    const qText = asString(qRec.question)
    const aText =
      asString(qRec.explanation) || opts.map((o) => (asRecord(o).correct ? asString(asRecord(o).text) : '')).join('')
    // v1.0.6: klip VARSA ses sürer; YOKSA sıkı otomatik pencere (1.1–2.2 sn)
    const prompt =
      qAudio > 0
        ? clampFrames(qAudio + Math.round(0.45 * fps), Math.round(1.2 * fps), Math.round(22 * fps))
        : clampFrames(
            autoReadFrames(qText, fps, AUTO_PROMPT_SECONDS.min, AUTO_PROMPT_SECONDS.max, tf),
            Math.round(0.9 * fps),
            Math.round(3.2 * fps)
          )
    const reveal =
      aAudio > 0
        ? clampFrames(Math.max(revealBase, aAudio + Math.round(0.8 * fps)), Math.round(1.6 * fps), Math.round(22 * fps))
        : clampFrames(
            autoReadFrames(aText, fps, AUTO_REVEAL_SECONDS.min, AUTO_REVEAL_SECONDS.max, tf),
            Math.round(1.7 * fps),
            Math.round(2.8 * fps)
          )

    const start = cursor
    const countdownStart = start + prompt
    // Tek seferlik beğen/takip et anonsu: YALNIZCA 1. soruda, geri sayım
    // bittikten hemen sonra, cevap açıklanmadan önce. Süre gerçek klipten gelir.
    const cta = index === 0 && Number((content as { partIndex?: number })?.partIndex ?? 1) === 1 ? quizCtaFrames(content, fps, tf) : 0
    const revealStart = countdownStart + countdown
    // Quiz CTA covers the question immediately before answer reveal; the answer waits for the full card/audio window.
    const ctaStart = cta > 0 ? revealStart : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const answerStart = ctaEnd ?? revealStart
    const end = answerStart + reveal
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })

  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return insertCtaPhase({ fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items })
}

/** Kare bulmaca zaman çizelgesi — her ipucu bir "öğe"dir */
export function buildCrosswordTimeline(
  content: CrosswordContent,
  options: TimelineOptions
): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  const introFrames = introFramesFor(content, rs, fps) // v1.5.5: + kavram şeridi payı
  const outroBase = Math.round(2.8 * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))
  const tf = tempoFactor(rs) // v1.0.6 tempo çarpanı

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
    const prompt =
      cueAudio > 0
        ? clampFrames(cueAudio + Math.round(0.5 * fps), Math.round(1.2 * fps), Math.round(20 * fps))
        : clampFrames(
            autoReadFrames(asString(clue.clue), fps, AUTO_PROMPT_SECONDS.min, AUTO_PROMPT_SECONDS.max, tf),
            Math.round(0.9 * fps),
            Math.round(3.2 * fps)
          )
    // Harflerin akıcı yerleşimi; klip yoksa sıkı pencere (1.7–2.2 sn)
    const fill =
      ansAudio > 0
        ? clampFrames(
            Math.max(Math.round((letters * 1.6 + 10) * 1), ansAudio + Math.round(0.7 * fps), Math.round((rs.revealSeconds + 0.4) * fps)),
            Math.round(1.6 * fps),
            Math.round(24 * fps)
          )
        : clampFrames(
            Math.max(Math.round(letters * 1.2), autoReadFrames(asString(clue.answer), fps, AUTO_REVEAL_SECONDS.min, AUTO_REVEAL_SECONDS.max, tf)),
            Math.round(1.6 * fps),
            Math.round(2.8 * fps)
          )
    const start = cursor
    const countdownStart = start + prompt
    // Tek seferlik beğen/takip et anonsu: yalnızca 1. ipucunda, geri sayım
    // bittikten hemen sonra, cevap harfleri açılmadan önce.
    const cta = index === 0 && Number((content as { partIndex?: number })?.partIndex ?? 1) === 1 ? ctaFrames(content, prefix, fps, tf) : 0
    const revealStart = countdownStart + countdown
    const ctaStart = cta > 0 ? revealStart + fill : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const end = ctaEnd ?? revealStart + fill
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })

  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return insertCtaPhase({ fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items })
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
  const introFrames = introFramesFor(content, rs, fps) // v1.5.5: + kavram şeridi payı
  const outroBase = Math.round(2.6 * fps)
  const revealBase = Math.round(rs.revealSeconds * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))
  const tf = tempoFactor(rs) // v1.0.6 tempo çarpanı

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
    // v1.0.6: bekleme tahmini yalnızca sorudan; cevap ekranı KAZANAN tarafın
    // kısa gösteriminden (etiketler ekranda kalır, geri sayımda da okunur)
    const dText = asString(dRec.question)
    const dSideA = { label: asString(dA.label), value: asNumber(dA.value, 0), display: asString(dA.display) }
    const dSideB = { label: asString(dB.label), value: asNumber(dB.value, 0), display: asString(dB.display) }
    const dWinnerSide =
      duelWinner({
        id: '',
        question: dText,
        compare: dRec.compare === 'lower' ? ('lower' as const) : ('higher' as const),
        a: dSideA,
        b: dSideB
      }) === 'A'
        ? dSideA
        : dSideB
    const dAnswer = `${dWinnerSide.label} ${dWinnerSide.display}`
    const prompt =
      qAudio > 0
        ? clampFrames(qAudio + Math.round(0.5 * fps), Math.round(1.4 * fps), Math.round(22 * fps))
        : clampFrames(
            autoReadFrames(dText, fps, AUTO_PROMPT_SECONDS.min, AUTO_PROMPT_SECONDS.max, tf),
            Math.round(0.9 * fps),
            Math.round(3.2 * fps)
          )
    const reveal =
      aAudio > 0
        ? clampFrames(Math.max(revealBase, aAudio + Math.round(0.9 * fps)), Math.round(1.8 * fps), Math.round(22 * fps))
        : clampFrames(
            autoReadFrames(dAnswer, fps, AUTO_REVEAL_SECONDS.min, AUTO_REVEAL_SECONDS.max, tf),
            Math.round(1.7 * fps),
            Math.round(2.8 * fps)
          )
    const start = cursor
    const countdownStart = start + prompt
    const cta = index === 0 && Number((content as { partIndex?: number })?.partIndex ?? 1) === 1 ? ctaFrames(content, prefix, fps, tf) : 0
    const revealStart = countdownStart + countdown
    const ctaStart = cta > 0 ? revealStart + reveal : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const end = ctaEnd ?? revealStart + reveal
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })
  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return insertCtaPhase({ fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items })
}

/* ------------------------------------------------------------------ */
/* Kronolojik Sıralama                                                 */
/* ------------------------------------------------------------------ */

export function buildOrderTimeline(content: OrderContent, options: TimelineOptions): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  const introFrames = introFramesFor(content, rs, fps) // v1.5.5: + kavram şeridi payı
  const outroBase = Math.round(2.6 * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))
  const tf = tempoFactor(rs) // v1.0.6 tempo çarpanı

  const items: ItemTimeline[] = []
  let cursor = introFrames
  const prefix = options?.audioPrefix ?? 'o'
  asArray<unknown>(content?.items).forEach((_item, index) => {
    const qAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `${prefix}${index + 1}-question`), fps)
    const aAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `${prefix}${index + 1}-answer`), fps)
    // v1.0.5: klipsiz modda otomatik okuma süresi
    const oRec = asRecord(_item)
    const oEntries = asArray<Record<string, unknown>>(oRec.entries)
    // v1.0.6: bekleme tahmini yalnızca komut metninden (etiketler ekranda kalır)
    const oText = asString(oRec.prompt)
    const oAnswer = oEntries.map((e) => `${asString(asRecord(e).label)} ${asString(asRecord(e).display)}`).join(' ')
    const prompt =
      qAudio > 0
        ? clampFrames(qAudio + Math.round(0.5 * fps), Math.round(1.4 * fps), Math.round(22 * fps))
        : clampFrames(
            autoReadFrames(oText, fps, AUTO_PROMPT_SECONDS.min, AUTO_PROMPT_SECONDS.max, tf),
            Math.round(0.9 * fps),
            Math.round(3.2 * fps)
          )
    // sıralama animasyonu (~2.2 sn zemin) + klip yoksa sıkı pencere
    const reveal =
      aAudio > 0
        ? clampFrames(Math.max(Math.round(rs.revealSeconds * fps), Math.round(1.6 * fps) + aAudio + Math.round(0.6 * fps)), Math.round(2.2 * fps), Math.round(24 * fps))
        : clampFrames(
            Math.max(Math.round(2.2 * fps), autoReadFrames(oAnswer, fps, AUTO_REVEAL_SECONDS.min, AUTO_REVEAL_SECONDS.max, tf)),
            Math.round(2.2 * fps),
            Math.round(2.8 * fps)
          )
    const start = cursor
    const countdownStart = start + prompt
    const cta = index === 0 && Number((content as { partIndex?: number })?.partIndex ?? 1) === 1 ? ctaFrames(content, prefix, fps, tf) : 0
    const revealStart = countdownStart + countdown
    const ctaStart = cta > 0 ? revealStart + reveal : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const end = ctaEnd ?? revealStart + reveal
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })
  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return insertCtaPhase({ fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items })
}

/* ------------------------------------------------------------------ */
/* Gazete Kupürü                                                       */
/* ------------------------------------------------------------------ */

export function buildClueTimeline(content: ClueContent, options: TimelineOptions): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  const introFrames = introFramesFor(content, rs, fps) // v1.5.5: + kavram şeridi payı
  const outroBase = Math.round(2.6 * fps)
  const revealBase = Math.round(rs.revealSeconds * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))
  const tf = tempoFactor(rs) // v1.0.6 tempo çarpanı

  const items: ItemTimeline[] = []
  let cursor = introFrames
  asArray<unknown>(content?.items).forEach((_item, index) => {
    const prefix = 'k'
    const qAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `k${index + 1}-question`), fps)
    const aAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `k${index + 1}-answer`), fps)
    // v1.0.5: klipsiz modda otomatik okuma süresi
    const kRec = asRecord(_item)
    const prompt =
      qAudio > 0
        ? clampFrames(qAudio + Math.round(0.6 * fps), Math.round(1.6 * fps), Math.round(22 * fps))
        : clampFrames(
            autoReadFrames(asString(kRec.hint), fps, AUTO_PROMPT_SECONDS.min, AUTO_PROMPT_SECONDS.max, tf),
            Math.round(0.9 * fps),
            Math.round(3.2 * fps)
          )
    const reveal =
      aAudio > 0
        ? clampFrames(Math.max(revealBase, aAudio + Math.round(1 * fps)), Math.round(2 * fps), Math.round(22 * fps))
        : clampFrames(
            autoReadFrames(asString(kRec.name), fps, AUTO_REVEAL_SECONDS.min, AUTO_REVEAL_SECONDS.max, tf),
            Math.round(1.7 * fps),
            Math.round(2.8 * fps)
          )
    const start = cursor
    const countdownStart = start + prompt
    // Tek seferlik beğen/takip et anonsu: YALNIZCA 1. soruda, geri sayım
    // bittikten hemen sonra, cevap açıklanmadan önce. Süre gerçek klipten gelir.
    const cta = index === 0 && Number((content as { partIndex?: number })?.partIndex ?? 1) === 1 ? ctaFrames(content, prefix, fps, tf) : 0
    const revealStart = countdownStart + countdown
    const ctaStart = cta > 0 ? revealStart + reveal : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const end = ctaEnd ?? revealStart + reveal
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })
  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return insertCtaPhase({ fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items })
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
  const introFrames = introFramesFor(content, rs, fps) // v1.5.5: + kavram şeridi payı
  const outroBase = Math.round(2.8 * fps)
  const revealBase = Math.round(rs.revealSeconds * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))
  const tf = tempoFactor(rs) // v1.0.6 tempo çarpanı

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
    const prompt =
      cueAudio > 0
        ? clampFrames(cueAudio + Math.round(0.5 * fps), Math.round(1.4 * fps), Math.round(22 * fps))
        : clampFrames(
            autoReadFrames(asString(pRec.clue), fps, AUTO_PROMPT_SECONDS.min, AUTO_PROMPT_SECONDS.max, tf),
            Math.round(0.9 * fps),
            Math.round(3.2 * fps)
          )
    const reveal =
      ansAudio > 0
        ? clampFrames(Math.max(revealBase, ansAudio + Math.round(0.9 * fps)), Math.round(1.8 * fps), Math.round(22 * fps))
        : clampFrames(
            autoReadFrames(asString(pRec.answer), fps, AUTO_REVEAL_SECONDS.min, AUTO_REVEAL_SECONDS.max, tf),
            Math.round(1.7 * fps),
            Math.round(2.8 * fps)
          )
    const start = cursor
    const countdownStart = start + prompt
    const cta = index === 0 && Number((content as { partIndex?: number })?.partIndex ?? 1) === 1 ? ctaFrames(content, prefix, fps, tf) : 0
    const revealStart = countdownStart + countdown
    const ctaStart = cta > 0 ? revealStart + reveal : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const end = ctaEnd ?? revealStart + reveal
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })
  // Kapanış ekranı: sunucu anonsu (outro klibi) varsa ekran süresi GERÇEK KLİP
  // süresine + nefes payına senkronlanır; yoksa temel süre korunur.
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return insertCtaPhase({ fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items })
}

/* ------------------------------------------------------------------ */
/* v1.5.0 — YEDİ YENİ ŞABLON: ORTAK ZAMAN ÇİZELGESİ ÇEKİRDEĞİ           */
/* ------------------------------------------------------------------ */

/**
 * Yeni şablonların hepsi AYNA akışı paylaşır:
 *   giriş kartı → ifade/soru okunur → geri sayım → (yalnız 1. öğede CTA) →
 *   cevap/sonuç açılır → kapanış.
 *
 * Süreler ses kliplerinin GERÇEK uzunluğundan gelir; klip yoksa (Sadece SFX)
 * metin uzunluğundan tahmin edilir ve tempo çarpanıyla ölçeklenir. Böylece
 * sabit dolgu/bekeleme süresi EKLENMEZ ve önizleme ile MP4 birebir aynıdır.
 */
export interface SimpleTimelineConfig {
  /** audio anahtarı öneki (TEMPLATE_META.audioPrefix ile aynı) */
  prefix: string
  /** Ekranda okunan ifade (soru süresini belirler) */
  promptText: (item: Record<string, unknown>, index: number) => string
  /** Cevap anında söylenen/gösterilen metin (cevap süresini belirler) */
  answerText: (item: Record<string, unknown>, index: number) => string
  /**
   * Cevap ekranının animasyon zemini (sn): damga basma, harf karolarının
   * kayması, çizgilerin çizilmesi gibi. Süre = max(zemin, klip + nefes).
   */
  revealFloorSeconds?: number
  /** Kapanış ekranı temel süresi (sn) — outro klibi varsa klip kazanır */
  outroBaseSeconds?: number
}

export function buildSimpleTimeline(
  content: { items?: unknown; audio?: Record<string, SyncedAudio> } | null | undefined,
  options: TimelineOptions,
  cfg: SimpleTimelineConfig
): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  const introFrames = introFramesFor(content, rs, fps) // v1.5.5: + kavram şeridi payı
  const outroBase = Math.round((cfg.outroBaseSeconds ?? 2.6) * fps)
  const revealBase = Math.round(rs.revealSeconds * fps)
  const revealFloor = Math.round((cfg.revealFloorSeconds ?? 1.8) * fps)
  const countdown = Math.max(1, Math.round(rs.countdownSeconds * fps))
  const tf = tempoFactor(rs)
  const prefix = cfg.prefix

  const items: ItemTimeline[] = []
  let cursor = introFrames
  asArray<unknown>(content?.items).forEach((rawItem, index) => {
    const rec = asRecord(rawItem)
    const n = index + 1
    const qAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `${prefix}${n}-question`), fps)
    const aAudio = audioFrames(content2audio(content as unknown as { audio?: Record<string, SyncedAudio> }, `${prefix}${n}-answer`), fps)
    const promptText = asString(cfg.promptText(rec, index))
    const answerText = asString(cfg.answerText(rec, index))
    const prompt =
      qAudio > 0
        ? clampFrames(qAudio + Math.round(0.5 * fps), Math.round(1.2 * fps), Math.round(22 * fps))
        : clampFrames(
            autoReadFrames(promptText, fps, AUTO_PROMPT_SECONDS.min, AUTO_PROMPT_SECONDS.max, tf),
            Math.round(0.9 * fps),
            Math.round(3.2 * fps)
          )
    const reveal =
      aAudio > 0
        ? clampFrames(Math.max(revealBase, revealFloor, aAudio + Math.round(0.8 * fps)), Math.round(1.6 * fps), Math.round(24 * fps))
        : clampFrames(
            Math.max(revealFloor, autoReadFrames(answerText, fps, AUTO_REVEAL_SECONDS.min, AUTO_REVEAL_SECONDS.max, tf)),
            Math.round(1.6 * fps),
            Math.round(3 * fps)
          )
    const start = cursor
    const countdownStart = start + prompt
    // Tek seferlik beğen/takip çağrısı: YALNIZCA 1. öğede (parça bölmede
    // her parçanın ilk öğesine remap edilir — shared/parts)
    const cta = index === 0 && Number((content as { partIndex?: number })?.partIndex ?? 1) === 1 ? ctaFrames(content, prefix, fps, tf) : 0
    const revealStart = countdownStart + countdown
    const ctaStart = cta > 0 ? revealStart + reveal : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const end = ctaEnd ?? revealStart + reveal
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return insertCtaPhase({ fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items })
}

/** Atasözü / Deyim Tamamla — eksik kelimenin harfleri geri sayımda açılır */
export function buildProverbTimeline(content: { items?: unknown } | null | undefined, options: TimelineOptions): Timeline {
  return buildSimpleTimeline(content as never, options, {
    prefix: 'pv',
    promptText: (it) => asString(it.prompt),
    answerText: (it) => asString(it.answer),
    revealFloorSeconds: 2
  })
}

/** Mit mi Gerçek mi — damga animasyonu için ~0.5 sn ek zemin */
export function buildMythTimeline(content: { items?: unknown } | null | undefined, options: TimelineOptions): Timeline {
  return buildSimpleTimeline(content as never, options, {
    prefix: 'my',
    promptText: (it) => asString(it.claim),
    // açıklama SESLENDİRİLMEZ; süre yalnızca damga + cevaptan
    answerText: (it) => (asString(it.verdict) === 'myth' ? 'Mit' : 'Gerçek'),
    revealFloorSeconds: 2.4
  })
}

/** Farklı Olanı Bul — dört kelime sırayla okunur, farklı olan işaretlenir */
export function buildOddTimeline(content: { items?: unknown } | null | undefined, options: TimelineOptions): Timeline {
  return buildSimpleTimeline(content as never, options, {
    prefix: 'od',
    promptText: (it) => asArray<unknown>(it.words).map((w) => asString(w)).join(' '),
    answerText: (it) => {
      const words = asArray<unknown>(it.words).map((w) => asString(w))
      return words[Math.max(0, Math.min(words.length - 1, asNumber(it.oddIndex, 0)))] ?? ''
    },
    revealFloorSeconds: 2.2
  })
}

/** Karışık Harfler — kategori okunur, karolar doğru sıraya kayar */
export function buildAnagramTimeline(content: { items?: unknown } | null | undefined, options: TimelineOptions): Timeline {
  return buildSimpleTimeline(content as never, options, {
    prefix: 'an',
    promptText: (it) => asString(it.category),
    answerText: (it) => asString(it.word),
    // karo kayma animasyonu (8 karoya kadar ~0.9 sn)
    revealFloorSeconds: 2.3
  })
}

/** Eşleştir — kategori + sol sütun okunur, çizgiler sırayla çizilir */
export function buildMatchTimeline(content: { items?: unknown } | null | undefined, options: TimelineOptions): Timeline {
  return buildSimpleTimeline(content as never, options, {
    prefix: 'ma',
    promptText: (it) => {
      const pairs = asArray<Record<string, unknown>>(it.pairs)
      return `${asString(it.category)} ${pairs.map((p) => asString(p.left)).join(' ')}`
    },
    answerText: (it) => asArray<Record<string, unknown>>(it.pairs).map((p) => `${asString(p.left)}, ${asString(p.right)}`).join('. '),
    // 4 çizgi sırayla çizilir → daha uzun sonuç zemini
    revealFloorSeconds: 3.4
  })
}

/**
 * Ülkeyi Bil (v1.5.4'e kadar "Bayrak Tanı") — bayrak GİZLİ başlar, ipuçları
 * sırayla damgalanır, süre bitince keskin bayrak + ülke adı açılır.
 *
 * SÜRE MODELİ (v1.6.0 / 2.2 — önizleme ≡ MP4 ≡ FFmpeg miksi):
 *  • GİRİŞ kartı + kavram cümlesi TOPLAM en fazla 3 sn (`countryIntroFrames`);
 *    kavram klibi daha uzunsa klip KESİLMEZ, tavan klip + nefes payına çıkar.
 *  • İLK ipucu giriş kartı kapanır kapanmaz damgalanır (gecikme 0 sn, tavan 1 sn):
 *    boş "?" beklemesi yoktur.
 *  • İpuçları arası HEDEF 2–2,5 sn (`countryClueGapSeconds`: hızlı 2 / dengeli
 *    2,25 / yavaş 2,5); damgalar soru + geri sayım penceresine eşit aralıklı
 *    oturur (`countryClueStampFrames`).
 *  • İpuçları SESLENDİRİLİYORSA (`fl{n}-question` klibi var) soru fazı klipin
 *    GERÇEK süresidir (+0,4 sn pay) ve klip ASLA kesilmez; kısa klipte bile
 *    damgalar 2 sn'den sık gelmez (soru fazı alt banda uzatılır).
 *  • Bir ülke sorusu (ipuçları + geri sayım + cevap) 14 sn'yi GEÇMEZ: aşım önce
 *    geri sayımdan (2 sn altına inmeden) düşülür (`countryQuestionPhases`).
 *  • Netleşme (unblurSeconds) bu şablonda KULLANILMAZ.
 *  • Her öğe en az FLAG_MIN_PROMPT_FRAMES kare soru fazı alır (kapı kuralı).
 */
export const FLAG_MIN_PROMPT_FRAMES = 58

/**
 * Ülkeyi Bil ve Harita Tanı ORTAK çekirdeği: gizli/açık görsel + kademeli
 * ipucu damgaları. Yalnızca audio öneki değişir ('fl' / 'mp'); süre modeli
 * birebir aynıdır, böylece iki şablon da önizleme ≡ MP4 garantisini korur.
 */
function buildCountryGuessTimeline(
  content: { items?: unknown } | null | undefined,
  options: TimelineOptions,
  prefix: string
): Timeline {
  const rs = sanitizeRender(options?.render)
  const fps = Math.max(15, Math.min(60, Math.round(rs.fps || VIDEO.fps)))
  // v1.6.0 (2.2): giriş kartı + kavram cümlesi TOPLAM en fazla 3 sn — böylece
  // ilk ipucu kart kapanır kapanmaz gelir, boş "?" beklemesi olmaz. Kavram
  // cümlesi seslendiriliyorsa klip asla kesilmez (tavan klip+nefes payına çıkar).
  const introFrames = countryIntroFrames(
    introFramesFor(content, rs, fps), // v1.5.5: + kavram şeridi payı
    conceptClipSeconds((content as unknown as { audio?: Record<string, SyncedAudio> })?.audio),
    fps
  )
  const outroBase = Math.round(2.6 * fps)
  const revealBase = Math.round(rs.revealSeconds * fps)
  const countdownWanted = Math.max(1, Math.round(rs.countdownSeconds * fps))
  const tf = tempoFactor(rs)
  // v1.5.4: ipucu sayısı (3..6) — önizleme ile MP4 aynı sayıyı kullanır
  const clueCount = clampCountryClues(rs.countryClues)

  const items: ItemTimeline[] = []
  let cursor = introFrames
  asArray<unknown>(content?.items).forEach((rawItem, index) => {
    const rec = asRecord(rawItem)
    const n = index + 1
    const audio = content as unknown as { audio?: Record<string, SyncedAudio> }
    const qAudio = audioFrames(content2audio(audio, `${prefix}${n}-question`), fps)
    const aAudio = audioFrames(content2audio(audio, `${prefix}${n}-answer`), fps)
    const answerText = `${asString(rec.country)} ${asString(rec.countryEn)}`
    const reveal =
      aAudio > 0
        ? clampFrames(Math.max(revealBase, aAudio + Math.round(0.9 * fps)), Math.round(1.8 * fps), Math.round(22 * fps))
        : clampFrames(autoReadFrames(answerText, fps, AUTO_REVEAL_SECONDS.min, AUTO_REVEAL_SECONDS.max, tf), Math.round(1.7 * fps), Math.round(2.8 * fps))
    /**
     * v1.6.0 (2.2) SÜRE MODELİ: soru fazı + geri sayım birlikte kurulur.
     *  • ipuçları SESLİ ise soru fazı klipten gelir (klip ASLA kesilmez),
     *  • sessiz ise ipucu aralığı 2–2,5 sn bandına oturtulur,
     *  • her iki durumda soru+geri sayım+cevap toplamı 14 sn'yi geçmez
     *    (aşım önce geri sayımdan, 2 sn altına inmeden düşülür).
     */
    const phases = countryQuestionPhases({
      count: clueCount,
      fps,
      countdown: countdownWanted,
      reveal,
      promptAudio: qAudio,
      minPrompt: FLAG_MIN_PROMPT_FRAMES,
      tempo: rs.tempo
    })
    const prompt = phases.prompt
    const countdown = phases.countdown
    const start = cursor
    const countdownStart = start + prompt
    const cta = index === 0 && Number((content as { partIndex?: number })?.partIndex ?? 1) === 1 ? ctaFrames(content, prefix, fps, tf) : 0
    const revealStart = countdownStart + countdown
    const ctaStart = cta > 0 ? revealStart + reveal : undefined
    const ctaEnd = ctaStart !== undefined ? ctaStart + cta : undefined
    const end = ctaEnd ?? revealStart + reveal
    items.push({ index, start, countdownStart, ctaStart, ctaEnd, revealStart, end })
    cursor = end
  })
  const outroStart = items.length ? cursor : introFrames
  const outroFrames = Math.max(outroBase, outroFramesFor(content, fps, outroBase))
  const outroEnd = outroStart + outroFrames
  const totalFrames = Math.max(outroEnd, introFrames + outroFrames + fps)
  return insertCtaPhase({ fps, totalFrames, introFrames, outroFrames, outroStart, outroEnd, introCtaFrames: 0, items })
}

/* ------------------------------------------------------------------ */
/* v1.6.0 — ALTI YENİ ŞABLON                                           */
/* ------------------------------------------------------------------ */

/** Ülkeyi Bil (v1.5.4'e kadar "Bayrak Tanı") — bayrak gizli başlar, ipuçları damgalanır */
export function buildFlagTimeline(content: { items?: unknown } | null | undefined, options: TimelineOptions): Timeline {
  return buildCountryGuessTimeline(content, options, 'fl')
}

/**
 * Harita Tanı — ülke SİLUETİ baştan görünür (bulanıklaştırma yok), ipuçları
 * Ülkeyi Bil ile AYNI motifle damgalanır, cevap anında ülke adı açılır.
 * Süre modeli birebir aynıdır (`countryQuestionPhases`): giriş ≤ 3 sn, ilk
 * ipucu hemen, ipuçları arası 2–2,5 sn, soru toplamı ≤ 14 sn.
 */
export function buildMapTimeline(content: { items?: unknown } | null | undefined, options: TimelineOptions): Timeline {
  return buildCountryGuessTimeline(content, options, 'mp')
}

/**
 * Sıradaki Sayı — dizi okunur, süre bitince "?" kutusu YEŞİLE döner ve
 * kodda hesaplanan tek doğru sayı açılır.
 */
export function buildSequenceTimeline(content: { items?: unknown } | null | undefined, options: TimelineOptions): Timeline {
  return buildSimpleTimeline(content as never, options, {
    prefix: 'sq',
    promptText: (it) => asString(it.spoken) || asArray<unknown>(it.numbers).map((n) => asString(n)).join(', '),
    answerText: (it) => String(asNumber(it.answer, 0)),
    // kutunun yeşile dönmesi + sayının açılması için zemin
    revealFloorSeconds: 2.1
  })
}

/**
 * Yanlış Hangisi? — üç ifade okunur; cevap anında YALNIZCA harf söylenir,
 * ekranda yanlış kırmızı çarpı alır, diğerleri yeşillenir ve düzeltme cümlesi
 * açılır (düzeltme SESLENDİRİLMEZ, bu yüzden cevap zemini onu okutacak kadar).
 */
export function buildFalseOneTimeline(content: { items?: unknown } | null | undefined, options: TimelineOptions): Timeline {
  return buildSimpleTimeline(content as never, options, {
    prefix: 'fo',
    promptText: (it) => asArray<unknown>(it.statements).map((x) => asString(x)).join('. '),
    // harf seslendirilir ama düzeltme cümlesi ekranda okunur → zemin ondan
    answerText: (it) => asString(it.correction) || asString('ABCÇ'[Math.max(0, Math.min(2, asNumber(it.falseIndex, 0)))]),
    revealFloorSeconds: 2.6
  })
}
