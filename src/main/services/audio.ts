import { BrowserWindow, dialog, ipcMain } from 'electron'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { SettingsStore } from '../store'
import type { SynthPack, SynthPackFile, VoiceClipKind } from '@shared/types'
import type { GeminiErrorReason } from '@shared/apiKeys'
import { peekPoolKey } from './keyPool'
import { getAudioDir, publicAudioDirs, synthesizeVoice } from './tts'
import { ttsCacheGet, ttsCachePut, type TtsCacheKeyParts } from './ttsCache'
import { isGeminiTtsModel } from '@shared/demo'
import { app } from 'electron'
import { TTS_PRONUNCIATION_VERSION } from '@shared/ttsText'
import { ANSWER_CARRIER_VERSION, answerCarrierFailureWarning, cropAnswerCarrierWav, makeAnswerCarrierText, shortAnswerPayload, shouldUseAnswerCarrier } from './answerCarrier'
import { SFX_CATALOG, SFX_COUNTDOWN_FINAL_DEFAULT, SFX_DEFAULTS } from '@shared/sfx'

/* ------------------------------------------------------------------ */
/* SFX üretimi — telifsiz, uygulama içinde sentezlenen efektler        */
/* ------------------------------------------------------------------ */

function writeWavFromSamples(samples: Float32Array, sampleRate: number): Buffer {
  const n = samples.length
  const buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + n * 2, 4)
  buf.write('WAVE', 8)
  buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(sampleRate * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2)
  }
  return buf
}

/** Doğru cevap çanı (üç notalık parlak arpej) */
function correctSfx(sampleRate = 44100): Float32Array {
  const len = 0.9
  const n = Math.round(len * sampleRate)
  const out = new Float32Array(n)
  const notes = [
    { start: 0, freq: 784.0, dur: 0.9 },
    { start: 0.11, freq: 987.77, dur: 0.8 },
    { start: 0.22, freq: 1318.5, dur: 0.7 }
  ]
  for (const note of notes) {
    const s0 = Math.round(note.start * sampleRate)
    const dn = Math.round(note.dur * sampleRate)
    for (let i = 0; i < dn; i++) {
      const idx = s0 + i
      if (idx >= n) break
      const time = i / sampleRate
      const e = Math.exp(-time * 4.2) * Math.min(1, time / 0.004)
      const f = note.freq
      const val =
        Math.sin(2 * Math.PI * f * time) * 0.55 +
        Math.sin(2 * Math.PI * f * 2 * time) * 0.24 * Math.exp(-time * 8) +
        Math.sin(2 * Math.PI * f * 3.01 * time) * 0.12 * Math.exp(-time * 11)
      out[idx] += val * e * 0.32
    }
  }
  return out
}

/** Tik-tak vuruşu */
function tickSfx(freq = 1750, len = 0.055, sampleRate = 44100): Float32Array {
  const n = Math.round(len * sampleRate)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const time = i / sampleRate
    const body = Math.sin(2 * Math.PI * freq * time) * Math.exp(-time * 55)
    const click = Math.sin(2 * Math.PI * freq * 0.5 * time) * Math.exp(-time * 120)
    const nz = (Math.random() * 2 - 1) * Math.exp(-time * 260) * 0.25
    out[i] = (body * 0.7 + click * 0.5 + nz) * Math.exp(-time * 30)
  }
  return out
}

/** Harf yerleşme "pop" efekti */
function letterSfx(sampleRate = 44100): Float32Array {
  const len = 0.09
  const n = Math.round(len * sampleRate)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const time = i / sampleRate
    const sweep = 520 + 900 * Math.exp(-time * 26)
    out[i] = (Math.sin(2 * Math.PI * sweep * time) * 0.7 + (Math.random() * 2 - 1) * 0.16) * Math.exp(-time * 46)
  }
  return out
}

/** Whoosh (geçiş) efekti */
function whooshSfx(sampleRate = 44100): Float32Array {
  const len = 0.55
  const n = Math.round(len * sampleRate)
  const out = new Float32Array(n)
  let lp = 0
  for (let i = 0; i < n; i++) {
    const time = i / sampleRate
    const env = Math.sin(Math.PI * Math.min(1, time / len)) ** 2
    const noise = Math.random() * 2 - 1
    lp = lp * 0.86 + noise * 0.14
    const sweepTone = Math.sin(2 * Math.PI * (240 + 620 * (time / len)) * time) * 0.25
    out[i] = (lp * 1.5 + sweepTone) * env * 0.5
  }
  return out
}

/** Kalem/kağıt çizme sesi */
function pencilSfx(sampleRate = 44100): Float32Array {
  const len = 0.85
  const n = Math.round(len * sampleRate)
  const out = new Float32Array(n)
  let bp = 0
  for (let i = 0; i < n; i++) {
    const time = i / sampleRate
    const prog = i / n
    const nz = Math.random() * 2 - 1
    const cut = 0.25 + 0.2 * Math.sin(2 * Math.PI * 7 * time) + 0.12 * Math.sin(2 * Math.PI * 13.7 * time)
    bp += Math.max(0.02, cut) * (nz - bp)
    const scratch = bp * (0.6 + 0.4 * Math.sin(2 * Math.PI * 31 * time + Math.sin(2 * Math.PI * 5.3 * time) * 3))
    const grit = nz * 0.18 * Math.exp(-((prog * 9) % 1) * 3)
    const stroke = Math.sin(Math.PI * Math.min(1, prog * 1.15)) ** 0.8
    out[i] = (scratch * 0.8 + grit) * stroke * 0.4
  }
  return out
}

/** Süre doldu gongu */
function gongSfx(sampleRate = 44100): Float32Array {
  const len = 1.15
  const n = Math.round(len * sampleRate)
  const out = new Float32Array(n)
  const partials = [
    { f: 392, a: 0.5, d: 3.4 },
    { f: 587.3, a: 0.3, d: 4.4 },
    { f: 784, a: 0.2, d: 5.6 },
    { f: 1174.7, a: 0.1, d: 7.5 },
    { f: 196, a: 0.35, d: 2.6 }
  ]
  for (let i = 0; i < n; i++) {
    const time = i / sampleRate
    let v = 0
    for (const p of partials) v += Math.sin(2 * Math.PI * p.f * time + Math.sin(2 * Math.PI * p.f * 0.5 * time) * 0.4) * p.a * Math.exp(-time * p.d)
    const strike = Math.exp(-time * 40) * (Math.random() * 2 - 1) * 0.3
    out[i] = (v * 0.5 + strike) * Math.min(1, time / 0.004) * 0.62
  }
  return out
}

/** Bardak kayma/sürtünme */
function slideSfx(sampleRate = 44100): Float32Array {
  const len = 0.42
  const n = Math.round(len * sampleRate)
  const out = new Float32Array(n)
  let lp = 0
  for (let i = 0; i < n; i++) {
    const time = i / sampleRate
    const prog = i / n
    const nz = Math.random() * 2 - 1
    lp += (0.08 + prog * 0.42) * (nz - lp)
    const tone = Math.sin(2 * Math.PI * (160 + prog * 240) * time) * 0.16
    out[i] = (lp * 1.1 + tone) * Math.sin(Math.PI * prog) ** 1.6 * 0.4
  }
  return out
}

/** Kağıt hışırtısı */
function paperSfx(sampleRate = 44100): Float32Array {
  const len = 0.7
  const n = Math.round(len * sampleRate)
  const out = new Float32Array(n)
  let lp = 0
  for (let i = 0; i < n; i++) {
    const time = i / sampleRate
    const prog = i / n
    const nz = Math.random() * 2 - 1
    lp += 0.35 * (nz - lp)
    const hp = nz - lp
    const burst = Math.max(0, Math.sin(2 * Math.PI * 4.2 * time + 1.1)) ** 6 + Math.max(0, Math.sin(2 * Math.PI * 6.7 * time)) ** 10 * 0.7
    out[i] = hp * (0.5 + burst) * Math.sin(Math.PI * Math.min(1, prog * 1.05)) ** 1.2 * 0.42
  }
  return out
}

/** Deklanşör */
function shutterSfx(sampleRate = 44100): Float32Array {
  const len = 0.28
  const n = Math.round(len * sampleRate)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const time = i / sampleRate
    const click1 = Math.exp(-time * 260) * (Math.random() * 2 - 1) * 0.7 + Math.sin(2 * Math.PI * 2400 * time) * Math.exp(-time * 300) * 0.5
    const t2 = Math.max(0, time - 0.11)
    const click2 = Math.exp(-t2 * 220) * (Math.random() * 2 - 1) * 0.55 + Math.sin(2 * Math.PI * 1700 * t2) * Math.exp(-t2 * 260) * 0.4
    out[i] = (click1 + click2) * 0.5
  }
  return out
}

/**
 * Kapanış (outro) jingle'ı — hafif bir "tamamlandı" efekti.
 * v1.0.3: kapanış ekranı açılırken çalar; sunucu kapanış anonsuyla çakışmayacak
 * kadar kısa ve alçak seviyededir.
 */
function finishSfx(sampleRate = 44100): Float32Array {
  const len = 1.15
  const n = Math.round(len * sampleRate)
  const out = new Float32Array(n)
  const notes = [
    { start: 0, freq: 523.25, dur: 0.62 },
    { start: 0.13, freq: 783.99, dur: 0.72 },
    { start: 0.27, freq: 1046.5, dur: 0.86 }
  ]
  for (const note of notes) {
    const s0 = Math.round(note.start * sampleRate)
    const dn = Math.round(note.dur * sampleRate)
    for (let i = 0; i < dn; i++) {
      const idx = s0 + i
      if (idx >= n) break
      const time = i / sampleRate
      const e = Math.exp(-time * 3.6) * Math.min(1, time / 0.006)
      const f = note.freq
      const val =
        Math.sin(2 * Math.PI * f * time) * 0.5 +
        Math.sin(2 * Math.PI * f * 2 * time) * 0.18 * Math.exp(-time * 6) +
        Math.sin(2 * Math.PI * f * 3.02 * time) * 0.08 * Math.exp(-time * 9)
      out[idx] += val * e * 0.2
    }
  }
  // üst parıltı (shimmer) — kağıt/jingle hissi
  for (let i = 0; i < n; i++) {
    const time = i / sampleRate
    const prog = i / n
    const nz = Math.random() * 2 - 1
    const bell = Math.sin(2 * Math.PI * (2093 + 500 * prog) * time) * 0.05
    out[i] += (nz * 0.05 + bell) * Math.exp(-time * 5.5) * Math.sin(Math.PI * Math.min(1, prog * 1.1))
  }
  return out
}

/** SFX klasörü (bundle public/sfx). */
export function sfxDir(): string {
  return join(getAudioDir(), '..', 'sfx')
}

/**
 * v1.0.6: 'sfx:preview' için izinli dosya adları — katalog seçenekleri +
 * legacy varsayılanlar. Yol ayrıştırma saldırısına karşı salt-beyaz liste.
 */
const SFX_PREVIEW_ALLOWED = new Set<string>([
  ...SFX_CATALOG.flatMap((c) => c.options.map((o) => o.file)),
  ...Object.values(SFX_DEFAULTS).flat(),
  SFX_COUNTDOWN_FINAL_DEFAULT,
  'pencil.wav',
  'shutter.wav',
  'slide.wav',
  'letter.wav'
])

/** v1.0.6: sağ paneldeki ▶ Dinle düğmesi için wav baytlarını döndürür. */
export function sfxPreviewBytes(file: unknown): Uint8Array {
  const name = String(file ?? '').replace(/[^a-zA-Z0-9.\-]/g, '')
  if (!SFX_PREVIEW_ALLOWED.has(name)) return new Uint8Array()
  const p = join(sfxDir(), name)
  if (!existsSync(p)) return new Uint8Array()
  const buf = readFileSync(p)
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
}

/** Bundle public/sfx altına eksik efekt dosyalarını yazar. */
export function ensureSfx(): { dir: string; files: string[] } {
  const dir = sfxDir()
  mkdirSync(dir, { recursive: true })
  const files: Array<[string, Float32Array]> = [
    ['tick.wav', tickSfx()],
    ['tick-final.wav', tickSfx(2100, 0.09)],
    ['correct.wav', correctSfx()],
    ['letter.wav', letterSfx()],
    ['whoosh.wav', whooshSfx()],
    ['pencil.wav', pencilSfx()],
    ['gong.wav', gongSfx()],
    ['slide.wav', slideSfx()],
    ['paper.wav', paperSfx()],
    ['shutter.wav', shutterSfx()],
    ['finish.wav', finishSfx()]
  ]
  const written: string[] = []
  for (const [name, samples] of files) {
    const p = join(dir, name)
    if (!existsSync(p)) {
      writeFileSync(p, writeWavFromSamples(samples, 44100))
      written.push(name)
    }
  }
  return { dir, files: written }
}

/* ------------------------------------------------------------------ */
/* IPC                                                                 */
/* ------------------------------------------------------------------ */

export interface SynthRequest {
  engine: 'gemini' | 'edge'
  language?: 'tr' | 'en'
  voice: string
  rate: number
  volume: number
  apiKey?: string
  model?: string
  items: Array<{ key: string; kind: VoiceClipKind; text: string }>
  /**
   * v1.0.3: yalnızca bu anahtarları üret — "↻ Bu klibi yenile" ve
   * "Eksikleri Tamamla" kısmi üretim yapar, tüm videoyu yeniden
   * seslendirmez. Boş/undefined → tüm liste.
   */
  onlyKeys?: string[]
  /** v1.0.4: ücretsiz Google AI Studio anahtar havuzu (rotasyonlu kullanım) */
  apiKeys?: string[]
  /**
   * v1.5.3 SES KİLİTİ: model bir kez seçildi mi zincir KAPANIR — tüm
   * klipler aynı model+sesle üretilir, geçici hatada aynı model bekleyip
   * yeniden denenir (başka model/ses/motora sessiz geçiş YOK).
   */
  modelLock?: boolean
  /** v1.5.3: önbelleği ATLA — "↻ Bu klibi yenile" gerçekten yeniden üretir */
  force?: boolean
}

/* ------------------------------------------------------------------ */
/* Ücretsiz katman temposu (RPM/dakika limitleri)                      */
/* ------------------------------------------------------------------ */

/** Klipler arası temel bekleme — eşzamanlı istek yok, sıra sıra gider. */
export const SYNTH_PACING_MS = 750
/** Beklemeye eklenen rastgele pay (limit penceresiyle rezonansı kırar). */
export const SYNTH_PACING_JITTER_MS = 350
/**
 * 429/503/RPM limiti sonrası KADEMELİ bekleme (aynı klip için ek denemeler).
 * Ücretsiz Gemini katmanında dakikalık yoğunluk limiti birkaç saniyede açılır.
 */
export const SYNTH_BACKOFF_MS = [2500, 6000, 12000]
/** Yoğunluk hatası görülünce sonraki kliplerin temposunu bu kadar yavaşlat. */
export const SYNTH_THROTTLE_STEPS = [1, 1.8, 2.6, 3.4]
/**
 * Farklı bir API anahtarına rotasyon yapılırken beklenen kısa süre.
 * Kota ANAHTAR BAŞINA olduğu için yeni anahtarda RPM beklemesi gerekmez.
 */
export const SYNTH_ROTATE_PACING_MS = 120

/** Klip başına tempo: temel + jitter + (varsa) yoğunluk çarpanı. */
export function synthPacingMs(throttleIndex: number): number {
  const step = SYNTH_THROTTLE_STEPS[Math.max(0, Math.min(SYNTH_THROTTLE_STEPS.length - 1, throttleIndex))] ?? 1
  return Math.round((SYNTH_PACING_MS + Math.random() * SYNTH_PACING_JITTER_MS) * step)
}

/** Yoğunluk/limit hatası mı? (kademeli backoff + model zinciri bunu gerektirir) */
export function isRateLimitedTtsError(message: string | undefined): boolean {
  const msg = message ?? ''
  return /429|too many requests|resource exhausted|quota|rate.?limit|rpm|requests per minute|503|high demand|overloaded|unavailable|zaman aşımı|timeout|fetch failed|econn/i.test(msg)
}

/** Üretim sırasında klip başına çağrılan seslendirme fonksiyonu (test için değiştirilebilir). */
export type SynthFn = (
  opts: {
    engine: 'gemini' | 'edge'
    voice: string
    rate: number
    volume: number
    text: string
    language?: 'tr' | 'en'
    fileName: string
    apiKey?: string
    apiKeys?: string[]
    model?: string
    /** v1.5.3: ses kilidi — zincir kapalı, yalnız bu model */
    modelLock?: boolean
    /** v1.0.7: iptal sinyali (Durdur düğmesi) */
    signal?: AbortSignal
  },
  settings: unknown
) => Promise<{
  ok: boolean
  file?: string
  durationSeconds?: number
  engine?: 'gemini' | 'edge' | 'sapi'
  error?: string
  /** v1.0.4: gerçek HTTP kodu + model + anahtar numarası + neden */
  errorDetail?: string
  httpStatus?: number
  model?: string
  keyIndex?: number
  reason?: GeminiErrorReason
}>

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/**
 * v1.0.7: aktif seslendirme iptal tokeni. "Durdur" düğmesi `synth:cancel`
 * üzerinden bunu tetikler; runSynthPack hem klipler ARASINDA hem beklemelerde
 * hem de (Gemini'de) uçuş halindeki fetch isteğinde iptali görür. Kısmi
 * sonuçlar (üretebilmiş klipler) korunur.
 */
let activeSynthAbort: AbortController | null = null

/** Seslendirmeyi durdur — aktif paket varsa true döner. */
export function cancelSynthPack(): boolean {
  if (activeSynthAbort) {
    activeSynthAbort.abort()
    return true
  }
  return false
}

/**
 * Ses paketini üretir (IPC handler'ın saf çekirdeği).
 *
 * ÜCRETSİZ KATMAN STRATEJİSİ (v1.0.3):
 *  1) Klipler SIRAYLA, aralarında tempo bekleyerek üretilir (eşzamanlı istek yok).
 *  2) 429/503/RPM limiti → KADEMELİ backoff (2.5 sn → 6 sn → 12 sn) ile aynı
 *     klip yeniden denenir; ttsCore içindeki ücretsiz model zinciri de bir alt
 *     modele iner. Edge TTS'e OTOMATİK GEÇİLMEZ.
 *  3) Yoğunluk hatası görülürse SONRAKI kliplerin temposu da yavaşlatılır.
 *  4) Boş/kısa/sessiz klip BAŞARISIZ sayılır (tts.ts sıkı doğrulaması) ve
 *     `missing` listesine yazılır.
 */
export async function runSynthPack(
  req: SynthRequest,
  settings: unknown,
  synth: SynthFn = synthesizeVoice as unknown as SynthFn,
  sleep: (ms: number) => Promise<void> = defaultSleep
): Promise<SynthPack> {
  // Normalize once at the pack boundary so cache lookup, synthesis, metadata,
  // and the persistent voice lock all agree on an explicit language.
  const settingsLanguage = (settings as { language?: unknown } | null)?.language
  req = { ...req, language: req.language ?? (settingsLanguage === 'en' ? 'en' : 'tr') }
  const files: SynthPackFile[] = []
  const warnings: string[] = []
  const missing: string[] = []
  const details: string[] = []
  const usedKeyIndexes = new Set<number>()
  const usedModels = new Set<string>()
  // Efekt dosyaları eksikse üretilir; bu adım seslendirmeyi ASLA durdurmaz.
  try {
    ensureSfx()
  } catch {
    /* efektler opsiyonel — sunucu klipleri öncelikli */
  }

  const only = Array.isArray(req?.onlyKeys) && req.onlyKeys.length > 0 ? new Set(req.onlyKeys) : null
  const items = (req?.items ?? []).filter((it) => it && it.key && (only ? only.has(it.key) : true))
  let throttle = 0
  let index = 0
  let lastKeyIndex = -1

  // v1.5.3 SES KİLİTİ — paket İÇİ model sabitleme:
  //  * Kilitli TTS modeli geldiyse (renderer'daki kalıcı kilit) İLK klipten
  //    itibaren zincir kapalı: modelLock=true, yalnız o model denenir.
  //  * Kilit yoksa zincir YALNIZCA ilk başarılı klip için çalışır; başarılı
  //    model anında kilitlenir ve paketin KALANINDA başka modele geçilmez.
  let packModel =
    req.engine === 'edge' ? 'edge' : isGeminiTtsModel(req.model) ? String(req.model).trim() : ''
  const lockActive = () => req.engine === 'edge' || packModel !== ''
  let quotaStopped: { reason: string; message: string } | null = null

  // v1.5.3 KALICI ÖNBELLEK (userData/tts-cache): aynı metin+ses+model+dil
  // bir daha API'ye çıkmaz. force=true (tek klip yenileme) önbelleği atlar.
  let cacheDir = ''
  try {
    cacheDir = join(app.getPath('userData'), 'tts-cache')
  } catch {
    cacheDir = ''
  }
  const usesAnswerCarrier = (kind: VoiceClipKind, text: string) => shouldUseAnswerCarrier(req.engine, req.language, kind, text)
  const cacheParts = (text: string, kind?: VoiceClipKind): TtsCacheKeyParts => ({
    engine: req.engine,
    model: packModel,
    voice: req.voice,
    language: req.language ?? 'tr',
    rate: req.rate,
    volume: req.volume,
    text,
    pronunciationVersion: TTS_PRONUNCIATION_VERSION,
    style: kind && usesAnswerCarrier(kind, text) ? ANSWER_CARRIER_VERSION : ''
  })
  const cacheUsable = () => Boolean(cacheDir) && req.force !== true

  // v1.0.7: DURDUR tokeni — bu paket için benzersiz; finally'de temizlenir
  const abort = new AbortController()
  activeSynthAbort = abort
  /**
   * Beklemeyi TEK `sleep(ms)` çağrısıyla uyur ama abort olayında ANINDA
   * çözülür (tempo/backoff değerleri testlerde birebir görünür kalır).
   * Dönen değer: bekleme iptal nedeniyle mi kesildi?
   */
  const sleepOrCancel = (ms: number): Promise<boolean> =>
    new Promise<boolean>((resolve) => {
      if (abort.signal.aborted) {
        resolve(true)
        return
      }
      let done = false
      const onAbort = () => {
        if (!done) {
          done = true
          resolve(true)
        }
      }
      abort.signal.addEventListener('abort', onAbort, { once: true })
      void sleep(ms).then(() => {
        if (!done) {
          done = true
          abort.signal.removeEventListener('abort', onAbort)
          resolve(abort.signal.aborted)
        }
      })
    })

  try {
  for (const item of items) {
    if (abort.signal.aborted) break
    if (index++ > 0) {
      // v1.0.4 AKILLI PACING: farklı bir API anahtarına rotasyon yapılıyorsa
      // RPM koruma beklemesi GEREKSİZ (kota anahtar başına) → kısa geçiş;
      // aynı anahtar ardışık kullanılacaksa tam tempo uygulanır.
      const next = peekPoolKey()
      const rotated = next !== null && next.index !== lastKeyIndex && lastKeyIndex >= 0
      if (await sleepOrCancel(rotated ? SYNTH_ROTATE_PACING_MS : synthPacingMs(throttle))) break
    }
    // v1.5.3: ÖNBELLEK VURUŞU → 0 API isteği, klip anında hazır
    if (cacheUsable() && lockActive()) {
      const hit = ttsCacheGet(cacheDir, cacheParts(item.text, item.kind))
      if (hit) {
        try {
          let rel = ''
          for (const dir of publicAudioDirs()) {
            mkdirSync(dir, { recursive: true })
            const target = join(dir, `${req.engine}-${item.key}.wav`)
            copyFileSync(hit.file, target)
            rel ||= `audio/${req.engine}-${item.key}.wav`
          }
          if (rel) {
            files.push({
              key: item.key,
              kind: item.kind,
              file: rel,
              durationSeconds: hit.durationSeconds,
              engine: (hit.engine ?? req.engine) as 'gemini' | 'edge',
              status: 'ok',
              cached: true,
              model: hit.model,
              voice: hit.voice ?? req.voice,
              language: (hit.language ?? req.language ?? 'tr') as 'tr' | 'en'
            })
            continue
          }
        } catch {
          /* kopyalama başarısız → normal üretim yoluna düş */
        }
      }
    }
    let result: Awaited<ReturnType<SynthFn>> | null = null
    const answerPayload = usesAnswerCarrier(item.kind, item.text) ? shortAnswerPayload(item.text) : ''
    const useAnswerCarrier = Boolean(answerPayload)
    let lastError = 'ses üretilemedi'
    let lastDetail = ''
    for (let attempt = 0; attempt <= SYNTH_BACKOFF_MS.length; attempt++) {
      if (abort.signal.aborted) break
      result = await synth(
        {
          engine: req.engine,
          voice: req.voice,
          rate: req.rate,
          volume: req.volume,
          text: useAnswerCarrier ? makeAnswerCarrierText(answerPayload) : item.text,
          language: req.language,
          fileName: `${req.engine}-${item.key}`,
          apiKey: req.apiKey,
          apiKeys: req.apiKeys,
          // v1.5.3: kilitli model — zincir yalnız kilit YOKKEN ve İLK klip için
          model: req.engine === 'edge' ? req.model : packModel || req.model,
          modelLock: req.engine !== 'edge' && packModel !== '',
          // v1.0.7: uçuş halindeki Gemini fetch'i de iptal edilebilir
          signal: abort.signal
        },
        settings
      )
      if (abort.signal.aborted) break
      if (result?.ok && result.file) break
      lastError = String(result?.error ?? 'ses üretilemedi').split('\n')[0]
      lastDetail = String(result?.errorDetail ?? lastError).split('\n')[0]
      const limited =
        isRateLimitedTtsError(`${lastError} ${lastDetail}`) ||
        result?.reason === 'quota-rpm' ||
        result?.reason === 'quota-rpd' ||
        result?.reason === 'busy'
      if (limited) throttle = Math.min(throttle + 1, SYNTH_THROTTLE_STEPS.length - 1)
      // Yalnızca yoğunluk/limit hatalarında kademeli bekleme + ek deneme.
      // (Anahtar rotasyonu zaten geminiTts içinde ANINDA yapılır; buradaki
      // bekleme TÜM anahtarlar soğuduğunda devreye girer.)
      if (!limited || attempt >= SYNTH_BACKOFF_MS.length) break
      if (await sleepOrCancel(SYNTH_BACKOFF_MS[attempt])) break
    }
    if (abort.signal.aborted) break

    if (result?.ok && result.file) {
      if (useAnswerCarrier && (result.durationSeconds ?? 0) > 0) {
        const audioDirs = publicAudioDirs()
        const audioPath = join(audioDirs[0] ?? getAudioDir(), `${req.engine}-${item.key}.wav`)
        // SynthFn test doubles may report success without materializing WAV bytes;
        // actual synthesizeVoice always writes this file before returning success.
        // Provider implementations write the WAV before returning success; test doubles
        // may intentionally return virtual file paths without materializing media.
        const crop = existsSync(audioPath)
          ? await cropAnswerCarrierWav(audioPath, result.durationSeconds ?? 0)
          : null
        if (!crop) {
          // Virtual result in a unit-test harness; no playable carrier clip exists.
        } else if (crop.cropped) {
          result.durationSeconds = crop.durationSeconds
          for (const dir of audioDirs.slice(1)) {
            mkdirSync(dir, { recursive: true })
            copyFileSync(audioPath, join(dir, `${req.engine}-${item.key}.wav`))
          }
        } else {
          const warning = answerCarrierFailureWarning(item.key, crop.reason)
          warnings.push(warning)
          console.warn(`[TTS answer crop] ${warning}`)
          // Never expose or persist a carrier sentence if answer extraction failed.
          missing.push(item.key)
          details.push(warning)
          files.push({ key: item.key, kind: item.kind, file: '', durationSeconds: 0, status: 'failed', error: warning, errorDetail: warning, model: result.model, voice: req.voice, language: req.language ?? 'tr' })
          continue
        }
      }
      if (throttle > 0) throttle = Math.max(0, throttle - 1)
      if (typeof result.keyIndex === 'number' && result.keyIndex >= 0) {
        usedKeyIndexes.add(result.keyIndex)
        lastKeyIndex = result.keyIndex
      }
      if (result.model) usedModels.add(result.model)
      // v1.5.3: İLK başarılı klip model kilidini kurar — paketin kalanı ve
      // sonraki tüm üretimler (eksik tamamlama, parçalar, yeniden açılış)
      // aynı model+sesi kullanır.
      if (req.engine !== 'edge' && !packModel && result.model && isGeminiTtsModel(result.model)) {
        packModel = String(result.model).trim()
      }
      const dur = result.durationSeconds ?? 0
      // v1.5.3 SÜRE DENETİMİ: metne göre beklenen pencerenin çok dışında
      // kalan klipler uyarıyla işaretlenir (kesik/uzatılmış üretim).
      const words = String(item.text ?? '').trim().split(/\s+/).filter(Boolean).length
      const expected = Math.max(0.8, Math.min(12, words * 0.5))
      const durationWarning = dur > 0 && (dur < expected * 0.4 || dur > expected * 2.5 + 1.5)
      if (durationWarning) {
        warnings.push(
          `${item.key}: klip süresi olağan dışı (${dur.toFixed(2)} sn, beklenen ~${expected.toFixed(1)} sn)`
        )
      }
      files.push({
        key: item.key,
        kind: item.kind,
        file: result.file,
        durationSeconds: dur,
        engine: result.engine,
        status: 'ok',
        model: result.model,
        voice: req.voice,
        language: req.language ?? 'tr',
        durationWarning: durationWarning || undefined,
        usedKeyIndex: typeof result.keyIndex === 'number' && result.keyIndex >= 0 ? result.keyIndex : undefined
      })
      // v1.5.3: kalıcı önbelleğe yaz (aynı klip bir daha kredi harcamaz)
      if (cacheUsable() && lockActive() && dur > 0) {
        try {
          const abs = join(publicAudioDirs()[0] ?? getAudioDir(), `${req.engine}-${item.key}.wav`)
          ttsCachePut(cacheDir, cacheParts(item.text, item.kind), abs, {
            durationSeconds: dur,
            model: result.model ?? packModel,
            voice: req.voice,
            engine: req.engine,
            language: req.language ?? 'tr'
          })
        } catch {
          /* önbellek yazılamadı → üretim akışı etkilenmez */
        }
      }
    } else {
      missing.push(item.key)
      const detail = lastDetail || lastError
      warnings.push(`${item.key}: ${detail}`)
      details.push(detail)
      files.push({
        key: item.key,
        kind: item.kind,
        file: '',
        durationSeconds: 0,
        status: 'failed',
        error: lastError,
        errorDetail: detail,
        httpStatus: result?.httpStatus,
        model: result?.model,
        keyIndex: result?.keyIndex,
        reason: result?.reason
      })
      // v1.5.3 KOTA DURDURMASI: günlük/dakikalık kota bittiğinde kalan
      // klipleri üst üste denemek zaman+kredi kaybı. Üretim DURUR; üretilenler
      // saklanır; kalanlar 'pending' işaretlenir ve eksik listesine girer.
      // Eksikler ASLA başka ses/modelle doldurulmaz — "Kaldığı yerden
      // devam et" aynı kilitle yalnız eksikleri üretir.
      if (result?.reason === 'quota-rpd' || result?.reason === 'quota-rpm') {
        const engineLabel = req.engine === 'gemini' ? 'Gemini TTS' : 'Edge TTS'
        quotaStopped = {
          reason: result.reason,
          message: `${engineLabel} kotası bitti (${result.reason === 'quota-rpd' ? 'günlük limit' : 'dakikalık limit'}): üretim durduruldu.`
        }
        const pos = items.indexOf(item)
        for (const rest of items.slice(pos + 1)) {
          missing.push(rest.key)
          files.push({
            key: rest.key,
            kind: rest.kind,
            file: '',
            durationSeconds: 0,
            status: 'pending',
            error: quotaStopped.message,
            reason: result.reason
          })
        }
        break
      }
    }
  }

  } finally {
    if (activeSynthAbort === abort) activeSynthAbort = null
  }
  const cancelled = abort.signal.aborted

  const made = files.filter((f) => Boolean(f.file) && f.status === 'ok').length
  const engineLabel = req.engine === 'gemini' ? 'Gemini TTS' : 'Edge TTS (elle seçildi)'
  const usedKeys = usedKeyIndexes.size
  const modelList = Array.from(usedModels)
  // Başarıda bile hangi anahtar/model kullanıldı kısaca raporlanır
  const usage =
    usedKeys > 0
      ? ` · ${usedKeys} anahtar kullanıldı${modelList.length ? ` (${modelList.join(', ')})` : ''}`
      : modelList.length
        ? ` · ${modelList.join(', ')}`
        : ''
  const uniqDetails = Array.from(new Set(details))
  const lock = packModel
    ? { engine: req.engine, model: packModel, voice: req.voice, language: (req.language ?? 'tr') as 'tr' | 'en' }
    : null
  const summary =
    items.length === 0
      ? 'Seslendirilecek satır yok.'
      : quotaStopped
        ? `${made}/${items.length} klip üretildi (${engineLabel}) · ${quotaStopped.message} Üretilen klipler saklandı; ${missing.length} klip eksik kaldı. Eksikler BAŞKA SESLE DOLDURULMAZ — kota yenilenince "Kaldığı yerden devam et" aynı ses kilidiyle yalnız eksikleri üretir.${uniqDetails.length ? ` Son hata: ${uniqDetails[uniqDetails.length - 1]}` : ''}`
        : made === 0
        ? `${engineLabel} ile hiç ses üretilemedi (${missing.length} klip başarısız). Anahtar havuzu ve tüm ücretsiz TTS modelleri kademeli beklemeyle denendi; Edge TTS'e otomatik geçilmedi.${
            uniqDetails.length ? ` Gerçek hatalar: ${uniqDetails.slice(-4).join(' | ')}` : ''
          } Birkaç dakika sonra tekrar deneyin veya Ayarlar'dan ücretsiz anahtar ekleyin.`
        : `${made}/${items.length} klip üretildi (${engineLabel})${usage}${
            missing.length > 0 ? ` · ${missing.length} klip üretilemedi: ${missing.join(', ')} — "Eksikleri Tamamla" yalnızca bunları yeniden dener.` : ''
          }${uniqDetails.length ? ` · Son hata: ${uniqDetails[uniqDetails.length - 1]}` : ''}`
  return {
    ok: made > 0 || items.length === 0 || cancelled,
    summary: cancelled ? `Durduruldu — ${made} klip üretildi.` : summary,
    cancelled,
    files,
    warnings,
    missing,
    usedKeys,
    usedModels: modelList,
    details: uniqDetails,
    // v1.5.3: ses kilidi + kota durumu renderer'a taşınır
    lock,
    quotaStopped
  }
}

export function registerAudioHandlers(store: SettingsStore) {
  ipcMain.handle('audio:ensureSfx', () => ensureSfx())
  // v1.0.6: SFX ses paketi önizlemesi (▶ Dinle)
  ipcMain.handle('sfx:preview', (_e, file: string) => sfxPreviewBytes(file))
  // v1.0.7: seslendirmeyi DURDUR (kısmi klipler korunur)
  ipcMain.handle('synth:cancel', () => cancelSynthPack())

  /** Kullanıcının kendi ses dosyasını projeye eklemesi */
  ipcMain.handle('audio:import', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const pick = await dialog.showOpenDialog(win ?? undefined!, {
      title: 'Ses dosyası seçin',
      filters: [{ name: 'Ses', extensions: ['mp3', 'wav', 'm4a', 'aac', 'ogg'] }],
      properties: ['openFile']
    })
    if (pick.canceled || !pick.filePaths[0]) return { ok: false }
    const source = pick.filePaths[0]
    const fileName = `${Date.now()}-${source.split(/[\\/]/).pop()}`.replace(/[^a-zA-Z0-9._-]/g, '_')
    const dir = getAudioDir()
    mkdirSync(dir, { recursive: true })
    copyFileSync(source, join(dir, fileName))
    const { probeDurationSeconds } = await import('./ttsCore')
    return { ok: true, file: `audio/${fileName}`, durationSeconds: await probeDurationSeconds(join(dir, fileName)) }
  })

  /** Fotoğraf yükleme: seçilen görseli bundle public/photos altına kopyalar */
  ipcMain.handle('photo:import', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    const pick = await dialog.showOpenDialog(win ?? undefined!, {
      title: 'Gazete kupürü için fotoğraf seçin',
      filters: [{ name: 'Görsel', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
      properties: ['openFile']
    })
    if (pick.canceled || !pick.filePaths[0]) return { ok: false }
    const source = pick.filePaths[0]
    const ext = source.split('.').pop()?.toLowerCase() === 'png' ? 'png' : 'jpg'
    const fileName = `photo-${Date.now()}.${ext}`
    const dir = join(getAudioDir(), '..', 'photos')
    mkdirSync(dir, { recursive: true })
    copyFileSync(source, join(dir, fileName))
    return { ok: true, file: `photos/${fileName}` }
  })

  /**
   * Soru + doğru cevap + kapanış metinlerini SIRAYLA seslendirir ve
   * content.audio sözlüğüne gömülebilecek paketi döndürür.
   *
   * v1.0.3: başarısız klip ASLA sessizce yutulmaz — `status: 'failed'` +
   * `missing[]` ile arayüze taşınır; kullanıcı tek klibi "↻" ile ya da
   * "Eksikleri Tamamla" ile yeniden üretebilir.
   */
  ipcMain.handle('audio:synthPack', async (_e, req: SynthRequest): Promise<SynthPack> =>
    runSynthPack(req, store.get())
  )
}
