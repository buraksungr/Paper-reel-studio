/**
 * v1.4.2 doğrulama kapısı:
 *   1) Bilgi Çarkı sade seslendirme: harf duyurusu YOK (yalnız tanım), cevap
 *      "Doğru cevap:" kalıbı olmadan ve NORMAL YAZIMLA (sentenceCase TR İ/ı)
 *      okunur; ekran metinleri (ruleLabel) değişmedi; süre kısalır (klip
 *      sürelerinden) ve sabit dolgu EKLENMEZ.
 *   2) Parça geçiş konuşmaları: 2/3/4 parçada ara parça sonları
 *      "Devamı Part N'de! Sen … kaç tanesini bildin?" (TR/EN), son parça
 *      "Sen kaç tanesini bildin?"; 1 parçada geçiş yok; klipler splitContent
 *      ile parçanın 'outro' anahtarına eşlenir (zaman çizelgesi → önizleme=MP4);
 *      Sadece SFX'te konuşma yok ama ekran metni var.
 *   3) Template Yükle: dosya adı başlık/konu DEĞİL; "Konu" sütunu (TR duyarsız)
 *      introTopic'i besler; sütun yoksa boş; başlık şablon varsayılanı.
 *   4) Ünlü Tanı React #300: EffectLayer hook'ları koşulsuz (erken return'den
 *      önce); hata sınırında ham yığın yerine katlanabilir ayrıntı + Yeniden dene.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v117.test.mjs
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
const M = await import(pathToFileURL(path.resolve('.verify/builders.mjs')).href)

const baseState = (language, extra = {}) => ({
  template: 'passaparola',
  settings: { language },
  partCount: 1,
  quiz: M.SAMPLE_QUIZ, crossword: M.SAMPLE_CROSSWORD, duel: M.SAMPLE_DUEL, order: M.SAMPLE_ORDER,
  shell: M.SAMPLE_SHELL, clue: M.SAMPLE_CLUE, arrowword: M.SAMPLE_ARROWWORD,
  passaparola: M.SAMPLE_PASSAPAROLA,
  ...extra
})

/* ---------- 1) Bilgi Çarkı sade seslendirme ---------- */
for (const lang of ['tr', 'en']) {
  const items = M.voiceItemsFor(baseState(lang))
  const r1 = M.SAMPLE_PASSAPAROLA.rounds[0]
  const q1 = items.find((i) => i.key === 'p1-question')
  ok(q1.text === r1.clue, `${lang}: soru = YALNIZ tanım`, q1.text)
  ok(!/harfiyle başlar|starts with/i.test(q1.text), `${lang}: harf duyurusu konuşulmuyor`)
  const a1 = items.find((i) => i.key === 'p1-answer')
  ok(a1.text === `${M.sentenceCase(r1.answer, lang)}.`, `${lang}: cevap normal yazımla tek kelime`, a1.text)
  ok(!/doğru cevap|correct answer/i.test(a1.text), `${lang}: "Doğru cevap" kalıbı yok`)
  // v1.5.5: 'concept' (giriş kartı kavram şeridi) tüm şablonlarda geçerlidir
  ok(
    items.every((i) => i.key === 'outro' || i.key === 'concept' || /^p\d+-(question|answer|cta)$/.test(i.key)),
    `${lang}: anahtar biçimleri değişmedi`
  )
}
{
  // sentenceCase: Türkçe İ/ı kuralları
  ok(M.sentenceCase('FOSİL', 'tr') === 'Fosil', 'sentenceCase FOSİL → Fosil')
  ok(M.sentenceCase('İSTANBUL', 'tr') === 'İstanbul', 'sentenceCase İSTANBUL → İstanbul (İ korunur)')
  ok(M.sentenceCase('ISIRGAN', 'tr') === 'Isırgan', 'sentenceCase ISIRGAN → Isırgan (I→ı)')
  ok(M.sentenceCase('çiçek', 'tr') === 'Çiçek', 'sentenceCase çiçek → Çiçek')
  ok(M.sentenceCase('ATATURK', 'en') === 'Ataturk', 'sentenceCase EN')
  ok(M.sentenceCase('  KIRMIZI   PANTER  ', 'tr') === 'Kırmızı panter', 'sentenceCase boşlukları teke indirir')
  // EKRAN metinleri aynı: ruleLabel hâlâ "F harfiyle başlar" üretir (görsel kart)
  ok(M.ruleLabel({ letter: 'F', rule: 'starts' }, 'tr') === 'F harfiyle başlar', 'ekran ruleLabel değişmedi')
  // Süre: kısalma klip sürelerinden gelir, sabit dolgu YOK — aynı klip
  // süreleriyle zaman çizelgesi birebir aynı toplamı verir
  const mk = (qd, ad) => ({
    ...M.SAMPLE_PASSAPAROLA,
    audio: M.SAMPLE_PASSAPAROLA.rounds.reduce((acc, _r, i) => {
      acc[`p${i + 1}-question`] = { kind: 'question', file: `q${i}.wav`, durationSeconds: qd }
      acc[`p${i + 1}-answer`] = { kind: 'answer', file: `a${i}.wav`, durationSeconds: ad }
      return acc
    }, {})
  })
  const opts = { render: M.DEFAULT_RENDER }
  const short = M.buildPassaparolaTimeline(mk(1.6, 0.9), opts)
  const long = M.buildPassaparolaTimeline(mk(3.2, 2.1), opts)
  ok(short.totalFrames < long.totalFrames, 'kısa klipler → kısa video (sabit dolgu yok)')
  const again = M.buildPassaparolaTimeline(mk(1.6, 0.9), opts)
  ok(again.totalFrames === short.totalFrames, 'aynı klipler → birebir aynı süre (önizleme=MP4)')
}

/* ---------- 2) parça geçiş konuşmaları ---------- */
{
  // Metin kalıpları (TR)
  ok(M.partBridgeSpeechText(1, 2, 'tr') === "Devamı Part 2\u2019de! Sen Part 1\u2019de kaç tanesini bildin?", 'TR parça 1/2 konuşması', M.partBridgeSpeechText(1, 2, 'tr'))
  // v1.5.3: Türkçe ek uyumu — Part 3'te, Part 4'te (eskiden hepsi 'de idi)
  ok(M.partBridgeSpeechText(2, 3, 'tr') === "Devamı Part 3\u2019te! Sen ilk 2 partta kaç tanesini bildin?", 'TR parça 2/3 konuşması', M.partBridgeSpeechText(2, 3, 'tr'))
  ok(M.partBridgeSpeechText(3, 4, 'tr') === "Devamı Part 4\u2019te! Sen ilk 3 partta kaç tanesini bildin?", 'TR parça 3/4 konuşması')
  ok(/Sen kaç tanesini bildin\?/.test(M.partFinalAsk('tr')), 'TR son parça kapanışı')
  // EN
  ok(M.partBridgeSpeechText(1, 2, 'en') === 'To be continued in Part 2! How many did you get in Part 1?', 'EN parça 1/2', M.partBridgeSpeechText(1, 2, 'en'))
  ok(M.partBridgeSpeechText(2, 4, 'en') === 'To be continued in Part 3! How many did you get in the first 2 parts?', 'EN parça 2/4')
  ok(/How many of them did you guess\?/.test(M.partFinalAsk('en')), 'EN son parça kapanışı')

  // voiceItemsFor: 4 parçada outro-part2..4 üretilir, son parça 'outro'
  const items4 = M.voiceItemsFor(baseState('tr', { partCount: 4 }))
  const bridges = items4.filter((i) => /^outro-part\d+$/.test(i.key))
  ok(bridges.length === 3 && bridges.map((b) => b.key).join(',') === 'outro-part2,outro-part3,outro-part4', '4 parça → 3 geçiş klibi')
  ok(bridges[0].kind === 'outro' && bridges[0].text === M.partBridgeSpeechText(1, 4, 'tr'), 'geçiş metni partBridgeSpeechText ile birebir')
  const last = items4[items4.length - 1]
  ok(last.key === 'outro-part4' || items4.some((i) => i.key === 'outro'), 'son parça kapanışı mevcut')
  ok(items4.some((i) => i.key === 'outro' && i.text === M.hostLines('tr').outro), "son parça: 'Sen kaçta kaç bildin?' (mevcut davranış)")
  // 1 parça → geçiş konuşması YOK
  const items1 = M.voiceItemsFor(baseState('tr', { partCount: 1 }))
  ok(items1.every((i) => !/^outro-part/.test(i.key)), '1 parça: geçiş klipleri üretilmez')
  ok(items1[items1.length - 1].key === 'outro', '1 parça: yalnız normal kapanış')
  // Sadece SFX → hiç konuşma yok
  const sfx = M.voiceItemsFor({ ...baseState('tr', { partCount: 3 }), settings: { language: 'tr', voice: { sfxOnly: true } } })
  ok(sfx.length === 0, 'Sadece SFX + 3 parça: 0 TTS satırı (ekran metni video bileşeninde)')

  // splitContent: ara parça kendi köprü klibini 'outro' olarak alır
  const letters = 'ABCDEFGHIJKLMNOPRSTUVYZÇŞİÖÜ'.split('')
  const rounds = letters.map((l, i) => ({ id: `p${i + 1}`, letter: l, rule: 'starts', clue: `${l} tanımı`, answer: `${l}CEVAP` }))
  const audio = { outro: { kind: 'outro', file: 'final.wav', durationSeconds: 2.6 } }
  for (let p = 2; p <= 4; p++) audio[`outro-part${p}`] = { kind: 'outro', file: `bridge${p}.wav`, durationSeconds: 3.1 }
  rounds.forEach((r, i) => {
    audio[`p${i + 1}-question`] = { kind: 'question', file: `q${i}.wav`, durationSeconds: 1.4 }
    audio[`p${i + 1}-answer`] = { kind: 'answer', file: `a${i}.wav`, durationSeconds: 1.0 }
  })
  audio['p1-cta'] = { kind: 'cta', file: 'cta.wav', durationSeconds: 2.0 }
  const content = { title: 'BİLGİ ÇARKI', wheelSize: 28, rounds, audio }
  const parts = M.splitAllParts('passaparola', content, 4, 'tr')
  ok(parts.length === 4, '4 parça üretildi')
  ok(parts[0].content.audio['outro']?.file === 'bridge2.wav', 'parça 1 outro = kendi köprü klibi (bridge2)')
  ok(parts[1].content.audio['outro']?.file === 'bridge3.wav', 'parça 2 outro = bridge3')
  ok(parts[2].content.audio['outro']?.file === 'bridge4.wav', 'parça 3 outro = bridge4')
  ok(parts[3].content.audio['outro']?.file === 'final.wav', 'son parça outro = final')
  ok(parts.slice(0, 3).every((p) => p.content.partNext === true) && parts[3].content.partNext === false, 'ara parçalar köprü, son parça tam kapanış')
  // Zaman çizelgesi köprü klibini ölçer → önizleme=MP4 (outroFramesFor)
  const opts = { render: M.DEFAULT_RENDER }
  const tNoClip = M.buildPassaparolaTimeline({ ...parts[0].content, audio: { ...parts[0].content.audio, outro: undefined } }, opts)
  const tWith = M.buildPassaparolaTimeline(parts[0].content, opts)
  ok(tWith.totalFrames > tNoClip.totalFrames, 'köprü klibi zaman çizelgesine gerçek süresiyle girer')
  ok(tWith.outroFrames >= Math.round(3.1 * tWith.fps), 'outro süresi ≥ klip süresi (3.1 sn)')

  // Ekran metni: video bileşenleri köprü/kapanış cümlesini gösterir
  for (const f of ['ClueVideo', 'QuizVideo', 'CrosswordVideo', 'DuelVideo', 'OrderVideo', 'ShellVideo', 'ArrowwordVideo', 'PassaparolaVideo']) {
    const v = read(`src/video/${f}.tsx`)
    ok(/partBridgeSpeechText\(/.test(v) && /partFinalAsk\(/.test(v), `${f}: geçiş/kapanış konuşması EKRANDA`)
  }
}

/* ---------- 3) Template Yükle: dosya adı başlık/konu değil ---------- */
{
  const rowsNoTopic = [['Harf', 'İpucu', 'Cevap'], ['A', 'Taşlaşmış canlı kalıntısı', 'FOSİL'], ['B', 'İki tekerli araç', 'BİSİKLET']]
  const out = M.buildFromRows(rowsNoTopic, { current: 'passaparola', titleFallback: 'Bilgi_Carki_Template_Cok_Kisa' })
  ok(out?.content?.title === 'BİLGİ ÇARKI', 'başlık şablon varsayılanı (dosya adı DEĞİL)', out?.content?.title)
  ok(out?.topic === '', 'Konu sütunu yoksa topic boş (hata yok)')
  ok(!JSON.stringify(out?.content ?? {}).includes('Cok_Kisa') && !JSON.stringify(out?.content ?? {}).includes('COK KISA'), 'dosya adı içeriğin hiçbir alanında yok')
  // "Konu" sütunu: büyük/küçük harf + Türkçe duyarsız
  const rowsTopic = [['KONU', 'Harf', 'İpucu', 'Cevap'], ['Fosiller ve Kalıntılar', 'A', 'Taşlaşmış canlı kalıntısı', 'FOSİL'], ['', 'B', 'İki tekerli araç', 'BİSİKLET']]
  const out2 = M.buildFromRows(rowsTopic, { current: 'passaparola', titleFallback: 'x' })
  ok(out2?.topic === 'Fosiller ve Kalıntılar', 'KONU sütunu ilk dolu satırdan okunur', out2?.topic)
  const rowsTopic2 = [['konu', 'İpucu', 'Cevap', 'Harf'], ['Doğa Bilimi', 'Taşlaşmış kalıntı', 'FOSİL', 'A']]
  ok(M.buildFromRows(rowsTopic2, { current: 'passaparola', titleFallback: 'x' })?.topic === 'Doğa Bilimi', 'küçük harf "konu" da eşleşir')
  // store: introTopic yalnız built.topic; dosya adı hiçbir yerde
  const st = read('src/renderer/store.ts')
  ok(/introTopic: built\.topic \|\| ''/.test(st), 'store: introTopic = Konu sütunu (yoksa boş)')
  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(!/f\.name\.replace/.test(rp), 'RightPanel: dosya adı fallback artık hesaplanmıyor')
  // diğer sütunlar bozulmadı: kategori → title hâlâ çalışır
  const rowsCat = [['Soru', 'Şıklar', 'Cevap', 'Kategori'], ['Hangisi sıcak içecek?', 'Su|Kahve', 'Kahve', 'İÇECEKLER']]
  const out3 = M.buildFromRows(rowsCat, { current: 'quiz', titleFallback: 'dosya' })
  ok(out3?.template === 'quiz' && out3?.content?.title === 'İÇECEKLER', 'kategori sütunu başlığı beslemeye devam eder')
}

/* ---------- 4) Ünlü Tanı React #300 + hata sınırı ---------- */
{
  const cv = read('src/video/ClueVideo.tsx')
  const start = cv.indexOf('const EffectLayer')
  const body = cv.slice(start, cv.indexOf('type AvgFn'))
  const firstReturn = body.indexOf('if (!canvas) return')
  const hooks = [...body.matchAll(/\buse(State|Effect|LayoutEffect|Memo|Ref)\(/g)]
  ok(firstReturn > 0, 'EffectLayer gövdesi bulundu')
  ok(hooks.length >= 5, 'EffectLayer hook sayısı ≥ 5')
  ok(hooks.every((h) => h.index < firstReturn), 'TÜM hooklar ilk erken return den ÖNCE (koşulsuz, sabit sıra)')
  ok(/const zoomSeed = useMemo/.test(body), 'zoom seed hook koşulsuz bölgede')
  ok(!/if \(effect === 'zoom'\) \{\s*const seed = useMemo/.test(cv), 'eski koşullu useMemo dalı kaldırıldı')
  ok(!/if \(effect === 'pixel'\) \{\s*return/.test(body), 'efekt dalında erken return yok (v1.4.2: tek <canvas>)')
  const pp = read('src/renderer/components/PreviewPanel.tsx')
  ok(/details className="pe-details"/.test(pp) && /Yeniden dene|Tekrar dene/.test(pp), 'hata sınırı: katlanabilir ayrıntı + yeniden dene düğmesi')
  ok(/getDerivedStateFromError/.test(pp), 'error boundary çökme durumunda paneli ayakta tutar')
}

/* ---------- 5) sürüm ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  ok(pkg.version === '1.6.0' && /APP_VERSION = '1\.6\.0'/.test(ver), 'sürüm 1.6.0')
  ok(/Paper-Reel-Studio-Setup-v1\.6\.0/.test(ver), 'kurulum adı v1.6.0')
  ok(M.APP_VERSION === '1.6.0', 'bundle APP_VERSION 1.6.0')
  ok(/Paper Reel Studio v\$\{APP_VERSION\}/.test(read('src/main/index.ts')), 'pencere başlığında sürüm')
}

console.log(fail === 0 ? 'V117 OK' : `V117 FAIL (${fail})`)
process.exit(fail === 0 ? 0 : 1)
