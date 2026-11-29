/**
 * Sunucu (host) ağzı seslendirme metinleri + TEK SEFERLİK beğen/takip et
 * çağrısı (CTA) + gerçek klip sürelerinden beslenen dinamik zaman çizelgesi.
 *
 * Doğrulanan kurallar:
 *  1) Çoktan seçmeli: soru + TÜM şıklar okunur ("…? A: … B: …").
 *  2) CTA yalnızca 1. soruda (kabuk oyununda videonun en başında) üretilir;
 *     2. ve sonraki sorularda ASLA tekrarlanmaz.
 *  3) Zaman çizelgesi CTA fazını gerçek klip süresinden hesaplar; cevap
 *     açıklaması CTA bittikten sonra başlar (kesme/üst üste binme yok).
 *  4) TR/EN dil modu hem metinleri hem Edge ses eşlemesini değiştirir.
 */
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const VERIFY_DIR = process.env.VERIFY_DIR ?? path.resolve('.verify')
const M = await import(pathToFileURL(path.join(VERIFY_DIR, 'vo.mjs')).href)

let fail = 0
const ok = (cond, label, extra = '') => {
  if (!cond) {
    console.log('FAIL', label, extra)
    fail++
  } else console.log('✓', label, extra ? `→ ${extra}` : '')
}
const eq = (a, b, label) => ok(a === b, label, `${a}`)

const baseState = (language) => ({
  template: 'quiz',
  settings: { language },
  quiz: { ...M.SAMPLE_QUIZ, audio: {} },
  crossword: { ...M.SAMPLE_CROSSWORD, audio: {} },
  duel: { ...M.SAMPLE_DUEL, audio: {} },
  order: { ...M.SAMPLE_ORDER, audio: {} },
  shell: { ...M.SAMPLE_SHELL, audio: {} },
  clue: { ...M.SAMPLE_CLUE, audio: {} }
})

const opts = { render: M.DEFAULT_RENDER }
const H_TR = M.hostLines('tr')
const H_EN = M.hostLines('en')

/* ---------------- 1) host ağzı + tek seferlik CTA ---------------- */
for (const lang of ['tr', 'en']) {
  const H = lang === 'en' ? H_EN : H_TR
  for (const tpl of ['quiz', 'crossword', 'duel', 'order', 'clue']) {
    const st = baseState(lang)
    st.template = tpl
    const items = M.voiceItemsFor(st)
    const ctas = items.filter((i) => i.kind === 'cta')
    eq(ctas.length, 1, `${lang}/${tpl}: tek CTA`)
    ok(ctas[0]?.key.endsWith('1-cta'), `${lang}/${tpl}: CTA 1. soruda`, ctas[0]?.key)
    eq(ctas[0]?.text, H.cta, `${lang}/${tpl}: CTA metni`)
    ok(
      items.filter((i) => i.kind === 'question').length === items.filter((i) => i.kind === 'answer').length,
      `${lang}/${tpl}: her sorunun cevabı var`
    )
    ok(items.every((i) => i.text.trim().length > 0), `${lang}/${tpl}: boş metin yok`)
    ok(
      items.every((i) => /^(q|c|d|o|k|s)\d+-(question|answer|cta)$/.test(i.key)),
      `${lang}/${tpl}: anahtarlar zaman çizelgesi biçiminde`
    )
  }

  // çoktan seçmeli: şıkların TAMAMI okunur
  const quizItems = M.voiceItemsFor({ ...baseState(lang), template: 'quiz' })
  const q1 = quizItems.find((i) => i.key === 'q1-question')
  ok(/A:/.test(q1.text) && /B:/.test(q1.text) && /C:/.test(q1.text) && /D:/.test(q1.text), `${lang}: şıklar A–D okunuyor`, q1.text.slice(0, 60) + '…')
  const a1 = quizItems.find((i) => i.key === 'q1-answer')
  ok(a1.text.startsWith(H.answerFirst), `${lang}: 1. cevap sunucu girişi`, a1.text.slice(0, 48) + '…')
  const a2 = quizItems.find((i) => i.key === 'q2-answer')
  ok(a2.text.startsWith(H.answerNext), `${lang}: 2. cevap sunucu girişi`, a2.text.slice(0, 40) + '…')

  // kabuk: CTA videonun en başında
  const shellItems = M.voiceItemsFor({ ...baseState(lang), template: 'shell' })
  const shellCta = shellItems.filter((i) => i.kind === 'cta')
  eq(shellCta.length, 1, `${lang}/shell: tek CTA`)
  eq(shellCta[0].key, 's1-cta', `${lang}/shell: CTA anahtarı`)
  eq(shellCta[0].text, H.shellCta, `${lang}/shell: CTA metni`)
  eq(shellItems[0].kind, 'cta', `${lang}/shell: CTA ilk sırada (karıştırmadan önce)`)
}

/* --------- 2) zaman çizelgesi CTA fazını klipten hesaplar --------- */
const fps = M.DEFAULT_RENDER.fps
const ctaSeconds = 4.2
const withCta = (content, key) => ({
  ...content,
  audio: { ...(content.audio ?? {}), [key]: { kind: 'cta', file: `audio/${key}.wav`, durationSeconds: ctaSeconds } }
})

{
  const plain = M.buildQuizTimeline(M.SAMPLE_QUIZ, opts)
  const withAudio = M.buildQuizTimeline(withCta(M.SAMPLE_QUIZ, 'q1-cta'), opts)
  const p0 = plain.items[0]
  const w0 = withAudio.items[0]
  ok(p0.ctaStart === undefined, 'CTA kliği yoksa cta fazı yok')
  eq(plain.totalFrames, M.buildQuizTimeline(M.SAMPLE_QUIZ, opts).totalFrames, 'CTA yokken süre değişmez')
  ok(w0.ctaStart !== undefined && w0.ctaEnd !== undefined, 'CTA kliği varsa faz açılır')
  eq(w0.ctaStart, p0.countdownStart + Math.round(M.DEFAULT_RENDER.countdownSeconds * fps), 'CTA geri sayım biter bitmez başlar')
  eq(w0.ctaEnd - w0.ctaStart, Math.round(ctaSeconds * fps) + Math.round(0.25 * fps), 'CTA süresi = gerçek klip + nefes payı')
  eq(w0.revealStart, w0.ctaEnd, 'cevap CTA bittikten sonra açıklanır (üst üste binmez)')
  eq(withAudio.items[1].ctaStart, undefined, '2. soruda CTA YOK')
  ok(withAudio.totalFrames - plain.totalFrames === w0.revealStart - p0.revealStart, 'toplam süre CTA kadar uzar')
  ok(M.countdownEndOf(w0) === w0.ctaStart, 'countdownEndOf → CTA başlangıcı')
  ok(M.countdownEndOf(withAudio.items[1]) === withAudio.items[1].revealStart, 'countdownEndOf (CTA yok) → reveal')
}

for (const [name, builder, sample, key] of [
  ['crossword', (c, o) => { const p = M.prepareCrossword(c); return M.buildCrosswordTimeline({ ...c, clues: p.clues }, o) }, M.SAMPLE_CROSSWORD, 'c1-cta'],
  ['duel', M.buildDuelTimeline, M.SAMPLE_DUEL, 'd1-cta'],
  ['order', M.buildOrderTimeline, M.SAMPLE_ORDER, 'o1-cta'],
  ['clue', M.buildClueTimeline, M.SAMPLE_CLUE, 'k1-cta']
]) {
  const t = builder(withCta(sample, key), opts)
  const it = t.items[0]
  ok(it.ctaStart !== undefined && it.ctaEnd > it.ctaStart, `${name}: CTA fazı var`)
  eq(it.revealStart, it.ctaEnd, `${name}: reveal CTA’dan sonra`)
  eq(t.items[1]?.ctaStart, undefined, `${name}: 2. öğede CTA yok`)
  eq(t.introCtaFrames, 0, `${name}: intro CTA’sı yok`)
}

{
  const plain = M.buildShellTimeline(M.SAMPLE_SHELL, opts)
  const withAudio = M.buildShellTimeline(withCta(M.SAMPLE_SHELL, 's1-cta'), opts)
  eq(plain.introCtaFrames, 0, 'shell: CTA kliği yoksa intro uzamaz')
  ok(withAudio.introCtaFrames >= Math.round(ctaSeconds * fps), 'shell: intro CTA süresi klipten', `${withAudio.introCtaFrames} kare`)
  eq(withAudio.introFrames, plain.introFrames + withAudio.introCtaFrames, 'shell: intro CTA kadar uzar')
  eq(withAudio.items[0].start, withAudio.introFrames, 'shell: ilk tur CTA bittikten sonra (karıştırma öncesi anons)')
  eq(withAudio.items[0].ctaStart, undefined, 'shell: tur içinde CTA yok')
}

/* ------------------- 3) bozuk/eksik veri dayanıklılığı ------------------- */
const garbage = [
  {}, null, undefined,
  { questions: null }, { questions: [{ options: null }] },
  { audio: null }, { audio: { 'q1-cta': null } },
  { audio: { 'q1-cta': { durationSeconds: 'uzun' } } },
  { audio: { 'q1-cta': { durationSeconds: -3 } } },
  { audio: { 'q1-cta': { durationSeconds: NaN } } },
  { audio: { 'q1-cta': { durationSeconds: 9999 } } },
  { rounds: null, audio: { 's1-cta': { durationSeconds: 2 } } }
]
for (const g of garbage) {
  for (const [name, fn] of [
    ['quiz', M.buildQuizTimeline], ['duel', M.buildDuelTimeline], ['order', M.buildOrderTimeline],
    ['shell', M.buildShellTimeline], ['clue', M.buildClueTimeline],
    ['crossword', (c, o) => { const p = M.prepareCrossword(c); return M.buildCrosswordTimeline({ ...c, clues: p.clues }, o) }]
  ]) {
    try {
      const t = fn(g, opts)
      ok(Number.isFinite(t.totalFrames) && t.totalFrames > 0, `çöp girdi güvenli: ${name}`, JSON.stringify(g)?.slice(0, 26))
      for (const it of t.items) {
        if (it.ctaStart !== undefined) {
          ok(it.ctaEnd > it.ctaStart && it.revealStart >= it.ctaEnd, `${name}: cta fazı tutarlı`)
        }
      }
    } catch (err) {
      ok(false, `çöp girdi fırlattı: ${name}`, err.message.split('\n')[0])
    }
  }
}

// voiceItemsFor boş/bozuk state ile de çökmemeli
for (const st of [
  { template: 'quiz', settings: { language: 'tr' } },
  { template: 'shell', settings: null },
  { template: 'crossword', settings: { language: 'en' }, crossword: null },
  { template: 'clue', settings: { language: 'xx' }, clue: { items: [null, { hint: '' }] } }
]) {
  try {
    const items = M.voiceItemsFor(st)
    ok(Array.isArray(items) && items.every((i) => i.text.trim().length > 0), 'bozuk state → güvenli ses listesi', `${items.length} öğe`)
  } catch (err) {
    ok(false, 'bozuk state fırlattı', err.message.split('\n')[0])
  }
}

/* --------------------- 4) marka + dil senkronu --------------------- */
for (const lang of ['tr', 'en']) {
  const L = M.labels(lang)
  ok(Object.values(L).every((v) => !/paper reel studio/i.test(v)), `${lang}: etiketlerde uygulama adı yok`)
  ok(Object.values(M.hostLines(lang)).every((v) => !/paper reel studio/i.test(v)), `${lang}: sunucu metinlerinde uygulama adı yok`)
}
eq(M.channelFor('tr'), 'CluePaperTR', 'TR kanal varsayılanı')
eq(M.channelFor('en'), 'CluePaper', 'EN kanal varsayılanı')
eq(M.channelFor('tr', 'BenimKanalim'), 'BenimKanalim', 'özel TR kanal adı')
eq(M.channelFor('en', '   '), 'CluePaper', 'boş özel ad → varsayılan')
eq(M.labels('en').questionNo, 'QUESTION', 'EN etiket: QUESTION')
eq(M.labels('tr').questionNo, 'SORU', 'TR etiket: SORU')
eq(M.labels('en').shellTitle, 'WHICH CUP HAS THE BALL?', 'EN kabuk başlığı')
eq(M.labels('tr').speedFast, 'ÇOK HIZLI', 'TR hız etiketi')
eq(M.labels('en').speedFast, 'ULTRA FAST', 'EN hız etiketi')
eq(Object.keys(M.labels('tr')).length, Object.keys(M.labels('en')).length, 'TR/EN etiket anahtarları eşit')

console.log(fail === 0 ? 'VO/CTA TEST OK' : `VO/CTA TEST FAIL (${fail})`)
process.exit(fail ? 1 : 0)
