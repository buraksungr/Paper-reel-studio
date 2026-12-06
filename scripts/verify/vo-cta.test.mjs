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
import fs from 'node:fs'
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
    // v1.4.2: Ünlü Tanı kısa başlangıç çağrısını kullanır; ipucu KONUŞULMAZ
    eq(ctas[0]?.text, tpl === 'passaparola' ? H.passCta : tpl === 'clue' ? H.clueCta : H.cta, `${lang}/${tpl}: CTA metni`)
    const qn = items.filter((i) => i.kind === 'question').length
    const an = items.filter((i) => i.kind === 'answer').length
    ok(
      tpl === 'clue' ? qn === 0 && an > 0 : qn === an,
      `${lang}/${tpl}: ${tpl === 'clue' ? 'ipucu konuşulmaz, her cevap okunur' : 'her sorunun cevabı var'}`
    )
    if (tpl === 'clue') {
      const k1 = items.find((i) => i.key === 'k1-answer')
      ok(k1 && k1.text === `${M.SAMPLE_CLUE.items[0].name}.`, `${lang}/clue: cevap TAM AD SOYAD (sunucu girişi yok)`, k1?.text)
      ok(items.every((i) => !/-question$/.test(i.key)), `${lang}/clue: hiçbir k*-question klibi yok`)
    }
    ok(items.every((i) => i.text.trim().length > 0), `${lang}/${tpl}: boş metin yok`)
    // v1.5.5: giriş kartındaki KAVRAM ŞERİDİ klibi ('concept') da geçerli bir
    // zaman çizelgesi anahtarıdır — intro süresini bu klibin uzunluğu belirler.
    ok(
      items.every((i) => /^((q|c|d|o|k|s|a|p)\d+-(question|answer|cta)|outro|concept)$/.test(i.key)),
      `${lang}/${tpl}: anahtarlar zaman çizelgesi biçiminde`
    )
    // v1.0.3: KAPANIŞ (outro) sunucu anonsu her şablonda var ve SON satır
    const outros = items.filter((i) => i.kind === 'outro')
    eq(outros.length, 1, `${lang}/${tpl}: tek kapanış (outro) satırı`)
    eq(outros[0]?.key, 'outro', `${lang}/${tpl}: outro anahtarı`)
    eq(items[items.length - 1]?.key, 'outro', `${lang}/${tpl}: outro son satır`)
    // v1.4.2: Ünlü Tanı kapanışı "Sen kaç tanesini bildin?" + yorum yönlendirmesi
    eq(outros[0]?.text, tpl === 'clue' ? H.clueOutro : H.outro, `${lang}/${tpl}: outro varsayılan metni`)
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

  // v1.4.2 pasaparola: harf duyurusu KONUŞULMAZ — yalnız tanım + cevap kelimesi
  const passItems = M.voiceItemsFor({ ...baseState(lang), template: 'passaparola' })
  const p1 = passItems.find((i) => i.key === 'p1-question')
  const round1 = M.SAMPLE_PASSAPAROLA.rounds[0]
  eq(p1.text, round1.clue, `${lang}/passaparola: yalnız tanım okunur`)
  ok(
    !(lang === 'tr' ? /harfiyle başlar|harfi geçer/.test(p1.text) : /starts with|contains/i.test(p1.text)),
    `${lang}/passaparola: harf duyurusu seslendirmede YOK`
  )
  const pAns = passItems.find((i) => i.key === 'p1-answer')
  ok(!pAns.text.startsWith(H.passAnswer), `${lang}/passaparola: "Doğru cevap" kalıbı yok`, pAns.text)
  ok(
    pAns.text === `${M.sentenceCase(round1.answer, lang)}.`,
    `${lang}/passaparola: cevap NORMAL YAZIMLA tek kelime`,
    pAns.text
  )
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
  // v1.5.5: ilk satır artık kavram şeridi olabilir → ilk İÇERİK satırı sorudur
  eq(
    shellItems.filter((i) => i.kind !== 'concept')[0].kind,
    'question',
    `${lang}/shell: ilk içerik satırı soru (CTA artık intro'da değil)`
  )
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
  // v1.0.5: CTA ara ekranı seslendirmesiz modda DA görünür — klip yoksa
  // sabit ~2.9 sn'lik pencere açılır (yumuşak animasyon + geçiş efekti).
  ok(
    p0.ctaStart !== undefined && p0.ctaEnd - p0.ctaStart === Math.round(2.45 * fps),
    'v1.0.5: CTA kliği yoksa sabit ~2.9 sn CTA penceresi açılır'
  )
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
  ok(
    plain.items[0].ctaStart !== undefined && plain.items[0].ctaEnd - plain.items[0].ctaStart === Math.round(2.45 * fps),
    'shell v1.0.5: CTA kliği yoksa 1. turda sabit ~2.9 sn ara ekran'
  )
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

/* ---- 3c) v1.0.3: CEVAP İKİ KEZ OKUNMAZ (8 şablon × TR/EN) ---- */
{
  // Kural birimi: answerLine / isRedundantExplanation / pairPhrase
  const dupes = [
    ['Cevap: Cezve', 'Cezve'],
    ['Cevap: 7 gram', '7 gram'],
    ['7 gram', '7 gram'],
    ['7 gram.', '7 gram'],
    ['Doğru cevap 7 gram.', '7 gram'],
    ['Cevap 2013', '2013'],
    ['Answer: 7 grams', '7 grams'],
    ['The correct answer is Cezve.', 'Cezve'],
    ['answer - 7 gram', '7 gram']
  ]
  for (const [extra, answer] of dupes) {
    eq(M.isRedundantExplanation(answer, extra), true, `tekrar açıklama reddedilir: "${extra}"`)
  }
  eq(M.isRedundantExplanation('2013', 'UNESCO bu geleneği Somut Olmayan Kültürel Miras listesine aldı.'), false, 'gerçek ek bilgi korunur')
  eq(M.isRedundantExplanation('7 gram', ''), true, 'boş açıklama tekrar sayılır (eklenmez)')
  eq(M.answerLine({ lead: 'Doğru cevap', answer: '7 gram', explanation: 'Cevap: 7 gram' }), 'Doğru cevap: 7 gram.', 'TR: tekrar eden açıklama eklenmez')
  eq(M.answerLine({ lead: 'İşte doğru cevap', answer: 'Cezve', explanation: 'Cevap: Cezve' }), 'İşte doğru cevap: Cezve.', 'TR: "Cevap: X" kalıbı asla eklenmez')
  eq(
    M.answerLine({ lead: 'The correct answer is', answer: '7 grams', explanation: 'Answer: 7 grams', lang: 'en' }),
    'The correct answer is: 7 grams.',
    'EN: tekrar eden açıklama eklenmez'
  )
  eq(
    M.answerLine({ lead: 'Doğru cevap', answer: '2013', explanation: 'UNESCO listesine giren geleneksel pişirme yöntemi.' }),
    'Doğru cevap: 2013. UNESCO listesine giren geleneksel pişirme yöntemi.',
    'yeni bilgi taşıyan açıklama BİR kez eklenir'
  )
  eq(M.pairPhrase('Ahmet', 'Ahmet'), 'Ahmet', 'etiket = gösterim → tekilleşir')
  eq(M.pairPhrase('Espresso (tek shot)', '63 mg'), 'Espresso (tek shot), 63 mg', 'farklı gösterim korunur')
  eq(M.pairPhrase('Çay', 'Çay.'), 'Çay', 'noktalama farkı tekrar sayılmaz')

  // Şablon düzeyinde: hiçbir cevap satırında cevap İKİ kez okunmaz
  const countLeads = (text, lang) =>
    (String(text).match(lang === 'tr' ? /\bcevap\b/gi : /\banswer\b/gi) ?? []).length
  for (const lang of ['tr', 'en']) {
    for (const tpl of ['quiz', 'crossword', 'duel', 'order', 'shell', 'clue', 'arrowword', 'passaparola']) {
      const st = baseState(lang)
      st.template = tpl
      const answers = M.voiceItemsFor(st).filter((i) => i.kind === 'answer')
      ok(answers.length > 0, `${lang}/${tpl}: cevap satırları var`)
      ok(
        answers.every((a) => countLeads(a.text, lang) <= 1),
        `${lang}/${tpl}: cevap girişi en fazla BİR kez (çift okuma yok)`,
        answers.map((a) => a.text).join(' | ').slice(0, 90)
      )
      ok(
        answers.every((a) => !/(cevap|answer)[^.:!?]{0,4}[:.][^.!?]*\1/i.test(a.text)),
        `${lang}/${tpl}: "Cevap: X … Cevap: X" kalıbı yok`
      )
    }
    // Gemini'nin ürettiği tipik tekrar senaryosu: explanation = "Cevap: <şık>"
    const quizState = baseState(lang)
    quizState.quiz = {
      ...M.SAMPLE_QUIZ,
      questions: M.SAMPLE_QUIZ.questions.map((q, i) => ({
        ...q,
        explanation: [
          `Cevap: ${q.options.find((o) => o.correct).text}`,
          q.options.find((o) => o.correct).text,
          `${lang === 'tr' ? 'Doğru cevap' : 'The correct answer is'} ${q.options.find((o) => o.correct).text}.`
        ][i % 3]
      }))
    }
    const items = M.voiceItemsFor({ ...quizState, template: 'quiz' })
    for (const q of M.SAMPLE_QUIZ.questions) {
      const correct = q.options.find((o) => o.correct).text
      const line = items.find((i) => i.key === `q${M.SAMPLE_QUIZ.questions.indexOf(q) + 1}-answer`)
      const times = line.text.split(correct).length - 1
      eq(times, 1, `${lang}: "${correct}" cevabı satırda TEK kez geçiyor`, line.text)
      ok(countLeads(line.text, lang) <= 1, `${lang}: cevap girişi tek (${correct})`, line.text)
    }
  }
}

/* ---- 3d) v1.0.3: KAPANIŞ (OUTRO) sesi zaman çizelgesine senkron ---- */
{
  eq(M.OUTRO_AUDIO_KEY, 'outro', 'outro ses anahtarı')
  eq(M.OUTRO_TAIL_SECONDS, 0.4, 'outro nefes payı (sn)')
  const fps30 = M.DEFAULT_RENDER.fps
  const outroSeconds = 3.6
  const withOutro = (content) => ({
    ...content,
    audio: { ...(content.audio ?? {}), outro: { kind: 'outro', file: 'audio/outro.wav', durationSeconds: outroSeconds } }
  })
  const builders = [
    ['quiz', M.buildQuizTimeline, M.SAMPLE_QUIZ],
    ['crossword', (c, o) => { const p = M.prepareCrossword(c); return M.buildCrosswordTimeline({ ...c, clues: p.clues }, o) }, M.SAMPLE_CROSSWORD],
    ['duel', M.buildDuelTimeline, M.SAMPLE_DUEL],
    ['order', M.buildOrderTimeline, M.SAMPLE_ORDER],
    ['shell', M.buildShellTimeline, M.SAMPLE_SHELL],
    ['clue', M.buildClueTimeline, M.SAMPLE_CLUE],
    ['arrowword', M.buildArrowwordTimeline, M.SAMPLE_ARROWWORD],
    ['passaparola', M.buildPassaparolaTimeline, M.SAMPLE_PASSAPAROLA]
  ]
  for (const [name, build, sample] of builders) {
    const plain = build(sample, opts)
    const voiced = build(withOutro(sample), opts)
    const wantFrames = Math.round(outroSeconds * fps30) + Math.round(M.OUTRO_TAIL_SECONDS * fps30)
    eq(voiced.outroFrames, wantFrames, `${name}: outro süresi = klip + 0.4 sn`, `${voiced.outroFrames} kare`)
    ok(voiced.outroFrames >= plain.outroFrames, `${name}: outro kısalmaz (temel süre alt sınır)`)
    eq(voiced.outroStart, voiced.items[voiced.items.length - 1]?.end, `${name}: outro son öğenin bitişiyle başlar`)
    eq(voiced.outroEnd - voiced.outroStart, voiced.outroFrames, `${name}: outroEnd - outroStart = outroFrames`)
    ok(voiced.totalFrames >= voiced.outroEnd, `${name}: toplam süre outro’yu kapsar`, `${voiced.totalFrames} ≥ ${voiced.outroEnd}`)
    eq(plain.outroEnd - plain.outroStart, plain.outroFrames, `${name}: klip yokken de tutarlı`)
    ok(Number.isFinite(voiced.outroStart) && voiced.outroStart >= 0, `${name}: outroStart geçerli`)
  }
  // Kapanış satırı kullanıcı tarafından düzenlenebilir (script override)
  const st = { ...baseState('tr'), scriptByTemplate: { quiz: { outro: 'Skorunu yorumlara yazmayı unutma!' } } }
  eq(M.voiceItemsFor(st).find((i) => i.key === 'outro')?.text, 'Skorunu yorumlara yazmayı unutma!', 'outro satırı düzenlenebilir')
  eq(M.hostLines('tr').outro, 'Sen kaçta kaç bildin? Skorunu yorumlara yaz!', 'TR varsayılan kapanış anonsu')
  eq(M.hostLines('en').outro, 'How many did you get right? Drop your score in the comments!', 'EN varsayılan kapanış anonsu')
  // İçerik yoksa kapanış satırı da üretilmez (boş video seslendirilmez)
  eq(M.voiceItemsFor({ template: 'quiz', settings: { language: 'tr' }, quiz: { questions: [] } }).length, 0, 'boş içerik → outro satırı yok')
  // CTA cümleleri: kısa, akıcı, kanallı ve noktalı (TTS "takip"i bozmasın)
  eq(M.hostLines('tr').cta, 'Cevabı görmeden önce, videoyu beğenmeyi ve CluePaperTR hesabını takip etmeyi unutma!', 'TR varsayılan CTA metni')
  eq(M.hostLines('en').cta, "Before we reveal the answer, don't forget to like this video and follow CluePaper!", 'EN varsayılan CTA metni')
  eq(M.hostLines('tr', 'BenimKanal').cta, 'Cevabı görmeden önce, videoyu beğenmeyi ve BenimKanal hesabını takip etmeyi unutma!', 'CTA özel kanal adıyla')
  ok(M.hostLines('tr').cta.length <= 110 && M.hostLines('en').cta.length <= 110, 'CTA cümlesi kısa (tek nefeste okunur)', `${M.hostLines('tr').cta.length}/${M.hostLines('en').cta.length}`)
  ok(!M.hostLines('tr').cta.includes('@') && !M.hostLines('en').cta.includes('@'), 'konuşulan CTA’da @ işareti yok (okunmaz)')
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
eq(M.hostLines('tr').ctaCardText('CluePaperTR'), 'Cevabı görmeden önce, videoyu beğenmeyi ve @CluePaperTR hesabını takip etmeyi unutma!', 'TR: CTA ara ekran kartı metni')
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
eq(M.APP_VERSION, '1.6.0', 'sürüm etiketi 1.6.0')
eq(M.INSTALLER_BASENAME, 'Paper-Reel-Studio-Setup-v1.6.0', 'kurulum dosyası adı 1.6.0')

/* ------- 5) v1.0.3 kaynak kapıları (arayüz + video + miks kablolaması) ------- */
{
  const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')
  const VIDEOS = ['Quiz', 'Crossword', 'Duel', 'Order', 'Clue', 'Arrowword', 'Passaparola', 'Shell']

  // a) CTA kırmızı dairesel rozeti: YALNIZCA ortalanmış kalp (yazı taşması yok)
  const badge = read('src/video/components/Badge.tsx')
  ok(/iconOnly\?: boolean/.test(badge), 'Badge: iconOnly seçeneği var')
  ok(/\{iconOnly \? \(/.test(badge) && /♥/.test(badge), 'Badge: iconOnly → kalp ikonu çiziliyor')
  ok(/!iconOnly && label/.test(badge) && /!iconOnly && value/.test(badge) && /!iconOnly && sublabel/.test(badge), 'Badge: iconOnly iken HİÇBİR yazı çizilmez')
  ok(/overflow: 'hidden'/.test(badge), 'Badge: çemberden taşma kırpılır')
  ok(!/iconOnly[^]*BEĞEN & TAKİP ET/.test(badge), 'Badge: rozet içinde "BEĞEN & TAKİP ET" yazısı yok')
  for (const v of VIDEOS) {
    const src = read(`src/video/${v}Video.tsx`)
    ok(/iconOnly=\{phase === 'cta'\}/.test(src), `${v}: CTA fazında rozet yalnızca kalp`)
  }

  // b) CTA kart metni tek kaynaktan (i18n) gelir — konuşulan cümleyle ayrışmaz
  const ctaCard = read('src/video/components/CtaCard.tsx')
  ok(/hostLines\(/.test(ctaCard) && /ctaCardText\(/.test(ctaCard), 'CtaCard: metni i18n hostLines’tan alıyor')
  ok(!/hesabımızı takip etmeyi unutmayın/.test(ctaCard), 'CtaCard: eski uzun CTA cümlesi kalıntısı yok')

  // c) Kapanış (outro) sesi 8 şablonda da monte + mikste
  for (const v of VIDEOS) {
    const src = read(`src/video/${v}Video.tsx`)
    ok(/<OutroAudio/.test(src) && /audio=\{content\?\.audio\?\.\['outro'\]\}/.test(src), `${v}: kapanış sunucu anonsu monte`)
  }
  const videoAudio = read('src/video/audio.tsx')
  ok(/export const OutroAudio/.test(videoAudio) && /finish\.wav/.test(videoAudio), 'video/audio: OutroAudio bileşeni + finish.wav')
  const exportAudio = read('src/main/services/exportAudio.ts')
  ok(/pushVoice\('outro', outroStartFrame/.test(exportAudio), 'exportAudio: outro anonsu mikse ekleniyor')
  ok(/pushSfx\(outSel \?\? 'finish\.wav', outroStartFrame/.test(exportAudio), 'exportAudio: kapanış efekti (outro paketi) outro açılışında')

  // d) Eksik klip arayüzü: satır durumu + tek klip yenileme + Eksikleri Tamamla
  const panel = read('src/renderer/components/RightPanel.tsx')
  ok(/clip-status/.test(panel) && /Üretilemedi/.test(panel) && /✓ Hazır/.test(panel), 'ScriptPanel: satır bazında klip durumu rozeti')
  ok(/synthesizeClip\(it\.key\)/.test(panel) && /Bu klibi yenile/.test(panel), 'ScriptPanel: satıra özel "↻ Bu klibi yenile"')
  ok(/synthesizeMissing/.test(panel) && /Eksikleri Tamamla/.test(panel), 'ScriptPanel: "Eksikleri Tamamla" düğmesi')
  ok(/clip eksik:|klip üretildi, şu klipler eksik/.test(panel), 'ScriptPanel: eksik klip özeti gösteriliyor')

  // e) Kısmi üretim diğer klipleri SİLMEZ (audio haritası birleştirilir)
  const store = read('src/renderer/store.ts')
  ok(/const nextMap: Record<string, SyncedAudio> = \{ \.\.\.\(current\?\.audio \?\? \{\}\) \}/.test(store), 'store: kısmi üretimde audio haritası birleştirilir')
  ok(/missingVoiceKeysFor/.test(store) && /synthBusyKey/.test(store), 'store: eksik klip listesi + satır meşguliyeti')
  ok(/onlyKeys: items\.map/.test(store), 'store: yalnızca gereken klipler istenir')
  ok(/from '@shared\/script'/.test(store) && /answerLine\(\{/.test(store), 'store: cevap cümlesi tekilleştirme kuralından geçer')
  // v1.5.0: Bayrak Tanı da kupür kapanışını paylaşır (fotoğraf açılışlı akış)
  // v1.6.0: Harita Tanı aynı ailedendir (siluet + ipucu + ad açılışı) → aynı kapanış
  ok(/state\.template === 'clue' \|\| state\.template === 'flag' \|\| state\.template === 'map' \? H\.clueOutro : H\.outro/.test(store), 'store: kapanış satırı her şablonda üretilir (Ünlü Tanı + Ülkeyi Bil + Harita Tanı kendi cümlesi)')

  // f) Gemini istemi cevabı tekrar eden explanation üretmemeyi tembihler
  const gemini = read('src/main/services/gemini.ts')
  ok(/"explanation" alanına CEVABI YAZMA/.test(gemini), 'gemini.ts: TR isteminde cevap tekrarı yasağı')
  ok(/MUST NOT repeat the answer/.test(gemini), 'gemini.ts: EN isteminde cevap tekrarı yasağı')
  ok(!/"explanation": "Cevap: /.test(gemini), 'gemini.ts: örnek şemada "Cevap: X" kalıbı yok')
}

console.log(fail === 0 ? 'VO/CTA TEST OK' : `VO/CTA TEST FAIL (${fail})`)
process.exit(fail ? 1 : 0)
