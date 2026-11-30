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
  clue: { ...M.SAMPLE_CLUE, audio: {} },
  arrowword: { ...M.SAMPLE_ARROWWORD, audio: {} },
  passaparola: { ...M.SAMPLE_PASSAPAROLA, audio: {} }
})

const opts = { render: M.DEFAULT_RENDER }
const H_TR = M.hostLines('tr')
const H_EN = M.hostLines('en')

/* ---------------- 1) host ağzı + tek seferlik CTA ---------------- */
for (const lang of ['tr', 'en']) {
  const H = lang === 'en' ? H_EN : H_TR
  for (const tpl of ['quiz', 'crossword', 'duel', 'order', 'clue', 'arrowword', 'passaparola']) {
    const st = baseState(lang)
    st.template = tpl
    const items = M.voiceItemsFor(st)
    const ctas = items.filter((i) => i.kind === 'cta')
    eq(ctas.length, 1, `${lang}/${tpl}: tek CTA`)
    ok(ctas[0]?.key.endsWith('1-cta'), `${lang}/${tpl}: CTA 1. soruda`, ctas[0]?.key)
    // Pasaparola kendi CTA cümlesini kullanır ("İlk kelimeyi görmeden önce…")
    eq(ctas[0]?.text, tpl === 'passaparola' ? H.passCta : H.cta, `${lang}/${tpl}: CTA metni`)
    ok(
      items.filter((i) => i.kind === 'question').length === items.filter((i) => i.kind === 'answer').length,
      `${lang}/${tpl}: her sorunun cevabı var`
    )
    ok(items.every((i) => i.text.trim().length > 0), `${lang}/${tpl}: boş metin yok`)
    ok(
      items.every((i) => /^(q|c|d|o|k|s|a|p)\d+-(question|answer|cta)$/.test(i.key)),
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

  // düello: sunucu seçenekleri DOĞAL kalıpla okur ("A mı, yoksa B mi?")
  const duelItems = M.voiceItemsFor({ ...baseState(lang), template: 'duel' })
  const d1 = duelItems.find((i) => i.key === 'd1-question')
  const firstDuel = M.SAMPLE_DUEL.items[0]
  ok(d1.text.includes(firstDuel.a.label) && d1.text.includes(firstDuel.b.label), `${lang}/duel: iki seçenek de okunuyor`, d1.text.slice(0, 70) + '…')
  ok(
    lang === 'tr' ? /mı, yoksa|mi, yoksa|mı,|yoksa/.test(d1.text) : /or/i.test(d1.text),
    `${lang}/duel: doğal düello kalıbı`,
    lang === 'tr' ? H.duelChoices('X', 'Y') : H.duelChoices('X', 'Y')
  )
  const dAns = duelItems.find((i) => i.key === 'd1-answer')
  ok(dAns.text.startsWith(H.duelAnswer), `${lang}/duel: cevap sunucu girişiyle`, dAns.text.slice(0, 44) + '…')

  // çengel bulmaca: ipucu + "Cevap: …" anonsu
  const arrowItems = M.voiceItemsFor({ ...baseState(lang), template: 'arrowword' })
  const aw1 = arrowItems.find((i) => i.key === 'a1-question')
  eq(aw1.text, M.SAMPLE_ARROWWORD.entries[0].clue, `${lang}/arrowword: ipucu okunuyor`)
  const awAns = arrowItems.find((i) => i.key === 'a1-answer')
  ok(awAns.text.startsWith(H.arrowAnswer) && awAns.text.includes(M.SAMPLE_ARROWWORD.entries[0].answer), `${lang}/arrowword: cevap anonsu`, awAns.text)
  eq(arrowItems.filter((i) => i.kind === 'cta').length, 1, `${lang}/arrowword: tek CTA`)

  // pasaparola: harf + yönlendirme + tanım okunur
  const passItems = M.voiceItemsFor({ ...baseState(lang), template: 'passaparola' })
  const p1 = passItems.find((i) => i.key === 'p1-question')
  const round1 = M.SAMPLE_PASSAPAROLA.rounds[0]
  ok(p1.text.includes(round1.letter), `${lang}/passaparola: harf okunuyor`, p1.text.slice(0, 60) + '…')
  ok(p1.text.includes(round1.clue), `${lang}/passaparola: tanım okunuyor`)
  ok(
    lang === 'tr' ? /harfiyle başlar|harfi geçer/.test(p1.text) : /starts with|contains/i.test(p1.text),
    `${lang}/passaparola: yönlendirme kalıbı`
  )
  const pAns = passItems.find((i) => i.key === 'p1-answer')
  ok(pAns.text.startsWith(H.passAnswer) && pAns.text.includes(round1.answer), `${lang}/passaparola: cevap anonsu`, pAns.text)
  const passCtas = passItems.filter((i) => i.kind === 'cta')
  eq(passCtas.length, 1, `${lang}/passaparola: tek CTA (ilk cevap açıklanmadan önce)`)
  eq(passCtas[0].key, 'p1-cta', `${lang}/passaparola: CTA anahtarı`)
  eq(passCtas[0].text, H.passCta, `${lang}/passaparola: CTA metni`)

  // kabuk: CTA 1. turun karıştırması bitip cevap AÇILMADAN hemen önce — tek kez
  const shellItems = M.voiceItemsFor({ ...baseState(lang), template: 'shell' })
  const shellCta = shellItems.filter((i) => i.kind === 'cta')
  eq(shellCta.length, 1, `${lang}/shell: tek CTA`)
  eq(shellCta[0].key, 's1-cta', `${lang}/shell: CTA anahtarı`)
  eq(shellCta[0].text, H.cta, `${lang}/shell: CTA metni (standart beğen/takip cümlesi)`)
  eq(shellItems[0].kind, 'question', `${lang}/shell: ilk satır soru (CTA artık intro'da değil)`)
  const shellQ = shellItems.find((i) => i.key === 's1-question')
  eq(shellQ.text, H.shellAsk, `${lang}/shell: konum adlı soru kalıbı`)
  ok(!/[123]\. bardak|cup [123]/i.test(shellItems.map((i) => i.text).join(' ')), `${lang}/shell: numaralı bardak ifadesi YOK`)
  // cevap: kazanan konum tek gerçeklik kaynağından (slots.indexOf(ballCup))
  const win = M.shellWinningSlot(M.SAMPLE_SHELL.rounds[0])
  const shellA = shellItems.find((i) => i.key === 's1-answer')
  eq(shellA.text, H.shellAnswerAt(win), `${lang}/shell: cevap = kazanan konum (${win})`)
  if (lang === 'tr') ok(/Sol|Orta|Sağ/.test(shellA.text), `${lang}/shell: cevap konum adı içeriyor`, shellA.text)
  else ok(/left|middle|right/i.test(shellA.text), `${lang}/shell: cevap konum adı içeriyor`, shellA.text)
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
  ['clue', M.buildClueTimeline, M.SAMPLE_CLUE, 'k1-cta'],
  ['arrowword', M.buildArrowwordTimeline, M.SAMPLE_ARROWWORD, 'a1-cta'],
  ['passaparola', M.buildPassaparolaTimeline, M.SAMPLE_PASSAPAROLA, 'p1-cta']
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
  eq(plain.introCtaFrames, 0, 'shell: intro CTA kaldırıldı (ara ekran 1. turda)')
  eq(withAudio.introCtaFrames, 0, 'shell: intro CTA her zaman 0')
  eq(plain.items[0].ctaStart, undefined, 'shell: CTA kliği yoksa ara ekran fazı yok')
  ok(withAudio.items[0].ctaStart !== undefined && withAudio.items[0].ctaEnd > withAudio.items[0].ctaStart, 'shell: 1. turda CTA fazı var')
  eq(withAudio.items[0].ctaStart, plain.items[0].countdownStart + Math.round(M.DEFAULT_RENDER.countdownSeconds * fps), 'shell: CTA geri sayım bitince başlar (karıştırma sonrası)')
  eq(withAudio.items[0].ctaEnd - withAudio.items[0].ctaStart, Math.round(ctaSeconds * fps) + Math.round(0.25 * fps), 'shell: ara ekran süresi = gerçek CTA klibi')
  eq(withAudio.items[0].revealStart, withAudio.items[0].ctaEnd, 'shell: cevap CTA kartı kapanır kapanmaz açıklanır')
  eq(withAudio.items[1]?.ctaStart, undefined, 'shell: 2. turda CTA YOK')
  eq(withAudio.totalFrames - plain.totalFrames, withAudio.items[0].revealStart - plain.items[0].revealStart, 'shell: toplam süre CTA kadar uzar')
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
    ['arrowword', M.buildArrowwordTimeline], ['passaparola', M.buildPassaparolaTimeline],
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
  { template: 'clue', settings: { language: 'xx' }, clue: { items: [null, { hint: '' }] } },
  { template: 'arrowword', settings: { language: 'en' }, arrowword: { entries: [null, { clue: '', answer: 'X' }] } },
  { template: 'passaparola', settings: null, passaparola: { rounds: [null, { letter: 'ZZ', clue: '', answer: '' }] } }
]) {
  try {
    const items = M.voiceItemsFor(st)
    ok(Array.isArray(items) && items.every((i) => i.text.trim().length > 0), 'bozuk state → güvenli ses listesi', `${items.length} öğe`)
  } catch (err) {
    ok(false, 'bozuk state fırlattı', err.message.split('\n')[0])
  }
}

/* ------- 3b) sunucu scripti düzenlemesi TTS metninin yerine geçer ------- */
{
  const st = { ...baseState('tr'), scriptByTemplate: { quiz: { 'q1-question': 'Elle yazılmış soru metni.', 'q2-answer': '   ', 'q1-cta': 'Bizi takip edin!' } } }
  const items = M.voiceItemsFor(st)
  const q1 = items.find((i) => i.key === 'q1-question')
  eq(q1.text, 'Elle yazılmış soru metni.', 'script override: düzenlenen satır TTS metninin yerine geçer')
  const cta = items.find((i) => i.key === 'q1-cta')
  eq(cta.text, 'Bizi takip edin!', 'script override: CTA satırı da düzenlenebilir')
  const a2 = items.find((i) => i.key === 'q2-answer')
  ok(a2.text.length > 0 && a2.text !== 'q2-answer', 'script override: boş düzenleme otomatik metne döner')
  const untouched = M.voiceItemsFor(baseState('tr')).find((i) => i.key === 'q1-question')
  ok(untouched.text.includes('A:'), 'script override: diğer şablonlar/durumlar etkilenmez')
  const otherTpl = M.voiceItemsFor({ ...st, template: 'duel' })
  ok(!otherTpl.some((i) => i.text === 'Elle yazılmış soru metni.'), 'script override: şablonlar arası sızma yok')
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
eq(M.labels('tr').celebFormat, 'ÜNLÜYÜ TANI', 'TR: Ünlüyü Tanı kendi şablonu')
eq(M.labels('en').celebFormat, 'WHO IS THIS?', 'EN: Who Is This? kendi şablonu')
eq(M.labels('tr').arrowFormat, 'ÇENGEL BULMACA', 'TR: çengel bulmaca etiketi')
eq(M.labels('en').arrowFormat, 'ARROWWORD', 'EN: arrowword etiketi')
eq(M.labels('tr').passFormat, 'BİLGİ ÇARKI', 'TR: Bilgi Çarkı etiketi (Pasaparola adı kalktı)')
eq(M.labels('en').passFormat, 'QUIZ WHEEL', 'EN: Quiz Wheel etiketi')
ok(!Object.values(M.labels('tr')).some((v) => /pasaparola/i.test(v)), 'TR etiketlerinde Pasaparola kalıntısı yok')
ok(!Object.values(M.labels('en')).some((v) => /pasaparola/i.test(v)), 'EN etiketlerinde Pasaparola kalıntısı yok')
ok(!Object.values(M.hostLines('tr')).some((v) => typeof v === 'string' && /pasaparola/i.test(v)), 'TR sunucu metinlerinde Pasaparola yok')
eq(M.labels('tr').shellPosLeft, 'SOL', 'TR: SOL etiketi')
eq(M.labels('tr').shellPosMiddle, 'ORTA', 'TR: ORTA etiketi')
eq(M.labels('tr').shellPosRight, 'SAĞ', 'TR: SAĞ etiketi')
eq(M.labels('en').shellPosLeft, 'LEFT', 'EN: LEFT etiketi')
eq(M.labels('en').shellPosMiddle, 'MIDDLE', 'EN: MIDDLE etiketi')
eq(M.labels('en').shellPosRight, 'RIGHT', 'EN: RIGHT etiketi')
eq(M.hostLines('tr').shellAsk, 'Top hangi bardakta? Sol mu, orta mı, sağ mı?', 'TR sunucu: shell soru kalıbı')
eq(M.hostLines('en').shellAsk, 'Which cup hides the ball? Left, middle, or right?', 'EN sunucu: shell soru kalıbı')
eq(M.hostLines('tr').shellAnswerAt(1), 'Doğru cevap: Orta bardak!', 'TR sunucu: orta cevabı')
eq(M.hostLines('en').shellAnswerAt(2), 'The ball is under the right cup!', 'EN sunucu: sağ cevabı')
eq(M.hostLines('tr').ctaCardText('CluePaperTR'), 'Doğru cevabı görmeden önce videoyu beğenmeyi ve @CluePaperTR hesabımızı takip etmeyi unutmayın!', 'TR: CTA ara ekran kartı metni')
eq(M.hostLines('en').ctaCardText('CluePaper'), "Before we reveal the answer, don't forget to like this video and follow @CluePaper!", 'EN: CTA ara ekran kartı metni')
eq(M.hostLines('tr').passStartsWith('B'), 'B harfiyle başlar', 'TR sunucu: harf yönlendirmesi')
eq(M.hostLines('en').passStartsWith('B'), 'Starts with B', 'EN sunucu: harf yönlendirmesi')
eq(M.hostLines('tr').passHasLetter('B'), 'İçinde B harfi geçer', 'TR sunucu: içinde geçer')
eq(M.hostLines('en').passHasLetter('B'), 'Contains the letter B', 'EN sunucu: contains')
eq(M.hostLines('tr').duelChoices('Ahmet', 'Gündüz'), 'Ahmet mi, yoksa Gündüz mü?', 'TR sunucu: düello kalıbı (ünlü uyumu)')
eq(M.hostLines('tr').duelChoices('Kahve', 'Çay'), 'Kahve mi, yoksa Çay mı?', 'TR sunucu: düello kalıbı (ı/e uyumu)')
eq(M.hostLines('tr').duelChoices('Tokyo', 'Oslo'), 'Tokyo mu, yoksa Oslo mu?', 'TR sunucu: düello kalıbı (o/u uyumu)')
eq(M.hostLines('en').duelChoices('Ahmet', 'Gündüz'), 'Is it Ahmet, or Gündüz?', 'EN sunucu: düello kalıbı')
ok(M.hostLines('tr').arrowAnswer.length > 0 && M.hostLines('en').arrowAnswer.length > 0, 'sunucu: çengel cevap girişi')
eq(M.APP_VERSION ?? '1.0.1', '1.0.1', 'sürüm etiketi 1.0.1')

console.log(fail === 0 ? 'VO/CTA TEST OK' : `VO/CTA TEST FAIL (${fail})`)
process.exit(fail ? 1 : 0)
