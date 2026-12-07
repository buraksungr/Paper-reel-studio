/**
 * v1.6.0 doğrulama kapısı — ÜÇ YEREL ŞABLON + KALDIRILAN ALTI ŞABLON:
 *   Kalan yerel şablonlar: Sıradaki Sayı · Harita Tanı · Yanlış Hangisi?
 *   Kaldırılanlar: Bardakta Top · Çengel Bulmaca · Hızlı İşlem ·
 *                  Büyükten Küçüğe · Kelime Tahmini · Mini Sudoku
 *
 * Kalan şablonların ortak sözü: YAPAY ZEKÂ YOK, İNTERNET YOK, ₺0 — ve ekrana
 * gelen her bilginin DOĞRULUĞU KODDA KANITLANIR. Kapı tam olarak bu sözü
 * denetler:
 *
 *   1) KAYIT DEFTERİ: 15 şablon; üçü de `source: 'local'`; önek/kompozisyon
 *      kimlikleri benzersiz; V16_TEMPLATE_TYPES listesi types.ts ile aynı.
 *   2) ÜRETİCİLER: deterministik (aynı tohum → aynı çıktı), sayı kırpma,
 *      tekrar/avoid, zorluk davranışı (dizi uzunluğu, ipucu sayısı), ve her
 *      şablonun SERT doğrulaması:
 *        • dizi: TEK doğru devam (birden fazla kural uyuyorsa RED)
 *        • harita: siluet pakette + ekranda tanınabilir (doluluk ≥ eşik)
 *        • yanlış-hangisi: 3 ifade ≤10 kelime, yıl iddiası ve yasaklı konu RED
 *   3) VERİ PAKETLERİ: 36 yanlış-hangisi kaydı, 178 ülke silueti, atıf dosyaları.
 *   4) ZAMAN ÇİZELGELERİ: 3 builder; giriş/öğe hizası, TEK CTA, tempo sırası,
 *      düşmanca girdi dayanıklılığı; harita = Ülkeyi Bil ipucu damgaları.
 *   5) SESLENDİRME: sq/mp/fo önekleri; haritada ipucu sesi varsayılan KAPALI;
 *      yanlış-hangisi düzeltmesi ASLA okunmaz; cevaplar kısa (sayı/harf).
 *   6) NORMALİZASYON: türetilmiş alanlar dosyadan kabul edilmez, kodda hesaplanır;
 *      çelişen/kuralsız kayıt GEREKÇESİYLE düşer.
 *   7) TEMPLATE YÜKLE: üç şablonun sütunları sezilir, örnek CSV var.
 *   8) KALDIRILAN ŞABLON BEKÇİSİ: 6 kimlik kayıt defterinde YOK, dosyalar silinmiş,
 *      kod tabanında kalıntı yok; eski bir dosya (Şablon sütunu VEYA ayırt edici
 *      sütunlar) içe aktarılmaz ve kullanıcıya NET uyarı gösterilir; eski
 *      localStorage kayıtları göç edilir (çökme yok, geçmiş korunur, uyarı banner'ı).
 *   9) UI KABLOLAMASI: LeftPanel 15 kart, PreviewPanel 15 kompozisyon + 15 zaman
 *      çizelgesi dalı, Root 15 <Composition>, RightPanel 15 editör + yerel üretim
 *      kartı, store 15 yuva/setter, exportAudio 15 dal.
 *  10) LİSANS/ATIF: harita verisi world-atlas (ISC) + Natural Earth (kamu malı)
 *      — atıf dosyası pakette; yanlış-hangisi havuzunun kaynak ve erişim tarihi
 *      kodda kayıtlı.
 *  11) SÜRÜM: 1.6.0 her yerde.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v125.test.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8')
const exists = (rel) => fs.existsSync(path.resolve(rel))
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
const X = await import(pathToFileURL(path.resolve('.verify/media.cjs')).href)

/* v1.6.0: üç yerel şablon kaldı; altı şablon kaldırıldı */
const IDS = ['sequence', 'map', 'falseone']
const REMOVED = ['shell', 'arrowword', 'math', 'rank', 'wordle', 'sudoku']
const ALL_IDS = [
  'quiz', 'crossword', 'duel', 'order', 'clue', 'passaparola',
  'proverb', 'myth', 'odd', 'anagram', 'match', 'flag', ...IDS
]
const PREFIX = { sequence: 'sq', map: 'mp', falseone: 'fo' }
const COMPOSITION = { sequence: 'SequenceReel', map: 'MapReel', falseone: 'FalseOneReel' }
const VIDEO = { sequence: 'SequenceVideo', map: 'MapVideo', falseone: 'FalseOneVideo' }
const TL = {
  sequence: M.buildSequenceTimeline, map: M.buildMapTimeline, falseone: M.buildFalseOneTimeline
}
const SAMPLE = { sequence: M.SAMPLE_SEQUENCE, map: M.SAMPLE_MAP, falseone: M.SAMPLE_FALSE_ONE }
const GEN = {
  sequence: M.generateSequenceItems, map: M.generateMapItems, falseone: M.generateFalseOneItems
}
const RENDER = M.sanitizeRender({ fps: 30 })
const DIFFS = ['easy', 'medium', 'hard', 'ultra']

/* ---------- 1) KAYIT DEFTERİ ---------- */
{
  eq(Object.keys(M.TEMPLATE_META).length, 15, 'TEMPLATE_META 15 şablon tanımlar (v1.6.0: 6 şablon kaldırıldı)')
  eq(M.V16_TEMPLATE_IDS.join(','), IDS.join(','), 'V16_TEMPLATE_IDS kalan üç yerel şablonu listeler')
  const types = read('src/shared/types.ts')
  for (const id of IDS) {
    ok(types.includes(`'${id}'`), `types.ts TEMPLATE_IDS içinde ${id}`)
    ok(Boolean(M.TEMPLATE_META[id]), `TEMPLATE_META[${id}] var`)
    eq(M.TEMPLATE_META[id].source, 'local', `${id} TAMAMEN YERELDİR (AI/internet yok)`)
    ok(M.isLocalTemplate(id), `isLocalTemplate(${id})`)
    eq(M.TEMPLATE_META[id].audioPrefix, PREFIX[id], `${id} ses öneki`)
    eq(M.TEMPLATE_META[id].compositionId, COMPOSITION[id], `${id} kompozisyon kimliği`)
    eq(M.TEMPLATE_META[id].itemsKey, 'items', `${id} öğe listesi anahtarı`)
    ok(M.TEMPLATE_META[id].minCount >= 1 && M.TEMPLATE_META[id].maxCount <= 12, `${id} öğe sayısı sınırları makul`)
    ok(M.defaultCountFor(id) >= M.TEMPLATE_META[id].minCount && M.defaultCountFor(id) <= M.TEMPLATE_META[id].maxCount, `${id} varsayılan sayısı sınırlar içinde`)
    ok(Boolean(M.TEMPLATE_META[id].titleTr) && Boolean(M.TEMPLATE_META[id].nameEn), `${id} TR başlığı + EN adı var`)
    ok(Boolean(M.TEMPLATE_META[id].countLabelTr) && Boolean(M.TEMPLATE_META[id].countLabelEn), `${id} sayaç etiketleri var`)
  }
  // önekler ve kompozisyon kimlikleri 15 şablonda BENZERSİZ
  const prefixes = ALL_IDS.map((id) => M.TEMPLATE_META[id].audioPrefix)
  eq(new Set(prefixes).size, prefixes.length, '15 şablonun ses öneki benzersiz')
  const comps = ALL_IDS.map((id) => M.TEMPLATE_META[id].compositionId)
  eq(new Set(comps).size, comps.length, '15 şablonun kompozisyon kimliği benzersiz')
  const stems = ALL_IDS.map((id) => M.TEMPLATE_META[id].fileStem)
  eq(new Set(stems).size, stems.length, '15 şablonun dosya adı gövdesi benzersiz')
  eq(ALL_IDS.length, 15, 'kayıt defteri 15 kimlik taşır')
  eq(M.NEW_TEMPLATE_IDS.length, 9, 'NEW_TEMPLATE_IDS 9 (v1.5.0 + kalan v1.6.0 yerel şablonlar)')
  // types.ts'deki TEMPLATE_IDS dizisi kayıt defteriyle birebir aynı
  const typesList = (types.match(/export const TEMPLATE_IDS: TemplateId\[\] = \[([\s\S]*?)\]/) ?? [, ''])[1]
    .split(',').map((s) => s.trim().replace(/^'|'$/g, '')).filter(Boolean)
  eq(typesList.join(','), ALL_IDS.join(','), 'types.ts TEMPLATE_IDS = kayıt defteri (aynı sıra)')
  for (const id of REMOVED) ok(!typesList.includes(id), `types.ts TEMPLATE_IDS içinde ${id} YOK`)
}

/* ---------- 2) ÜRETİCİLER — determinizm, sınırlar, zorluk, tekrar ---------- */
{
  for (const id of IDS) {
    // deterministik: aynı tohum + aynı girdi → birebir aynı çıktı
    for (const d of DIFFS) {
      const a = GEN[id](5, d, [], 4242)
      const b = GEN[id](5, d, [], 4242)
      eq(JSON.stringify(a), JSON.stringify(b), `${id}/${d}: üretici deterministik`)
      ok(a.length > 0, `${id}/${d}: üretici öğe döndürdü (${a.length})`)
      ok(a.every((it) => typeof it.id === 'string' && it.id.length > 0), `${id}/${d}: her öğenin id'si var`)
      eq(new Set(a.map((it) => it.id)).size, a.length, `${id}/${d}: id'ler benzersiz`)
    }
    // farklı tohum → farklı içerik (şablon hep aynı videoyu üretmez)
    const s1 = GEN[id](5, 'medium', [], 11)
    const s2 = GEN[id](5, 'medium', [], 97)
    ok(JSON.stringify(s1) !== JSON.stringify(s2), `${id}: farklı tohum farklı öğeler üretir`)
    // sayı kırpma: 0 ve negatif → boş; tavan üstü → en fazla 12
    if (id === 'map') {
      // Harita Tanı, Ülkeyi Bil ile aynı kuralı paylaşır: en az bir ülke üretilir
      eq(GEN[id](0, 'medium', [], 5).length, 1, 'map: 0 istek → 1 ülke (Ülkeyi Bil ile aynı)')
      eq(GEN[id](-4, 'medium', [], 5).length, 1, 'map: negatif istek → 1 ülke')
    } else {
      eq(GEN[id](0, 'medium', [], 5).length, 0, `${id}: 0 istek → 0 öğe`)
      eq(GEN[id](-4, 'medium', [], 5).length, 0, `${id}: negatif istek → 0 öğe`)
    }
    ok(GEN[id](99, 'medium', [], 5).length <= 12, `${id}: istek tavana kırpılır (≤12)`)
    // aynı videoda tekrar YOK
    const many = GEN[id](8, 'medium', [], 777)
    const sig = (it) => JSON.stringify(Object.keys(it).sort().reduce((acc, k) => ({ ...acc, [k]: k === 'id' ? undefined : it[k] }), {}))
    eq(new Set(many.map(sig)).size, many.length, `${id}: aynı videoda tekrar eden öğe yok`)
  }

  // --- Sıradaki Sayı: zorluk uzunluğu + TEK doğru devam ---
  for (const d of DIFFS) {
    const items = M.generateSequenceItems(6, d, [], 31)
    const lengths = items.map((it) => it.numbers.length)
    ok(lengths.every((n) => n >= M.SEQUENCE_MIN_NUMBERS && n <= M.SEQUENCE_MAX_NUMBERS), `sequence/${d}: dizi uzunluğu ${M.SEQUENCE_MIN_NUMBERS}-${M.SEQUENCE_MAX_NUMBERS}`)
    for (const it of items) {
      const verdict = M.verifySequence(it.numbers)
      ok(verdict.ok, `sequence/${d}: üretilen dizi doğrulamadan geçer`)
      eq(verdict.answer, it.answer, `sequence/${d}: cevap KODDA hesaplanan değer`)
      ok(Number.isInteger(it.answer) && Math.abs(it.answer) <= M.SEQUENCE_VALUE_LIMIT, `sequence/${d}: cevap tamsayı ve sınır içinde`)
      ok(it.numbers.every((n) => Number.isInteger(n) && Math.abs(n) <= M.SEQUENCE_VALUE_LIMIT), `sequence/${d}: tüm terimler sınır içinde`)
      ok(typeof it.spoken === 'string' && it.spoken.length > 0, `sequence/${d}: seslendirme okunuşu dolu`)
      ok(typeof it.rule === 'string' && it.rule.length > 0, `sequence/${d}: kural açıklaması dolu (editör için)`)
    }
  }
  eq(M.generateSequenceItems(6, 'easy', [], 31).every((it) => it.numbers.length === 4), true, 'sequence/kolay: 4 sayı')
  ok(M.generateSequenceItems(6, 'ultra', [], 31).some((it) => it.numbers.length >= 5), 'sequence/ultra: daha uzun dizi')
  // belirsiz dizi REDDEDİLİR (kareler dizisi hem kare hem ikinci fark kuralına uyar)
  ok(!M.verifySequence([1, 4, 9, 16]).ok, 'sequence: belirsiz dizi (1,4,9,16) reddedilir')
  ok(/Belirsiz/.test(M.verifySequence([1, 4, 9, 16]).reason), 'sequence: red gerekçesi "belirsiz" diyor')
  ok(M.verifySequence([2, 4, 6, 8]).ok && M.verifySequence([2, 4, 6, 8]).answer === 10, 'sequence: 2,4,6,8 → 10')
  eq(M.verifySequence([1, 2]).ok, false, 'sequence: 2 sayı yetersiz')
  eq(M.verifySequence([]).ok, false, 'sequence: boş dizi reddedilir')
  eq(M.verifySequence([1, 2, 'x', 4]).ok, false, 'sequence: sayı olmayan terim reddedilir')
  // avoid: aynı dizi ikinci kez üretilmez
  const first = M.generateSequenceItems(4, 'medium', [], 3)
  const second = M.generateSequenceItems(4, 'medium', first.map((it) => it.numbers.join(',')), 3)
  const overlap = second.filter((it) => first.some((f) => f.numbers.join(',') === it.numbers.join(',')))
  eq(overlap.length, 0, 'sequence: avoid listesi tekrar üretimi engeller')

  // --- Harita Tanı: siluet pakette + tanınabilir + tekrar yok ---
  for (const d of DIFFS) {
    const items = M.generateMapItems(6, d, [], 19)
    eq(new Set(items.map((it) => it.code)).size, items.length, `map/${d}: aynı videoda ülke tekrar etmez`)
    for (const it of items) {
      ok(M.hasMapShape(it.code), `map/${d}: ${it.code} silueti pakette`)
      ok(M.isMapPlayable(it.code), `map/${d}: ${it.code} ekranda oynatılabilir`)
      ok(M.mapShapeCoverage(it.code) >= M.MAP_MIN_COVERAGE, `map/${d}: ${it.code} doluluk oranı yeterli`)
      ok(typeof it.country === 'string' && it.country.length > 0, `map/${d}: ${it.code} TR adı var`)
      ok(typeof it.countryEn === 'string' && it.countryEn.length > 0, `map/${d}: ${it.code} EN adı var`)
      const svg = M.mapShapeSvgPath(it.code, 600, 460)
      ok(typeof svg === 'string' && svg.startsWith('M') && svg.length > 40, `map/${d}: ${it.code} SVG yolu üretildi`)
    }
  }
  // avoid: kullanılmış ülke yeniden gelmez
  const m1 = M.generateMapItems(6, 'medium', [], 5)
  const m2 = M.generateMapItems(6, 'medium', m1.map((it) => it.code), 5)
  eq(m2.filter((it) => m1.some((p) => p.code === it.code)).length, 0, 'map: avoid listesi tekrar ülkeyi engeller')
  eq(M.mapItemFromRow('zz').item, null, 'map: bilinmeyen kod reddedilir')
  ok(M.mapItemFromRow('zz').reason.length > 0, 'map: red gerekçesi kullanıcıya gösterilir')
  ok(M.mapItemFromRow('Türkiye').item?.code === 'tr', 'map: ülke adından da çözülür')
  eq(M.mapItemFromRow('').item, null, 'map: boş satır reddedilir')

  // --- Yanlış Hangisi?: güvenlik kuralları + konum rotasyonu ---
  for (const d of DIFFS) {
    const items = M.generateFalseOneItems(6, d, [], 29)
    for (const it of items) {
      eq(it.statements.length, M.FALSE_ONE_STATEMENT_COUNT, `falseone/${d}: tam 3 ifade`)
      ok(it.falseIndex >= 0 && it.falseIndex <= 2, `falseone/${d}: yanlış indeksi geçerli`)
      ok(it.statements.every((s) => s.trim().split(/\s+/).length <= M.FALSE_ONE_MAX_WORDS), `falseone/${d}: ifadeler ≤${M.FALSE_ONE_MAX_WORDS} kelime`)
      eq(new Set(it.statements.map((s) => s.toLocaleLowerCase('tr-TR'))).size, 3, `falseone/${d}: ifadeler birbirinden farklı`)
      ok(typeof it.correction === 'string' && it.correction.trim().length > 0, `falseone/${d}: düzeltme cümlesi dolu`)
      ok(Array.from(it.correction).length <= M.FALSE_ONE_CORRECTION_MAX, `falseone/${d}: düzeltme ≤${M.FALSE_ONE_CORRECTION_MAX} karakter`)
      ok(M.verifyFalseOneItem(it.statements, it.falseIndex, it.correction, { id: it.id }).ok, `falseone/${d}: kayıt doğrulamadan geçer`)
    }
  }
  // yanlışın konumu SABİT DEĞİL (her soruda aynı harfte durmaz)
  const rotated = M.generateFalseOneItems(12, 'medium', [], 8).map((it) => it.falseIndex)
  ok(new Set(rotated).size >= 2, 'falseone: yanlışın konumu karıştırılıyor')
  // yasaklı konu + yıl iddiası RED
  ok(M.falseOneStatementIssue('Bu olay 1923 yılında gerçekleşti') !== '', 'falseone: yıl iddiası reddedilir')
  ok(M.falseOneStatementIssue('Şu ilaç hastalığı tedavi eder') !== '', 'falseone: sağlık/ilaç iddiası reddedilir')
  ok(M.falseOneStatementIssue('a b c d e f g h i j k') !== '', 'falseone: 10 kelimeden uzun ifade reddedilir')
  ok(M.falseOneStatementIssue('') !== '', 'falseone: boş ifade reddedilir')
  eq(M.falseOneStatementIssue('Bal oda sıcaklığında bozulmaz.'), '', 'falseone: güvenli ifade kabul edilir')
  // KELİME SINIRI: masum kelimeler yasaklı konuya takılmaz (Merkür ≠ kür, partikül ≠ parti)
  eq(M.falseOneCorrectionIssue('Güneş’e en yakın gezegen Merkür’dür.'), '', 'falseone: "Merkür" sağlık "kür"ü sayılmaz')
  eq(M.falseOneCorrectionIssue('Küre yüzeyi düzleme bozulmadan aktarılamaz.'), '', 'falseone: "Küre" yasaklı değil')
  eq(M.falseOneStatementIssue('Atomun en küçük partikülü kuarktır.'), '', 'falseone: "partikül" siyasi "parti" sayılmaz')
  // ölçü ifadeleri yıl sanılmaz; gerçek yıl iddiası hâlâ reddedilir
  eq(M.falseOneStatementIssue('Bir kilometre 1000 metredir.'), '', 'falseone: 1000 metre yıl iddiası sayılmaz')
  ok(M.falseOneStatementIssue('Bu yapı 1500 yılında yapıldı.') !== '', 'falseone: 1400-2099 arası yıl iddiası reddedilir')
  // yasaklı konu hâlâ yakalanıyor
  ok(M.falseOneStatementIssue('Bu ilaç hastalığı tedavi eder.') !== '', 'falseone: sağlık/tedavi iddiası reddedilir')
  ok(M.falseOneStatementIssue('Seçim sonuçları açıklandı.') !== '', 'falseone: siyaset reddedilir')
  ok(M.falseOneStatementIssue('Sigara sağlığa yararlıdır.') !== '', 'falseone: sigara reddedilir')
  ok(!M.verifyFalseOneItem(['Bal bozulmaz', 'Muz meyvedir', 'Havuç meyvedir'], 5, 'Havuç sebzedir').ok, 'falseone: geçersiz yanlış indeksi reddedilir')
  ok(!M.verifyFalseOneItem(['Bal bozulmaz', 'Muz meyvedir'], 0, 'x').ok, 'falseone: 2 ifade reddedilir')
  ok(!M.verifyFalseOneItem(['Bal bozulmaz', 'Bal bozulmaz', 'Muz meyvedir'], 0, 'x').ok, 'falseone: aynı ifade iki kez reddedilir')
  ok(M.falseOneItemFromRow(['Bal bozulmaz', 'Muz meyvedir', 'Havuç meyvedir'], 'C', 'Havuç sebzedir', 0).item?.falseIndex === 2, 'falseone: "C" harfi 2 indeksine çözülür')
  ok(M.falseOneItemFromRow(['Bal bozulmaz', 'Muz meyvedir', 'Havuç meyvedir'], '2', 'Havuç sebzedir', 0).item?.falseIndex === 1, 'falseone: "2" 1 indeksine çözülür')
  eq(M.falseOneItemFromRow(['Bal bozulmaz', 'Muz meyvedir', 'Havuç meyvedir'], 'D', 'x', 0).item, null, 'falseone: geçersiz harf reddedilir')
}

/* ---------- 3) VERİ PAKETLERİ (çevrimdışı, atıflı) ---------- */
{
  // yanlış-hangisi havuzu: her kayıt doğrulanabilir + yasaklı konu yok
  ok(M.FALSE_ONE_SEEDS.length >= 36, `falseone: havuzda en az 36 kayıt (${M.FALSE_ONE_SEEDS.length})`)
  let badFo = 0
  for (const seed of M.FALSE_ONE_SEEDS) {
    for (const rot of [0, 1, 2]) {
      const item = M.falseOneItemFromSeed(seed, 0, rot)
      if (!item || !M.verifyFalseOneItem(item.statements, item.falseIndex, item.correction).ok) badFo++
    }
  }
  eq(badFo, 0, 'falseone: havuzdaki HER kayıt üç rotasyonda da doğrulamadan geçer')
  eq(new Set(M.FALSE_ONE_SEEDS.map((s) => M.falseOneSeedSignature(s))).size, M.FALSE_ONE_SEEDS.length, 'falseone: havuzda tekrar eden kayıt yok')
  eq(new Set(M.FALSE_ONE_SEEDS.map((s) => s[0])).size >= 15, true, 'falseone: havuz en az 15 kategori kapsıyor')

  // harita siluetleri: 178 ülke, hepsi oynatılabilir, kaynak/atıf kayıtlı
  const codes = M.mapShapeCodes()
  eq(codes.length, 178, 'map: pakette 178 ülke silueti var')
  eq(new Set(codes).size, codes.length, 'map: siluet anahtarları benzersiz')
  eq(M.mapPlayableCodes(M.MAP_MIN_COVERAGE).length, codes.length, 'map: her siluet ekranda oynatılabilir')
  ok(codes.every((c) => /^[a-z]{2}$/.test(c)), 'map: anahtarlar ISO alpha-2')
  ok(/world-atlas/.test(M.MAP_SOURCE_VERSION) && /Natural Earth/.test(M.MAP_SOURCE_VERSION), 'map: kaynak sürümü kayıtlı (world-atlas + Natural Earth)')
  ok(/^\d{4}-\d{2}-\d{2}$/.test(M.MAP_SOURCE_RETRIEVED), 'map: veri erişim tarihi kayıtlı')
  eq(M.MAP_BOX, M.MAP_SILHOUETTE_BOX, 'map: siluet kutusu veri kutusuyla aynı (0..1000)')
  // ülke kataloğu ile siluetler eşleşiyor (bayrak + olgu + siluet aynı ülke kümesi)
  const catalog = M.COUNTRIES.map((c) => c.code)
  const missingShape = catalog.filter((c) => !M.hasMapShape(c))
  ok(missingShape.length <= 8, `map: katalogdaki ülkelerin silueti var (eksik: ${missingShape.length})`)
  // atıf dosyaları pakette
  ok(exists('assets/data/MAP-SILHOUETTES-LICENSE.txt'), 'map: atıf dosyası assets/data içinde')
  const lic = read('assets/data/MAP-SILHOUETTES-LICENSE.txt')
  ok(/world-atlas/i.test(lic) && /Natural Earth/i.test(lic), 'map: atıf dosyası world-atlas + Natural Earth içeriyor')
  ok(/ISC/i.test(lic) && /public domain|kamu malı/i.test(lic), 'map: atıf dosyası ISC + kamu malı lisanslarını belirtiyor')
  ok(exists('data/map-silhouettes/countries-50m.json'), 'map: kaynak veri depoda (üreteç internetsiz yeniden çalışır)')
  ok(exists('data/map-silhouettes/LICENSE-world-atlas.txt'), 'map: world-atlas ISC lisans metni depoda')
  ok(exists('data/map-silhouettes/README.md'), 'map: kaynak verinin README künyesi var (country-facts ile aynı düzen)')
  const dataReadme = read('data/map-silhouettes/README.md')
  ok(/world-atlas@2\.0\.2/.test(dataReadme) && /Natural Earth/.test(dataReadme), 'map: README kaynak + sürüm adını veriyor')
  ok(/ISC/.test(dataReadme) && /kamu malı/i.test(dataReadme), 'map: README iki lisansı da belirtiyor')
  ok(/ELLE DÜZENLENMEZ/.test(dataReadme), 'map: README üretilmiş dosyanın elle düzenlenmeyeceğini söylüyor')
  ok(/npm run verify/.test(dataReadme) && /v125/.test(dataReadme), 'map: README doğrulama kapısına işaret ediyor')
  ok(exists('scripts/map-silhouettes/build.mjs'), 'map: siluet üretici betiği deposunda')
  ok(exists('src/shared/mapShapesData.ts'), 'map: üretilmiş siluet verisi pakette')
  ok(read('src/shared/mapShapesData.ts').includes('ELLE DÜZENLENMEZ') || /GENERATED|ÜRETİLMİŞ|DO NOT EDIT/i.test(read('src/shared/mapShapesData.ts')), 'map: üretilmiş dosya uyarı başlığı taşıyor')

  // kaldırılan şablonların veri paketleri DEPODAN SİLİNDİ (ölü kod/veri taşınmaz)
  for (const f of [
    'src/shared/shell.ts', 'src/shared/arrowword.ts', 'src/shared/mathGen.ts',
    'src/shared/rank.ts', 'src/shared/rankData.ts', 'src/shared/wordle.ts',
    'src/shared/wordleWords.ts', 'src/shared/sudoku.ts'
  ]) {
    ok(!exists(f), `${f} silindi (kaldırılan şablonun veri paketi)`)
  }
  // sayı okunuşu + deterministik rastgelelik ortak modüllere taşındı (kayıp yok)
  ok(exists('src/shared/numberWords.ts') && exists('src/shared/random.ts'), 'numberWords + random ortak modülleri duruyor')
  eq(M.numberToTurkish(2024), 'iki bin yirmi dört', 'numberToTurkish(2024) çalışıyor (Hızlı İşlem’den taşındı)')
  eq(typeof M.mulberry32(7)(), 'number', 'mulberry32 deterministik üreteç çalışıyor')
  eq(M.mulberry32(7)(), M.mulberry32(7)(), 'mulberry32 aynı tohumla aynı ilk değeri verir')
}

/* ---------- 4) ZAMAN ÇİZELGELERİ ---------- */
{
  for (const id of IDS) {
    const tl = TL[id](SAMPLE[id], { render: RENDER })
    ok(tl.totalFrames > 0, `${id}: örnek zaman çizelgesi pozitif (${tl.totalFrames})`)
    eq(tl.fps, RENDER.fps, `${id}: fps korunur`)
    eq(tl.items.length, SAMPLE[id].items.length, `${id}: her öğe zaman çizelgesinde`)
    eq(tl.items[0].start, tl.introFrames, `${id}: ilk öğe girişin bitiminde başlar`)
    const ctas = tl.items.filter((it) => it.ctaStart !== undefined)
    ok(ctas.length <= 1, `${id}: CTA en fazla bir öğede`)
    if (ctas.length === 1) ok(ctas[0] === tl.items[0], `${id}: CTA yalnızca ilk öğede`)
    ok(tl.items.every((it) => it.start < it.countdownStart), `${id}: soru fazı var`)
    ok(tl.items.every((it) => it.countdownStart < it.revealStart), `${id}: geri sayım açılıştan önce`)
    ok(tl.items.every((it) => it.revealStart < it.end), `${id}: açılış fazı var`)
    ok(tl.items.every((it, i) => i === 0 || it.start >= tl.items[i - 1].end - 1), `${id}: öğeler örtüşmüyor`)
    ok(tl.totalFrames >= tl.items[tl.items.length - 1].end, `${id}: toplam süre son öğeyi kapsar`)
    ok(tl.outroFrames > 0 && tl.outroEnd >= tl.outroStart, `${id}: kapanış penceresi var`)
    // deterministik
    eq(JSON.stringify(TL[id](SAMPLE[id], { render: RENDER })), JSON.stringify(tl), `${id}: builder deterministik`)
    // tempo sıralaması: hızlı < dengeli < yavaş
    const fast = TL[id](SAMPLE[id], { render: M.sanitizeRender({ ...RENDER, tempo: 'fast' }) })
    const slow = TL[id](SAMPLE[id], { render: M.sanitizeRender({ ...RENDER, tempo: 'slow' }) })
    ok(fast.totalFrames < tl.totalFrames && tl.totalFrames < slow.totalFrames, `${id}: tempo sıralaması (hızlı ${fast.totalFrames} < dengeli ${tl.totalFrames} < yavaş ${slow.totalFrames})`)
    // düşmanca girdi çökmez
    for (const bad of [null, undefined, {}, { items: [] }, { items: [null, {}, { id: 'x' }] }, { items: 'x' }, { items: [{}] }]) {
      let crashed = false
      try {
        const t = TL[id](bad, { render: RENDER })
        ok(Number.isFinite(t.totalFrames) && t.totalFrames >= 0, `${id}: düşmanca girdi sonlu kare üretir`)
      } catch {
        crashed = true
      }
      ok(!crashed, `${id}: düşmanca girdi (${JSON.stringify(bad)?.slice(0, 40)}) çökmez`)
    }
    // export servisi aynı çizelgeyi kullanır (önizleme = MP4)
    eq(X.timelineFor(id, SAMPLE[id], RENDER).totalFrames, tl.totalFrames, `${id}: exportAudio.timelineFor aynı süreyi üretir`)
    eq(X.AUDIO_PREFIX[id], PREFIX[id], `${id}: export ses öneki`)
  }

  // Harita Tanı = Ülkeyi Bil ipucu damga matematiği
  const mapTl = M.buildMapTimeline(M.SAMPLE_MAP, { render: RENDER })
  const flagTl = M.buildFlagTimeline(M.SAMPLE_FLAG, { render: RENDER })
  eq(mapTl.items.length, M.SAMPLE_MAP.items.length, 'map: her ülke zaman çizelgesinde')
  eq(flagTl.items.length, M.SAMPLE_FLAG.items.length, 'flag: karşılaştırma — öğe sayısı içerikten gelir')
  for (const it of mapTl.items) {
    ok(it.countdownStart - it.start >= Math.round(M.COUNTRY_CLUE_MIN_SECONDS * RENDER.fps), 'map: ipucu penceresi asgari sürenin altında değil')
  }
  // ipucu sayısı arttıkça soru fazı uzar (damgalar sığmalı)
  const few = M.buildMapTimeline(M.SAMPLE_MAP, { render: M.sanitizeRender({ ...RENDER, countryClues: 3 }) })
  const many = M.buildMapTimeline(M.SAMPLE_MAP, { render: M.sanitizeRender({ ...RENDER, countryClues: 6 }) })
  ok(many.totalFrames >= few.totalFrames, 'map: daha çok ipucu → daha uzun (veya eşit) video')

  // Sıradaki Sayı / Yanlış Hangisi?: açılış zemini
  const sqTl = M.buildSequenceTimeline(M.SAMPLE_SEQUENCE, { render: RENDER })
  ok(sqTl.items.every((it) => it.end - it.revealStart >= Math.round(2 * RENDER.fps)), 'sequence: açılış fazı ≥2 sn (sayı okunabilsin)')
  const foTl = M.buildFalseOneTimeline(M.SAMPLE_FALSE_ONE, { render: RENDER })
  ok(foTl.items.every((it) => it.end - it.revealStart >= Math.round(2.5 * RENDER.fps)), 'falseone: açılış fazı düzeltme cümlesini okutacak kadar uzun')

  // kavram şeridi üç yerel şablonda da çalışır (v1.5.5 ortak altyapısı)
  for (const id of IDS) {
    const plain = TL[id](SAMPLE[id], { render: RENDER })
    const withClip = TL[id]({ ...SAMPLE[id], audio: { concept: { kind: 'concept', file: 'a/c.wav', durationSeconds: 3 } } }, { render: RENDER })
    ok(withClip.introFrames > plain.introFrames, `${id}: kavram klibi girişi uzatır`)
    eq(withClip.items[0].start, withClip.introFrames, `${id}: kavram şeridiyle ilk öğe hizası korunur`)
    const off = TL[id]({ ...SAMPLE[id], audio: { concept: { kind: 'concept', file: 'a/c.wav', durationSeconds: 3 } } }, { render: M.sanitizeRender({ ...RENDER, conceptLine: false }) })
    eq(off.introFrames, plain.introFrames, `${id}: şerit kapalıyken giriş uzamaz`)
  }

  // parçalı çıktı (v1.4.0 genel bölme) üç şablonda da çalışır
  for (const id of IDS) {
    ok(M.canSplitContent(id, SAMPLE[id], 2), `${id}: 2 parçaya bölünebilir`)
    const p1 = M.splitContent(id, SAMPLE[id], 1, 2, 'tr')
    const p2 = M.splitContent(id, SAMPLE[id], 2, 2, 'tr')
    ok(p1 && p2, `${id}: her iki parça üretildi`)
    eq(p1.content.items.length + p2.content.items.length, SAMPLE[id].items.length, `${id}: parçalar öğeleri paylaştırır`)
    ok(p1.content.partNext === true && p2.content.partNext !== true, `${id}: ara parça köprü, son parça tam kapanış`)
    eq(M.fileStemFor(id, 1, 2).includes(M.TEMPLATE_META[id].fileStem), true, `${id}: parça dosya adı şablon gövdesini taşır`)
  }
}

/* ---------- 5) SESLENDİRME ---------- */
{
  const slots = {
    quiz: M.SAMPLE_QUIZ, crossword: M.SAMPLE_CROSSWORD, duel: M.SAMPLE_DUEL, order: M.SAMPLE_ORDER,
    clue: M.SAMPLE_CLUE, passaparola: M.SAMPLE_PASSAPAROLA,
    proverb: M.SAMPLE_PROVERB, myth: M.SAMPLE_MYTH, odd: M.SAMPLE_ODD,
    anagram: M.SAMPLE_ANAGRAM, match: M.SAMPLE_MATCH, flag: M.SAMPLE_FLAG,
    sequence: M.SAMPLE_SEQUENCE, map: M.SAMPLE_MAP, falseone: M.SAMPLE_FALSE_ONE
  }
  eq(Object.keys(slots).length, 15, 'seslendirme: 15 şablonun içerik yuvası var')
  const mk = (template, settings) => ({
    template,
    settings: { language: 'tr', voice: { enabled: true, sfxOnly: false }, render: RENDER, ...settings },
    ...slots,
    scriptByTemplate: {}
  })
  for (const id of IDS) {
    const items = V.voiceItemsFor(mk(id))
    const p = PREFIX[id]
    ok(items.length > 0, `${id}: seslendirme satırları üretildi`)
    eq(items.filter((i) => i.key === 'concept').length, 1, `${id}: kavram satırı tam bir kez`)
    eq(items[0].key, 'concept', `${id}: kavram satırı ilk sırada`)
    eq(items.filter((i) => i.kind === 'cta').length, 1, `${id}: CTA tam bir kez`)
    eq(items.filter((i) => i.kind === 'cta')[0].key, `${p}1-cta`, `${id}: CTA ilk öğede ve doğru önekte`)
    eq(items[items.length - 1].kind, 'outro', `${id}: kapanış son satır`)
    ok(items.every((i) => i.text.trim().length > 0), `${id}: boş metinli satır yok`)
    ok(items.filter((i) => i.kind !== 'concept' && i.kind !== 'outro' && i.kind !== 'cta').every((i) => i.key.startsWith(p)), `${id}: öğe satırları ${p} önekini taşır`)
    // TTS saflığı: satırlar sistem etiketi/rol adı taşımaz
    ok(items.every((i) => !/\[|sistem|system:|host:/i.test(i.text)), `${id}: seslendirme metni saf konuşma`)
    // Sadece SFX modunda HİÇ satır üretilmez (0 kota)
    eq(V.voiceItemsFor(mk(id, { voice: { enabled: false, sfxOnly: true } })).length, 0, `${id}: Sadece SFX modunda TTS satırı yok`)
    // EN modda da çalışır
    ok(V.voiceItemsFor(mk(id, { language: 'en' })).length > 0, `${id}: EN seslendirme satırları üretildi`)
    // boş içerik → satır yok (kapanış/kavram da üretilmez)
    eq(V.voiceItemsFor({ ...mk(id), [id]: { title: 'X', items: [] } }).length, 0, `${id}: boş içerikte seslendirme yok`)
  }

  // Sıradaki Sayı: soru diziyi okunuşla söyler, cevap YALNIZCA sayıdır
  const sq = V.voiceItemsFor(mk('sequence'))
  const sqAnswer = sq.find((i) => i.key === 'sq1-answer')
  ok(sqAnswer && /^[^.]+\.$/.test(sqAnswer.text), `sequence: cevap kısa ve tek parça (${sqAnswer?.text})`)
  ok(!/^(Cevap|Doğru cevap|Soru)/i.test(sqAnswer.text), 'sequence: cevapta "Cevap:" dolgusu yok')
  ok(sq.find((i) => i.key === 'sq1-question').text.length > sqAnswer.text.length, 'sequence: soru (dizi okunuşu) cevaptan uzun')

  // Harita Tanı: ipucu sesi varsayılan KAPALI (Ülkeyi Bil ile aynı ayar)
  const mpOff = V.voiceItemsFor(mk('map'))
  eq(mpOff.filter((i) => i.key === 'mp1-question').length, 0, 'map: ipucu seslendirmesi kapalıyken soru klibi yok')
  ok(mpOff.some((i) => i.key === 'mp1-answer'), 'map: ülke adı cevap olarak okunur')
  // v1.6.4: map no longer uses the old clue-family CTA; all templates share this copy.
  eq(mpOff.find((i) => i.kind === 'cta').text, V.defaultCtaText('tr'), 'map: shared CTA copy used (clue flow)')
  const mpOn = V.voiceItemsFor(mk('map', { voice: { enabled: true, sfxOnly: false, flagClueVoice: true } }))
  ok(mpOn.some((i) => i.key === 'mp1-question'), 'map: "ipuçlarını da seslendir" açıkken soru klibi var')
  // ipucu metni ülke adını SIZDIRMAZ
  const clueText = mpOn.find((i) => i.key === 'mp1-question').text
  ok(!M.clueLeaks(clueText, M.SAMPLE_MAP.items[0].country), 'map: seslendirilen ipuçları ülke adını sızdırmaz')
  // kapanış cümlesi Ülkeyi Bil ile aynı aileden
  eq(mpOff[mpOff.length - 1].text, V.voiceItemsFor(mk('flag'))[V.voiceItemsFor(mk('flag')).length - 1].text, 'map: kapanış cümlesi Ülkeyi Bil ile aynı')

  // Yanlış Hangisi?: üç ifade okunur, cevap YALNIZCA harf; düzeltme okunmaz
  const fo = V.voiceItemsFor(mk('falseone'))
  const foQ = fo.find((i) => i.key === 'fo1-question').text
  ok(M.SAMPLE_FALSE_ONE.items[0].statements.every((s) => foQ.includes(s.replace(/\.$/, ''))), 'falseone: üç ifade de soruda okunur')
  const foA = fo.find((i) => i.key === 'fo1-answer').text
  ok(/^[ABC]\.$/.test(foA), `falseone: cevap yalnızca harf (${foA})`)
  const correction = M.SAMPLE_FALSE_ONE.items[0].correction
  ok(!fo.some((i) => i.text.includes(correction)), 'falseone: düzeltme cümlesi SESLENDİRİLMEZ (yalnızca ekran)')

  // sunucu scripti düzenlemesi üç şablonda da çalışır
  for (const id of IDS) {
    const key = `${PREFIX[id]}1-answer`
    const edited = V.voiceItemsFor({ ...mk(id), scriptByTemplate: { [id]: { [key]: 'Elle yazılmış cevap.' } } })
    eq(edited.find((i) => i.key === key)?.text, 'Elle yazılmış cevap.', `${id}: kullanıcı scripti otomatik metnin yerine geçer`)
  }

  // parçalı modda köprü konuşmaları (v1.4.1) üç şablonda da üretilir
  for (const id of IDS) {
    const parts = V.voiceItemsFor({ ...mk(id), partCount: 2 })
    ok(parts.some((i) => i.key === 'outro-part2'), `${id}: 2 parçada köprü kapanışı üretilir`)
  }

  // eksik klip listesi + anahtar türleri (store yardımcıları)
  for (const id of IDS) {
    const keys = V.voiceItemsFor(mk(id)).map((i) => i.key)
    eq(new Set(keys).size, keys.length, `${id}: ses anahtarları benzersiz`)
  }
}

/* ---------- 6) NORMALİZASYON + DOĞRULAMA KATMANI ---------- */
{
  for (const id of IDS) {
    // düşmanca girdi çökmez, her zaman geçerli şema döner
    for (const bad of [null, undefined, {}, { items: [] }, { items: [null, {}, { id: 'x' }] }, { items: 'x' }, [], 42, 'metin']) {
      let crashed = false
      try {
        const c = M.normalizeContent(id, bad)
        ok(c && typeof c === 'object', `${id}: normalize her girdide nesne döner`)
        ok(Array.isArray(c.items), `${id}: normalize öğe listesini dizi yapar`)
        ok(typeof c.title === 'string' && c.title.length > 0, `${id}: normalize başlığı doldurur`)
      } catch {
        crashed = true
      }
      ok(!crashed, `${id}: normalize düşmanca girdide çökmez (${JSON.stringify(bad)?.slice(0, 30)})`)
    }
    // geçerli içerik normalize'dan SAĞLAM çıkar (idempotent)
    const once = M.normalizeContent(id, SAMPLE[id])
    const twice = M.normalizeContent(id, once)
    eq(JSON.stringify(once), JSON.stringify(twice), `${id}: normalize idempotent`)
    eq(once.items.length, SAMPLE[id].items.length, `${id}: normalize geçerli öğeyi düşürmez`)
    // extractItems/withItems (pin + birleştirme altyapısı) çalışır
    const view = M.extractItems(id, once)
    eq(view.length, once.items.length, `${id}: extractItems öğe sayısı`)
    ok(view.every((v) => typeof v.id === 'string' && typeof v.text === 'string'), `${id}: extractItems görünümü geçerli`)
    eq(M.extractItems(id, M.withItems(id, once, once.items)).length, once.items.length, `${id}: withItems gidiş-dönüş`)
    // doğrulama katmanı geçerli içeriği bozmaz
    const piped = M.runValidationLayer(id, once)
    eq(piped.content.items.length, once.items.length, `${id}: doğrulama katmanı geçerli öğeleri düşürmez`)
  }

  // türetilmiş alanlar dosyadan geldiği gibi KABUL EDİLMEZ — kodda yeniden hesaplanır
  const computedSeq = M.runValidationLayer('sequence', {
    title: 'T',
    items: [{ id: 'sq1', numbers: [2, 4, 6, 8] }]
  })
  eq(computedSeq.content.items.length, 1, 'sequence: cevapsız ama geçerli dizi kabul edilir')
  eq(computedSeq.content.items[0].answer, 10, 'sequence: devam sayısı kodda hesaplanır')
  ok(computedSeq.content.items[0].rule.length > 0, 'sequence: kural açıklaması kodda doldurulur')
  ok(computedSeq.content.items[0].spoken.length > 0, 'sequence: okunuş kodda doldurulur')
  // dosyadaki cevap KURALLA ÇELİŞİYORSA öğe düşer (yanlış cevap asla yayımlanmaz)
  const fakeSeq = M.runValidationLayer('sequence', {
    title: 'T',
    items: [{ id: 'sq1', numbers: [2, 4, 6, 8], answer: 999, rule: 'uydurma', spoken: '' }]
  })
  eq(fakeSeq.content.items.length, 0, 'sequence: kuralla çelişen dosya cevabı öğeyi düşürür')
  ok(fakeSeq.dropped.length > 0, 'sequence: düşen öğe raporlanır')
  // normalize tek başına da aynı kuralı uygular
  eq(M.normalizeSequenceItem({ numbers: [2, 4, 6, 8] }, 0, 'tr')?.answer, 10, 'sequence: normalize cevapsız kaydı hesaplar')
  eq(M.normalizeSequenceItem({ numbers: [2, 4, 6, 8], answer: 999 }, 0, 'tr'), null, 'sequence: normalize çelişen cevabı reddeder')
  eq(M.normalizeSequenceItem({ numbers: [2, 4, 6, 8], answer: 10 }, 0, 'tr')?.spoken.length > 0, true, 'sequence: normalize okunuşu üretir')

  const badMap = M.runValidationLayer('map', { title: 'T', items: [{ id: 'mp1', code: 'zz', country: 'Yok', countryEn: 'None' }] })
  eq(badMap.content.items.length, 0, 'map: kataloğu olmayan ülke düşer')

  const dupMap = M.runValidationLayer('map', { title: 'T', items: [
    { id: 'mp1', code: 'tr', country: 'Türkiye', countryEn: 'Turkey' },
    { id: 'mp2', code: 'tr', country: 'Türkiye', countryEn: 'Turkey' }
  ] })
  eq(dupMap.content.items.length, 1, 'map: aynı ülke iki kez gelemez')

  const badFo = M.runValidationLayer('falseone', { title: 'T', items: [{ id: 'fo1', statements: ['Bu olay 1923 yılında oldu', 'Muz meyvedir', 'Bal bozulmaz'], falseIndex: 0, correction: 'x' }] })
  eq(badFo.content.items.length, 0, 'falseone: yıl iddiası içeren ifade düşer')

  const badSeq = M.runValidationLayer('sequence', { title: 'T', items: [{ id: 'sq1', numbers: [1, 4, 9, 16], answer: 25 }] })
  eq(badSeq.content.items.length, 0, 'sequence: belirsiz dizi düşer (25 tek doğru devam değil)')

  // sızıntı muafiyeti: bu şablonlarda cevap zaten ekranda (genel sızıntı filtresi uygulanmaz)
  const seqLeak = M.runValidationLayer('sequence', { title: 'T', items: [{ id: 'sq1', numbers: [5, 10, 15, 20], answer: 25, spoken: 'beş, on', rule: 'sabit artış' }] })
  eq(seqLeak.content.items.length, 1, 'sequence: cevap ekranda olacağı için sızıntı filtresi öğeyi düşürmez')
  const mapLeak = M.runValidationLayer('map', { title: 'T', items: M.generateMapItems(1, 'easy', [], 2) })
  eq(mapLeak.content.items.length, 1, 'map: ülke adı cevap olarak ekranda görüneceği için sızıntı sayılmaz')
}

/* ---------- 7) TEMPLATE YÜKLE (spreadsheet/CSV) ---------- */
{
  // üç şablonun hepsi sütun belgesine + örnek dosyaya sahip
  for (const id of IDS) {
    ok(Boolean(M.IMPORT_COLUMN_DOC[id]), `${id}: sütun belgesi var`)
    const doc = M.IMPORT_COLUMN_DOC[id]
    ok(Array.isArray(doc.sampleHeader) && doc.sampleHeader.length >= 2, `${id}: örnek başlıklar var`)
    ok(Array.isArray(doc.sampleRows) && doc.sampleRows.length >= 1, `${id}: örnek satırlar var`)
    ok(typeof doc.required === 'string' && doc.required.length > 10, `${id}: zorunlu sütun açıklaması`)
    ok(typeof doc.optional === 'string' && doc.optional.length > 10, `${id}: opsiyonel sütun açıklaması`)
    const sample = M.sampleCsvFor(id)
    ok(sample && sample.text.startsWith('\uFEFF'), `${id}: örnek CSV UTF-8 BOM ile başlar`)
    ok(sample.filename === `${M.TEMPLATE_META[id].fileStem}-ornek.csv`, `${id}: örnek dosya adı şablon gövdesini kullanır`)
    ok(sample.text.includes(';'), `${id}: örnek CSV noktalı virgül ayraçlı (Türkçe Excel)`)
    // örnek dosya GİDİŞ-DÖNÜŞÜ: aynı şablon sezilir ve satırlar kabul edilir
    const built = M.buildFromRows(M.parseDelimited(sample.text), { current: id, titleFallback: '' })
    eq(built?.template, id, `${id}: örnek dosya aynı şablonu sezdirir`)
    ok(built && built.accepted > 0, `${id}: örnek satırlar kabul edilir (${built?.accepted})`)
  }
  eq(Object.keys(M.IMPORT_COLUMN_DOC).length, 15, 'sütun belgesi 15 şablonu kapsar (kaldırılanlar yok)')
  for (const id of REMOVED) ok(!M.IMPORT_COLUMN_DOC[id], `${id}: sütun belgesi kaldırıldı`)

  // Sıradaki Sayı
  const seq = M.buildFromRows(
    [
      ['Dizi', 'Cevap', 'Konu'],
      ['2 | 4 | 6 | 8', '10', 'Sayılar'],
      ['3, 6, 12, 24', '', 'Sayılar'],
      ['1 4 9 16', '25', 'Sayılar'],
      ['', '', '']
    ],
    { current: 'sequence', titleFallback: 'dosya-adı' }
  )
  ok(seq && seq.template === 'sequence', 'sequence: dosya sezildi')
  eq(seq.accepted, 1, 'sequence: yalnızca TEK devamı olan dizi kabul (2,4,6,8)')
  ok(seq.issues.length >= 2, 'sequence: atlanan satırların gerekçesi raporlandı')
  eq(seq.content.items[0].answer, 10, 'sequence: cevap kodda hesaplandı')
  eq(seq.topic, 'Sayılar', 'sequence: Konu sütunu giriş konusuna akar')
  ok(seq.content.title !== 'dosya-adı'.toLocaleUpperCase('tr-TR'), 'sequence: dosya adı başlık olarak kullanılmaz')

  // dosyadaki yanlış cevap denetlenir
  const seqWrong = M.buildFromRows([['Dizi', 'Cevap'], ['2 | 4 | 6 | 8', '11']], { current: 'sequence', titleFallback: '' })
  ok(!seqWrong || seqWrong.accepted === 0, 'sequence: dosyadaki yanlış cevap satırı düşürür')

  // Harita Tanı
  const mp = M.buildFromRows(
    [
      ['Kod', 'Ülke', 'Konu'],
      ['tr', 'Türkiye', 'Ülkeler'],
      ['jp', '', 'Ülkeler'],
      ['xx', 'Yok Ülke', 'Ülkeler']
    ],
    { current: 'map', titleFallback: '' }
  )
  ok(mp && mp.template === 'map', 'map: dosya sezildi')
  eq(mp.accepted, 2, 'map: iki geçerli ülke kabul')
  ok(mp.issues.some((s) => /xx/.test(s)), 'map: çözülemeyen kod gerekçesiyle raporlandı')
  const mpByName = M.buildFromRows([['Ülke'], ['Norveç']], { current: 'map', titleFallback: '' })
  ok(mpByName && mpByName.content.items[0].code === 'no', 'map: ülke adından kod çözülür')

  // Yanlış Hangisi?
  const fo = M.buildFromRows(
    [
      ['İfade 1', 'İfade 2', 'İfade 3', 'Yanlış', 'Düzeltme', 'Konu'],
      ['Bal bozulmaz.', 'Muz bir meyvedir.', 'Havuç bir meyvedir.', 'C', 'Havuç bir sebzedir.', 'Gıda'],
      ['Bal bozulmaz.', 'Muz bir meyvedir.', '', 'A', 'x', 'Gıda'],
      ['Bu olay 1923 yılında oldu.', 'Muz bir meyvedir.', 'Bal bozulmaz.', 'A', 'x', 'Gıda']
    ],
    { current: 'falseone', titleFallback: '' }
  )
  ok(fo && fo.template === 'falseone', 'falseone: dosya sezildi')
  eq(fo.accepted, 1, 'falseone: yalnızca geçerli set kabul')
  eq(fo.content.items[0].falseIndex, 2, 'falseone: "C" harfi 2 indeksine çözüldü')
  eq(fo.topic, 'Gıda', 'falseone: Konu sütunu akar')
  ok(fo.issues.length >= 2, 'falseone: atlanan satırlar raporlandı')

  // şablon sezgisi: "Şablon" sütunu söz hakkına sahip
  for (const [id, header] of [
    ['sequence', ['Şablon', 'Dizi']],
    ['map', ['Şablon', 'Kod', 'Ülke']],
    ['falseone', ['Şablon', 'İfade 1', 'İfade 2', 'İfade 3', 'Yanlış']]
  ]) {
    const alias = M.TEMPLATE_META[id].nameTr
    eq(M.resolveTemplateAlias(alias), id, `${id}: TR adı şablon sütununda tanınır`)
    eq(M.resolveTemplateAlias(M.TEMPLATE_META[id].nameEn), id, `${id}: EN adı şablon sütununda tanınır`)
    eq(M.resolveTemplateAlias(id), id, `${id}: kimliği şablon sütununda tanınır`)
    ok(Array.isArray(header) && header.length >= 2, `${id}: örnek başlık listesi geçerli`)
  }
  // sütun sezgisi (Şablon sütunu yokken)
  eq(M.detectTemplate(M.mapHeaders(['Dizi', 'Cevap']), 'quiz'), 'sequence', 'detect: Dizi sütunu → Sıradaki Sayı')
  eq(M.detectTemplate(M.mapHeaders(['İfade 1', 'İfade 2', 'İfade 3', 'Yanlış']), 'quiz'), 'falseone', 'detect: İfade sütunları → Yanlış Hangisi?')
  eq(M.detectTemplate(M.mapHeaders(['Kod', 'Ülke']), 'map'), 'map', 'detect: aktif şablon haritayken Kod → Harita Tanı')
  eq(M.detectTemplate(M.mapHeaders(['Kod', 'Ülke']), 'flag'), 'flag', 'detect: aktif şablon Ülkeyi Bil iken Kod → flag (haritaya kaymaz)')
  // eski şablonların sezgisi BOZULMADI (regresyon)
  eq(M.detectTemplate(M.mapHeaders(['Soru', 'A Değer', 'B Değer']), 'quiz'), 'duel', 'detect regresyon: düello')
  eq(M.detectTemplate(M.mapHeaders(['Komut', 'Etiket', 'Yıl']), 'quiz'), 'order', 'detect regresyon: kronolojik sıra')
  eq(M.detectTemplate(M.mapHeaders(['İpucu', 'Cevap', 'Yön']), 'crossword'), 'crossword', 'detect regresyon: kare bulmaca')
  // hata raporu yeni şablonların kurallarını da anlatıyor
  const report = M.importFailureReport([['Bilinmeyen'], ['x']], 'sequence')
  ok(report.length > 40, 'import: çözümlenemeyen dosya için ayrıntılı rapor')
  const emptyReport = M.importFailureReport([['Dizi'], ['', '']], 'sequence')
  ok(/geçerli değil|HİÇBİR/i.test(emptyReport), 'import: hiçbir satır geçerli değilse net mesaj')
}

/* ---------- 8) KALDIRILAN ŞABLON BEKÇİSİ (v1.6.0) ---------- */
{
  // a) kayıt defteri: kaldırılan kimlikler YOK, ama adları biliniyor (uyarı için)
  for (const id of REMOVED) {
    ok(!M.TEMPLATE_META[id], `${id}: kayıt defterinde YOK`)
    ok(!ALL_IDS.includes(id), `${id}: şablon listesinde YOK`)
    ok(M.isRemovedTemplate(id), `isRemovedTemplate(${id}) → true`)
    ok(typeof M.removedTemplateName(id) === 'string' && M.removedTemplateName(id).length > 2, `${id}: kaldırılan adı biliniyor (${M.removedTemplateName(id)})`)
    eq(M.resolveRemovedTemplateAlias(M.removedTemplateName(id)), id, `${id}: TR adı kaldırılan olarak çözülür`)
    eq(M.resolveRemovedTemplateAlias(id), id, `${id}: kimliği kaldırılan olarak çözülür`)
  }
  eq(M.REMOVED_TEMPLATE_IDS.join(','), REMOVED.join(','), 'REMOVED_TEMPLATE_IDS altı kimliği listeler')
  eq(M.removedTemplateNamesList().length, 6, 'kaldırılan ad listesi 6 kayıt')
  ok(M.removedTemplateNamesList().every((n) => n.length > 2), 'kaldırılan ad listesi dolu adlar taşır')
  for (const id of ALL_IDS) ok(!M.isRemovedTemplate(id), `${id}: kalan şablon "kaldırıldı" sayılmaz`)
  eq(M.isRemovedTemplate('uzay-yarisi'), false, 'uydurma kimlik kaldırılmış sayılmaz')

  // b) içe aktarma: eski dosya ASLA içe aktarılmaz, net uyarı verilir
  for (const id of REMOVED) {
    const name = M.removedTemplateName(id)
    const matrix = [['Şablon', 'Soru', 'Cevap'], [name, 'a?', 'b']]
    eq(M.buildFromRows(matrix, { current: 'quiz', titleFallback: '' }), null, `${id}: eski dosya içe aktarılmaz`)
    const msg = M.importFailureReport(matrix, 'quiz')
    ok(msg.includes("v1.6.0'da kaldırıldı"), `${id}: uyarı metni sürümü anıyor`)
    ok(msg.includes(name), `${id}: uyarı metni şablon adını söylüyor`)
    ok(/15/.test(msg), `${id}: uyarı metni kalan şablon sayısını veriyor`)
    eq(M.resolveTemplateAlias(name), null, `${id}: adı geçerli şablon olarak ÇÖZÜLMEZ`)
    eq(M.sampleCsvFor(id), null, `${id}: örnek dosya üretilmez`)
  }
  // EN uyarı metni de var
  ok(/removed in v1\.6\.0/.test(M.removedTemplateMessage('shell', true)), 'EN uyarı metni üretiliyor')

  // c) ayırt edici sütunlar da kaldırılan şablonu ele verir (yanlış şablona düşmez)
  eq(M.removedTemplateFromColumns(M.mapHeaders(['Bulmaca', 'Çözüm'])), 'sudoku', 'sütun imzası: Bulmaca → Mini Sudoku')
  eq(M.removedTemplateFromColumns(M.mapHeaders(['İşlem', 'Cevap'])), 'math', 'sütun imzası: İşlem → Hızlı İşlem')
  eq(M.removedTemplateFromColumns(M.mapHeaders(['Yönerge', 'Etiket', 'Değer', 'Gösterim'])), 'rank', 'sütun imzası: Gösterim+Değer+Etiket → Büyükten Küçüğe')
  eq(M.removedTemplateFromColumns(M.mapHeaders(['Soru', 'Şık A', 'Şık B', 'Doğru Şık'])), null, 'sütun imzası: geçerli quiz dosyası yanlış alarm vermez')
  eq(M.removedTemplateFromColumns(M.mapHeaders(['Komut', 'Etiket', 'Yıl'])), null, 'sütun imzası: geçerli order dosyası yanlış alarm vermez')
  eq(M.removedTemplateFromColumns(M.mapHeaders(['Dizi', 'Cevap'])), null, 'sütun imzası: sequence dosyası yanlış alarm vermez')
  const sudokuFile = [['Bulmaca', 'Çözüm'], ['1 2 3 4 3 4 1 2 2 1 4 3 4 3 2 1', '']]
  eq(M.buildFromRows(sudokuFile, { current: 'quiz', titleFallback: '' }), null, 'eski sudoku dosyası içe aktarılmaz')
  ok(/Mini Sudoku/.test(M.importFailureReport(sudokuFile, 'quiz')), 'eski sudoku dosyası: uyarı şablon adını söylüyor')
  const mathFile = [['İşlem', 'Cevap'], ['12 + 9 = ?', '21']]
  eq(M.buildFromRows(mathFile, { current: 'quiz', titleFallback: '' }), null, 'eski math dosyası içe aktarılmaz')
  ok(/Hızlı İşlem/.test(M.importFailureReport(mathFile, 'quiz')), 'eski math dosyası: uyarı şablon adını söyluyor')

  // d) kaynak ağacında kalıntı YOK: video/shared dosyaları silindi
  for (const f of [
    'src/video/ShellVideo.tsx', 'src/video/ArrowwordVideo.tsx', 'src/video/MathVideo.tsx',
    'src/video/RankVideo.tsx', 'src/video/WordleVideo.tsx', 'src/video/SudokuVideo.tsx'
  ]) {
    ok(!exists(f), `${f} silindi`)
  }
  const cleanFiles = [
    'src/video/Root.tsx', 'src/renderer/components/PreviewPanel.tsx', 'src/renderer/components/LeftPanel.tsx',
    'src/renderer/components/RightPanel.tsx', 'src/renderer/store.ts', 'src/shared/types.ts',
    'src/shared/timeline.ts', 'src/shared/normalize.ts', 'src/shared/contentPipeline.ts',
    'src/main/services/exportAudio.ts', 'src/main/services/render.ts', 'src/main/services/gemini.ts'
  ]
  for (const f of cleanFiles) {
    const src = read(f)
    for (const gone of ['ShellVideo', 'ArrowwordVideo', 'MathVideo', 'RankVideo', 'WordleVideo', 'SudokuVideo']) {
      ok(!src.includes(gone), `${f}: ${gone} kalıntısı yok`)
    }
    for (const gone of ["'shell'", "'arrowword'", "'math'", "'rank'", "'wordle'", "'sudoku'"]) {
      ok(!src.includes(gone), `${f}: ${gone} şablon dalı yok`)
    }
  }
  // templateMeta kaldırma API'sini TAŞIR (uyarı metinleri buradan gelir)
  const tm = read('src/shared/templateMeta.ts')
  for (const fn of ['REMOVED_TEMPLATE_IDS', 'REMOVED_TEMPLATE_NAMES', 'REMOVED_TEMPLATE_ALIASES', 'isRemovedTemplate', 'removedTemplateName', 'removedTemplateNamesList']) {
    ok(tm.includes(fn), `templateMeta: ${fn} dışa açık`)
  }
  const ib = read('src/shared/importBuilder.ts')
  for (const fn of ['resolveRemovedTemplateAlias', 'removedTemplateMessage', 'removedTemplateFromColumns']) {
    ok(ib.includes(`export function ${fn}`), `importBuilder: ${fn} dışa açık`)
  }

  // e) eski localStorage kayıtları GÖÇ EDİLİR: çökme yok, geçmiş korunur, uyarı var
  const store = read('src/renderer/store.ts')
  ok(/function migrateRemovedTemplates\(/.test(store), 'store: migrateRemovedTemplates göçü var')
  ok(store.includes('isRemovedTemplate') && store.includes('removedTemplateName'), 'store: göç kaldırma API’sini kullanır')
  ok(/legacyRemoved: string\[\]/.test(store), 'store: legacyRemoved durumu tanımlı')
  ok(/dismissLegacyRemoved: \(\) => set\(\{ legacyRemoved: \[\] \}\)/.test(store), 'store: uyarı kapatılabilir')
  ok(/catch \{[\s\S]{0,200}göç başarısız olsa da/.test(store), 'store: göç çökerse uygulama yine açılır (try/catch)')
  ok(/Kullanıldı geçmişi KORUNUR/.test(store), 'store: usedHistory bilinçli olarak korunuyor')
  const app = read('src/renderer/App.tsx')
  ok(/legacyRemoved\.length > 0/.test(app), 'App: uyarı yalnızca kayıt bulunduysa çizilir')
  ok(/className="legacy-removed"/.test(app) && /role="status"/.test(app), 'App: uyarı erişilebilir bir durum bölgesi')
  ok(/Bu şablon kaldırıldı/.test(app), 'App: uyarı metni kullanıcıya açık')
  ok(/dismissLegacyRemoved/.test(app), 'App: "Anladım" düğmesi uyarıyı kapatır')
  ok(read('src/renderer/styles.css').includes('.legacy-removed'), 'styles: uyarı şeridi stillenmiş')
}

/* ---------- 9) UI KABLOLAMASI ---------- */
{
  const lp = read('src/renderer/components/LeftPanel.tsx')
  for (const id of ALL_IDS) ok(lp.includes(`id: '${id}'`), `LeftPanel'de ${id} kartı`)
  eq((lp.match(/^    id: '/gm) ?? []).length, 15, 'LeftPanel 15 şablon kartı listeler')

  const pp = read('src/renderer/components/PreviewPanel.tsx')
  for (const id of IDS) {
    ok(pp.includes(`${id}: ${VIDEO[id]} as unknown as AnyComp`), `PreviewPanel COMPOSITIONS'ta ${id} → ${VIDEO[id]}`)
    const tlFn = `build${id === 'falseone' ? 'FalseOne' : id[0].toUpperCase() + id.slice(1)}Timeline`
    ok(pp.includes(tlFn), `PreviewPanel zaman çizelgesi dalı ${id} (${tlFn})`)
  }
  eq((pp.match(/as unknown as AnyComp/g) ?? []).length, 15, 'PreviewPanel 15 kompozisyon eşler')

  const root = read('src/video/Root.tsx')
  for (const id of IDS) {
    ok(root.includes(`id="${COMPOSITION[id]}"`), `Root.tsx'te ${COMPOSITION[id]} kompozisyonu`)
    ok(root.includes(`component={${VIDEO[id]}`), `Root.tsx'te ${VIDEO[id]} bileşeni`)
  }
  ok(root.includes('calculateMetadata'), 'Root.tsx calculateMetadata kullanıyor')
  eq((root.match(/<Composition/g) ?? []).length, 15, 'Root.tsx 15 kompozisyon tanımlar')

  const rp = read('src/renderer/components/RightPanel.tsx')
  const editors = { sequence: 'SequenceEditor', map: 'MapEditor', falseone: 'FalseOneEditor' }
  for (const id of IDS) {
    const editor = editors[id]
    ok(rp.includes(`const ${editor}`) && rp.includes(`<${editor} />`), `RightPanel ${editor} tanımlı ve bağlı`)
  }
  ok(rp.includes('isLocalTemplate(template)'), 'RightPanel yerel şablon kararını kayıt defterinden verir')
  ok(rp.includes('LOCAL_HELP'), 'RightPanel yerel şablon açıklamaları kayıt defterinde')
  for (const id of IDS) ok(rp.includes(`${id}:`), `RightPanel LOCAL_HELP içinde ${id} açıklaması var`)
  eq((rp.match(/<IntroFields \/>/g) ?? []).length, 15, 'RightPanel 15 editörün hepsinde giriş kartı alanları')
  ok(rp.includes("template === 'map'"), 'RightPanel: Harita Tanı ipucu ayarlarını paylaşır')
  ok(rp.includes('Yerel Üretim — ${meta.nameTr} (API çağrısı yok)'), 'RightPanel: yerel üretim kartı şablon adıyla')

  const store = read('src/renderer/store.ts')
  for (const id of IDS) {
    ok(store.includes(`${id}: { ...clone(SAMPLE_`), `store: ${id} başlangıç yuvası`)
    ok(store.includes(`case '${id}':`), `store: ${id} dalı (patchContent/rawSlotFor)`)
  }
  for (const setter of ['setSequence', 'setMap', 'setFalseOne']) {
    ok(store.includes(`${setter}:`), `store: ${setter} tanımlı`)
  }
  for (const gen of ['generateSequenceItems', 'generateMapItems', 'generateFalseOneItems']) {
    ok(store.includes(gen), `store: ${gen} çağrılıyor`)
  }
  ok(store.includes('isLocalTemplate(template)'), 'store: generate() yerel şablonları AI yoluna sokmaz')
  for (const p of Object.values(PREFIX)) ok(store.includes(`\`${p}\${i + 1}\``) || store.includes(`'${p}1-cta'`), `store: ${p} ses anahtarları üretiliyor`)

  const ea = read('src/main/services/exportAudio.ts')
  for (const id of IDS) ok(ea.includes(`case '${id}':`), `exportAudio.timelineFor ${id} dalı`)

  const cp = read('src/shared/contentPipeline.ts')
  for (const id of IDS) ok(cp.includes(`case '${id}':`), `contentPipeline ${id} doğrulama dalı`)
  ok(cp.includes('V16_TEMPLATES'), 'contentPipeline: v1.6.0 şablon listesi tek yerde')
  ok(/const V16_TEMPLATES: TemplateId\[\] = \['sequence', 'map', 'falseone'\]/.test(cp), 'contentPipeline: V16 listesi üç şablon')

  // video bileşenleri
  for (const id of IDS) {
    const f = `src/video/${VIDEO[id]}.tsx`
    ok(exists(f), `${f} var`)
    const src = read(f)
    ok(src.includes(`audioPrefix="${PREFIX[id]}"`), `${VIDEO[id]}: ses öneki ${PREFIX[id]}`)
    ok(src.includes('Timeline(') || src.includes('timeline ='), `${VIDEO[id]}: zaman çizelgesi ortak kaynaktan`)
    ok(/layout\?: LayoutProps/.test(src), `${VIDEO[id]}: taşıma modu prop'u`)
    ok(src.includes('lang?:') && src.includes('channel?:'), `${VIDEO[id]}: dil + kanal prop'ları`)
  }
  // Kronolojik Sıra genelleştirilmiş öneki koruyor (davranış bozulmadı)
  const ov = read('src/video/OrderVideo.tsx')
  ok(ov.includes('audioPrefix'), 'OrderVideo: genel ses öneki prop’u')
  ok(ov.includes("(audioPrefix ?? 'o')"), 'OrderVideo: varsayılan önek "o" (Kronolojik Sıra davranışı bozulmadı)')
  // Harita Tanı silueti BAŞTAN gösterir (bulanıklaştırma yok)
  const mv = read('src/video/MapVideo.tsx')
  ok(!/blur|Blur|pixel|unblurFrames/i.test(mv), 'MapVideo: bulanıklaştırma/pikselleştirme YOK (siluet baştan görünür)')
  ok(mv.includes('mapShapeSvgPath'), 'MapVideo: siluet paketteki veriden çizilir')
  ok(mv.includes('countryCluesFor') && mv.includes('countryClueStamps'), 'MapVideo: ipuçları ortak motordan + ortak damga kareleri')
  ok(mv.includes('SimpleFrame'), 'MapVideo: ortak SimpleFrame iskeleti')
  // Yanlış Hangisi? düzeltmeyi yalnızca ekranda gösterir
  const fv = read('src/video/FalseOneVideo.tsx')
  ok(fv.includes('correction'), 'FalseOneVideo: düzeltme cümlesi ekranda')
  ok(fv.includes('SimpleFrame'), 'FalseOneVideo: ortak SimpleFrame iskeleti')
  // Sıradaki Sayı
  const sqv = read('src/video/SequenceVideo.tsx')
  ok(sqv.includes('SimpleFrame') && sqv.includes('answer'), 'SequenceVideo: ortak iskelet + cevap açılışı')
}

/* ---------- 10) SÜRÜM ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  eq(pkg.version, '1.6.4', 'package.json 1.6.4')
  eq(M.APP_VERSION, '1.6.4', 'bundle APP_VERSION 1.6.4')
  ok(/APP_VERSION = '1\.6\.4'/.test(read('src/shared/version.ts')), 'version.ts 1.6.4')
  ok(/Paper-Reel-Studio-Setup-v1\.6\.4/.test(read('src/shared/version.ts')), 'kurulum adı v1.6.4')
  eq(M.INSTALLER_BASENAME, 'Paper-Reel-Studio-Setup-v1.6.4', 'INSTALLER_BASENAME v1.6.4')
  const wf = read('.github/workflows/release-windows.yml')
  ok(wf.includes('v125.test.mjs'), 'workflow v125 kapısını koşuyor')
  ok(wf.includes('v124.test.mjs') && wf.includes('v119.test.mjs'), 'eski kapılar korunuyor')
  ok(/Gate 26\/26/.test(wf), 'workflow 26 kapı etiketliyor')
  const readme = read('README.md')
  ok(/1\.6\.0/.test(readme), 'README v1.6.0’dan söz ediyor')
  ok(/15 şablon|15 template/i.test(readme), 'README 15 şablonu belirtiyor')
  ok(!/21 şablon|21 template/i.test(readme), 'README’de eski 21 şablon ifadesi kalmadı')
  // kaldırılan şablonlar şablon LİSTESİNDE yok, ama kullanıcıya anlatılan ayrı bir bölümde anılıyor
  const listSection = readme.slice(readme.indexOf('## Şablonlar'), readme.indexOf('## Yerel şablonlar'))
  const removedSection = readme.slice(readme.indexOf("## v1.6.0'da kaldırılan şablonlar"))
  ok(removedSection.length > 400, 'README: kaldırılan şablonlar için ayrı bir bölüm var')
  for (const name of ['Bardakta Top', 'Çengel Bulmaca', 'Hızlı İşlem', 'Büyükten Küçüğe', 'Kelime Tahmini', 'Mini Sudoku']) {
    ok(!listSection.includes(name), `README: kaldırılan "${name}" şablon listesinde yok`)
    ok(removedSection.includes(name), `README: kaldırılan "${name}" kaldırma bölümünde anılıyor`)
  }
  ok(/net uyarı|uyarı verir/i.test(removedSection), 'README: eski dosya için uyarı davranışı belgelenmiş')
  ok(/migrateRemovedTemplates/.test(removedSection), 'README: eski kayıt göçü belgelenmiş')
}

console.log(fail === 0 ? 'v125: PASS (v1.6.0 — üç yerel şablon + kaldırılan altı şablonun bekçisi)' : `v125: ${fail} FAIL`)
process.exit(fail === 0 ? 0 : 1)
