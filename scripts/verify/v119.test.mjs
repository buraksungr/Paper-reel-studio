/**
 * v1.5.0 doğrulama kapısı — YEDİ YENİ ŞABLON:
 *   1) KAYIT DEFTERİ: TEMPLATE_META 15 şablonu tek kaynak olarak tanımlar;
 *      math + flag YERELDİR (source: 'local'), diğer beşi 'ai'.
 *   2) ZAMAN ÇİZELGELERİ: 7 yeni builder düşmanca girdilerde çökmez;
 *      CTA YALNIZCA ilk öğede; toplam kare > 0; bayrak soru sesi beklemez.
 *   3) HIZLI İŞLEM: sonuçlar KODDA hesaplanır (pozitif tam sayı, tam bölme),
 *      verifyMathPair yanlış cevabı yakalar; spoken Türkçe okunuş dolu.
 *   4) ÜLKEYİ BİL: varlıklar PAKETTE (flags/<kod>.png); zorluk havuzları
 *      kademe seçer; resolveCountry TR-duyarsız; tekrar eden ülke yok.
 *   5) ATASÖZÜ: çevrimdışı liste ≥ 100; cevap kelimesi prompt içinde SIZMAZ;
 *      boşluk tam olarak "___".
 *   6) KARMAŞIK HARFLER: karışım ≠ kelime, aynı harf çokluk kümesi, 4–8 harf;
 *      kategori ipucu cevabı sızdırmaz.
 *   7) EŞLEŞTİR: sağ sütun DERANGEMENT (hiçbir eş kendi karşısında başlamaz).
 *   8) MİT/FARKLI: doğrultular dengelenir (interleaveVerdicts), odd seti
 *      4 kelime + geçerli indeks.
 *   9) SESLENDİRME: pv/my/od/mt/an/ma/fl anahtarları; Ülkeyi Bil'de ipucu
 *      seslendirmesi KAPALIYKEN soru klibi YOKTUR (kupür gibi); CTA bir kez;
 *      atasözünde "___" okunmaz ("…").
 *  10) TEMPLATE YÜKLE: importBuilder 7 yeni şablonu sütunlardan sezer ve
 *      kurar; math satırında dosya cevabı DENETLENİR (uyuşmazsa satır atlanır).
 *  11) UI KABLOLAMASI: LeftPanel 21 şablon, PreviewPanel 21 kompozisyon,
 *      RightPanel yerel üretim kartı + 7 editör, store generateLocal rotası.
 *  12) SÜRÜM: 1.5.0 her yerde.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v119.test.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8')
let fail = 0
const ok = (cond, msg) => {
  if (!cond) {
    console.log('FAIL:', msg)
    fail++
  }
}
const eq = (a, b, msg) => ok(a === b, `${msg} (bulunan: ${JSON.stringify(a)}, beklenen: ${JSON.stringify(b)})`)

const M = await import(pathToFileURL(path.resolve('.verify/builders.mjs')).href)
const V = await import(pathToFileURL(path.resolve('.verify/vo.mjs')).href)

const render = { fps: 30 }
const NEW_IDS = ['proverb', 'myth', 'odd', 'math', 'anagram', 'match', 'flag']
const ALL_IDS = ['quiz', 'crossword', 'duel', 'order', 'shell', 'clue', 'arrowword', 'passaparola', ...NEW_IDS]

/* ---------- 1) KAYIT DEFTERİ ---------- */
{
  eq(Object.keys(M.TEMPLATE_META).length, 21, 'TEMPLATE_META 21 şablon tanımlar (v1.6.0: +6 yerel şablon)')
  for (const id of ALL_IDS) ok(Boolean(M.TEMPLATE_META[id]), `TEMPLATE_META[${id}] var`)
  eq(M.TEMPLATE_META.math.source, 'local', 'Hızlı İşlem yereldir')
  eq(M.TEMPLATE_META.flag.source, 'local', 'Ülkeyi Bil yereldir')
  for (const id of ['proverb', 'myth', 'odd', 'anagram', 'match']) {
    eq(M.TEMPLATE_META[id].source, 'ai', `${id} AI ile üretilir`)
  }
  // audio önekleri benzersiz
  const prefixes = ALL_IDS.map((id) => M.TEMPLATE_META[id].audioPrefix)
  eq(new Set(prefixes).size, prefixes.length, 'audio önekleri benzersiz')
  // kompozisyon kimlikleri benzersiz
  const comps = ALL_IDS.map((id) => M.TEMPLATE_META[id].compositionId)
  eq(new Set(comps).size, comps.length, 'compositionId benzersiz')
  eq(M.defaultCountFor('proverb'), 5, 'atasözü varsayılan 5')
  eq(M.defaultCountFor('match'), 3, 'eşleştir varsayılan 3')
  ok(M.isLocalTemplate('math') && M.isLocalTemplate('flag'), 'isLocalTemplate(math/flag)')
  ok(!M.isLocalTemplate('proverb') && !M.isLocalTemplate('quiz'), 'isLocalTemplate AI şablonlarda false')
}

/* ---------- 2) ZAMAN ÇİZELGELERİ (7 yeni builder + düşmanca girdi) ---------- */
{
  const builders = {
    proverb: M.buildProverbTimeline,
    myth: M.buildMythTimeline,
    odd: M.buildOddTimeline,
    math: M.buildMathTimeline,
    anagram: M.buildAnagramTimeline,
    match: M.buildMatchTimeline,
    flag: M.buildFlagTimeline
  }
  const samples = {
    proverb: M.SAMPLE_PROVERB,
    myth: M.SAMPLE_MYTH,
    odd: M.SAMPLE_ODD,
    math: M.SAMPLE_MATH,
    anagram: M.SAMPLE_ANAGRAM,
    match: M.SAMPLE_MATCH,
    flag: M.SAMPLE_FLAG
  }
  for (const id of NEW_IDS) {
    const tl = builders[id](samples[id], { render })
    ok(tl.totalFrames > 0, `${id}: örnek zaman çizelgesi pozitif (${tl.totalFrames})`)
    eq(tl.fps, 30, `${id}: fps 30`)
    const ctas = tl.items.filter((it) => it.ctaStart !== undefined)
    ok(ctas.length <= 1, `${id}: CTA en fazla bir öğede`)
    if (tl.items.length > 0 && ctas.length === 1) ok(ctas[0] === tl.items[0], `${id}: CTA yalnızca ilk öğede`)
    ok(tl.items.every((it) => it.revealStart < it.end), `${id}: her öğede açılış fazı var`)
    // düşmanca girdiler çökmez
    for (const bad of [null, undefined, {}, { items: [] }, { items: [null, {}, { id: 'x' }] }, { items: 'x' }]) {
      let crashed = false
      try {
        const t = builders[id](bad, { render })
        ok(Number.isFinite(t.totalFrames) && t.totalFrames >= 0, `${id}: düşmanca girdi sonlu kare üretir`)
      } catch {
        crashed = true
      }
      ok(!crashed, `${id}: düşmanca girdi (${JSON.stringify(bad)?.slice(0, 40)}) çökmez`)
    }
  }
  // bayrak: soru sesi YOK — prompt süresi netleşme penceresiyle aynı (≥2 sn)
  const flagTl = M.buildFlagTimeline(M.SAMPLE_FLAG, { render })
  ok(flagTl.items.every((it) => it.countdownStart - it.start >= 55), 'ülkeyi bil: soru (ipucu) fazı ≥ 55 kare')
  // atasözü tabanları: açılış penceresi ≥ 2 sn (60 kare)
  const pvTl = M.buildProverbTimeline(M.SAMPLE_PROVERB, { render })
  ok(pvTl.items[0].end - pvTl.items[0].revealStart >= 55, 'atasözü açılış tabanı ≈2 sn')
}

/* ---------- 3) HIZLI İŞLEM (matematik yerel üretici) ---------- */
{
  for (const diff of ['easy', 'medium', 'hard', 'ultra']) {
    const items = M.generateMathItems(15, diff, 'tr')
    eq(items.length, 15, `math ${diff}: 15 işlem (üst sınır)`)
    const seen = new Set()
    for (const it of items) {
      ok(Number.isInteger(it.answer) && it.answer > 0, `math ${diff}: pozitif tam sonuç (${it.expression} = ${it.answer})`)
      ok(M.verifyMathPair(it.expression, it.answer).ok, `math ${diff}: verifyMathPair(${it.expression}, ${it.answer})`)
      ok(it.spoken && it.spoken.length > 2, `math ${diff}: spoken dolu`)
      const canon = M.canonicalExpression(it.expression)
      ok(!seen.has(canon), `math ${diff}: tekrar eden işlem yok (${canon})`)
      seen.add(canon)
    }
  }
  ok(!M.verifyMathPair('12 + 9 = ?', 22).ok, 'verifyMathPair yanlış cevabı reddeder')
  ok(!M.verifyMathPair('bozuk', 3).ok, 'verifyMathPair geçersiz ifadeyi reddeder')
  eq(M.evaluateExpression('(8 + 4) × 3 = ?'), 36, 'evaluateExpression parantez + ×')
  eq(M.evaluateExpression('7 ÷ 0'), null, 'sıfıra bölme → null')
  eq(M.numberToTurkish(2024), 'iki bin yirmi dört', 'numberToTurkish(2024)')
  ok(M.spokenForExpression('17 × 6 = ?').includes('çarpı'), 'spokenForExpression çarpı okunuşu')
}

/* ---------- 4) BAYRAK TANI ---------- */
{
  eq(M.flagAssetPath('tr'), 'flags/tr.png', 'flagAssetPath')
  ok(M.COUNTRIES.length >= 150, `bayrak havuzu ≥150 ülke (${M.COUNTRIES.length})`)
  const easy = M.flagPool('kolay')
  const hard = M.flagPool('zor')
  const ultra = M.flagPool('ultra zor')
  ok(easy.every((c) => c.tier === 1), 'kolay havuz: yalnız kademe 1')
  ok(hard.every((c) => c.tier >= 2), 'zor havuz: kademe ≥2')
  ok(ultra.every((c) => c.tier >= 3), 'ultra havuz: kademe ≥3')
  ok(ultra.length < hard.length, 'ultra havuz daha dar')
  // resolveCountry TR-duyarsız + kod/ad/alias
  eq(M.resolveCountry('TR')?.code, 'tr', 'resolveCountry("TR") → tr')
  eq(M.resolveCountry('türkiye')?.code, 'tr', 'resolveCountry("türkiye") → tr')
  eq(M.resolveCountry('almanya')?.code, 'de', 'resolveCountry("almanya") → de')
  eq(M.resolveCountry('yok boyle ulke'), null, 'bilinmeyen ad → null')
  // üretim: tekrar yok, kaçınma listesi çalışır
  for (const diff of ['kolay', 'orta', 'zor', 'ultra zor']) {
    const items = M.generateFlagItems(12, diff)
    const codes = items.map((i) => i.code)
    eq(new Set(codes).size, codes.length, `flag ${diff}: ülke tekrar etmez`)
    // v1.5.4: görsel efekt alanı OPSIYONEL (ipucu akışında kullanılmaz)
    ok(items.every((i) => i.country && i.countryEn && i.code), `flag ${diff}: alanlar dolu`)
  }
  const avoided = M.generateFlagItems(6, 'kolay', ['tr', 'us'])
  ok(!avoided.some((i) => i.code === 'tr' || i.code === 'us'), 'avoidCodes dışlanır')
}

/* ---------- 5) ATASÖZÜ (çevrimdışı liste + sızıntı yok) ---------- */
{
  ok(M.OFFLINE_PROVERB_COUNT >= 100, `çevrimdışı atasözü ≥100 (${M.OFFLINE_PROVERB_COUNT})`)
  const items = M.fallbackProverbItems(M.OFFLINE_PROVERB_COUNT)
  eq(items.length, M.OFFLINE_PROVERB_COUNT, 'fallbackProverbItems tam liste')
  for (const it of items) {
    ok(/_{3}/.test(it.prompt), `boşluk ___ var: ${it.prompt}`)
    const before = it.prompt.split(/_{2,}/)[0]
    const after = it.prompt.split(/_{2,}/)[1] ?? ''
    ok(!(before + after).toLocaleLowerCase('tr-TR').includes(it.answer.toLocaleLowerCase('tr-TR')), `cevap sızmadı: ${it.prompt} / ${it.answer}`)
  }
  // tohumlu seçim: aynı tohum aynı sıra, farklı tohum farklı sıra
  const a = M.fallbackProverbItems(5, 42)
  const b = M.fallbackProverbItems(5, 42)
  eq(JSON.stringify(a), JSON.stringify(b), 'aynı tohum → aynı seçim')
  // usedKeys dışlanır
  const used = new Set([a[0].id])
  const c = M.fallbackProverbItems(5, 7, used)
  ok(!c.some((x) => used.has(x.id)), 'usedKeys dışlanır')
}

/* ---------- 6) KARMAŞIK HARFLER ---------- */
{
  eq(M.ANAGRAM_MIN_LETTERS, 4, 'min 4 harf')
  eq(M.ANAGRAM_MAX_LETTERS, 8, 'max 8 harf')
  eq(M.TR_TILES.length, 29, '29 Türkçe harf karosu')
  ok(M.isValidAnagramWord('KİTAP') && !M.isValidAnagramWord('AB') && !M.isValidAnagramWord('KİTAPLIKLAR'), 'isValidAnagramWord sınırları')
  for (const w of ['KİTAP', 'CEZVE', 'İSTANBUL', 'ĞALATA']) {
    if (!M.isValidAnagramWord(w)) continue
    const sc = M.scrambleWord(w, 99)
    ok(sc !== w, `karışım ≠ kelime (${w} → ${sc})`)
    ok(M.sameMultiset(M.tilesFor(w), M.tilesFor(sc)), `aynı harf kümesi (${w})`)
    ok(M.isValidScramble(w, sc), `isValidScramble(${w})`)
  }
  ok(M.categoryLeaksAnswer('Meyve', 'ELMA') === false, 'temiz kategori sızdırmaz')
  ok(M.categoryLeaksAnswer('Elma gibi meyve', 'ELMA') === true, 'kategori cevabı sızdırıyor → yakalanır')
  // normalize: bozuk satır onarılır (karışım = kelime ise yenilenir)
  const fixed = M.normalizeAnagramItem({ word: 'kitap', category: 'Okunan nesne', scrambled: 'KİTAP' }, 0)
  ok(fixed && fixed.scrambled !== fixed.word, 'normalizeAnagramItem karışımı onarır')
}

/* ---------- 7) EŞLEŞTİR ---------- */
{
  eq(M.MATCH_PAIRS, 4, 'set başına 4 çift')
  for (let seed = 1; seed <= 50; seed++) {
    const d = M.derangement(4, seed)
    eq(d.length, 4, `derangement(${seed}) uzunluk 4`)
    ok(d.every((v, i) => v !== i), `derangement(${seed}) sabit nokta yok`)
    eq(new Set(d).size, 4, `derangement(${seed}) permütasyon`)
    ok(M.isValidRightOrder(d, 4), `isValidRightOrder kabul eder`)
  }
  ok(!M.isValidRightOrder([0, 1, 2, 3], 4), 'sabit sıra reddedilir')
  ok(!M.isValidRightOrder([1, 2, 3], 4), 'eksik sıra reddedilir')
  // normalize: düz left1..right4 sütunları çiftlere dönüşür
  const built = M.normalizeMatchItem({ category: 'Ülke — Başkent', left1: 'Fransa', right1: 'Paris', left2: 'Japonya', right2: 'Tokyo', left3: 'Mısır', right3: 'Kahire', left4: 'Kanada', right4: 'Ottawa' }, 0)
  ok(built && built.pairs.length === 4, 'düz sütunlar → 4 çift')
  ok(M.isValidRightOrder(built.rightOrder, 4), 'normalize karışık sağ sıra üretir')
}

/* ---------- 8) MİT / FARKLI OLANI BUL ---------- */
{
  // doğrultu dengesi: doğrulama katmanı aynı kararları dönüşümlü dizer
  const mythContent = M.normalizeContent('myth', {
    title: 'T',
    items: [
      { id: 'a', claim: 'Birinci iddia cümlesi.', verdict: 'true', note: 'Birinci not.' },
      { id: 'b', claim: 'İkinci iddia cümlesi.', verdict: 'true', note: 'İkinci not.' },
      { id: 'c', claim: 'Üçüncü iddia cümlesi.', verdict: 'true', note: 'Üçüncü not.' },
      { id: 'd', claim: 'Dördüncü iddia cümlesi.', verdict: 'myth', note: 'Dördüncü not.' },
      { id: 'e', claim: 'Beşinci iddia cümlesi.', verdict: 'myth', note: 'Beşinci not.' },
      { id: 'f', claim: 'Altıncı iddia cümlesi.', verdict: 'myth', note: 'Altıncı not.' }
    ]
  })
  const pipe = M.runValidationLayer('myth', mythContent, { lang: 'tr', avoidKeys: [] })
  const out = pipe.content.items
  eq(out.length, 6, 'myth doğrulama: kayıp yok')
  for (let i = 0; i + 1 < out.length; i++) {
    ok(out[i].verdict !== out[i + 1].verdict, `dönüşümlü doğrultu @${i}`)
  }
  // odd normalize: 1 tabanlı indeks 0 tabana çevrilir; bozuk satır DÜŞER
  const oddFixed = M.normalizeContent('odd', { title: 'T', items: [{ words: ['a', 'b', 'c', 'd'], oddIndex: 3, group: 'g' }] })
  ok(Array.isArray(oddFixed.items) && oddFixed.items.length === 1, 'odd normalize geçerli satırı korur')
  const oddBad = M.normalizeContent('odd', { title: 'T', items: [{ words: ['a', 'b', 'c', 'd'], oddIndex: 9, group: 'g' }, { words: ['x', 'y', 'z'], oddIndex: 0, group: 'g' }] })
  eq(oddBad.items.length, 0, 'odd: bozuk indeks + 3 kelimelik satır düşer')
  const oddName = M.normalizeContent('odd', { title: 'T', items: [{ words: ['Elma', 'Armut', 'Kiraz', 'Marul'], odd: 'Marul', group: 'Meyveler' }] })
  eq(oddName.items.length, 1, 'odd: "Farklı" sütunu KELİME adıyla da çalışır')
  eq(oddName.items[0].oddIndex, 3, 'odd: kelime adı → doğru indeks')
  // myth normalize: geçersiz verdict → satır düşer (asla uydurulmaz)
  const mythFixed = M.normalizeContent('myth', { title: 'T', items: [{ claim: 'X.', verdict: 'belki', note: 'Not.' }] })
  eq(mythFixed.items.length, 0, 'geçersiz verdict satırı düşer')
  const mythTr = M.normalizeContent('myth', { title: 'T', items: [{ claim: 'X.', verdict: 'Gerçek', note: 'Not.' }] })
  eq(mythTr.items[0]?.verdict, 'true', '"Gerçek" → true')
}

/* ---------- 9) SESLENDİRME ANAHTARLARI ---------- */
{
  const voiceOn = { enabled: true, sfxOnly: false }
  const SAMPLES = {
    proverb: M.SAMPLE_PROVERB, myth: M.SAMPLE_MYTH, odd: M.SAMPLE_ODD,
    math: M.SAMPLE_MATH, anagram: M.SAMPLE_ANAGRAM, match: M.SAMPLE_MATCH,
    flag: M.SAMPLE_FLAG
  }
  const mk = (template, content) => ({
    template,
    settings: { language: 'tr', voice: voiceOn },
    quiz: M.SAMPLE_QUIZ, crossword: M.SAMPLE_CROSSWORD, duel: M.SAMPLE_DUEL,
    order: M.SAMPLE_ORDER, shell: M.SAMPLE_SHELL, clue: M.SAMPLE_CLUE,
    arrowword: M.SAMPLE_ARROWWORD, passaparola: M.SAMPLE_PASSAPAROLA,
    proverb: M.SAMPLE_PROVERB, myth: M.SAMPLE_MYTH, odd: M.SAMPLE_ODD,
    math: M.SAMPLE_MATH, anagram: M.SAMPLE_ANAGRAM, match: M.SAMPLE_MATCH,
    flag: M.SAMPLE_FLAG,
    [template]: content ?? SAMPLES[template],
    scriptByTemplate: {}
  })
  const expectKeys = {
    proverb: ['pv1-question', 'pv1-cta', 'pv1-answer'],
    myth: ['my1-question', 'my1-cta', 'my1-answer'],
    odd: ['od1-question', 'od1-cta', 'od1-answer'],
    math: ['mt1-question', 'mt1-cta', 'mt1-answer'],
    anagram: ['an1-question', 'an1-cta', 'an1-answer'],
    match: ['ma1-question', 'ma1-cta', 'ma1-answer'],
    flag: ['fl1-cta', 'fl1-answer']
  }
  for (const id of NEW_IDS) {
    const items = V.voiceItemsFor(mk(id))
    const keys = items.map((i) => i.key)
    for (const k of expectKeys[id]) ok(keys.includes(k), `${id}: ses anahtarı ${k} var`)
    const ctas = items.filter((i) => i.kind === 'cta')
    eq(ctas.length, 1, `${id}: CTA tam bir kez`)
  }
  // v1.5.4: ipucu seslendirmesi VARSAYILAN OLARAK KAPALI → soru klibi yok
  const flagItems = V.voiceItemsFor(mk('flag'))
  ok(!flagItems.some((i) => i.key === 'fl1-question'), 'ülkeyi bil: ipucu sesi kapalıyken soru klibi yok')
  // atasözü seslendirmesinde "___" OKUNMAZ — yerine "…"
  const pv = V.voiceItemsFor(mk('proverb'))
  const pvQ = pv.find((i) => i.key === 'pv1-question')
  ok(pvQ && !pvQ.text.includes('_'), 'atasözü sorusunda alt çizgi yok')
  ok(pvQ && pvQ.text.includes('…'), 'atasözü boşluğu duraklama (…) ile okunur')
  // matematik cevabı Türkçe sayı okunuşu
  const mt = V.voiceItemsFor(mk('math'))
  const mtA = mt.find((i) => i.key === 'mt1-answer')
  ok(mtA && /[a-zçğıöşü]/i.test(mtA.text), 'math cevap okunuşu harfli (sayı değil)')
  // SFX-only modda 0 satır
  for (const id of NEW_IDS) {
    const st = mk(id)
    st.settings = { language: 'tr', voice: { enabled: false, sfxOnly: true } }
    eq(V.voiceItemsFor(st).length, 0, `${id}: SFX-only → 0 TTS satırı`)
  }
}

/* ---------- 10) TEMPLATE YÜKLE (importBuilder yeni sütunlar) ---------- */
{
  // Hızlı İşlem: "İşlem" sütunu; dosya cevabı DENETLENİR
  const mathOut = M.buildFromRows(
    [
      ['İşlem', 'Cevap'],
      ['12 + 9 = ?', '21'],
      ['8 × 7', '56'],
      ['5 ÷ 0', '0'],
      ['100 − 40', '999']
    ],
    { current: 'quiz', titleFallback: '' }
  )
  ok(mathOut && mathOut.template === 'math', 'math dosyası sezildi')
  eq(mathOut.accepted, 2, 'math: geçerli 2 satır (sıfıra bölme + yanlış cevap atıldı)')
  eq(mathOut.skipped, 2, 'math: 2 satır atlandı')

  // Ülkeyi Bil: kod VEYA ülke adı (v1.5.4: "Efekt" sütunu kaldırıldı)
  const flagOut = M.buildFromRows(
    [
      ['Kod', 'Ülke'],
      ['tr', 'Türkiye'],
      ['jp', ''],
      ['xx', 'Yok Böyle Ülke']
    ],
    { current: 'flag', titleFallback: '' }
  )
  ok(flagOut && flagOut.template === 'flag', 'flag dosyası sezildi')
  eq(flagOut.accepted, 2, 'flag: xx kodu atlandı')

  const flagByName = M.buildFromRows(
    [
      ['Ülke'],
      ['Türkiye'],
      ['Almanya']
    ],
    { current: 'flag', titleFallback: '' }
  )
  ok(flagByName && flagByName.accepted === 2, 'flag: ülke adından da kurulur')

  // Atasözü: boşluk otomatik açılır
  const pvOut = M.buildFromRows(
    [
      ['Atasözü', 'Cevap'],
      ['Damlaya damlaya göl olur', 'GÖL'],
      ['Ateş olmayan yerden duman çıkmaz', 'DUMAN'],
      ['Boş satır cevapsız', '']
    ],
    { current: 'proverb', titleFallback: '' }
  )
  ok(pvOut && pvOut.template === 'proverb', 'proverb dosyası sezildi')
  eq(pvOut.accepted, 2, 'proverb: 2 satır kabul')
  ok(/_{3}/.test(pvOut.content.items[0].prompt), 'proverb: boşluk ___ otomatik açıldı')

  // Mit: karar sütunu
  const mythOut = M.buildFromRows(
    [
      ['İddia', 'Karar', 'Açıklama'],
      ['İddia bir.', 'Gerçek', 'Not bir.'],
      ['İddia iki.', 'Mit', 'Not iki.'],
      ['İddia üç.', 'belki', '']
    ],
    { current: 'myth', titleFallback: '' }
  )
  ok(mythOut && mythOut.template === 'myth', 'myth dosyası sezildi')
  eq(mythOut.accepted, 2, 'myth: geçersiz karar atlandı')

  // Farklı Olanı Bul: kelimeler pipe ile
  const oddOut = M.buildFromRows(
    [
      ['Kelimeler', 'Farklı', 'Grup'],
      ['Mozart | Bach | Chopin | Picasso', '3', 'Besteciler'],
      ['Elma | Armut', '0', 'Meyveler']
    ],
    { current: 'odd', titleFallback: '' }
  )
  ok(oddOut && oddOut.template === 'odd', 'odd dosyası sezildi')
  eq(oddOut.accepted, 1, 'odd: 3 kelimelik satır atlandı')

  // Karışık Harfler
  const anOut = M.buildFromRows(
    [
      ['Kelime', 'Kategori'],
      ['KİTAP', 'Okunan nesne'],
      ['AB', 'Kısa']
    ],
    { current: 'anagram', titleFallback: '' }
  )
  ok(anOut && anOut.template === 'anagram', 'anagram dosyası sezildi')
  eq(anOut.accepted, 1, 'anagram: 2 harfli kelime atlandı')

  // Eşleştir: düz sütunlar
  const maOut = M.buildFromRows(
    [
      ['Kategori', 'Sol 1', 'Sağ 1', 'Sol 2', 'Sağ 2', 'Sol 3', 'Sağ 3', 'Sol 4', 'Sağ 4'],
      ['Ülke — Başkent', 'Fransa', 'Paris', 'Japonya', 'Tokyo', 'Mısır', 'Kahire', 'Kanada', 'Ottawa']
    ],
    { current: 'match', titleFallback: '' }
  )
  ok(maOut && maOut.template === 'match', 'match dosyası sezildi')
  eq(maOut.accepted, 1, 'match: set kabul')

  // dosya adı başlık olarak KULLANILMAZ (v1.4.1 kuralı yeni şablonlarda da)
  ok(mathOut.content.title === 'HIZLI İŞLEM', 'math başlığı şablon varsayılanı (dosya adı değil)')
}

/* ---------- 11) UI KABLOLAMASI (statik kaynak denetimi) ---------- */
{
  const lp = read('src/renderer/components/LeftPanel.tsx')
  for (const id of ALL_IDS) ok(lp.includes(`id: '${id}'`), `LeftPanel'de ${id} kartı`)

  const pp = read('src/renderer/components/PreviewPanel.tsx')
  const videoName = { proverb: 'ProverbVideo', myth: 'MythVideo', odd: 'OddVideo', math: 'MathVideo', anagram: 'AnagramVideo', match: 'MatchVideo', flag: 'FlagVideo' }
  const tlName = { proverb: 'buildProverbTimeline', myth: 'buildMythTimeline', odd: 'buildOddTimeline', math: 'buildMathTimeline', anagram: 'buildAnagramTimeline', match: 'buildMatchTimeline', flag: 'buildFlagTimeline' }
  for (const id of NEW_IDS) {
    ok(pp.includes(`${id}: ${videoName[id]}`), `PreviewPanel COMPOSITIONS'ta ${id} → ${videoName[id]}`)
    ok(pp.includes(`if (template === '${id}') return ${tlName[id]}`), `PreviewPanel timeline dalı ${id}`)
  }

  const root = read('src/video/Root.tsx')
  for (const id of NEW_IDS) {
    const comp = M.TEMPLATE_META[id].compositionId
    ok(root.includes(`id="${comp}"`), `Root.tsx'te ${comp} kompozisyonu`)
  }

  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(rp.includes('Yerel Üretim — ${meta.nameTr} (API çağrısı yok)'), 'RightPanel yerel üretim kartı (v1.6.0: şablon adıyla)')
  ok(rp.includes('generateLocal(count, difficulty)'), 'yerel üretim düğmesi generateLocal çağırır')
  for (const ed of ['ProverbEditor', 'MythEditor', 'OddEditor', 'MathEditor', 'AnagramEditor', 'MatchEditor', 'FlagEditor']) {
    ok(rp.includes(`const ${ed}`) && rp.includes(`<${ed} />`), `RightPanel ${ed} tanımlı ve bağlı`)
  }
  ok(rp.includes('TEMPLATE_META[template]'), 'RightPanel sınırları kayıt defterinden')
  // v1.5.4: netleşme seçici YALNIZCA Ünlü Tanı'da; Ülkeyi Bil'de ipucu sayısı var
  ok(rp.includes("{template === 'clue' ? ("), 'netleşme seçici yalnızca Ünlü Tanı’da')
  ok(!rp.includes("template === 'clue' || template === 'flag'"), 'netleşme seçicisinden flag çıkarıldı')
  ok(rp.includes('countryClues') && rp.includes('flagClueVoice'), 'RightPanel: ipucu sayısı + ipucu seslendirmesi seçicileri')

  const store = read('src/renderer/store.ts')
  ok(store.includes('isLocalTemplate'), 'store: isLocalTemplate rotası içe aktarıldı')
  ok(/isLocalTemplate\(template\)[\s\S]{0,120}generateLocal\(count, difficulty\)/.test(store), 'store: yerel şablonlar generate() içinde generateLocal’a yönlenir (AI yolu YOK)')
  ok(store.includes('generateFlagItems') && store.includes('generateMathItems'), 'store yerel üreticileri çağırır')
  ok(store.includes('fallbackProverbItems'), 'store: atasözü çevrimdışı yedeği')

  const gem = read('src/main/services/gemini.ts')
  for (const fn of ['proverbPrompt', 'mythPrompt', 'oddPrompt', 'anagramPrompt', 'matchPrompt']) {
    ok(gem.includes(`function ${fn}`) && gem.includes(`${fn.replace('Prompt', '')}: ${fn}`), `gemini ${fn} kayıtlı`)
  }
  ok(!gem.includes('mathPrompt') && !gem.includes('flagPrompt'), 'gemini: math/flag istemi YOK (yereldir)')

  // video bileşenleri var ve Remotion'da kayıtlı
  for (const f of ['ProverbVideo', 'MythVideo', 'OddVideo', 'MathVideo', 'AnagramVideo', 'MatchVideo', 'FlagVideo']) {
    ok(fs.existsSync(path.resolve(`src/video/${f}.tsx`)), `src/video/${f}.tsx var`)
    ok(read(`src/video/${f}.tsx`).includes('delayRender') || read(`src/video/${f}.tsx`).includes('SimpleFrame') || read(`src/video/${f}.tsx`).includes('PhotoEffectFrame'), `${f} Remotion altyapısını kullanır`)
  }
  // bayrak varlıkları pakette
  ok(fs.existsSync(path.resolve('assets/flags/tr.png')), 'assets/flags/tr.png pakette')
  ok(fs.existsSync(path.resolve('assets/flags/LICENSE.flag-icons')), 'flag-icons lisansı pakette')
}

/* ---------- 12) SÜRÜM ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  eq(pkg.version, '1.6.0', 'package.json 1.6.0')
  eq(M.APP_VERSION, '1.6.0', 'bundle APP_VERSION 1.6.0')
  ok(/APP_VERSION = '1\.6\.0'/.test(ver), 'version.ts 1.6.0')
  ok(/Paper-Reel-Studio-Setup-v1\.6\.0/.test(ver), 'kurulum adı v1.6.0')
  const wf = read('.github/workflows/release-windows.yml')
  ok(wf.includes('v119.test.mjs'), 'workflow v119 kapısını koşuyor')
  ok(/Gate \d+\/\d+:/.test(wf), 'workflow kapı etiketleri sayısal')
}

console.log(fail === 0 ? 'v119: PASS (v1.5.0 — 7 yeni şablon)' : `v119: ${fail} FAIL`)
process.exit(fail === 0 ? 0 : 1)
