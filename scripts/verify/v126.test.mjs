/**
 * v1.6.0 BÖLÜM 2 doğrulama kapısı — BİLDİRİLEN SORUNLARIN DÜZELTMESİ
 *
 *   2.1 İKİLİ DÜELLO + TEMPLATE YÜKLE + KART BOYUTU
 *       • AI üretiminin alanları (soru, A/B adı, A/B sayısal değeri, A/B
 *         gösterim metni, Yön) Template Yükle'de de okunur: A/B adları
 *         kartlara iner, iki değer alanı AYNI sayıyı almaz, gösterim yoksa
 *         sayının kendisi görünür, ad yoksa "A"/"B" yazılır.
 *       • Sütun eş anlamlıları Türkçe karakter/büyük-küçük harf duyarsızdır;
 *         çıplak "A"/"B" başlıkları DEĞER değil AD sütunudur.
 *       • Sayı olmayan değer SESSİZCE atlanmaz: gerekçe `issues` içinde
 *         kullanıcıya gösterilir.
 *       • Kart boyutu SABİTTİR: uzun soru/ad/değer kartı büyütmez, punto
 *         otomatik küçülür, en fazla 2-3 satır, sığmayan "…" ile kısalır.
 *         Template ve AI düelloları aynı bileşeni kullanır (birebir görünüm).
 *       • Başlık: dosyada "Başlık" yoksa şablonun KENDİ varsayılan başlığı
 *         yazılır; başlık ASLA dosya adından türetilmez ve eski örnek
 *         başlıkları ("HANGİSİ DAHA FAZLA?", "KAHVE BİLGİSİ") kalıntı olarak
 *         geri gelmez.
 *
 *   (2.2 – 2.5 bu kapıya eklenecek.)
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v126.test.mjs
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

/* ---------- 2.1.a) TEMPLATE YÜKLE: düello alanları ---------- */
{
  // AI üretimiyle aynı alan kümesi: soru + A/B ad + A/B değer + A/B gösterim + yön
  const full = M.buildFromRows(
    [
      ['Soru', 'A Ad', 'A Değer', 'A Gösterim', 'B Ad', 'B Değer', 'B Gösterim', 'Yön', 'Konu', 'Başlık'],
      ['Hangi olay daha önce oldu?', 'Fransız Devrimi', '1789', '1789', 'Cumhuriyetin İlanı', '1923', '1923', 'Küçük kazanır', 'Tarih', 'TARİH DÜELLOSU'],
      ['Hangisi daha uzun?', 'Nil Nehri', '6650', '6.650 km', 'Amazon Nehri', '6400', '6.400 km', 'Büyük kazanır', 'Coğrafya', 'TARİH DÜELLOSU']
    ],
    { current: 'duel', titleFallback: 'dosya-adı-sızmaz' }
  )
  ok(Boolean(full), 'düello dosyası içe aktarıldı')
  eq(full?.template, 'duel', 'şablon düello olarak sezildi')
  eq(full?.accepted, 2, 'iki satır da kabul edildi')
  eq(full?.content.title, 'TARİH DÜELLOSU', 'Başlık sütunu başlığı besler')
  eq(full?.topic, 'Tarih', 'Konu sütunu giriş konusuna akar')
  const d1 = full?.content.items[0]
  eq(d1.a.label, 'Fransız Devrimi', 'A ADI karta iner (kart "A" olarak kalmaz)')
  eq(d1.b.label, 'Cumhuriyetin İlanı', 'B ADI karta iner')
  eq(d1.a.value, 1789, 'A sayısal değeri okunur')
  eq(d1.b.value, 1923, 'B sayısal değeri okunur — iki değer alanı AYNI sayıyı almaz')
  ok(d1.a.value !== d1.b.value, 'A ve B değerleri farklı hücrelerden gelir')
  eq(d1.a.display, '1789', 'A gösterim metni okunur')
  eq(d1.compare, 'lower', '"Küçük kazanır" → lower')
  const d2 = full?.content.items[1]
  eq(d2.a.display, '6.650 km', 'A Gösterim: TR binlik ayracı korunur')
  eq(d2.a.value, 6650, 'A Değer: gösterimden bağımsız SAYI olarak okunur')
  eq(d2.compare, 'higher', '"Büyük kazanır" → higher')

  // Eş anlamlılar (Türkçe karakter + büyük/küçük harf duyarsız)
  const aliases = [
    [['soru', 'a adı', 'a değer', 'b adı', 'b değer', 'yön'], ['q', 'Çay', '850', 'Kahve', '1400', 'büyük']],
    [['SORU', 'A İSİM', 'A DEĞER', 'B İSİM', 'B DEĞER', 'YÖN'], ['q', 'Çay', '850', 'Kahve', '1400', 'küçük']],
    [['Soru', 'A Etiket', 'A Değer', 'B Etiket', 'B Değer'], ['q', 'Çay', '850', 'Kahve', '1400']],
    [['Soru', 'A Başlık', 'A Değer', 'B Başlık', 'B Değer'], ['q', 'Çay', '850', 'Kahve', '1400']],
    [['Soru', 'A Metin', 'A Değer', 'B Metin', 'B Değer'], ['q', 'Çay', '850', 'Kahve', '1400']],
    [['Soru', 'A Ad', 'A Değer', 'A Görünen', 'B Ad', 'B Değer', 'B Görünen'], ['q', 'Çay', '850', '850 yıl', 'Kahve', '1400', '1400 yıl']],
    [['Soru', 'A Ad', 'A Değer', 'A Değer Metni', 'B Ad', 'B Değer', 'B Değer Metni'], ['q', 'Çay', '850', '850 yıl', 'Kahve', '1400', '1400 yıl']]
  ]
  for (const [header, row] of aliases) {
    const out = M.buildFromRows([header, row], { current: 'duel', titleFallback: '' })
    const it = out?.content.items[0]
    ok(Boolean(it), `eş anlamlı sütunlar kabul edildi (${header.slice(1, 3).join('/')})`)
    eq(it?.a.label, 'Çay', `A adı okundu (${header[1]})`)
    eq(it?.b.label, 'Kahve', `B adı okundu (${header[3]})`)
    eq(it?.a.value, 850, `A değeri okundu (${header[2]})`)
    eq(it?.b.value, 1400, `B değeri okundu (${header[4]})`)
  }

  // çıplak "A"/"B" başlıkları AD sütunudur; değer ayrı sütundan gelir
  const bare = M.buildFromRows([['Soru', 'A', 'B', 'A Değer', 'B Değer', 'Yön'], ['Hangisi daha eski?', 'Çay', 'Kahve', '850', '1400', 'Küçük kazanır']], { current: 'duel', titleFallback: '' })
  eq(bare?.content.items[0].a.label, 'Çay', 'çıplak "A" başlığı AD sütunu sayılır (değer değil)')
  eq(bare?.content.items[0].a.value, 850, 'çıplak A/B adıyla birlikte değer sütunları okunur')
  // eski biçim: A/B sütunlarında SAYI varsa değer sayılır, ad "A"/"B" kalır
  const legacy = M.buildFromRows([['Soru', 'A', 'B'], ['Hangisi fazla?', '3', '5']], { current: 'duel', titleFallback: '' })
  eq(legacy?.content.items[0].a.label, 'A', 'ad yoksa kartta "A" yazar')
  eq(legacy?.content.items[0].b.label, 'B', 'ad yoksa kartta "B" yazar')
  eq(legacy?.content.items[0].b.value, 5, 'eski biçimde sayılar değer sayılır')

  // Gösterim yoksa sayının kendisi görünür
  const noDisplay = M.buildFromRows([['Soru', 'A Ad', 'A Değer', 'B Ad', 'B Değer'], ['q', 'Elma', '12', 'Armut', '9']], { current: 'duel', titleFallback: '' })
  eq(noDisplay?.content.items[0].a.display, '12', 'A Gösterim yoksa sayının kendisi gösterilir')
  eq(noDisplay?.content.items[0].b.display, '9', 'B Gösterim yoksa sayının kendisi gösterilir')

  // Sayı biçimleri: TR binlik/ondalık, negatif yıl, uzun tarih sayıları
  const numeric = M.buildFromRows(
    [
      ['Soru', 'A Ad', 'A Değer', 'B Ad', 'B Değer'],
      ['q1', 'Finlandiya', '1,1', 'Türkiye', '12'],
      ['q2', 'Jüpiter', '139.820', 'Dünya', '12.742'],
      ['q3', 'MÖ olay', '-2700', 'MS olay', '850'],
      ['q4', 'Olay X', '20151212', 'Olay Y', '20160105']
    ],
    { current: 'duel', titleFallback: '' }
  )
  eq(numeric?.accepted, 4, 'TR ondalık/binlik, negatif ve uzun tarih sayıları kabul')
  eq(numeric?.content.items[0].a.value, 1.1, '"1,1" → 1.1 (TR ondalık)')
  eq(numeric?.content.items[1].a.value, 139820, '"139.820" → 139820 (TR binlik)')
  eq(numeric?.content.items[2].a.value, -2700, 'negatif değer (MÖ) korunur')
  eq(numeric?.content.items[3].a.value, 20151212, 'tarih sayıları (20151212) aynen korunur')
  eq(numeric?.content.items[3].a.label, 'Olay X', 'tarih düellosunda adlar kartlara iner')

  // Sayı olmayan değer SESSİZCE atlanmaz → gerekçe raporlanır
  const bad = M.buildFromRows(
    [
      ['Soru', 'A Ad', 'A Değer', 'B Ad', 'B Değer'],
      ['Hangisi daha hızlı?', 'Uçak', 'çok hızlı', 'Tren', 'hızlı'],
      ['Geçerli satır', 'Elma', '3', 'Armut', '5']
    ],
    { current: 'duel', titleFallback: '' }
  )
  eq(bad?.accepted, 1, 'sayı olmayan satır atlandı, geçerli satır kabul edildi')
  eq(bad?.skipped, 1, 'atlanan satır SAYILIR (sessiz kayıp yok)')
  ok((bad?.issues ?? []).some((s) => /SAYI değil/.test(s) && /çok hızlı/.test(s)), `atlanan satırın gerekçesi gösterilir (${bad?.issues?.[0] ?? ''})`)
  // Eşit değer → kazananı belirsiz, gerekçesiyle düşer
  const tie = M.buildFromRows([['Soru', 'A Ad', 'A Değer', 'B Ad', 'B Değer'], ['q', 'Elma', '10', 'Armut', '10'], ['q2', 'A', '1', 'B', '2']], { current: 'duel', titleFallback: '' })
  ok((tie?.issues ?? []).some((s) => /eşit/.test(s)), 'eşit değerler gerekçesiyle raporlanır')
  // Tüm satırlar geçersiz → dosya reddedilir ama NEDENİ söylenir
  const allBad = M.buildFromRows([['Soru', 'A Ad', 'A Değer', 'B Ad', 'B Değer'], ['q', 'Uçak', 'hızlı', 'Tren', 'daha hızlı']], { current: 'duel', titleFallback: '' })
  eq(allBad, null, 'hiçbir satır geçerli değilse dosya içe aktarılmaz')
  const report = M.importFailureReport([['Soru', 'A Ad', 'A Değer', 'B Ad', 'B Değer'], ['q', 'Uçak', 'hızlı', 'Tren', 'daha hızlı']], 'duel')
  ok(/SAYI/.test(report) && /İkili Düello/.test(report), `hata raporu düello kuralını anlatıyor (${report.slice(0, 90)}…)`)

  // Yön sütunu: "Büyük/Küçük", "kazanır" ekli ve EN biçimleri
  for (const [cell, want] of [['Büyük', 'higher'], ['Küçük', 'lower'], ['Büyük kazanır', 'higher'], ['Küçük kazanır', 'lower'], ['higher', 'higher'], ['lower', 'lower'], ['Daha fazla', 'higher'], ['Daha az', 'lower']]) {
    eq(M.duelCompareFromCell(cell), want, `Yön hücresi "${cell}" → ${want}`)
  }
  const dirFile = M.buildFromRows([['Soru', 'A Ad', 'A Değer', 'B Ad', 'B Değer', 'Yön'], ['q', 'Çay', '850', 'Kahve', '1400', 'Küçük kazanır']], { current: 'duel', titleFallback: '' })
  eq(dirFile?.content.items[0].compare, 'lower', 'Yön sütunu dosyadan okunur')
}

/* ---------- 2.1.b) BAŞLIK: şablonun kendi varsayılanı ---------- */
{
  // dosyada Başlık sütunu YOKSA şablonun kendi varsayılan başlığı gelir
  const noTitle = M.buildFromRows([['Soru', 'A Ad', 'A Değer', 'B Ad', 'B Değer'], ['q', 'Çay', '850', 'Kahve', '1400']], { current: 'duel', titleFallback: 'kahve-düellosu-2024' })
  eq(noTitle?.content.title, M.TEMPLATE_META.duel.titleTr, 'Başlık sütunu yoksa şablonun KENDİ varsayılan başlığı')
  eq(noTitle?.content.title, 'İKİLİ DÜELLO', 'düello varsayılan başlığı "İKİLİ DÜELLO"')
  ok(!/dosya|kahve-düellosu/i.test(noTitle?.content.title ?? ''), 'başlık ASLA dosya adından türetilmez')
  // eski örnek başlıkları kalıntı olarak geri gelmez
  for (const gone of ['HANGİSİ DAHA FAZLA?', 'KAHVE BİLGİSİ', 'KAHVE KÖŞESİ']) {
    ok(M.TEMPLATE_META.duel.titleTr !== gone && M.TEMPLATE_META.quiz.titleTr !== gone && M.TEMPLATE_META.crossword.titleTr !== gone, `eski örnek başlığı "${gone}" kayıt defterinde yok`)
    ok(M.SAMPLE_DUEL.title !== gone && M.SAMPLE_QUIZ.title !== gone && M.SAMPLE_CROSSWORD.title !== gone, `eski örnek başlığı "${gone}" örnek içerikte yok`)
  }
  eq(M.TEMPLATE_META.quiz.titleTr, 'ÇOKTAN SEÇMELİ', 'quiz varsayılan başlığı şablon adı')
  eq(M.TEMPLATE_META.crossword.titleTr, 'KARE BULMACA', 'kare bulmaca varsayılan başlığı şablon adı')
  // her şablonda varsayılan başlık DOLU ve büyük harf
  for (const [id, meta] of Object.entries(M.TEMPLATE_META)) {
    ok(typeof meta.titleTr === 'string' && meta.titleTr.length > 2, `${id}: TR varsayılan başlığı dolu`)
    ok(typeof meta.titleEn === 'string' && meta.titleEn.length > 2, `${id}: EN varsayılan başlığı dolu`)
    eq(meta.titleTr, meta.titleTr.toLocaleUpperCase('tr-TR'), `${id}: varsayılan başlık büyük harf`)
  }
  // normalize + AI yedekleri de TEK KAYNAKTAN beslenir
  eq(M.normalizeContent('duel', {}).title, M.TEMPLATE_META.duel.titleTr, 'normalize: düello başlık yedeği kayıt defterinden')
  eq(M.normalizeContent('quiz', {}).title, M.TEMPLATE_META.quiz.titleTr, 'normalize: quiz başlık yedeği kayıt defterinden')
  eq(M.normalizeContent('crossword', {}).title, M.TEMPLATE_META.crossword.titleTr, 'normalize: kare bulmaca başlık yedeği kayıt defterinden')
  eq(M.normalizeContent('order', {}).title, M.TEMPLATE_META.order.titleTr, 'normalize: kronolojik sıra başlık yedeği kayıt defterinden')
  eq(M.normalizeContent('clue', {}).title, M.TEMPLATE_META.clue.titleTr, 'normalize: ünlüyü tanı başlık yedeği kayıt defterinden')
  eq(M.normalizeContent('passaparola', {}).title, M.TEMPLATE_META.passaparola.titleTr, 'normalize: bilgi çarkı başlık yedeği kayıt defterinden')
  const gem = read('src/main/services/gemini.ts')
  for (const fn of ['quiz', 'crossword', 'duel', 'order', 'clue']) {
    ok(gem.includes(`TEMPLATE_META.${fn}.titleTr`), `gemini: ${fn} başlık yedeği kayıt defterinden`)
  }
  ok(!/asString\(src\.title, '(HANGİSİ DAHA|BİLGİ YARIŞMASI|KARE BULMACA|KRONOLOJİK SIRALA|ÜNLÜYÜ TANI)'/.test(gem), 'gemini: sabit kodlanmış eski başlık yedeği kalmadı')
  const norm = read('src/shared/normalize.ts')
  ok(!/asString\(c\.title, '(YARIŞMA|DÜELLO|SIRALAMA|KARE BULMACA|ÜNLÜYÜ TANI|BİLGİ ÇARKI)'/.test(norm), 'normalize: sabit kodlanmış eski başlık yedeği kalmadı')
  const demo = read('src/shared/demo.ts')
  ok(demo.includes('TEMPLATE_META.quiz.titleTr') && demo.includes('TEMPLATE_META.duel.titleTr'), 'demo: örnek başlıklar kayıt defterinden')
}

/* ---------- 2.1.c) SABİT KART BOYUTU + OTOMATİK PUNTO ---------- */
{
  const helpers = read('src/video/helpers.ts')
  ok(/export function fitText/.test(helpers), 'helpers: fitText (otomatik punto + satır sarma + kısaltma)')
  ok(/export function truncateLines/.test(helpers) && /…/.test(helpers), 'helpers: sığmayan metin "…" ile kısaltılır')
  // fitText davranışı: punto düşer, satır sayısı tavanı aşmaz, kısaltma işaretlenir
  const H = M.fitText ? M : null
  if (H?.fitText) {
    const short = H.fitText('Çay', { maxChars: 14, maxLines: 2, baseSize: 48, minSize: 26 })
    eq(short.fontSize, 48, 'fitText: kısa metin temel puntoda kalır')
    eq(short.truncated, false, 'fitText: kısa metin kısaltılmaz')
    const long = H.fitText('Tarih boyunca insanlığın gelişimini değiştiren buluşlardan hangisi daha önce icat edildi ve neden önemlidir?', { maxChars: 24, maxLines: 3, baseSize: 52, minSize: 30 })
    ok(long.fontSize < 52, `fitText: uzun metinde punto küçülür (${long.fontSize})`)
    ok(long.fontSize >= 30, `fitText: punto alt sınırın altına inmez (${long.fontSize} ≥ 30)`)
    ok(long.lines.length <= 3, `fitText: satır sayısı tavanı aşmaz (${long.lines.length} ≤ 3)`)
    const huge = H.fitText('x'.repeat(400), { maxChars: 14, maxLines: 2, baseSize: 48, minSize: 26 })
    eq(huge.lines.length, 2, 'fitText: çok uzun metin 2 satıra kırpılır')
    eq(huge.truncated, true, 'fitText: kırpılan metin işaretlenir')
    ok(/…$/.test(huge.lines[huge.lines.length - 1]), 'fitText: kırpılan son satır "…" ile biter')
    eq(H.fitText('', { maxChars: 10, maxLines: 2, baseSize: 40, minSize: 20 }).lines.length, 1, 'fitText: boş metin çökmez')
  } else {
    ok(false, 'video paketi (fitText) doğrulama için yüklenebilir olmalı')
  }

  const duel = read('src/video/DuelVideo.tsx')
  // KART: sabit yükseklik blokları + otomatik punto + taşma yok
  ok(/KART BOYUTU SABİTTİR/.test(duel), 'DuelVideo: sabit kart boyutu belgelenmiş')
  ok(/const labelFit = fitText\(label \|\| side, \{ maxChars: 14, maxLines: 2, baseSize: 48, minSize: 26 \}\)/.test(duel), 'DuelCard: ad bloğu otomatik punto (48→26), en fazla 2 satır')
  ok(/const valueFit = fitText\(displayText, \{ maxChars: 8, maxLines: 2, baseSize: 92, minSize: 34 \}\)/.test(duel), 'DuelCard: değer bloğu otomatik punto (92→34), en fazla 2 satır')
  eq((duel.match(/height: 190,/g) ?? []).length, 1, 'DuelCard: ad bloğu SABİT 190 px')
  eq((duel.match(/height: 200,/g) ?? []).length, 1, 'DuelCard: değer bloğu SABİT 200 px (reveal’de yer kaymaz)')
  ok(/overflow: 'hidden'/.test(duel), 'DuelCard: taşma kırpılır (komşu kartın üstüne yazmaz)')
  ok(/overflowWrap: 'anywhere'/.test(duel), 'DuelCard: uzun tek parça metin satır sonuna kırılır')
  ok(/flex: 1,\s*\n\s*minWidth: 0,\s*\n\s*width: '50%'/.test(duel), 'DuelCard: iki kart her zaman eşit genişlikte (içerik büyütmez)')
  // SORU PLAKASI: sabit yükseklik, 3 satır, punto 52→30
  ok(/SABİT PLAKA/.test(duel), 'DuelVideo: soru plakasının sabitliği belgelenmiş')
  ok(/const fit = fitText\(text, \{ maxChars: 24, maxLines: 3, baseSize: 52, minSize: 30 \}\)/.test(duel), 'QuestionPlate: otomatik punto (52→30), en fazla 3 satır')
  ok(/height: 264,/.test(duel), 'QuestionPlate: SABİT 264 px yükseklik (uzun soru plakayı büyütmez)')
  // geometri: plaka ile kartlar ÇAKIŞMAZ (sabit konumlar)
  const plateTop = 284 + 84 // SAFE_ZONE.top + 84
  const plateBottom = plateTop + 264
  const cardsTop = Number((duel.match(/top: (\d+), height: 700/) ?? [, '0'])[1])
  ok(cardsTop >= plateBottom, `soru plakası (${plateTop}..${plateBottom}) düello kartlarıyla (${cardsTop}..${cardsTop + 700}) çakışmaz`)
  ok(cardsTop + 700 <= 1920 - 470 + 40, `kart bloğu güvenli alan içinde kalır (${cardsTop + 700} ≤ 1490)`)
  // başlık künyesi de uzun başlıkta taşmaz
  ok(/const titleFit = fitText\(title, \{ maxChars: 22, maxLines: 2, baseSize: 58, minSize: 34 \}\)/.test(duel), 'üst künye: uzun başlık punto küçültür (58→34), 2 satır')
  // Template ve AI aynı bileşeni kullanır: düello için TEK video bileşeni var
  const pp = read('src/renderer/components/PreviewPanel.tsx')
  eq((pp.match(/duel: DuelVideo/g) ?? []).length, 1, 'PreviewPanel: düello tek bileşene eşlenir (Template = AI görünümü)')
  const root = read('src/video/Root.tsx')
  eq((root.match(/component=\{DuelVideo as unknown as/g) ?? []).length, 1, 'Root: tek DuelReel kompozisyonu (içerik kaynağı görünümü değiştirmez)')
  ok(root.includes('id="DuelReel"'), 'Root: DuelReel kimliği tek')
  // editör alanları: ad + değer + gösterim + yön düzenlenebilir
  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(/\{ side \}\.label/.test(rp) || /d\[side\]\.label/.test(rp), 'RightPanel: A/B adı düzenlenebilir')
  ok(/d\[side\]\.value/.test(rp) && /d\[side\]\.display/.test(rp), 'RightPanel: A/B değeri ve gösterimi düzenlenebilir')
  ok(/Büyük kazanır/.test(rp) && /Küçük kazanır/.test(rp), 'RightPanel: yön seçici (Büyük/Küçük kazanır)')
}

/* ---------- 2.2) ÜLKEYİ BİL: giriş kartı + ipucu temposu + tekrar yasağı ---------- */
{
  const FPS = 30
  const codes = Object.keys(M.COUNTRY_FACTS ?? {})
  ok(codes.length >= 150, `ülke olgu tablosu yüklü (${codes.length} ülke)`)

  /* (a) GİRİŞ KARTI + KAVRAM CÜMLESİ ≤ 3 SN, İLK İPUCU ≤ 1 SN SONRA */
  eq(M.COUNTRY_INTRO_MAX_SECONDS, 3, 'giriş tavanı 3 sn (2.2)')
  eq(M.COUNTRY_FIRST_CLUE_MAX_DELAY_SECONDS, 1, 'ilk ipucu gecikme tavanı 1 sn (2.2)')
  // countryIntroFrames: yalnızca KISALTIR, kavram klibini asla kesmez
  eq(M.countryIntroFrames(Math.round(8 * FPS), 0, FPS), Math.round(M.COUNTRY_INTRO_MAX_SECONDS * FPS), '8 sn giriş ayarı → 3 sn')
  eq(M.countryIntroFrames(Math.round(1.8 * FPS), 0, FPS), Math.round(1.8 * FPS), '3 sn altındaki giriş uzatılmaz')
  eq(M.countryIntroFrames(Math.round(8 * FPS), 2, FPS), Math.round(M.COUNTRY_INTRO_MAX_SECONDS * FPS), '2 sn kavram klibi 3 sn tavanına sığar')
  eq(
    M.countryIntroFrames(Math.round(8 * FPS), 6, FPS),
    Math.round((6 + M.COUNTRY_INTRO_CONCEPT_HOLD_SECONDS) * FPS),
    'uzun kavram klibi KESİLMEZ: tavan klip + nefes payına çıkar'
  )
  eq(M.countryIntroFrames(NaN, NaN, FPS), 0, 'bozuk girdi → 0 (çökmez)')

  for (const id of ['flag', 'map']) {
    const build = id === 'flag' ? M.buildFlagTimeline : M.buildMapTimeline
    const item = { id: `${id}1`, code: 'jp', country: 'Japonya', countryEn: 'Japan' }
    // kullanıcı girişi 8 sn'ye ayarlamış + kavram klibi 2 sn → kart 3 sn'yi geçmez
    const longIntro = build(
      { title: 'ÜLKEYİ BİL', items: [item], audio: { concept: { file: 'c.mp3', durationSeconds: 2 } } },
      { render: M.sanitizeRender({ fps: FPS, introSeconds: 8 }) }
    )
    ok(longIntro.introFrames <= Math.round(M.COUNTRY_INTRO_MAX_SECONDS * FPS), `${id}: giriş kartı + kavram ≤ 3 sn (${(longIntro.introFrames / FPS).toFixed(2)} sn)`)
    const st = M.countryClueStamps(longIntro.items[0], M.countdownEndOf(longIntro.items[0]), 4, FPS, false)
    const delay = (st[0] - longIntro.introFrames) / FPS
    ok(delay >= 0 && delay <= M.COUNTRY_FIRST_CLUE_MAX_DELAY_SECONDS, `${id}: ilk ipucu kart kapanınca gelir (gecikme ${delay.toFixed(2)} sn ≤ 1 sn)`)
    eq(longIntro.items[0].start, longIntro.introFrames, `${id}: ilk öğe girişin bitiminde başlar (boş bekleme yok)`)
  }

  /* (b) İPUCU ARALIĞI 2–2,5 SN + SORU TOPLAMI ≤ 14 SN */
  eq(M.COUNTRY_CLUE_GAP_MIN_SECONDS, 2, 'aralık alt bandı 2 sn (2.2)')
  eq(M.COUNTRY_CLUE_GAP_MAX_SECONDS, 2.5, 'aralık üst bandı 2,5 sn (2.2)')
  eq(M.COUNTRY_QUESTION_MAX_SECONDS, 14, 'bir ülke sorusunun tavanı 14 sn (2.2)')
  eq(M.countryClueGapSeconds('fast'), M.COUNTRY_CLUE_GAP_MIN_SECONDS, 'hızlı tempo → 2 sn')
  eq(M.countryClueGapSeconds('slow'), M.COUNTRY_CLUE_GAP_MAX_SECONDS, 'yavaş tempo → 2,5 sn')
  eq(M.countryClueGapSeconds('balanced'), M.COUNTRY_CLUE_GAP_SECONDS, 'dengeli tempo → 2,25 sn')

  const countrySamples = new Map(M.COUNTRIES.map((c) => [c.country, c.countryEn]))
  ok(M.COUNTRIES.length >= 170 && M.COUNTRIES.every((c) => String(c.country || '').trim() && String(c.countryEn || '').trim()), 'bütün katalog ülkelerinde TR ve EN ad alanları dolu')
  for (const name of ['Japonya', 'Litvanya', 'Kanada', 'Meksika', 'Almanya', 'Fransa', 'Çin', 'Hindistan', 'Brezilya']) {
    ok(countrySamples.has(name) && countrySamples.get(name), `TR/EN ülke kataloğu: ${name} iki dilde mevcut`)
  }
  const storeSource = read('src/renderer/store.ts')
  ok(storeSource.includes("en ? String(r?.countryEn ?? r?.country ?? '') : String(r?.country ?? '')"), 'TTS TR modunda yalnız ülkenin Türkçe alanını seçer')
  ok(storeSource.includes('en ? `Answer: ${spokenCountry}.` : `Cevap: ${spokenCountry}.`'), 'kısa ülke cevabı taşıyıcı cümle kullanır')
  const item = { id: 'fl1', code: 'jp', country: 'Japonya', countryEn: 'Japan' }
  const defaultSlow = M.buildFlagTimeline({ title: 'ÜLKEYİ BİL', items: [item] }, { render: M.sanitizeRender({ fps: FPS, tempo: 'slow' }) })
  const defaultItem = defaultSlow.items[0]
  const defaultCore = (defaultItem.end - defaultItem.start - (defaultItem.ctaEnd - defaultItem.ctaStart)) / FPS
  ok(defaultCore <= 13.5, `varsayılan slow (4 ipucu/varsayılan sayaç) ≤ 13.5 sn (${defaultCore.toFixed(2)} sn)`)
  ok(!M.countryTimingWarning(4, 5), 'varsayılan 4 ipucu için uzatılmış-süre uyarısı yok')
  ok(M.countryTimingWarning(6, 5), '6 ipucu + 5 sn geri sayımda uzatılmış-süre uyarısı var')
  for (const tempo of ['fast', 'balanced', 'slow']) {
    for (const count of [3, 4, 5, 6]) {
      for (const countdownSeconds of [5, 8]) {
        const render = M.sanitizeRender({ fps: FPS, tempo, countryClues: count, countdownSeconds })
        const tl = M.buildFlagTimeline({ title: 'ÜLKEYİ BİL', items: [item] }, { render })
        const it = tl.items[0]
        const clues = M.countryCluesFor(item, 'medium', 'tr', count)
        const st = M.countryClueStamps(it, M.countdownEndOf(it), clues.length, FPS, false)
        eq(st.length, clues.length, `${tempo}/${count}ip/${countdownSeconds}sn: damga sayısı = ipucu sayısı`)
        const gaps = st.slice(1).map((v, i) => (v - st[i]) / FPS)
        ok(
          gaps.every((g) => g >= M.COUNTRY_CLUE_GAP_MIN_SECONDS - 0.15 && g <= M.COUNTRY_CLUE_GAP_MAX_SECONDS + 0.15),
          `${tempo}/${count}ip/${countdownSeconds}sn: ipucu aralığı 2–2,5 sn bandında (${gaps.map((g) => g.toFixed(2)).join(', ')})`
        )
        // soru toplamı = ipuçları + geri sayım + cevap (CTA bu bütçeye DAHİL DEĞİL)
        const ctaFrames = it.ctaStart !== undefined && it.ctaEnd !== undefined ? it.ctaEnd - it.ctaStart : 0
        const questionSeconds = (it.end - it.start - ctaFrames) / FPS
        ok(
          questionSeconds <= M.COUNTRY_QUESTION_MAX_SECONDS + 0.001,
          `${tempo}/${count}ip/${countdownSeconds}sn: ülke sorusu ≤ 14 sn (${questionSeconds.toFixed(2)} sn)`
        )
        ok(it.revealStart < it.end, `${tempo}/${count}ip: cevap fazı var`)
        ok(st[st.length - 1] < it.revealStart, `${tempo}/${count}ip: son ipucu cevaptan önce`)
      }
    }
  }
  // Harita Tanı birebir aynı modeli kullanır (önizleme ≡ MP4)
  {
    const render = M.sanitizeRender({ fps: FPS, countryClues: 5 })
    const content = { title: 'HARİTA TANI', items: [item] }
    eq(
      JSON.stringify(M.buildMapTimeline(content, { render }).items),
      JSON.stringify(M.buildFlagTimeline(content, { render }).items),
      'Harita Tanı ile Ülkeyi Bil süre modeli birebir aynı'
    )
  }
  // SESLİ modda kısa klip bile damgaları 2 sn'den sıkmaz; klip ASLA kesilmez
  {
    const render = M.sanitizeRender({ fps: FPS, countryClues: 4, flagClueVoice: true })
    const tl = M.buildFlagTimeline(
      { title: 'ÜLKEYİ BİL', items: [item], audio: { fl1: { file: 'q.mp3', durationSeconds: 2 }, 'fl1-question': { file: 'q.mp3', durationSeconds: 2 } } },
      { render }
    )
    const it = tl.items[0]
    ok(it.countdownStart - it.start >= Math.round(2 * FPS), 'sesli mod: soru fazı klipten kısa değil')
    const st = M.countryClueStamps(it, M.countdownEndOf(it), 4, FPS, true)
    const gaps = st.slice(1).map((v, i) => (v - st[i]) / FPS)
    ok(gaps.every((g) => g >= M.COUNTRY_CLUE_GAP_MIN_SECONDS - 0.15), `sesli mod: kısa klipte de aralık ≥ 2 sn (${gaps.map((g) => g.toFixed(2)).join(', ')})`)
    ok(st[st.length - 1] <= it.countdownStart, 'sesli mod: damgalar soru fazı içinde')
  }

  /* (c) İPUCU TEKRARI YASAĞI — aynı bilgi iki kez verilmez */
  eq(M.clueValueKey('Kıta: Kuzey Amerika'), M.clueValueKey('Bölge: kuzey amerika'), 'clueValueKey: etiket farkı aynı bilgiyi gizlemez')
  ok(M.clueValueKey('  ') === '', 'boş satır → boş anahtar')
  eq(
    M.isDuplicateClue({ type: 'region', text: 'Bölge: Güney Amerika', speech: 'x', tier: 1 }, [{ type: 'continent', text: 'Kıta: Güney Amerika', speech: 'y', tier: 1 }]),
    true,
    'isDuplicateClue: kıta = bölge → tekrar'
  )
  eq(
    M.isDuplicateClue({ type: 'region', text: 'Bölge: Kuzey Avrupa', speech: 'x', tier: 1 }, [{ type: 'continent', text: 'Kıta: Avrupa', speech: 'y', tier: 1 }]),
    false,
    'isDuplicateClue: "Kuzey Avrupa" ek bilgi verir → tekrar değil'
  )
  ok(Array.isArray(M.CLUE_DUPLICATE_TYPE_PAIRS) && M.CLUE_DUPLICATE_TYPE_PAIRS.length >= 1, 'tekrar çiftleri kayıtlı')

  // TÜM katalog: hiçbir ülkede aynı bilgi iki kez damgalanmaz, liste 3'ün altına düşmez
  let worst = 0
  let dupFound = 0
  let shortFound = 0
  for (const code of codes) {
    for (const difficulty of ['easy', 'medium', 'hard', 'ultra']) {
      for (const count of [3, 4, 5, 6]) {
        const clues = M.countryCluesFor({ code, country: 'X', countryEn: 'Y' }, difficulty, 'tr', count)
        if (!clues.length) continue
        if (clues.length < M.COUNTRY_CLUE_MIN) shortFound++
        const keys = clues.map((c) => M.clueValueKey(c.text))
        if (new Set(keys).size !== keys.length) dupFound++
        if (new Set(clues.map((c) => c.type)).size !== clues.length) dupFound++
        // ekran sırası genelden özele korunur
        const tiers = clues.map((c) => c.tier)
        worst = Math.max(worst, tiers.some((t, i) => i > 0 && t < tiers[i - 1]) ? 1 : 0)
      }
    }
  }
  eq(dupFound, 0, 'katalog genelinde TEKRAR eden ipucu listesi yok (2.2)')
  eq(shortFound, 0, 'tekrar atılınca liste asla 3 ipucunun altına düşmez')
  eq(worst, 0, 'ipuçları her zaman genelden özele dizilir')

  // somut örnek: kıta ile bölge adı aynı olan ülke (Brezilya) → bölge yerine başka tür gelir
  {
    const br = M.countryCluesFor({ code: 'br', country: 'Brezilya', countryEn: 'Brazil' }, 'easy', 'tr', 6)
    const texts = br.map((c) => c.text)
    eq(new Set(texts.map((t) => M.clueValueKey(t))).size, texts.length, 'Brezilya: 6 ipucu da farklı bilgi taşıyor')
    ok(texts.filter((t) => t.includes('Güney Amerika')).length <= 1, 'Brezilya: "Güney Amerika" yalnızca BİR ipucunda geçiyor')
    ok(br.some((c) => c.type !== 'continent' && c.type !== 'region'), 'Brezilya: bölge yerine başka ipucu türü geldi')
  }
  // İngilizce mod da aynı kurala uyar
  {
    const en = M.countryCluesFor({ code: 'br', country: 'Brezilya', countryEn: 'Brazil' }, 'easy', 'en', 6)
    const keys = en.map((c) => M.clueValueKey(c.text))
    eq(new Set(keys).size, keys.length, 'EN mod: tekrar eden ipucu yok')
  }
  // kaynak kod: tekrar denetimi üretimde gerçekten devrede
  const cc = read('src/shared/countryClues.ts')
  ok(cc.includes('isDuplicateClue(clue, out)'), 'countryCluesFor tekrar denetimini çağırıyor')
  ok(/relaxed = false/.test(cc) && /take\(type, true\)/.test(cc), 'son çare doldurma yalnızca 3 ipucuna ulaşılamazsa tekrar kabul eder')
  const tl = read('src/shared/timeline.ts')
  ok(tl.includes('countryQuestionPhases(') && tl.includes('countryIntroFrames('), 'zaman çizelgesi 2.2 tempo modelini kullanıyor')
  ok(!tl.includes('countryClueWindowSeconds'), 'eski pencere hesabı zaman çizelgesinden çıktı (tek kaynak countryQuestionPhases)')
}

console.log(fail === 0 ? 'v126: PASS (v1.6.0 BÖLÜM 2 — bildirilen sorunların düzeltmesi)' : `v126: ${fail} FAIL`)
process.exit(fail === 0 ? 0 : 1)
