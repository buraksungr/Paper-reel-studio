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
console.log('SFX hazır →', outDir)
