import { BrowserWindow, dialog, ipcMain } from 'electron'
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { SettingsStore } from '../store'
import type { SynthPack } from '@shared/types'
import { getAudioDir, synthesizeVoice } from './tts'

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

/** Bundle public/sfx altına eksik efekt dosyalarını yazar. */
export function ensureSfx(): { dir: string; files: string[] } {
  const dir = join(getAudioDir(), '..', 'sfx')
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
    ['shutter.wav', shutterSfx()]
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
  items: Array<{ key: string; kind: 'question' | 'answer' | 'cta'; text: string }>
}

export function registerAudioHandlers(store: SettingsStore) {
  ipcMain.handle('audio:ensureSfx', () => ensureSfx())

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
   * Soru + doğru cevap metinlerini sırayla seslendirir ve
   * content.audio sözlüğüne gömülebilecek paketi döndürür.
   */
  ipcMain.handle('audio:synthPack', async (_e, req: SynthRequest): Promise<SynthPack> => {
    const settings = store.get()
    const files: SynthPack['files'] = []
    const warnings: string[] = []
    ensureSfx()
    let geminiCount = 0
    let edgeFallbackCount = 0
    let failedCount = 0
    let index = 0
    // SIRALI üretim: ücretsiz Gemini katmanında eşzamanlı istekler 503 tetikler
    for (const item of req.items) {
      if (index++ > 0) await new Promise((r) => setTimeout(r, 400 + Math.round(Math.random() * 200)))
      const result = await synthesizeVoice(
        {
          engine: req.engine,
          voice: req.voice,
          rate: req.rate,
          volume: req.volume,
          text: item.text,
          language: req.language,
          fileName: `${req.engine}-${item.key}`,
          apiKey: req.apiKey,
          model: req.model
        },
        settings
      )
      if (result.ok && result.file) {
        if (result.engine === 'gemini') geminiCount++
        if (result.fallbackUsed) edgeFallbackCount++
        files.push({
          key: item.key,
          kind: item.kind,
          file: result.file,
          durationSeconds: result.durationSeconds ?? 2.5,
          engine: result.engine
        })
      } else {
        failedCount++
        warnings.push(`${item.key}: ${result.error ?? 'ses üretilemedi'}`)
        files.push({ key: item.key, kind: item.kind, file: '', durationSeconds: 2.5 })
      }
    }
    const made = files.filter((f) => Boolean(f.file)).length
    // v1.0.1: motorlar arası OTOMATİK yedek yok — mesaj hangi motorun
    // kullanıldığını söyler, hepsi başarısızsa tekrar deneme önerir.
    const engineLabel = req.engine === 'gemini' ? 'Gemini TTS' : 'Edge TTS (elle seçildi)'
    const summary =
      made === 0
        ? `${engineLabel} ile hiç ses üretilemedi (${failedCount} klip başarısız). Tüm ücretsiz Gemini modelleri denendi; Edge TTS'e otomatik geçilmedi. Birkaç dakika sonra "Seslendirmeyi Üret / Yenile" ile tekrar deneyin.`
        : `${made}/${req.items.length} ses üretildi (${engineLabel})${
            failedCount > 0 ? ` · ${failedCount} klip sessiz kaldı — tekrar deneyebilirsiniz` : ''
          }.`
    void edgeFallbackCount
    void geminiCount
    return { ok: made > 0, summary, files, warnings }
  })
}
