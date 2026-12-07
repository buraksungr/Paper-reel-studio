#!/usr/bin/env node
/**
 * Telifsiz SFX üreteci — 16-bit PCM WAV dosyaları yazar.
 * Kullanım: node scripts/gen-sfx.mjs
 * Çıktı: assets/sfx/{tick,tick-final,correct,whoosh,reveal}.wav
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.resolve(__dirname, '..', 'assets', 'sfx')
fs.mkdirSync(outDir, { recursive: true })

const SR = 44100

function writeWav(name, samples) {
  const n = samples.length
  const buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + n * 2, 4)
  buf.write('WAVE', 8)
  buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20) // PCM
  buf.writeUInt16LE(1, 22) // mono
  buf.writeUInt32LE(SR, 24)
  buf.writeUInt32LE(SR * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2)
  }
  fs.writeFileSync(path.join(outDir, name), buf)
  console.log('yazıldı:', name, (buf.length / 1024).toFixed(1) + ' KB')
}

const t = (i) => i / SR
const env = (i, len, attack = 0.005, release = 0.08) => {
  const time = t(i)
  const total = t(len)
  const a = Math.min(1, time / attack)
  const r = Math.min(1, Math.max(0, (total - time) / release))
  return a * r
}

/** Kısa, tok bir "tik" — ahşap masaya vurulmuş kalem gibi */
function tick({ freq = 1750, len = 0.055, gain = 0.55, noise = 0.25 } = {}) {
  const n = Math.round(len * SR)
  const out = new Float32Array(n)
  let last = 0
  for (let i = 0; i < n; i++) {
    const time = t(i)
    const body = Math.sin(2 * Math.PI * freq * time) * Math.exp(-time * 55)
    const click = Math.sin(2 * Math.PI * freq * 0.5 * time) * Math.exp(-time * 120)
    const nz = (Math.random() * 2 - 1) * Math.exp(-time * 260) * noise
    last = body * 0.7 + click * 0.5 + nz
    out[i] = last * env(i, n, 0.001, 0.012) * gain
  }
  return out
}

/** İki notalı "doğru cevap" çanı (marimba & bell karışımı) */
function correct(gain = 0.6) {
  const len = 0.9
  const n = Math.round(len * SR)
  const out = new Float32Array(n)
  const notes = [
    { start: 0, freq: 784.0, dur: 0.9 },
    { start: 0.11, freq: 987.77, dur: 0.8 },
    { start: 0.22, freq: 1318.5, dur: 0.7 }
  ]
  for (const note of notes) {
    const s0 = Math.round(note.start * SR)
    const dn = Math.round(note.dur * SR)
    for (let i = 0; i < dn; i++) {
      const idx = s0 + i
      if (idx >= n) break
      const time = t(i)
      const e = Math.exp(-time * 4.2) * Math.min(1, time / 0.004)
      const f = note.freq
      const s =
        Math.sin(2 * Math.PI * f * time) * 0.55 +
        Math.sin(2 * Math.PI * f * 2 * time) * 0.24 * Math.exp(-time * 8) +
        Math.sin(2 * Math.PI * f * 3.01 * time) * 0.12 * Math.exp(-time * 11)
      out[idx] += s * e * 0.32
    }
  }
  for (let i = 0; i < n; i++) out[i] *= env(i, n, 0.002, 0.15) * gain
  return out
}

/** Kağıt hışırtısı / geçiş whoosh'u */
function whoosh(gain = 0.32) {
  const len = 0.55
  const n = Math.round(len * SR)
  const out = new Float32Array(n)
  let lp = 0
  for (let i = 0; i < n; i++) {
    const time = t(i)
    const prog = time / len
    const cut = 0.02 + prog * 0.5
    const nz = Math.random() * 2 - 1
    lp += cut * (nz - lp)
    const bell = Math.sin(2 * Math.PI * (420 + prog * 260) * time) * 0.12
    out[i] = (lp * 0.9 + bell) * Math.sin(Math.PI * prog) ** 1.4 * gain
  }
  return out
}

/** Harf yerleşme "tık"ı — bulmaca harfleri için */
function letter(gain = 0.34) {
  const len = 0.09
  const n = Math.round(len * SR)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const time = t(i)
    const s =
      Math.sin(2 * Math.PI * 520 * time) * Math.exp(-time * 60) * 0.7 +
      Math.sin(2 * Math.PI * 1040 * time) * Math.exp(-time * 90) * 0.3
    out[i] = s * env(i, n, 0.001, 0.03) * gain
  }
  return out
}

/** Kalem/kağıt çizme (pencil scratch) — yazı yazılırken */
function pencil(gain = 0.4) {
  const len = 0.85
  const n = Math.round(len * SR)
  const out = new Float32Array(n)
  let bp = 0
  for (let i = 0; i < n; i++) {
    const time = t(i)
    const prog = i / n
    // kalemin kağıt üzerindeki pürüzlü sürtünmesi: bant geçişli gürültü + hızlı AM
    const nz = Math.random() * 2 - 1
    const cut = 0.25 + 0.2 * Math.sin(2 * Math.PI * 7 * time) + 0.12 * Math.sin(2 * Math.PI * 13.7 * time)
    bp += Math.max(0.02, cut) * (nz - bp)
    const scratch = bp * (0.6 + 0.4 * Math.sin(2 * Math.PI * 31 * time + Math.sin(2 * Math.PI * 5.3 * time) * 3))
    const grit = nz * 0.18 * Math.exp(-((prog * 9) % 1) * 3)
    const stroke = Math.sin(Math.PI * Math.min(1, prog * 1.15)) ** 0.8
    out[i] = (scratch * 0.8 + grit) * stroke * gain
  }
  return out
}

/** Süre doldu gongu (timer end) */
function gong(gain = 0.62) {
  const len = 1.15
  const n = Math.round(len * SR)
  const out = new Float32Array(n)
  const partials = [
    { f: 392, a: 0.5, d: 3.4 },
    { f: 587.3, a: 0.3, d: 4.4 },
    { f: 784, a: 0.2, d: 5.6 },
    { f: 1174.7, a: 0.1, d: 7.5 },
    { f: 196, a: 0.35, d: 2.6 }
  ]
  for (let i = 0; i < n; i++) {
    const time = t(i)
    let v = 0
    for (const p of partials) v += Math.sin(2 * Math.PI * p.f * time + Math.sin(2 * Math.PI * p.f * 0.5 * time) * 0.4) * p.a * Math.exp(-time * p.d)
    const strike = Math.exp(-time * 40) * (Math.random() * 2 - 1) * 0.3
    out[i] = (v * 0.5 + strike) * Math.min(1, time / 0.004) * gain
  }
  return out
}

/** Bardak kayma/sürtünme (slide) */
function slide(gain = 0.4) {
  const len = 0.42
  const n = Math.round(len * SR)
  const out = new Float32Array(n)
  let lp = 0
  for (let i = 0; i < n; i++) {
    const time = t(i)
    const prog = i / n
    const nz = Math.random() * 2 - 1
    const cut = 0.08 + prog * 0.42
    lp += cut * (nz - lp)
    const tone = Math.sin(2 * Math.PI * (160 + prog * 240) * time) * 0.16
    const envv = Math.sin(Math.PI * prog) ** 1.6
    out[i] = (lp * 1.1 + tone) * envv * gain
  }
  return out
}

/** Kağıt hışırtısı (paper rustle) */
function paper(gain = 0.42) {
  const len = 0.7
  const n = Math.round(len * SR)
  const out = new Float32Array(n)
  let hp = 0
  let lp = 0
  for (let i = 0; i < n; i++) {
    const time = t(i)
    const prog = i / n
    const nz = Math.random() * 2 - 1
    lp += 0.35 * (nz - lp)
    hp = nz - lp
    // hışırtı patlamaları
    const burst = Math.max(0, Math.sin(2 * Math.PI * 4.2 * time + 1.1)) ** 6 + Math.max(0, Math.sin(2 * Math.PI * 6.7 * time)) ** 10 * 0.7
    const envv = Math.sin(Math.PI * Math.min(1, prog * 1.05)) ** 1.2
    out[i] = hp * (0.5 + burst) * envv * gain
  }
  return out
}

/** Fotoğraf deklanşörü (shutter) */
function shutter(gain = 0.5) {
  const len = 0.28
  const n = Math.round(len * SR)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const time = t(i)
    const click1 = Math.exp(-time * 260) * (Math.random() * 2 - 1) * 0.7 + Math.sin(2 * Math.PI * 2400 * time) * Math.exp(-time * 300) * 0.5
    const t2 = Math.max(0, time - 0.11)
    const click2 = Math.exp(-t2 * 220) * (Math.random() * 2 - 1) * 0.55 + Math.sin(2 * Math.PI * 1700 * t2) * Math.exp(-t2 * 260) * 0.4
    out[i] = (click1 + click2) * gain
  }
  return out
}

writeWav('pencil.wav', pencil())
writeWav('gong.wav', gong())
writeWav('slide.wav', slide())
writeWav('paper.wav', paper())
writeWav('shutter.wav', shutter())
writeWav('tick.wav', tick())
writeWav('tick-final.wav', tick({ freq: 2100, len: 0.09, gain: 0.7, noise: 0.15 }))
writeWav('correct.wav', correct())
writeWav('whoosh.wav', whoosh())
writeWav('letter.wav', letter())

/* ===================== v1.0.6 — SFX SES PAKETLERİ =====================
 * 6 kategori × 4 doğal/retro seçenek. Sert dijital "bip" YOK: yumuşak
 * zarflar, kağıt/ahşap gürültü bileşenleri ve sıcak harmonikler.
 * ==================================================================== */

/** Tek kutuplu alçak geçiren (doğal, yumuşak gürültü için) */
function lowpass(buf, cutoff) {
  const rc = 1 / (2 * Math.PI * cutoff)
  const dt = 1 / SR
  const a = dt / (rc + dt)
  let y = 0
  for (let i = 0; i < buf.length; i++) {
    y += a * (buf[i] - y)
    buf[i] = y
  }
  return buf
}

/** Yumuşak ton: temel + hafif harmonikler, üstel sönüm, nazik zarf */
function softTone({ freq, len = 0.5, gain = 0.5, decay = 6, attack = 0.012, harmonics = [1, 0.35, 0.15] }) {
  const n = Math.round(len * SR)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const time = t(i)
    const e = Math.min(1, time / attack) * Math.exp(-time * decay)
    let v = 0
    harmonics.forEach((h, k) => {
      v += Math.sin(2 * Math.PI * freq * (k + 1) * time) * h
    })
    out[i] = v * e * gain
  }
  return out
}

/** Kağıt/hışırtı dokusu: alçak geçirenli beyaz gürültü, özel zarf */
function paperNoise({ len = 0.4, gain = 0.5, cutoff = 2600, shape }) {
  const n = Math.round(len * SR)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const time = t(i)
    out[i] = (Math.random() * 2 - 1) * shape(time) * gain
  }
  return lowpass(out, cutoff)
}

function mix(...bufs) {
  const n = Math.max(...bufs.map((b) => b.length))
  const out = new Float32Array(n)
  for (const b of bufs) for (let i = 0; i < b.length; i++) out[i] += b[i]
  return out
}

function at(buf, offsetSec) {
  const start = Math.round(offsetSec * SR)
  const out = new Float32Array(buf.length + start)
  out.set(buf, start)
  return out
}

function normalize(buf, peak = 0.7) {
  let m = 0
  for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i]))
  if (m < 1e-6) return buf
  const k = peak / m
  for (let i = 0; i < buf.length; i++) buf[i] *= k
  return buf
}

/** Zil/çan: inharmonik kısmi tonlar, uzun yumuşak sönüm */
function bell({ freq = 880, len = 0.9, gain = 0.5 }) {
  const n = Math.round(len * SR)
  const out = new Float32Array(n)
  const parts = [1, 2.02, 2.97, 4.11, 5.43]
  const amps = [1, 0.45, 0.28, 0.16, 0.09]
  for (let i = 0; i < n; i++) {
    const time = t(i)
    const e = Math.min(1, time / 0.006) * Math.exp(-time * 4.2)
    let v = 0
    parts.forEach((p, k) => {
      v += Math.sin(2 * Math.PI * freq * p * time) * amps[k] * Math.exp(-time * (1.5 + k * 1.1))
    })
    out[i] = v * e * gain
  }
  return out
}

/* ---------- INTRO ---------- */
// a) Yumuşak Kağıt Açılışı — hışırtı şişmesi + hafif kapanış tıkı
writeWav('intro-a.wav', normalize(mix(
  paperNoise({ len: 0.55, gain: 0.6, cutoff: 3000, shape: (x) => Math.sin(Math.PI * Math.min(1, x / 0.55)) ** 1.4 }),
  at(paperNoise({ len: 0.07, gain: 0.5, cutoff: 4200, shape: (x) => Math.exp(-x * 60) }), 0.5)
)))
// b) Matbaa Damgası — tok gövde + kısa gürültü vuruşu
writeWav('intro-b.wav', normalize(mix(
  softTone({ freq: 130, len: 0.32, gain: 0.75, decay: 12, attack: 0.004, harmonics: [1, 0.5, 0.3, 0.12] }),
  paperNoise({ len: 0.09, gain: 0.65, cutoff: 1800, shape: (x) => Math.exp(-x * 48) }),
  at(softTone({ freq: 210, len: 0.14, gain: 0.25, decay: 26, attack: 0.003 }), 0.015)
)))
// c) Sıcak Akor — C-E-G yumuşak giriş
writeWav('intro-c.wav', normalize(mix(
  softTone({ freq: 261.6, len: 0.85, gain: 0.42, decay: 3.4, attack: 0.05, harmonics: [1, 0.3, 0.12] }),
  softTone({ freq: 329.6, len: 0.85, gain: 0.38, decay: 3.4, attack: 0.07, harmonics: [1, 0.3, 0.12] }),
  softTone({ freq: 392.0, len: 0.9, gain: 0.4, decay: 3.2, attack: 0.09, harmonics: [1, 0.3, 0.12] })
)))
// d) Hafif Vurgu — tek yumuşak marimba dokunuşu
writeWav('intro-d.wav', normalize(softTone({ freq: 659.3, len: 0.45, gain: 0.55, decay: 7, attack: 0.008, harmonics: [1, 0.25, 0.08] })))

/* ---------- TRANSITION ---------- */
// a) İnce Gazete Çevirme — kısa parlak hışırtı süpürmesi
writeWav('transition-a.wav', normalize(paperNoise({ len: 0.3, gain: 0.6, cutoff: 5200, shape: (x) => Math.sin(Math.PI * Math.min(1, x / 0.3)) ** 2 * Math.exp(-x * 4) })))
// b) Soft Whoosh — alçak geçirenli nefes süpürmesi
writeWav('transition-b.wav', normalize(paperNoise({ len: 0.45, gain: 0.65, cutoff: 1400, shape: (x) => Math.sin(Math.PI * Math.min(1, x / 0.45)) ** 1.2 })))
// c) Yumuşak Kart Sürtünmesi — iki kısa sürtme dokunuşu
writeWav('transition-c.wav', normalize(mix(
  paperNoise({ len: 0.1, gain: 0.5, cutoff: 2400, shape: (x) => Math.exp(-x * 30) }),
  at(paperNoise({ len: 0.14, gain: 0.55, cutoff: 2800, shape: (x) => Math.exp(-x * 22) }), 0.09)
)))
// d) Hafif Tık — çok kısa, yuvarlak tık
writeWav('transition-d.wav', normalize(mix(
  softTone({ freq: 950, len: 0.05, gain: 0.45, decay: 70, attack: 0.002, harmonics: [1, 0.3] }),
  paperNoise({ len: 0.03, gain: 0.3, cutoff: 3500, shape: (x) => Math.exp(-x * 160) })
)))

/* ---------- COUNTDOWN ---------- */
// a) Mekanik Saat Tiki — çift geçişli metal tik
writeWav('countdown-a.wav', normalize(mix(
  softTone({ freq: 2300, len: 0.04, gain: 0.5, decay: 110, attack: 0.001, harmonics: [1, 0.4] }),
  at(softTone({ freq: 1900, len: 0.035, gain: 0.32, decay: 120, attack: 0.001, harmonics: [1, 0.4] }), 0.028),
  paperNoise({ len: 0.02, gain: 0.2, cutoff: 5000, shape: (x) => Math.exp(-x * 260) })
)))
// b) Woodblock — ahşap blok, gövdeli
writeWav('countdown-b.wav', normalize(mix(
  softTone({ freq: 880, len: 0.08, gain: 0.6, decay: 55, attack: 0.002, harmonics: [1, 0.45, 0.2] }),
  paperNoise({ len: 0.025, gain: 0.25, cutoff: 2600, shape: (x) => Math.exp(-x * 180) })
)))
// c) Yumuşak Kalem Tıklaması — mat, düşük parlaklıklı tik
writeWav('countdown-c.wav', normalize(mix(
  softTone({ freq: 1250, len: 0.05, gain: 0.45, decay: 80, attack: 0.002, harmonics: [1, 0.2] }),
  paperNoise({ len: 0.03, gain: 0.3, cutoff: 1600, shape: (x) => Math.exp(-x * 120) })
)))
// d) Klasik Yumuşak Nabız — yuvarlak sinüs kalp atışı
writeWav('countdown-d.wav', normalize(softTone({ freq: 420, len: 0.12, gain: 0.55, decay: 30, attack: 0.012, harmonics: [1, 0.15] })))

/* ---------- CTA ---------- */
// a) Hafif Zil Vurgusu — tek ince çan
writeWav('cta-a.wav', normalize(bell({ freq: 1046.5, len: 0.7, gain: 0.4 })))
// b) Yumuşak Pop — kısa, yükselen "pop"
{
  const n = Math.round(0.09 * SR)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const time = t(i)
    const f = 300 + 520 * Math.exp(-time * 38)
    out[i] = Math.sin(2 * Math.PI * f * time) * Math.min(1, time / 0.006) * Math.exp(-time * 34) * 0.7
  }
  writeWav('cta-b.wav', normalize(out))
}
// c) Kağıt Damgası — hışırtı + tok gövde
writeWav('cta-c.wav', normalize(mix(
  paperNoise({ len: 0.08, gain: 0.55, cutoff: 2200, shape: (x) => Math.exp(-x * 50) }),
  softTone({ freq: 160, len: 0.2, gain: 0.5, decay: 18, attack: 0.004, harmonics: [1, 0.4, 0.18] })
)))
// d) İkili Yumuşak Nota — G→C marimba ikilisi
writeWav('cta-d.wav', normalize(mix(
  softTone({ freq: 784, len: 0.28, gain: 0.5, decay: 10, attack: 0.008, harmonics: [1, 0.25, 0.08] }),
  at(softTone({ freq: 1046.5, len: 0.4, gain: 0.5, decay: 8, attack: 0.008, harmonics: [1, 0.25, 0.08] }), 0.16)
)))

/* ---------- REVEAL ---------- */
// a) Sıcak Marimba — üç notalık yumuşak yükseliş
writeWav('reveal-a.wav', normalize(mix(
  softTone({ freq: 523.3, len: 0.3, gain: 0.5, decay: 9, attack: 0.006, harmonics: [1, 0.28, 0.1] }),
  at(softTone({ freq: 659.3, len: 0.3, gain: 0.5, decay: 9, attack: 0.006, harmonics: [1, 0.28, 0.1] }), 0.1),
  at(softTone({ freq: 784.0, len: 0.5, gain: 0.55, decay: 6, attack: 0.006, harmonics: [1, 0.28, 0.1] }), 0.2)
)))
// b) Klasik Yarışma Zili — çift parlak çan
writeWav('reveal-b.wav', normalize(mix(
  bell({ freq: 880, len: 0.9, gain: 0.4 }),
  at(bell({ freq: 1318.5, len: 0.8, gain: 0.3 }), 0.05)
)))
// c) Yumuşak Piyano Akoru — C majör, hızlı atak uzun sönüm
writeWav('reveal-c.wav', normalize(mix(
  softTone({ freq: 261.6, len: 1.0, gain: 0.4, decay: 3.2, attack: 0.01, harmonics: [1, 0.4, 0.2, 0.08] }),
  softTone({ freq: 329.6, len: 1.0, gain: 0.36, decay: 3.2, attack: 0.012, harmonics: [1, 0.4, 0.2, 0.08] }),
  softTone({ freq: 392.0, len: 1.0, gain: 0.36, decay: 3.2, attack: 0.014, harmonics: [1, 0.4, 0.2, 0.08] }),
  softTone({ freq: 523.3, len: 1.1, gain: 0.32, decay: 3.0, attack: 0.016, harmonics: [1, 0.4, 0.2, 0.08] })
)))
// d) Ahşap Çift Tık — iki woodblock vuruşu
writeWav('reveal-d.wav', normalize(mix(
  softTone({ freq: 820, len: 0.07, gain: 0.55, decay: 60, attack: 0.002, harmonics: [1, 0.45, 0.2] }),
  at(softTone({ freq: 960, len: 0.09, gain: 0.6, decay: 55, attack: 0.002, harmonics: [1, 0.45, 0.2] }), 0.11),
  paperNoise({ len: 0.02, gain: 0.2, cutoff: 2400, shape: (x) => Math.exp(-x * 200) })
)))

/* ---------- OUTRO ---------- */
// a) Gazete Katlama — üç aşamalı hışırtı
writeWav('outro-a.wav', normalize(mix(
  paperNoise({ len: 0.14, gain: 0.5, cutoff: 3000, shape: (x) => Math.exp(-x * 18) }),
  at(paperNoise({ len: 0.12, gain: 0.45, cutoff: 2600, shape: (x) => Math.exp(-x * 20) }), 0.16),
  at(paperNoise({ len: 0.2, gain: 0.55, cutoff: 2200, shape: (x) => Math.exp(-x * 12) }), 0.32)
)))
// b) Sıcak Bitiş Akoru — G-C çözülüşü
writeWav('outro-b.wav', normalize(mix(
  softTone({ freq: 392.0, len: 0.9, gain: 0.4, decay: 2.6, attack: 0.03, harmonics: [1, 0.32, 0.12] }),
  at(mix(
    softTone({ freq: 261.6, len: 1.3, gain: 0.4, decay: 2.2, attack: 0.04, harmonics: [1, 0.32, 0.12] }),
    softTone({ freq: 329.6, len: 1.3, gain: 0.36, decay: 2.2, attack: 0.05, harmonics: [1, 0.32, 0.12] }),
    softTone({ freq: 523.3, len: 1.4, gain: 0.34, decay: 2.0, attack: 0.06, harmonics: [1, 0.32, 0.12] })
  ), 0.35)
)))
// c) Yumuşak Zil Kapanışı — alçalan iki çan
writeWav('outro-c.wav', normalize(mix(
  bell({ freq: 1046.5, len: 0.8, gain: 0.36 }),
  at(bell({ freq: 784, len: 1.0, gain: 0.38 }), 0.28)
)))
// d) Kısa Mühür — tok damga + ince tık
writeWav('outro-d.wav', normalize(mix(
  softTone({ freq: 150, len: 0.25, gain: 0.7, decay: 14, attack: 0.003, harmonics: [1, 0.45, 0.2] }),
  paperNoise({ len: 0.06, gain: 0.5, cutoff: 2000, shape: (x) => Math.exp(-x * 70) }),
  at(softTone({ freq: 1900, len: 0.03, gain: 0.18, decay: 140, attack: 0.001, harmonics: [1] }), 0.005)
)))

/* ---------- v1.5.5: MİT Mİ GERÇEK Mİ? — KARAR MÜHÜRLERİ ---------- */
// GERÇEK: damga vuruşu + parlak onay zilleri + sıcak yükselen nota.
// Sert/keskin değil, "mühür kağıda bastı" hissi veren tok bir gövde üstüne.
writeWav('myth-true.wav', normalize(mix(
  softTone({ freq: 150, len: 0.2, gain: 0.6, decay: 16, attack: 0.003, harmonics: [1, 0.42, 0.18] }),
  paperNoise({ len: 0.05, gain: 0.4, cutoff: 2200, shape: (x) => Math.exp(-x * 80) }),
  at(softTone({ freq: 784, len: 0.34, gain: 0.34, decay: 9, attack: 0.006, harmonics: [1, 0.28, 0.1] }), 0.02),
  at(bell({ freq: 1046.5, len: 0.5, gain: 0.3 }), 0.07),
  at(bell({ freq: 1568, len: 0.72, gain: 0.26 }), 0.15)
)))
// MİT: aynı tok damga vuruşu, ardından ALÇALAN iki nota (sert zil yok) —
// "olmadı" der ama kulağı tırmalamaz (kağıt/retro dokuya uygun).
const mythMiss = normalize(mix(
  softTone({ freq: 118, len: 0.24, gain: 0.66, decay: 14, attack: 0.003, harmonics: [1, 0.5, 0.22] }),
  paperNoise({ len: 0.06, gain: 0.45, cutoff: 1600, shape: (x) => Math.exp(-x * 60) }),
  at(softTone({ freq: 392, len: 0.26, gain: 0.4, decay: 12, attack: 0.006, harmonics: [1, 0.3, 0.12] }), 0.05),
  at(softTone({ freq: 261.6, len: 0.5, gain: 0.42, decay: 8, attack: 0.008, harmonics: [1, 0.3, 0.12] }), 0.2)
))
writeWav('myth-false.wav', mythMiss)
writeWav('reveal-miss.wav', mythMiss)

/* ---------- MANİFEST ---------- */
fs.writeFileSync(
  path.join(outDir, 'manifest.json'),
  JSON.stringify(
    {
      version: 1,
      categories: {
        intro: ['intro-a.wav', 'intro-b.wav', 'intro-c.wav', 'intro-d.wav'],
        transition: ['transition-a.wav', 'transition-b.wav', 'transition-c.wav', 'transition-d.wav'],
        countdown: ['countdown-a.wav', 'countdown-b.wav', 'countdown-c.wav', 'countdown-d.wav'],
        cta: ['cta-a.wav', 'cta-b.wav', 'cta-c.wav', 'cta-d.wav'],
        reveal: ['reveal-a.wav', 'reveal-b.wav', 'reveal-c.wav', 'reveal-d.wav'],
        outro: ['outro-a.wav', 'outro-b.wav', 'outro-c.wav', 'outro-d.wav']
      }
    },
    null,
    2
  )
)
console.log('SFX hazır →', outDir)
