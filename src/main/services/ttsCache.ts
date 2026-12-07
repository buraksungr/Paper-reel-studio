/**
 * v1.5.3 — KALICI TTS ÖNBELLEĞİ.
 *
 * Ses klipleri `metin + ses + model + motor + dil + hız` anahtarıyla diskte
 * saklanır (userData/tts-cache). Aynı klip yeniden istendiğinde API'ye
 * ÇIKILMAZ: dosya önbellekten kopyalanır → kredi harcanmaz ve
 * "Kaldığı yerden devam et" yalnızca GERÇEKTEN eksik klipleri üretir.
 *
 * Önbellek SES KİLİDİYLE uyumludur: model/ses kilidi değişirse anahtar da
 * değişir, eski (farklı sesli) klipler asla yanlışlıkla yenilerin yerine
 * geçmez.
 */
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export interface TtsCacheKeyParts {
  engine: 'gemini' | 'edge'
  /** Kilitli/gerçek TTS modeli; belirsizse boş dize (o zaman ARAMA yapılmaz) */
  model: string
  voice: string
  language: 'tr' | 'en'
  rate: number
  volume: number
  /** Version pins cached audio to the active pronunciation dictionary. */
  pronunciationVersion?: string
  /** TTS style profile; empty when the engine has no style control. */
  style?: string
  text: string
}

export interface TtsCacheEntry {
  /** Önbellek dosyasının mutlak yolu (wav) */
  file: string
  durationSeconds: number
  model?: string
  voice?: string
  engine?: string
  language?: string
  createdAt: number
}

/** Anahtar karması — girdi alanlarının sıralı JSON'undan sha1. */
export function ttsCacheKey(parts: TtsCacheKeyParts): string {
  const payload = JSON.stringify([
    'v1',
    parts.engine ?? '',
    parts.model ?? '',
    parts.voice ?? '',
    parts.language ?? 'tr',
    Number(parts.rate ?? 1),
    Number(parts.volume ?? 1),
    String(parts.pronunciationVersion ?? 'legacy'),
    String(parts.style ?? ''),
    String(parts.text ?? '')
  ])
  return createHash('sha1').update(payload).digest('hex')
}

function manifestPath(dir: string): string {
  return join(dir, 'index.json')
}

function readManifest(dir: string): Record<string, TtsCacheEntry> {
  try {
    const raw = readFileSync(manifestPath(dir), 'utf8')
    const parsed = JSON.parse(raw) as unknown
    if (parsed && typeof parsed === 'object') return parsed as Record<string, TtsCacheEntry>
  } catch {
    /* bozuk/eksik manifest → boş önbellek */
  }
  return {}
}

function writeManifest(dir: string, manifest: Record<string, TtsCacheEntry>): void {
  try {
    mkdirSync(dir, { recursive: true })
    writeFileSync(manifestPath(dir), JSON.stringify(manifest))
  } catch {
    /* disk hatası önbelleği devre dışı bırakır, üretimi DURDURMAZ */
  }
}

/**
 * Önbellek araması. `model` boşsa (kilit henüz kurulmadı) ARAMA YAPILMAZ —
 * ilk klip daima gerçekten üretilir ve kilidi o kurar.
 */
export function ttsCacheGet(dir: string, parts: TtsCacheKeyParts): TtsCacheEntry | null {
  if (!dir || !parts.model) return null
  const key = ttsCacheKey(parts)
  const entry = readManifest(dir)[key]
  if (!entry || !entry.file || !existsSync(entry.file)) return null
  return entry
}

/** Başarılı üretimi önbelleğe yazar (kaynak wav kopyalanır). */
export function ttsCachePut(
  dir: string,
  parts: TtsCacheKeyParts,
  sourceWav: string,
  meta: { durationSeconds: number; model?: string; voice?: string; engine?: string; language?: string }
): TtsCacheEntry | null {
  if (!dir || !parts.model || !sourceWav || !existsSync(sourceWav)) return null
  try {
    mkdirSync(dir, { recursive: true })
    const key = ttsCacheKey(parts)
    const target = join(dir, `${key}.wav`)
    copyFileSync(sourceWav, target)
    const entry: TtsCacheEntry = {
      file: target,
      durationSeconds: meta.durationSeconds,
      model: meta.model,
      voice: meta.voice,
      engine: meta.engine,
      language: meta.language,
      createdAt: Date.now()
    }
    const manifest = readManifest(dir)
    manifest[key] = entry
    // 500 kayıt tavanı: en eskiler düşer (disk şişmesin)
    const keys = Object.keys(manifest)
    if (keys.length > 500) {
      keys
        .sort((a, b) => (manifest[a].createdAt ?? 0) - (manifest[b].createdAt ?? 0))
        .slice(0, keys.length - 500)
        .forEach((k) => delete manifest[k])
    }
    writeManifest(dir, manifest)
    return entry
  } catch {
    return null
  }
}
