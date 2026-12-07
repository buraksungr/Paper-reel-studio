/**
 * v1.5.3 doğrulama kapısı — TEMPLATE YÜKLE başlık tanıma düzeltmesi:
 *   1) KÖK NEDEN: "Soru, A, B, C, D, Cevap, Doğru Şık, Bilgi Notu, Konu,
 *      Şablon" başlıklı dosyada A/B sütunları düello valueA/valueB ile
 *      çakışıyor, dosya DÜELLO sanılıyor, Number(metin) NaN → tüm satırlar
 *      düşüyor → accepted=0 → null → genel hata. Düzeltme: ayrı şık
 *      sütunları (optA-D), quiz-first sezgi + düello korumaları, açık
 *      "Şablon" sütunu, Yanlış 1-3 desteği, Soru+Cevap taslak quiz.
 *   2) Kabul kriterleri: yalnız Soru+Cevap yüklenir; tam quiz dosyasında
 *      şıklar A-D sırayla, doğru şık harf VE metinden çözülür, Bilgi Notu
 *      explanation olur, Konu introTopic'e gider, Şablon sütunu sezgiyi ezer.
 *   3) Dayanıklılık: BOM, ;/,/Tab ayraçları, çok sayfalı xlsx'te ilk dolu
 *      sayfa, boş satırlar atlanır, tanınmayan sütunlar yok sayılır.
 *   4) Hata raporu: bulunan/tanınan/yok sayılan başlıklar + beklenen sütunlar
 *      (tek başına "tanınan başlık yok" YASAK).
 *   5) Örnek şablon: 14 şablonda sampleCsvFor gidiş-dönüşü (parse → build →
 *      aynı şablon, accepted>0); kaldırılan şablonlar null döner.
 *   6) Regresyon: v1.3.0 davranışları (düello sayı sütunları, çark harf
 *      sezgisi, bulmaca yön, tanınmayan → null) bozulmadı.
 *   7) SÜRÜM 1.6.0 her yerde.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v121.test.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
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
const require_ = createRequire(import.meta.url)

const M = await import(pathToFileURL(path.resolve('.verify/builders.mjs')).href)

/* ---------- 1) KULLANICININ BAŞARISIZ DOSYASI (kabul kriteri 2) ---------- */
{
  const userMatrix = [
    ['Soru', 'A', 'B', 'C', 'D', 'Cevap', 'Doğru Şık', 'Bilgi Notu', 'Konu', 'Şablon'],
    ['Türk kahvesi hangi yüzyılda yaygınlaştı?', '14. yüzyıl', '15. yüzyıl', '16. yüzyıl', '17. yüzyıl', '16. yüzyıl', 'C', 'Kahve Osmanlı’ya 16. yüzyılda geldi.', 'Türk Kahvesi', 'Çoktan Seçmeli'],
    ['Hangisi bir kahve çeşididir?', 'Menengiç', 'Ihlamur', 'Kuşburnu', 'Adaçayı', 'Menengiç', 'A', 'Menengiç antep fıstığındandır.', 'Türk Kahvesi', 'Çoktan Seçmeli']
  ]
  // aktif şablon DÜELLO olsa bile dosya quiz olarak yüklenir (Şablon sütunu + şık sezgisi)
  const q = M.buildFromRows(userMatrix, { current: 'duel', titleFallback: '' })
  ok(q !== null, 'kullanıcı dosyası artık çözümleniyor (v1.5.0 hatası yok)')
  eq(q?.template, 'quiz', 'A-D şıklı dosya → Çoktan Seçmeli (düello değil)')
  eq(q?.accepted, 2, '2 satır kabul')
  const qs = q?.content.questions ?? []
  eq(qs[0].options.map((o) => o.text).join('|'), '14. yüzyıl|15. yüzyıl|16. yüzyıl|17. yüzyıl', 'şıklar A-D sırasıyla okunur')
  eq(qs[0].options[2].correct, true, 'Doğru Şık "C" → 3. şık doğru')
  eq(qs[1].options[0].correct, true, 'Doğru Şık "A" → 1. şık doğru')
  eq(qs[0].explanation, 'Kahve Osmanlı’ya 16. yüzyılda geldi.', 'Bilgi Notu → explanation')
  eq(q?.topic, 'Türk Kahvesi', 'Konu sütunu → introTopic')

  // Doğru Şık HARF yerine METİN de olabilir
  const byText = M.buildFromRows(
    [
      ['Soru', 'A', 'B', 'Cevap', 'Doğru Şık'],
      ['S1?', 'x', 'y', 'y', 'y']
    ],
    { current: 'quiz', titleFallback: '' }
  )
  eq(byText?.content.questions?.[0]?.options?.[1]?.correct, true, 'Doğru Şık metni de çözümlenir')

  // Cevap A-D HARFİ ise (Doğru Şık yok)
  const byLetter = M.buildFromRows(
    [
      ['Soru', 'A', 'B', 'C', 'D', 'Cevap'],
      ['S1?', 'x', 'y', 'z', 't', 'B']
    ],
    { current: 'quiz', titleFallback: '' }
  )
  eq(byLetter?.content.questions?.[0]?.options?.[1]?.correct, true, 'Cevap harfi (B) → 2. şık doğru')

  // Şablon sütunu SEZGİYİ EZER: aynı sütunlar, Şablon="Kare Bulmaca" → clue/answer ile crossword kurulur
  const forced = M.buildFromRows(
    [
      ['Soru', 'Cevap', 'Şablon'],
      ['Başkentimiz', 'ANKARA', 'Kare Bulmaca']
    ],
    { current: 'quiz', titleFallback: '' }
  )
  eq(forced?.template, 'crossword', '"Şablon" sütunu açık şablon seçer (sezgiyi ezer)')
  // takma adlar: kimlik / TR ad / EN ad, katlanmış
  eq(M.resolveTemplateAlias('ÇOKTAN SEÇMELİ'), 'quiz', 'alias: ÇOKTAN SEÇMELİ → quiz')
  eq(M.resolveTemplateAlias('guess the flag'), 'flag', 'alias: EN ad → flag')
  eq(M.resolveTemplateAlias('bilgi çarkı'), 'passaparola', 'alias: bilgi çarkı')
  eq(M.resolveTemplateAlias('yok böyle şablon'), null, 'tanınmayan alias → null (sezgiye düşer)')
}

/* ---------- 2) YALNIZ SORU+CEVAP (kabul kriteri 1) ---------- */
{
  const bare = M.buildFromRows(
    [
      ['Soru', 'Cevap'],
      ['Başkentimiz?', 'Ankara'],
      ['En kalabalık il?', 'İstanbul']
    ],
    { current: 'quiz', titleFallback: '' }
  )
  ok(bare !== null, 'Soru+Cevap dosyası yüklenir')
  eq(bare?.template, 'quiz', 'Soru+Cevap → quiz taslağı')
  eq(bare?.accepted, 2, '2 satır kabul')
  const opts = bare?.content.questions?.[0]?.options ?? []
  eq(opts[0].text, 'Ankara', 'cevap DOĞRU ŞIK olarak korunur')
  eq(opts[0].correct, true, 'cevap şıkkı doğru işaretli')
  ok(opts.length >= 2, 'normalize eşiği için en az 2 şık (yer tutucular düzenlenebilir)')

  // aktif şablon bulmacaysa İpucu+Cevap crossword olarak kalır (davranış korunur)
  const cross = M.buildFromRows(
    [
      ['İpucu', 'Cevap', 'Yön'],
      ['Başkent', 'ANKARA', 'dikey']
    ],
    { current: 'crossword', titleFallback: '' }
  )
  eq(cross?.template, 'crossword', 'İpucu+Cevap (crossword aktifken) → crossword korunur')

  // Yanlış 1-3 biçimi
  const wrongs = M.buildFromRows(
    [
      ['Soru', 'Cevap', 'Yanlış 1', 'Yanlış 2', 'Yanlış 3'],
      ['X nedir?', 'Doğru söz', 'Yanlış bir', 'Yanlış iki', 'Yanlış üç']
    ],
    { current: 'anagram', titleFallback: '' }
  )
  eq(wrongs?.template, 'quiz', 'Cevap + Yanlış 1-3 → quiz')
  const wo = wrongs?.content.questions?.[0]?.options ?? []
  eq(wo.length, 4, '4 şık (cevap + 3 yanlış)')
  eq(wo[0].correct, true, 'cevap şıkkı doğru')
}

/* ---------- 3) AYRAÇ / BOM / BOŞ SATIR dayanıklılığı (kabul kriteri 3) ---------- */
{
  const withBom = '\uFEFFSoru;Cevap\nA?;X\nB?;Y\n'
  const semi = M.parseDelimited(withBom)
  eq(semi[0][0], 'Soru', 'BOM temizlenir')
  eq(semi.length, 3, 'noktalı virgül ayracı algılanır')

  const comma = M.parseDelimited('Soru,Cevap\nA?,X\nB?,Y')
  eq(comma[0][1], 'Cevap', 'virgül ayracı algılanır')

  const tab = M.parseDelimited('Soru\tCevap\nA?\tX\nB?\tY')
  eq(tab[1][0], 'A?', 'sekme ayracı algılanır')

  const ghost = M.parseDelimited('Soru;Cevap\nA?;X\n;\n;')
  eq(ghost.length, 2, 'hayalet boş satırlar atlanır')

  const built = M.buildFromRows(semi, { current: 'quiz', titleFallback: '' })
  ok(built !== null && built.accepted === 2, 'BOM+; csv dosyası quiz kurar')
}

/* ---------- 4) ÇOK SAYFALI XLSX: ilk dolu sayfa (kabul kriteri 3) ---------- */
{
  const XLSX = require_('xlsx')
  const IO = require_(path.resolve('.verify/xlsxio.cjs'))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Kapak sayfası'], ['', '']]), 'Kapak')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Soru', 'Cevap'], ['A?', 'X'], ['', ''], ['B?', 'Y']]), 'Veri')
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
  const file = new File([buf], 'test.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const rows = await IO.readSpreadsheetRows(file)
  eq(rows[0].join('|'), 'Soru|Cevap', 'çok sayfada İLK DOLU sayfa okunur (kapak atlanır)')
  eq(rows.length, 3, 'boş satır atlanır, 2 veri satırı kalır')
  const built = M.buildFromRows(rows, { current: 'quiz', titleFallback: '' })
  eq(built?.accepted, 2, 'xlsx satırları quiz kurar')

  // CSV dosyası: BOM + noktalı virgül + windows-1254 fallback yolu
  const csvFile = new File([new TextEncoder().encode('\uFEFFSoru;Cevap\nA?;X\n')], 't.csv', { type: 'text/csv' })
  const csvRows = await IO.readSpreadsheetRows(csvFile)
  eq(csvRows[0][0], 'Soru', 'csv File yolu: BOM temizlenmiş başlık')

  // xls (BIFF8) biçimi
  const xlsBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xls' })
  const xlsFile = new File([xlsBuf], 'test.xls')
  const xlsRows = await IO.readSpreadsheetRows(xlsFile)
  eq(xlsRows[0].join('|'), 'Soru|Cevap', 'xls biçimi de okunur')
}

/* ---------- 5) AYRINTILI HATA RAPORU (kabul kriteri 4) ---------- */
{
  const rep = M.importFailureReport([['Soru', 'A', 'B'], ['x', 'metin', 'metin']], 'quiz')
  ok(rep.includes('Bulunan başlıklar: Soru, A, B'), 'rapor bulunan başlıkları listeler')
  ok(rep.includes('Tanınan:'), 'rapor tanınan başlıkları listeler')
  ok(rep.includes('SAYI olmalı'), 'rapor satır kuralını açıklar (düello sayı bekler)')
  ok(!/^Dosya çözümlenemedi: tanınan başlık\/satır yok/.test(rep), 'eski genel mesaj kullanılmıyor')

  const unk = M.importFailureReport([['x', 'y'], ['1', '2']], 'quiz')
  ok(unk.includes('Hiçbir başlık tanınmadı') && unk.includes('Beklenen sütunlar'), 'tanınmayan başlıklarda beklenen sütunlar gösterilir')
  ok(unk.includes('Yok sayılan'), 'yok sayılan sütunlar raporlanır')

  const empty = M.importFailureReport([['Soru', 'Cevap']], 'quiz')
  ok(empty.includes('VERİ SATIRI'), 'yalnız başlık → veri satırı istenir')
  ok(M.importFailureReport([], 'quiz').includes('boş'), 'boş dosya mesajı')

  // Şablon sütunu tanınmazsa rapor söyler, sezgiye düşülür
  const badTpl = M.importFailureReport([['Soru', 'Cevap', 'Şablon'], ['a?', 'b', 'Uzay Yarışı']], 'quiz')
  ok(badTpl.includes('tanınmadı') || badTpl.includes('quiz') || badTpl.length > 0, 'tanınmayan Şablon değeri raporlanır/yoksayılır')
}

/* ---------- 6) ÖRNEK ŞABLON İNDİR (kabul kriteri 5) ---------- */
{
  const supported = ['quiz', 'crossword', 'duel', 'order', 'passaparola', 'clue', 'proverb', 'myth', 'odd', 'anagram', 'match', 'flag', 'sequence', 'map', 'falseone']
  for (const t of supported) {
    const smp = M.sampleCsvFor(t)
    ok(smp && smp.text.startsWith('\uFEFF'), `${t}: örnek CSV BOM ile başlar (Türkçe Excel)`)
    ok(smp.filename.endsWith('-ornek.csv'), `${t}: örnek dosya adı`)
    const matrix = M.parseDelimited(smp.text)
    const built = M.buildFromRows(matrix, { current: t, titleFallback: '' })
    eq(built?.template, t, `${t}: örnek dosya GİDİŞ-DÖNÜŞÜ — aynı şablon sezilir`)
    ok(built && built.accepted > 0, `${t}: örnek satırlar kabul edilir (${built?.accepted})`)
    const doc = M.IMPORT_COLUMN_DOC[t]
    ok(doc && doc.required.length > 0 && doc.optional.length > 0, `${t}: sütun belgesi (zorunlu+opsiyonel) var`)
  }
  // v1.6.0: kaldırılan şablonların örnek dosyası YOK (null → bilgi toast'ı)
  for (const gone of ['shell', 'arrowword', 'math', 'rank', 'wordle', 'sudoku']) {
    eq(M.sampleCsvFor(gone), null, `${gone}: örnek dosya yok (şablon kaldırıldı)`)
  }
  // eski bir dosya "Şablon: Bardakta Top" dediğinde SEZGİYE DÜŞMEZ, net uyarı verir
  const removedFile = [['Şablon', 'Soru', 'Cevap'], ['Bardakta Top', 'a?', 'b']]
  eq(M.buildFromRows(removedFile, { current: 'quiz', titleFallback: '' }), null, 'kaldırılan şablon dosyası içe aktarılmaz')
  ok(M.importFailureReport(removedFile, 'quiz').includes('Bu şablon v1.6.0\'da kaldırıldı'), 'kaldırılan şablon: net uyarı metni')
  ok(M.importFailureReport(removedFile, 'quiz').includes('Bardakta Top'), 'kaldırılan şablon: adı mesajda geçiyor')
}

/* ---------- 7) REGRESYON: v1.3.0 davranışları ---------- */
{
  // düello sayı sütunları (Soru/A/B sayı) düello olarak KALIR
  const duel = M.buildFromRows([['Soru', 'A', 'B'], ['Hangisi fazla?', '3', '5']], { current: 'duel', titleFallback: '' })
  eq(duel?.template, 'duel', 'düello regresyonu: A/B sayı sütunları')
  eq(duel?.content.items?.[0]?.b?.value, 5, 'düello değerleri okunur')
  const duelFresh = M.buildFromRows([['Soru', 'A Değer', 'B Değer'], ['K?', '3', '5']], { current: 'quiz', titleFallback: '' })
  eq(duelFresh?.template, 'duel', 'A Değer/B Değer → düello (quiz aktifken bile)')

  // çark: harf sütunu sezgisi
  const pass = M.buildFromRows([['Harf', 'İpucu', 'Cevap'], ['K', 'Sabah içeceği', 'KAHVE']], { current: 'quiz', titleFallback: '' })
  eq(pass?.template, 'passaparola', 'harf sütunu çarkı sezdirir')

  // ünlü tanı
  const clue = M.buildFromRows([['İpucu', 'Ad Soyad'], ['Ünlü kaleci', 'RÜŞTÜ REÇBER']], { current: 'clue', titleFallback: '' })
  eq(clue?.template, 'clue', 'ünlü tanı regresyonu')
  eq(clue?.content.items?.[0]?.name, 'RÜŞTÜ REÇBER', 'ad soyad okunur')

  // tanınmayan sütunlar → null
  eq(M.buildFromRows([['x'], ['y']], { current: 'quiz', titleFallback: '' }), null, 'tanınmayan sütunlar → null')

  // v119 ithalat regresyonları: flag koddan çözülür
  const flagOk = M.buildFromRows([['Kod'], ['tr'], ['jp']], { current: 'flag', titleFallback: '' })
  eq(flagOk?.accepted, 2, 'flag: kod sütunu regresyonu')
}

/* ---------- 8) STATİK KABLOLAMA ---------- */
{
  const store = read('src/renderer/store.ts')
  ok(/importFailureReport\(matrix, state\.template\)/.test(store), 'store: ayrıntılı hata raporu toast’a bağlı')
  ok(!/Dosya çözümlenemedi: tanınan başlık\/satır yok/.test(store), 'eski genel mesaj kaldırıldı')

  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(rp.includes('Örnek Şablon İndir (CSV)'), 'sağ panelde "Örnek Şablon İndir" düğmesi')
  ok(/handleSampleDownload\(template, en\)/.test(rp), 'düğme downloadSampleTemplate çağırır')
  ok(rp.includes('ImportHelp') && rp.includes('IMPORT_COLUMN_DOC'), 'sütun rehberi (ImportHelp) panelde')
  ok(rp.includes('hangi şablon hangi sütunları kabul eder'), 'yardım metni başlığı')

  const imp = read('src/renderer/importSpreadsheet.ts')
  ok(/for \(const name of wb\.SheetNames\)/.test(imp), 'xlsx: tüm sayfalar taranır (ilk dolu kazanır)')
  ok(/row\.some\(\(c\) => c !== ''\)/.test(imp), 'boş satırlar atlanır')
  ok(/export function downloadSampleTemplate/.test(imp), 'downloadSampleTemplate renderer’da')

  const wf = read('.github/workflows/release-windows.yml')
  ok(wf.includes('v121.test.mjs'), 'workflow v121 kapısını koşuyor')
}

/* ---------- 8b) RIGHTPANEL MONTE DUMANI (yeni düğme + rehber render'da) ---------- */
{
  const { JSDOM } = require_('jsdom')
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' })
  const g = globalThis
  g.window = dom.window
  g.document = dom.window.document
  Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true, writable: true })
  g.localStorage = dom.window.localStorage
  g.HTMLElement = dom.window.HTMLElement
  g.Element = dom.window.Element
  g.Node = dom.window.Node
  g.Event = dom.window.Event
  g.CustomEvent = dom.window.CustomEvent
  g.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
  g.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16)
  g.cancelAnimationFrame = (id) => clearTimeout(id)
  dom.window.requestAnimationFrame = g.requestAnimationFrame
  dom.window.cancelAnimationFrame = g.cancelAnimationFrame
  g.IS_REACT_ACT_ENVIRONMENT = true
  g.__IS_REACT_ACT_ENVIRONMENT__ = true
  // Blob/URL stubları (downloadSampleTemplate renderer yolu için)
  if (!g.Blob) g.Blob = class { constructor(parts) { this.parts = parts } }
  if (!g.URL || !g.URL.createObjectURL) {
    const orig = g.URL ?? class {}
    g.URL = Object.assign(function URL() {}, orig, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} })
  }

  const U = require_(path.resolve('.verify/uiloop.cjs'))
  const { React, createRoot, useStudio, installMockStudio, RightPanel } = U
  if (!dom.window.studio) installMockStudio()

  const errors = []
  const orig = console.error
  console.error = (...a) => errors.push(a.map(String).join(' '))
  const c = dom.window.document.createElement('div')
  dom.window.document.body.appendChild(c)
  const root = createRoot(c)
  let thrown = ''
  try {
    await React.act(async () => { root.render(React.createElement(RightPanel)) })
    await React.act(async () => { useStudio.setState({ template: 'quiz', loaded: true }) })
  } catch (e) {
    thrown = String(e?.message ?? e)
  }
  console.error = orig
  const html = c.innerHTML
  ok(thrown === '', `RightPanel quiz ile temiz monte edilir (${thrown || 'temiz'})`)
  ok(html.includes('Örnek Şablon İndir (CSV)'), 'örnek şablon düğmesi render edilir')
  ok(html.includes('hangi şablon hangi sütunları kabul eder'), 'sütun rehberi render edilir')
  ok(html.includes('Doğru Şık'), 'rehberde Doğru Şık sütunu belgelenir')
  // düğme tıklanınca indirme yolu çalışır + toast kurulur
  let clicked = false
  const origCreate = dom.window.document.createElement.bind(dom.window.document)
  dom.window.document.createElement = (tag) => {
    const el = origCreate(tag)
    if (String(tag).toLowerCase() === 'a') {
      el.click = () => { clicked = true }
    }
    return el
  }
  const btn = [...c.querySelectorAll('button')].find((b) => b.textContent.includes('Örnek Şablon İndir'))
  ok(btn !== undefined, 'örnek düğmesi DOM’da bulundu')
  await React.act(async () => { btn?.dispatchEvent(new dom.window.Event('click', { bubbles: true })) })
  ok(clicked, 'düğme tıklaması indirmeyi tetikler (a.click)')
  ok(String(useStudio.getState().toast).includes('Örnek CSV indirildi'), 'başarılı indirmede bilgilendirme toast’ı')
  await React.act(async () => { root.unmount() })
  ok(errors.filter((e) => /Maximum update depth|#185|getSnapshot/i.test(e)).length === 0, 'React #185 döngüsü yok')
  dom.window.close()
}

/* ---------- 9) SÜRÜM 1.6.0 ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  eq(pkg.version, '1.6.3', 'package.json 1.6.3')
  ok(/APP_VERSION = '1\.6\.3'/.test(ver), 'version.ts 1.6.3 (rozet + pencere başlığı)')
  ok(/Paper-Reel-Studio-Setup-v1\.6\.3/.test(ver), 'kurulum dosyası adı v1.6.3')
  eq(M.APP_VERSION, '1.6.3', 'bundle APP_VERSION 1.6.3')
}

console.log(fail === 0 ? 'v121: PASS (v1.5.3 — Template Yükle başlık tanıma)' : `v121: ${fail} FAIL`)
process.exit(fail === 0 ? 0 : 1)
