/**
 * v1.0.5 regresyon kapıları:
 *
 *  1) SADECE SFX MODU: 0 TTS satırı (voiceItemsFor → []), otomatik okuma
 *     süreleri pozitif & makul, CTA ses klibi OLMADAN zaman çizelgesinde ve
 *     MP4 miksinde var (whoosh geçiş efekti dahil).
 *  2) GİRİŞ KARTI: 8 şablonun hepsinde intro penceresi çizelge başında ve
 *     ~1.8–2.2 sn bandında (varsayılan ayarla), ilk öğe intro'dan sonra.
 *  3) TTS SAFLIĞI: sanitizeTtsText talimat/etiket/sahne yönlerini söker;
 *     Gemini payload `contents` YALNIZCA çıplak cümle taşır, systemInstruction
 *     ASLA yok.
 *  4) BARDAKTA TOP ZİNCİRİ: slotlar turlar arasında sıfırlanmaz, top aynı
 *     bardakta taşınır, winningSlot = endSlots.indexOf(ballCup) %100,
 *     her tur bir öncekinden hızlı.
 *  5) ÇENGEL BULMACA FOTOĞRAF ÇAPASI: fotoğraf açıkken blok fiziksel parça,
 *     çapa kenardan okla çıkar ve diğer kelimeler çapayla kesişir; kapalıyken
 *     boş çerçeve YOK.
 *  6) ŞEFFAF PNG/ICO: build/icon.png + assets/logo.png köşeleri alfa=0,
 *     icon.ico 16/32/48/64/128/256 katmanlı.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { pathToFileURL } from 'node:url'

const outDir = path.resolve(process.env.VERIFY_DIR ?? '.verify')
const B = await import(pathToFileURL(path.join(outDir, 'builders.mjs')).href)
const V = await import(pathToFileURL(path.join(outDir, 'vo.mjs')).href)
const T = await import(pathToFileURL(path.join(outDir, 'tts.mjs')).href)
const Mmod = await import(pathToFileURL(path.join(outDir, 'media.cjs')).href)
const M = Mmod.default ?? Mmod

let failed = 0
const ok = (cond, label) => {
  if (cond) console.log('  ✓', label)
  else {
    failed++
    console.log('  ✗', label)
  }
}
const eq = (a, b, label) => ok(a === b, `${label} (${a} == ${b})`)

const FPS = 30
const render = { fps: FPS, introSeconds: 2.2, countdownSeconds: 5, revealSeconds: 3.6 }
const voiceOff = { enabled: false, engine: 'gemini', edgeVoice: 'tr-TR-EmelNeural', geminiVoice: 'Kore', rate: 1, volume: 1, sfxEnabled: true, sfxVolume: 0.55, sfxOnly: true }
const voiceOn = { ...voiceOff, enabled: true, sfxOnly: false }

/* ------------------------------------------------------------------ */
console.log('— 1) Sadece SFX modu —')
{
  const state = {
    template: 'quiz',
    settings: { language: 'tr', voice: voiceOff },
    quiz: B.SAMPLE_QUIZ,
    crossword: B.SAMPLE_CROSSWORD,
    duel: B.SAMPLE_DUEL,
    order: B.SAMPLE_ORDER,
    shell: B.SAMPLE_SHELL,
    clue: B.SAMPLE_CLUE,
    arrowword: B.SAMPLE_ARROWWORD,
    passaparola: B.SAMPLE_PASSAPAROLA,
    scriptByTemplate: {}
  }
  eq(V.voiceItemsFor(state).length, 0, 'SFX-only: TTS satırı yok (0 istek)')
  const stateOn = { ...state, settings: { language: 'tr', voice: voiceOn } }
  ok(V.voiceItemsFor(stateOn).length > 0, 'Seslendirme modunda satırlar var')

  const tl = B.buildQuizTimeline({ ...B.SAMPLE_QUIZ, audio: {} }, { render })
  const it = tl.items[0]
  const promptSec = (it.countdownStart - it.start) / FPS
  // v1.0.6: sıkı pencere — soru okuma beklemesi 1.1–2.2 sn bandında (eski 1.9–12 yok)
  ok(promptSec >= 1.1 - 0.06 && promptSec <= 2.2 + 0.06, `otomatik okuma süresi makul (v1.0.6 penceresi): ${promptSec.toFixed(2)} sn`)
  // uzun metin kısa metinden uzun sürmeli (metin-duyarlı)
  const longQ = {
    ...B.SAMPLE_QUIZ,
    audio: {},
    questions: B.SAMPLE_QUIZ.questions.map((q, i) =>
      i === 0 ? { ...q, question: `${q.question} Osmanlı döneminde kahvehaneler hangi yüzyılda toplum hayatının merkezine yerleşmiştir ve bu mekânlarda hangi etkinlikler düzenlenmiştir?` } : q
    )
  }
  const tlLong = B.buildQuizTimeline(longQ, { render })
  // v1.0.6: uzun soru artık 2.2 sn'lik sıkı tavana kadar uzar (eski 5-6 sn yok)
  ok(tlLong.items[0].countdownStart - tlLong.items[0].start >= it.countdownStart - it.start, 'uzun soru → daha uzun/eşit ekran süresi')
  ok((tlLong.items[0].countdownStart - tlLong.items[0].start) / FPS <= 2.2 + 0.06, 'uzun soru bile ≤ 2.2 sn (v1.0.6 tavan)')

  // CTA ses klibi YOKKEN de çizelgede (maddeler 3 ile ortak kapı)
  ok(it.ctaStart !== undefined && it.ctaEnd !== undefined, 'CTA penceresi klipler olmadan tanımlı')
  eq(it.ctaEnd - it.ctaStart, Math.round(2.45 * FPS), 'CTA sabit süresi ~2.45 sn (v1.0.6)')
  ok(it.ctaStart === it.countdownStart + Math.round(render.countdownSeconds * FPS), 'CTA geri sayımdan hemen sonra')
  ok(it.revealStart === it.ctaEnd, 'cevap CTA bitince açıklanır')

  // MP4 miksi: seslendirme kapalı, SFX açık → efektler VAR, TTS YOK
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prs-v105-'))
  const pubSfx = path.join(tmp, 'public', 'sfx')
  fs.mkdirSync(pubSfx, { recursive: true })
  for (const f of fs.readdirSync('assets/sfx')) fs.copyFileSync(path.join('assets/sfx', f), path.join(pubSfx, f))
  const clips = M.collectExportClips({
    template: 'quiz',
    content: { ...B.SAMPLE_QUIZ, audio: {} },
    timeline: tl,
    voice: voiceOff,
    render,
    bundleDir: tmp,
    durationSeconds: tl.totalFrames / FPS
  })
  ok(clips.length > 0, `SFX-only MP4 miksinde ${clips.length} efekt klibi var`)
  ok(clips.every((c) => !c.file.includes(`${path.sep}audio${path.sep}`)), 'mikste TTS dosyası yok')
  ok(clips.some((c) => c.file.endsWith('whoosh.wav') && Math.abs(c.startSeconds - it.ctaStart / FPS) < 1e-6), 'CTA geçiş whoosh efekti mikste')
  ok(clips.some((c) => c.startSeconds === 0), 'açılış efekti mikste (kare 0)')
  ok(clips.some((c) => c.file.endsWith('tick.wav')), 'geri sayım tikleri mikste')
  ok(clips.some((c) => c.file.endsWith('gong.wav')), 'doğru cevap gongu mikste')
  ok(clips.some((c) => c.file.endsWith('finish.wav')), 'kapanış efekti mikste')
  fs.rmSync(tmp, { recursive: true, force: true })
}

/* ------------------------------------------------------------------ */
console.log('— 2) Giriş kartı (Konu & Zorluk) 8 şablonda —')
{
  const builders = [
    ['quiz', B.buildQuizTimeline, B.SAMPLE_QUIZ],
    ['crossword', B.buildCrosswordTimeline, B.SAMPLE_CROSSWORD],
    ['duel', B.buildDuelTimeline, B.SAMPLE_DUEL],
    ['order', B.buildOrderTimeline, B.SAMPLE_ORDER],
    ['shell', B.buildShellTimeline, B.SAMPLE_SHELL],
    ['clue', B.buildClueTimeline, B.SAMPLE_CLUE],
    ['arrowword', B.buildArrowwordTimeline, B.SAMPLE_ARROWWORD],
    ['passaparola', B.buildPassaparolaTimeline, B.SAMPLE_PASSAPAROLA]
  ]
  for (const [name, fn, content] of builders) {
    const tl = fn({ ...content, audio: {} }, { render })
    const introSec = tl.introFrames / FPS
    ok(introSec >= 1.8 && introSec <= 2.2, `${name}: giriş penceresi ${introSec.toFixed(2)} sn (1.8–2.2)`)
    ok(tl.items.length === 0 || tl.items[0].start === tl.introFrames, `${name}: ilk öğe giriş kartından sonra başlar`)
  }
  // zorluk etiketleri i18n
  eq(B.difficultyLabel('tr', 'ultra'), 'Ultra Zor', 'TR ultra etiketi')
  eq(B.difficultyLabel('en', 'ultra'), 'Ultra Hard', 'EN ultra etiketi')
  eq(B.difficultyLabel('tr', 'easy'), 'Kolay', 'TR kolay etiketi')
}

/* ------------------------------------------------------------------ */
console.log('— 3) TTS metin saflığı —')
{
  eq(B.sanitizeTtsText('[enerjik] Merhaba dünya'), 'Merhaba dünya', 'köşeli sahne yönü sökülür')
  eq(B.sanitizeTtsText('(hızlı) Selam'), 'Selam', 'yuvarlak sahne yönü sökülür')
  eq(B.sanitizeTtsText('Soru 1: Kahve kaç derece?'), 'Kahve kaç derece?', 'teknik önek sökülür (Soru 1:)')
  eq(B.sanitizeTtsText('Prompt: test cümlesi'), 'test cümlesi', 'Prompt: öneki sökülür')
  eq(B.sanitizeTtsText('Oku: Selam nasılsın'), 'Selam nasılsın', 'Oku: öneki sökülür')
  eq(B.sanitizeTtsText('<style>warm</style> Günaydın'), 'Günaydın', 'sistem etiketi sökülür')
  eq(B.sanitizeTtsText('Soru 2: Oku: Zincir önek'), 'Zincir önek', 'zincir önekler sökülür')
  const body = T.ttsRequestBody('Soru 1: [enerjik] Kahve nereden gelir?', { voice: 'Kore' })
  const json = JSON.stringify(body)
  ok(!('systemInstruction' in body), 'payload systemInstruction İÇERMEZ')
  ok(json.includes('Kahve nereden gelir?'), 'contents çıplak cümleyi taşır')
  ok(!json.includes('Soru 1:') && !json.includes('[enerjik]'), 'contents önek/etiket taşımaz')
  ok(!/sunucusu|host gibi|Read this|sadece metni/i.test(json), 'contents talimat cümlesi taşımaz')
  eq(body.generationConfig.responseModalities.join(','), 'AUDIO', 'responseModalities AUDIO')
}

/* ------------------------------------------------------------------ */
console.log('— 4) Bardakta Top tur zinciri —')
{
  const content = B.makeShellContent(3, 'medium', 4242)
  const chain = B.shellRoundChain(content)
  eq(chain.length, 3, '3 tur zinciri')
  ok(chain[0].startSlots.join(',') === '0,1,2', '1. tur [0,1,2] ile başlar')
  ok(chain[1].startSlots.join(',') === chain[0].endSlots.join(','), '2. tur 1. turun BİTİŞ dizisinden başlar (reset yok)')
  ok(chain[2].startSlots.join(',') === chain[1].endSlots.join(','), '3. tur 2. turun BİTİŞ dizisinden başlar')
  ok(chain.every((c) => c.ballCup === chain[0].ballCup), 'top aynı fiziksel bardakta taşınır')
  ok(chain.every((c) => c.winningSlot === c.endSlots.indexOf(c.ballCup)), 'winningSlot = endSlots.indexOf(ballCup) (%100)')
  ok(chain[0].speedFactor > chain[1].speedFactor && chain[1].speedFactor > chain[2].speedFactor, 'her tur bir öncekinden hızlı (çarpan küçülür)')
  const t0 = B.shellShuffleSeconds(content.rounds[0], 0)
  const t1 = B.shellShuffleSeconds(content.rounds[1], 1)
  const t2 = B.shellShuffleSeconds(content.rounds[2], 2)
  ok(t0 > t1 && t1 > t2, `karıştırma süreleri azalır: ${t0.toFixed(2)} > ${t1.toFixed(2)} > ${t2.toFixed(2)} sn`)
  // görsel animasyon ile çizelge aynı hareketleri kullanır
  ok(B.shellMoves(content.rounds[2], 2).every((m, i) => Math.abs(m.at - B.shellRoundChain(content)[2].moves[i].at) < 1e-9), 'hareket zamanları zincirle birebir')
}

/* ------------------------------------------------------------------ */
console.log('— 5) Çengel bulmaca fotoğraf çapası —')
{
  const entries = [
    { id: 'a1', clue: 'Yazı aracı', answer: 'KALEM', direction: 'right' },
    { id: 'a2', clue: 'Fotoğraftaki nesne', answer: 'SAAT', direction: 'right' },
    { id: 'a3', clue: 'Ölçü aleti', answer: 'TERAZI', direction: 'down' },
    { id: 'a4', clue: 'Yansıtıcı', answer: 'AYNA', direction: 'right' },
    { id: 'a5', clue: 'Defter yaprağı', answer: 'SAYFA', direction: 'down' }
  ]
  const on = B.buildArrowword({ title: 'T', photoEnabled: true, photoEntryId: 'a2', entries })
  ok(on.photo !== undefined && on.photo !== null, 'fotoğraf açık: blok ayrıldı')
  eq(on.photo.rows, 2, 'fotoğraf bloğu 2 satır')
  ok(on.photo.cols === 2 || on.photo.cols === 3, `fotoğraf bloğu genişliği ${on.photo.cols} (2 veya 3)`)
  ok(on.photo.arrowGlyph === '→' || on.photo.arrowGlyph === '↓', `kenar oku net: ${on.photo.arrowGlyph}`)
  const anchor = on.order.find((o) => o.id === 'a2')
  ok(anchor !== undefined, 'fotoğraf cevabı rotasyonda')
  eq(anchor.row, on.photo.targetRow, 'çapa ilk harfi = okun hedefi (satır)')
  eq(anchor.col, on.photo.targetCol, 'çapa ilk harfi = okun hedefi (sütun)')
  // çapa blok kenarına bitişik mi?
  const adjacent =
    (on.photo.arrowGlyph === '→' && anchor.row <= on.photo.row + on.photo.rows - 1 && anchor.col === on.photo.col + on.photo.cols) ||
    (on.photo.arrowGlyph === '↓' && anchor.col <= on.photo.col + on.photo.cols - 1 && anchor.row === on.photo.row + on.photo.rows)
  ok(adjacent, 'çapa kelime bloğun sağ/alt kenarından başlar')
  const anchorCells = new Set(anchor.cells.map((c) => `${c.row}:${c.col}`))
  const crossing = on.order.filter((o) => o.id !== 'a2' && o.cells.some((c) => anchorCells.has(`${c.row}:${c.col}`)))
  ok(crossing.length > 0, `çapa izole değil: ${crossing.length} kelime onunla kesişiyor`)
  // fotoğraf hücrelerinde harf hücresi YOK (blok fiziksel parça)
  const photoKeys = new Set()
  for (let r = on.photo.row; r < on.photo.row + on.photo.rows; r++)
    for (let c = on.photo.col; c < on.photo.col + on.photo.cols; c++) photoKeys.add(`${r}:${c}`)
  ok(on.letters.every((l) => !photoKeys.has(`${l.row}:${l.col}`)), 'fotoğraf hücreleri harf içermez')
  const off = B.buildArrowword({ title: 'T', photoEnabled: false, entries })
  ok(off.photo === undefined || off.photo === null, 'fotoğraf kapalı: boş çerçeve YOK')
  ok(off.rows > 0 && off.cols > 0, 'fotoğraf kapalı: ızgara normal kurulur')
}

/* ------------------------------------------------------------------ */
console.log('— 6) Şeffaf PNG / çok katmanlı ICO —')
{
  /** Minimal PNG çözücü: 8-bit RGBA (colorType 6) — köşe alfasını okur. */
  const cornerAlpha = (file) => {
    const buf = fs.readFileSync(file)
    let pos = 8
    let width = 0
    let height = 0
    let bitDepth = 0
    let colorType = 0
    const idat = []
    while (pos + 8 <= buf.length) {
      const len = buf.readUInt32BE(pos)
      const type = buf.toString('ascii', pos + 4, pos + 8)
      const data = buf.subarray(pos + 8, pos + 8 + len)
      if (type === 'IHDR') {
        width = data.readUInt32BE(0)
        height = data.readUInt32BE(4)
        bitDepth = data[8]
        colorType = data[9]
      } else if (type === 'IDAT') idat.push(data)
      else if (type === 'IEND') break
      pos += 12 + len
    }
    if (bitDepth !== 8 || colorType !== 6) throw new Error(`beklenmeyen PNG biçimi: ${file} (bit=${bitDepth}, type=${colorType})`)
    const raw = zlib.inflateSync(Buffer.concat(idat))
    const bpp = 4
    const stride = width * bpp
    const out = Buffer.alloc(height * stride)
    let p = 0
    for (let y = 0; y < height; y++) {
      const filter = raw[p++]
      for (let x = 0; x < stride; x++) {
        const cur = raw[p + x]
        const left = x >= bpp ? out[y * stride + x - bpp] : 0
        const up = y > 0 ? out[(y - 1) * stride + x] : 0
        const ul = x >= bpp && y > 0 ? out[(y - 1) * stride + x - bpp] : 0
        let v
        switch (filter) {
          case 0: v = cur; break
          case 1: v = cur + left; break
          case 2: v = cur + up; break
          case 3: v = cur + ((left + up) >> 1); break
          case 4: {
            const pp = left + up - ul
            const pa = Math.abs(pp - left)
            const pb = Math.abs(pp - up)
            const pc = Math.abs(pp - ul)
            v = cur + (pa <= pb && pa <= pc ? left : pb <= pc ? up : ul)
            break
          }
          default: throw new Error('bilinmeyen filtre ' + filter)
        }
        out[y * stride + x] = v & 0xff
      }
      p += stride
    }
    const alphaAt = (x, y) => out[y * stride + x * bpp + 3]
    return [alphaAt(0, 0), alphaAt(width - 1, 0), alphaAt(0, height - 1), alphaAt(width - 1, height - 1)]
  }
  for (const f of ['build/icon.png', 'assets/logo.png']) {
    const corners = cornerAlpha(f)
    ok(corners.every((a) => a === 0), `${f}: köşeler tamamen şeffaf (${corners.join(',')})`)
  }
  const ico = fs.readFileSync('build/icon.ico')
  eq(ico.readUInt16LE(2), 1, 'ICO tipi 1 (ikon)')
  const n = ico.readUInt16LE(4)
  const sizes = []
  for (let i = 0; i < n; i++) {
    const o = 6 + i * 16
    sizes.push(ico[o] === 0 ? 256 : ico[o])
  }
  for (const want of [16, 32, 48, 64, 128, 256]) ok(sizes.includes(want), `ICO ${want}px katmanı var`)
}

console.log(failed === 0 ? 'V105 TEST OK' : `V105 TEST FAIL (${failed})`)
process.exit(failed === 0 ? 0 : 1)
