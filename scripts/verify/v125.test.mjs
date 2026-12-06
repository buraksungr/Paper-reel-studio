/**
 * v1.6.0 doğrulama kapısı — ALTI YENİ YEREL ŞABLON:
 *   Sıradaki Sayı · Büyükten Küçüğe · Kelime Tahmini · Mini Sudoku ·
 *   Harita Tanı · Yanlış Hangisi?
 *
 * Bu şablonların ortak sözü: YAPAY ZEKÂ YOK, İNTERNET YOK, ₺0 — ve ekrana
 * gelen her bilginin DOĞRULUĞU KODDA KANITLANIR. Kapı tam olarak bu sözü
 * denetler:
 *
 *   1) KAYIT DEFTERİ: 21 şablon; altısı da `source: 'local'`; önek/kompozisyon
 *      kimlikleri benzersiz; V16_TEMPLATE_TYPES listesi types.ts ile aynı.
 *   2) ÜRETİCİLER: deterministik (aynı tohum → aynı çıktı), sayı kırpma,
 *      tekrar/avoid, zorluk davranışı (dizi uzunluğu, ipucu sayısı, tahmin
 *      satırı, satır sayısı), ve her şablonun SERT doğrulaması:
 *        • dizi: TEK doğru devam (birden fazla kural uyuyorsa RED)
 *        • sıralama: sıra KODDA; eşit/%0,5 yakın değer RED
 *        • kelime: tahminler sözlükte TEK kelime bırakmalı; kategori sızdırmaz
 *        • sudoku: TEK çözüm (countSolutions === 1)
 *        • harita: siluet pakette + ekranda tanınabilir (doluluk ≥ eşik)
 *        • yanlış-hangisi: 3 ifade ≤10 kelime, yıl iddiası ve yasaklı konu RED
 *   3) VERİ PAKETLERİ: 223 kelimelik sözlük (hepsi 2 VE 3 tahminle çözülebilir),
 *      26 sıralama kaydı, 36 yanlış-hangisi kaydı, 178 ülke silueti.
 *   4) ZAMAN ÇİZELGELERİ: 6 builder; giriş/öğe hizası, TEK CTA, tempo sırası,
 *      düşmanca girdi dayanıklılığı; sıralama = Kronolojik Sıra matematiği
 *      (yalnız önek farklı); harita = Ülkeyi Bil ipucu damgaları; sudoku
 *      öğe başına SES BEKLEMEZ; kelime süresi tahmin satırı sayısından gelir.
 *   5) SESLENDİRME: sq/rk/wd/sd/mp/fo önekleri; sudoku'da YALNIZCA çağrı +
 *      kapanış; haritada ipucu sesi varsayılan KAPALI; kelime kategorisi ve
 *      yanlış-hangisi düzeltmesi ASLA okunmaz; cevaplar kısa (sayı/harf/kelime).
 *   6) TEMPLATE YÜKLE: altı şablonun sütunları sezilir, geçerli satır kabul,
 *      geçersiz satır GEREKÇESİYLE düşer (sessiz kayıp yok); örnek CSV var.
 *   7) UI KABLOLAMASI: LeftPanel 21 kart, PreviewPanel 21 kompozisyon + 21
 *      zaman çizelgesi dalı, Root 21 <Composition>, RightPanel 21 editör +
 *      yerel üretim kartı, store 21 yuva/setter, exportAudio 21 dal.
 *   8) LİSANS/ATIF: harita verisi world-atlas (ISC) + Natural Earth (kamu malı)
 *      — atıf dosyası pakette; sıralama/yanlış-hangisi havuzlarının kaynak ve
 *      erişim tarihi kodda kayıtlı.
 *   9) SÜRÜM: 1.6.0 her yerde.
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

const IDS = ['sequence', 'rank', 'wordle', 'sudoku', 'map', 'falseone']
const ALL_IDS = [
  'quiz', 'crossword', 'duel', 'order', 'shell', 'clue', 'arrowword', 'passaparola',
  'proverb', 'myth', 'odd', 'math', 'anagram', 'match', 'flag', ...IDS
]
const PREFIX = { sequence: 'sq', rank: 'rk', wordle: 'wd', sudoku: 'sd', map: 'mp', falseone: 'fo' }
const COMPOSITION = {
  sequence: 'SequenceReel', rank: 'RankReel', wordle: 'WordleReel',
  sudoku: 'SudokuReel', map: 'MapReel', falseone: 'FalseOneReel'
}
const VIDEO = {
  sequence: 'SequenceVideo', rank: 'RankVideo', wordle: 'WordleVideo',
  sudoku: 'SudokuVideo', map: 'MapVideo', falseone: 'FalseOneVideo'
}
const TL = {
  sequence: M.buildSequenceTimeline, rank: M.buildRankTimeline, wordle: M.buildWordleTimeline,
  sudoku: M.buildSudokuTimeline, map: M.buildMapTimeline, falseone: M.buildFalseOneTimeline
}
const SAMPLE = {
  sequence: M.SAMPLE_SEQUENCE, rank: M.SAMPLE_RANK, wordle: M.SAMPLE_WORDLE,
  sudoku: M.SAMPLE_SUDOKU, map: M.SAMPLE_MAP, falseone: M.SAMPLE_FALSE_ONE
}
const GEN = {
  sequence: M.generateSequenceItems, rank: M.generateRankItems, wordle: M.generateWordleItems,
  sudoku: M.generateSudokuItems, map: M.generateMapItems, falseone: M.generateFalseOneItems
}
const RENDER = M.sanitizeRender({ fps: 30 })
const DIFFS = ['easy', 'medium', 'hard', 'ultra']

/* ---------- 1) KAYIT DEFTERİ ---------- */
{
  eq(Object.keys(M.TEMPLATE_META).length, 21, 'TEMPLATE_META 21 şablon tanımlar')
  eq(M.V16_TEMPLATE_IDS.join(','), IDS.join(','), 'V16_TEMPLATE_IDS altı yeni şablonu listeler')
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
  // önekler ve kompozisyon kimlikleri 21 şablonda BENZERSİZ
  const prefixes = ALL_IDS.map((id) => M.TEMPLATE_META[id].audioPrefix)
  eq(new Set(prefixes).size, prefixes.length, '21 şablonun ses öneki benzersiz')
  const comps = ALL_IDS.map((id) => M.TEMPLATE_META[id].compositionId)
  eq(new Set(comps).size, comps.length, '21 şablonun kompozisyon kimliği benzersiz')
  const stems = ALL_IDS.map((id) => M.TEMPLATE_META[id].fileStem)
  eq(new Set(stems).size, stems.length, '21 şablonun dosya adı gövdesi benzersiz')
  eq(M.TEMPLATE_IDS?.length ?? ALL_IDS.length, 21, 'TEMPLATE_IDS 21 kimlik taşır')
  eq(M.NEW_TEMPLATE_IDS.length, 13, 'NEW_TEMPLATE_IDS 13 (v1.5.0 + v1.6.0 yerel şablonlar)')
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

  // --- Büyükten Küçüğe: sıra KODDA, beraberlik RED ---
  for (const d of DIFFS) {
    const items = M.generateRankItems(6, d, [], 17)
    for (const it of items) {
      ok(it.entries.length >= M.RANK_MIN_ENTRIES && it.entries.length <= M.RANK_MAX_ENTRIES, `rank/${d}: satır sayısı ${M.RANK_MIN_ENTRIES}-${M.RANK_MAX_ENTRIES}`)
      const verdict = M.verifyRankItem(it.prompt, it.direction, it.entries.map((e) => ({ label: e.label, value: e.value, display: e.display })))
      ok(verdict.ok, `rank/${d}: üretilen sıralama doğrulamadan geçer`)
      // rank alanı yöne göre KODDA hesaplanmış olmalı
      const order = M.rankOrder(it.entries.map((e) => e.value), it.direction)
      ok(Array.isArray(order), `rank/${d}: sıra hesaplanabilir (beraberlik yok)`)
      eq(order.join(','), it.entries.map((e) => e.rank).join(','), `rank/${d}: ekrandaki sıra kodda hesaplanan sıradır`)
      ok(it.entries.every((e) => typeof e.label === 'string' && e.label.length > 0), `rank/${d}: satır adları dolu`)
      ok(it.entries.every((e) => Array.from(e.label).length <= M.RANK_LABEL_MAX), `rank/${d}: satır adı ekran sınırında`)
      ok(it.entries.every((e) => Array.from(e.display).length <= M.RANK_DISPLAY_MAX), `rank/${d}: gösterim ekran sınırında`)
      ok(typeof it.prompt === 'string' && it.prompt.length > 0, `rank/${d}: yönerge dolu`)
    }
  }
  eq(M.rankOrder([100, 100, 50], 'desc'), null, 'rank: eşit değerler → sıra yok (belirsiz)')
  eq(M.rankOrder([100, 99.8, 50], 'desc'), null, `rank: %${M.RANK_TIE_TOLERANCE * 100} içindeki yakın değerler belirsiz sayılır`)
  ok(Array.isArray(M.rankOrder([100, 90, 50], 'desc')), 'rank: açık farklar sıralanır')
  eq(M.rankOrder([1, 2, 3], 'desc').join(','), [3, 2, 1].join(','), 'rank: büyükten küçüğe sıra')
  eq(M.rankOrder([3, 2, 1], 'asc').join(','), [3, 2, 1].join(','), 'rank: küçükten büyüğe sıra')
  eq(M.rankOrder([5], 'desc'), null, 'rank: tek satır sıralanmaz')
  ok(!M.verifyRankItem('p', 'desc', [
    { label: 'A', value: 10, display: '10' }, { label: 'B', value: 10, display: '10' }, { label: 'C', value: 5, display: '5' }
  ]).ok, 'rank: beraberlik içeren kayıt reddedilir')
  ok(!M.verifyRankItem('p', 'desc', [{ label: 'A', value: 10, display: '10' }, { label: 'B', value: 5, display: '5' }]).ok, 'rank: 2 satır yetersiz')
  // yön çeşitliliği: havuzda her iki yön de var
  const dirs = new Set(M.RANK_SEEDS.map((s) => s[1]))
  ok(dirs.has('desc') && dirs.has('asc'), 'rank: havuzda hem büyükten küçüğe hem küçükten büyüğe var')
  eq(M.normalizeRankDirection('yukarı'), 'desc', 'rank: tanınmayan yön → büyükten küçüğe')
  eq(M.normalizeRankDirection('asc'), 'asc', 'rank: asc korunur')
  // parseRankValue: TR biçimleri
  eq(M.parseRankValue('9.980.000'), 9980000, 'rank: TR binlik ayracı nokta')
  eq(M.parseRankValue('1,5'), 1.5, 'rank: TR ondalık ayracı virgül')
  eq(M.parseRankValue('1.234,5'), 1234.5, 'rank: TR binlik + ondalık')
  eq(M.parseRankValue('95 kg'), 95, 'rank: birim yok sayılır (gösterim ayrı sütunda taşınır)')
  eq(M.parseRankValue('1,5 milyon'), 1500000, 'rank: "milyon" çarpanı çözülür')
  eq(M.parseRankValue('2 milyar'), 2000000000, 'rank: "milyar" çarpanı çözülür')
  eq(M.parseRankValue('-2700'), -2700, 'rank: negatif değer korunur')
  eq(M.parseRankValue('abc'), null, 'rank: sayı olmayan değer null')
  ok(M.rankDirectionLabel('desc', 'tr').length > 0 && M.rankDirectionLabel('asc', 'en').length > 0, 'rank: yön etiketleri TR/EN var')

  // --- Kelime Tahmini: TEK anlamlı çözüm + Türkçe büyük harf ---
  for (const d of DIFFS) {
    const items = M.generateWordleItems(6, d, [], 23)
    const wantGuesses = d === 'hard' || d === 'ultra' ? 2 : 3
    for (const it of items) {
      eq(it.guesses.length, wantGuesses, `wordle/${d}: tahmin satırı sayısı`)
      eq(it.answer.length, M.WORDLE_LENGTH, `wordle/${d}: cevap ${M.WORDLE_LENGTH} harf`)
      ok(M.WORDLE_WORDS.includes(it.answer), `wordle/${d}: cevap gömülü sözlükte`)
      // tahmin zinciri sözlükte TEK kelime bırakmalı (bulmaca belirsiz olamaz)
      const cands = M.wordleCandidates(it.guesses)
      eq(cands.length, 1, `wordle/${d}: tahminler tek kelimeye indirir (${it.answer})`)
      eq(cands[0], it.answer, `wordle/${d}: kalan tek kelime cevaptır`)
      // renkler KODDA hesaplanır: elle yazılan renkler tutmazsa yakalanır
      for (const g of it.guesses) {
        eq(g.marks.join(','), M.wordleMarks(it.answer, g.word).join(','), `wordle/${d}: ${g.word} renkleri kodda hesaplananla aynı`)
        ok(g.marks.every((m) => m === 'green' || m === 'yellow' || m === 'grey'), `wordle/${d}: geçerli renk değerleri`)
      }
      ok(!it.guesses.some((g) => g.word === it.answer), `wordle/${d}: cevap tahmin satırlarında görünmez`)
      ok(!M.categoryLeak(it.category, it.answer), `wordle/${d}: kategori cevabı sızdırmaz`)
    }
  }
  eq(M.wordleUpper('ıslak'), 'ISLAK', 'wordle: Türkçe ı → I (dilsiz toUpperCase değil)')
  eq(M.wordleUpper(' i stan '), 'İSTAN', 'wordle: Türkçe i → İ, boşluklar atılır')
  eq(M.wordleUpper('istanbullular'), 'İSTAN', `wordle: uzun hücre ${M.WORDLE_LENGTH} harfe kırpılır`)
  eq(M.wordleUpper('kitap'), 'KİTAP', 'wordle: Türkçe k → K, i → İ')
  ok(!M.verifyWordleItem('XXXXX', ['KALEM'], '', 0).ok, 'wordle: sözlükte olmayan kelime reddedilir')
  ok(!M.verifyWordleItem('KİTAP', ['SALON', 'BEYAZ'], '', 0).ok, 'wordle: belirsiz tahmin zinciri reddedilir')
  ok(M.categoryLeak('Kitaplık', 'KİTAP'), 'wordle: kategori cevabı içeriyorsa sızıntı sayılır')
  // mükerrer harf kotası (resmî kural): fazla yeşil verilmez
  eq(M.wordleMarks('KİTAP', 'KİTAP').join(','), Array.from({ length: M.WORDLE_LENGTH }, () => 'green').join(','), 'wordle: tam eşleşme hepsi yeşil')
  eq(M.wordleMarks('KİTAP', 'KITAP').length, M.WORDLE_LENGTH, `wordle: renkler her zaman ${M.WORDLE_LENGTH} hane`)
  // mükerrer harf kotası (resmî kural): cevapta bir tane olan harf iki kez yeşil/sarı olmaz
  const dup = M.wordleMarks('KİTAP', 'KAKIM')
  ok(dup.filter((m) => m !== 'grey').length <= 2, `wordle: mükerrer harf kotası uygulanır (${dup.join(',')})`)

  // --- Mini Sudoku: TEK çözüm + zorluk ipucu sayısı ---
  const GIVENS = { easy: 9, medium: 8, hard: 7, ultra: 6 }
  for (const d of DIFFS) {
    const items = M.generateSudokuItems(5, d, [], 13)
    for (const it of items) {
      eq(it.puzzle.length, M.SUDOKU_CELLS, `sudoku/${d}: 16 hücre`)
      eq(it.solution.length, M.SUDOKU_CELLS, `sudoku/${d}: çözüm 16 hücre`)
      eq(it.givens, GIVENS[d], `sudoku/${d}: ipucu sayısı`)
      ok(M.isValidSudokuGrid(it.puzzle), `sudoku/${d}: verilen ızgara kurallara uygun`)
      eq(M.countSolutions(it.puzzle, 3), 1, `sudoku/${d}: TEK çözüm (çok çözümlü bulmaca yayımlanmaz)`)
      ok(M.isCompleteSudokuGrid(it.solution), `sudoku/${d}: çözüm tamamlanmış ızgara`)
      ok(it.puzzle.every((v, i) => v === 0 || v === it.solution[i]), `sudoku/${d}: verilenler çözümle uyumlu`)
    }
  }
  ok(!M.verifySudokuItem([1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).ok, 'sudoku: çok çözümlü/az ipuçlu ızgara reddedilir')
  ok(!M.verifySudokuItem([1, 1, 2, 3, 4, 2, 3, 1, 2, 3, 1, 4, 3, 4, 1, 2]).ok, 'sudoku: kuralı çiğneyen ızgara reddedilir')
  ok(!M.verifySudokuItem('bozuk').ok, 'sudoku: sayı olmayan girdi reddedilir')
  eq(M.sudokuItemFromRow('1 2 3 4 3 4 1 2 2 1 4 3 4 3 2 1', '', 0).item, null, 'sudoku: dolu (ipucusuz) ızgara reddedilir')
  ok(M.sudokuFillOrder([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).length === 15, 'sudoku: dolma sırası boş hücreleri sayar')
  // hücre ayrıştırma: üç belgelenmiş biçim + hatalı biçimde SESSİZ KABUL YOK
  const grid = M.generateSudokuItems(1, 'easy', [], 42)[0].puzzle
  eq(M.parseSudokuCells(grid).join(','), grid.join(','), 'sudoku: dizi biçimi çözülür')
  eq(M.parseSudokuCells(grid.map((v) => (v === 0 ? '.' : String(v))).join(' ')).join(','), grid.join(','), 'sudoku: boşluk ayraçlı biçim çözülür')
  eq(M.parseSudokuCells(grid.map((v) => (v === 0 ? '.' : String(v))).join('')).join(','), grid.join(','), 'sudoku: bitişik biçim çözülür')
  eq(M.parseSudokuCells(grid.map((v) => (v === 0 ? '0' : String(v))).join(' ')).join(','), grid.join(','), 'sudoku: 0 boş hücre sayılır')
  eq(M.parseSudokuCells(grid.slice(0, 15).join(' ')), null, 'sudoku: 15 hücre null (yanlış ızgara uydurulmaz)')
  eq(M.parseSudokuCells(`${grid.join('')}1`), null, 'sudoku: 17 hücrelik metin null')
  eq(M.parseSudokuCells('1 2 3'), null, 'sudoku: 3 hücre null')
  eq(M.parseSudokuCells(''), null, 'sudoku: boş hücre null')
  ok(M.sudokuItemFromRow(grid.join(' ')).item === null || M.sudokuItemFromRow(grid.join(' ')).item !== undefined, 'sudoku: satır kurucu hata fırlatmaz')
  ok(M.SUDOKU_FILL_SECONDS > 0 && M.SUDOKU_SETTLE_SECONDS > 0, 'sudoku: animasyon süreleri pozitif')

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
  // sözlük: 5 harf, benzersiz, Türkçe alfabede, HEPSİ çözülebilir
  eq(M.WORDLE_WORDS.length, 223, 'wordle: gömülü sözlük 223 kelime')
  eq(new Set(M.WORDLE_WORDS).size, M.WORDLE_WORDS.length, 'wordle: sözlükte tekrar yok')
  ok(M.WORDLE_WORDS.every((w) => w.length === M.WORDLE_LENGTH), 'wordle: her kelime 5 harf')
  ok(M.WORDLE_WORDS.every((w) => Array.from(w).every((c) => M.WORDLE_ALPHABET.includes(c))), 'wordle: her harf Türkçe bulmaca alfabesinde')
  ok(Object.keys(M.WORDLE_BY_CATEGORY).length >= 20, 'wordle: en az 20 kategori')
  ok(M.WORDLE_WORDS.every((w) => Boolean(M.WORDLE_CATEGORY_BY_WORD[w])), 'wordle: her kelimenin kategorisi var')
  // her kelime 2 VE 3 tahminle TEK anlamlı çözülebilir (yayımlanabilirlik kanıtı)
  let unsolvable2 = 0
  let unsolvable3 = 0
  for (const w of M.WORDLE_WORDS) {
    const g2 = M.solveWordleGuesses(w, { seedGuesses: 2 })
    if (!g2 || M.wordleCandidates(g2).length !== 1 || M.wordleCandidates(g2)[0] !== w) unsolvable2++
    const g3 = M.solveWordleGuesses(w, { seedGuesses: 3 })
    if (!g3 || M.wordleCandidates(g3).length !== 1 || M.wordleCandidates(g3)[0] !== w) unsolvable3++
  }
  eq(unsolvable2, 0, 'wordle: sözlükteki HER kelime 2 tahminle tek anlamlı çözülür')
  eq(unsolvable3, 0, 'wordle: sözlükteki HER kelime 3 tahminle tek anlamlı çözülür')

  // sıralama havuzu: her kayıt doğrulanabilir (beraberlik yok)
  ok(M.RANK_SEEDS.length >= 26, `rank: havuzda en az 26 kayıt (${M.RANK_SEEDS.length})`)
  eq(new Set(M.RANK_SEEDS.map((s) => M.rankSeedSignature(s))).size, M.RANK_SEEDS.length, 'rank: havuzda tekrar eden kayıt yok')
  let badSeeds = 0
  for (const seed of M.RANK_SEEDS) {
    if (!M.rankItemFromSeed(seed, 0)) badSeeds++
  }
  eq(badSeeds, 0, 'rank: havuzdaki HER kayıt geçerli bir sıralama üretir')
  ok(typeof M.RANK_DATA_SOURCES === 'string' && M.RANK_DATA_SOURCES.length > 40, 'rank: veri kaynakları kodda kayıtlı')
  ok(/^\d{4}-\d{2}-\d{2}$/.test(M.RANK_DATA_RETRIEVED), 'rank: veri erişim tarihi kayıtlı')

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

  // Büyükten Küçüğe = Kronolojik Sıra matematiği (yalnızca ses öneki farklı)
  const rankTl = M.buildRankTimeline(M.SAMPLE_RANK, { render: RENDER })
  const asOrder = M.buildOrderTimeline(M.rankToOrderContent(M.SAMPLE_RANK, 'tr'), { render: RENDER, audioPrefix: 'rk' })
  eq(JSON.stringify(rankTl), JSON.stringify(asOrder), 'rank: zaman çizelgesi Kronolojik Sıra ile birebir aynı')
  ok(!JSON.stringify(rankTl).includes('"o1-'), 'rank: ses anahtarları order öneki taşımaz')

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

  // Mini Sudoku: ÖĞE BAŞINA SES YOK — süreler animasyondan
  const sdTl = M.buildSudokuTimeline(M.SAMPLE_SUDOKU, { render: RENDER })
  for (const [i, it] of sdTl.items.entries()) {
    const empties = M.SUDOKU_CELLS - M.SAMPLE_SUDOKU.items[i].givens
    const expected = Math.min(
      9 * RENDER.fps,
      Math.max(2.4 * RENDER.fps, Math.round((empties * M.SUDOKU_FILL_SECONDS + M.SUDOKU_SETTLE_SECONDS + M.SUDOKU_GREEN_SECONDS) * RENDER.fps))
    )
    eq(it.end - it.revealStart, expected, `sudoku: açılış süresi hücre sayısından hesaplanır (${empties} boş)`)
  }
  const big = M.buildSudokuTimeline({ title: 'T', items: M.generateSudokuItems(2, 'easy', [], 4) }, { render: RENDER })
  const small = M.buildSudokuTimeline({ title: 'T', items: M.generateSudokuItems(2, 'ultra', [], 4) }, { render: RENDER })
  ok(small.items[0].end - small.items[0].revealStart > big.items[0].end - big.items[0].revealStart, 'sudoku: az ipucu (çok boş) → uzun açılış')

  // Kelime Tahmini: soru fazı tahmin satırı sayısından; ses varsa klibe oturur
  const w3 = M.buildWordleTimeline({ title: 'T', items: M.generateWordleItems(2, 'easy', [], 6) }, { render: RENDER })
  const w2 = M.buildWordleTimeline({ title: 'T', items: M.generateWordleItems(2, 'hard', [], 6) }, { render: RENDER })
  ok(w3.items[0].countdownStart - w3.items[0].start > w2.items[0].countdownStart - w2.items[0].start, 'wordle: 3 satırlı bulmaca 2 satırlıdan uzun düşünme süresi alır')
  ok(w2.items[0].countdownStart - w2.items[0].start >= Math.round(M.WORDLE_MIN_PROMPT_SECONDS * RENDER.fps), 'wordle: soru fazı asgari sürenin altında değil')
  ok(w3.items[0].end - w3.items[0].revealStart >= Math.round(M.WORDLE_REVEAL_FLOOR_SECONDS * RENDER.fps), 'wordle: açılış zemini korunur')
  // sesli bulmaca: soru fazı klibin gerçek uzunluğuna oturur (önizleme = MP4)
  const voiced = M.buildWordleTimeline(
    { ...M.SAMPLE_WORDLE, audio: { wd1: undefined, 'wd1-question': { kind: 'question', file: 'a/wd1-question.wav', durationSeconds: 4 } } },
    { render: RENDER }
  )
  ok(voiced.items[0].countdownStart - voiced.items[0].start >= Math.round(4 * RENDER.fps), 'wordle: sesli soru fazı klip süresini kapsar')

  // Sıradaki Sayı / Yanlış Hangisi?: açılış zemini
  const sqTl = M.buildSequenceTimeline(M.SAMPLE_SEQUENCE, { render: RENDER })
  ok(sqTl.items.every((it) => it.end - it.revealStart >= Math.round(2 * RENDER.fps)), 'sequence: açılış fazı ≥2 sn (sayı okunabilsin)')
  const foTl = M.buildFalseOneTimeline(M.SAMPLE_FALSE_ONE, { render: RENDER })
  ok(foTl.items.every((it) => it.end - it.revealStart >= Math.round(2.5 * RENDER.fps)), 'falseone: açılış fazı düzeltme cümlesini okutacak kadar uzun')

  // kavram şeridi altı yeni şablonda da çalışır (v1.5.5 ortak altyapısı)
  for (const id of IDS) {
    const plain = TL[id](SAMPLE[id], { render: RENDER })
    const withClip = TL[id]({ ...SAMPLE[id], audio: { concept: { kind: 'concept', file: 'a/c.wav', durationSeconds: 3 } } }, { render: RENDER })
    ok(withClip.introFrames > plain.introFrames, `${id}: kavram klibi girişi uzatır`)
    eq(withClip.items[0].start, withClip.introFrames, `${id}: kavram şeridiyle ilk öğe hizası korunur`)
    const off = TL[id]({ ...SAMPLE[id], audio: { concept: { kind: 'concept', file: 'a/c.wav', durationSeconds: 3 } } }, { render: M.sanitizeRender({ ...RENDER, conceptLine: false }) })
    eq(off.introFrames, plain.introFrames, `${id}: şerit kapalıyken giriş uzamaz`)
  }

  // parçalı çıktı (v1.4.0 genel bölme) altı şablonda da çalışır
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
    shell: M.SAMPLE_SHELL, clue: M.SAMPLE_CLUE, arrowword: M.SAMPLE_ARROWWORD, passaparola: M.SAMPLE_PASSAPAROLA,
    proverb: M.SAMPLE_PROVERB, myth: M.SAMPLE_MYTH, odd: M.SAMPLE_ODD, math: M.SAMPLE_MATH,
    anagram: M.SAMPLE_ANAGRAM, match: M.SAMPLE_MATCH, flag: M.SAMPLE_FLAG,
    sequence: M.SAMPLE_SEQUENCE, rank: M.SAMPLE_RANK, wordle: M.SAMPLE_WORDLE,
    sudoku: M.SAMPLE_SUDOKU, map: M.SAMPLE_MAP, falseone: M.SAMPLE_FALSE_ONE
  }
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

  // Büyükten Küçüğe: yönerge + yön okunur; cevap sırayı sayar
  const rk = V.voiceItemsFor(mk('rank'))
  const rkQ = rk.find((i) => i.key === 'rk1-question').text
  ok(/büyükten küçüğe|küçükten büyüğe/i.test(rkQ), `rank: soru yönü de söyler (${rkQ.slice(0, 80)})`)
  const rkA = rk.find((i) => i.key === 'rk1-answer').text
  ok(/1\./.test(rkA) && /2\./.test(rkA), `rank: cevap sırayı sayar (${rkA.slice(0, 80)})`)

  // Kelime Tahmini: kategori ASLA okunmaz, cevap yalnızca kelimedir
  const wd = V.voiceItemsFor(mk('wordle'))
  const wdAnswer = wd.find((i) => i.key === 'wd1-answer').text
  eq(wdAnswer, `${M.SAMPLE_WORDLE.items[0].answer.toLocaleLowerCase('tr-TR').replace(/^./, (c) => c.toLocaleUpperCase('tr-TR'))}.`, 'wordle: cevap yalnızca kelime')
  const category = M.SAMPLE_WORDLE.items[0].category
  ok(category.length > 0, 'wordle: örnek içerikte kategori var (editör alanı)')
  ok(!wd.some((i) => i.text.toLocaleUpperCase('tr-TR').includes(category)), 'wordle: kategori seslendirilmez')
  ok(wd.find((i) => i.key === 'wd1-question').text.includes(M.SAMPLE_WORDLE.items[0].guesses[0].word.toLocaleLowerCase('tr-TR').replace(/^./, (c) => c.toLocaleUpperCase('tr-TR')).slice(0, 4)), 'wordle: soru hazır tahminleri okur')

  // Mini Sudoku: ÖĞE BAŞINA SES YOK — yalnızca çağrı + kapanış (+ kavram)
  const sd = V.voiceItemsFor(mk('sudoku'))
  eq(sd.filter((i) => i.key.startsWith('sd') && i.kind === 'question').length, 0, 'sudoku: hiçbir öğe sorusu seslendirilmez')
  eq(sd.filter((i) => i.key.startsWith('sd') && i.kind === 'answer').length, 0, 'sudoku: hiçbir öğe cevabı seslendirilmez')
  eq(sd.filter((i) => i.kind === 'cta').length, 1, 'sudoku: beğen/takip çağrısı bir kez')
  eq(sd.filter((i) => i.kind === 'outro').length, 1, 'sudoku: kapanış bir kez')
  eq(sd.length, 3, 'sudoku: toplam 3 satır (kavram + çağrı + kapanış)')

  // Harita Tanı: ipucu sesi varsayılan KAPALI (Ülkeyi Bil ile aynı ayar)
  const mpOff = V.voiceItemsFor(mk('map'))
  eq(mpOff.filter((i) => i.key === 'mp1-question').length, 0, 'map: ipucu seslendirmesi kapalıyken soru klibi yok')
  ok(mpOff.some((i) => i.key === 'mp1-answer'), 'map: ülke adı cevap olarak okunur')
  eq(mpOff.find((i) => i.kind === 'cta').text, V.hostLines('tr', 'CluePaperTR').clueCta, 'map: kupür çağrısı kullanılır (ipucu akışı)')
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

  // sunucu scripti düzenlemesi altı şablonda da çalışır
  for (const id of IDS) {
    // Mini Sudoku'da öğe sesi YOK — düzenlenebilir satır çağrı satırıdır
    const key = id === 'sudoku' ? `${PREFIX[id]}1-cta` : `${PREFIX[id]}1-answer`
    const edited = V.voiceItemsFor({ ...mk(id), scriptByTemplate: { [id]: { [key]: 'Elle yazılmış cevap.' } } })
    eq(edited.find((i) => i.key === key)?.text, 'Elle yazılmış cevap.', `${id}: kullanıcı scripti otomatik metnin yerine geçer`)
  }

  // parçalı modda köprü konuşmaları (v1.4.1) altı şablonda da üretilir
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
  // dosyadaki cevap YOKSA kodda hesaplanır; kural/okunuş alanları doldurulur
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

  const fakeRank = M.runValidationLayer('rank', {
    title: 'T',
    items: [{ id: 'rk1', prompt: 'Sırala', direction: 'desc', entries: [
      { id: 'r1', label: 'A', value: 30, display: '30', rank: 3 },
      { id: 'r2', label: 'B', value: 20, display: '20', rank: 2 },
      { id: 'r3', label: 'C', value: 10, display: '10', rank: 1 }
    ] }]
  })
  eq(fakeRank.content.items[0].entries.map((e) => e.rank).join(','), '1,2,3', 'rank: dosyadaki ters rank değerleri kodda düzeltilir')

  const badRank = M.runValidationLayer('rank', {
    title: 'T',
    items: [{ id: 'rk1', prompt: 'Sırala', direction: 'desc', entries: [
      { id: 'r1', label: 'A', value: 10, display: '10' },
      { id: 'r2', label: 'B', value: 10, display: '10' },
      { id: 'r3', label: 'C', value: 5, display: '5' }
    ] }]
  })
  eq(badRank.content.items.length, 0, 'rank: beraberlik içeren kayıt düşer')
  ok(badRank.dropped.length > 0, 'rank: düşen kayıt raporlanır')

  const badWordle = M.runValidationLayer('wordle', { title: 'T', items: [{ id: 'wd1', answer: 'ZZZZZ', guesses: [], category: '' }] })
  eq(badWordle.content.items.length, 0, 'wordle: sözlükte olmayan kelime düşer')

  const leakWordle = M.runValidationLayer('wordle', {
    title: 'T',
    items: [{ id: 'wd1', answer: M.generateWordleItems(1, 'medium', [], 5)[0].answer, guesses: M.generateWordleItems(1, 'medium', [], 5)[0].guesses, category: M.generateWordleItems(1, 'medium', [], 5)[0].answer }]
  })
  ok(leakWordle.content.items.length === 0 || leakWordle.content.items[0].category === '', 'wordle: kategoriyi sızdıran ipucu temizlenir ya da öğe düşer')

  const badSudoku = M.runValidationLayer('sudoku', { title: 'T', items: [{ id: 'sd1', puzzle: [1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], solution: [] }] })
  eq(badSudoku.content.items.length, 0, 'sudoku: kuralı çiğneyen ızgara düşer')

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
  const sdLeak = M.runValidationLayer('sudoku', { title: 'T', items: M.generateSudokuItems(1, 'easy', [], 2) })
  eq(sdLeak.content.items.length, 1, 'sudoku: çözüm ızgarası sızıntı sayılmaz')
}

/* ---------- 7) TEMPLATE YÜKLE (spreadsheet/CSV) ---------- */
{
  // altı şablonun hepsi sütun belgesine + örnek dosyaya sahip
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
  }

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

  // Büyükten Küçüğe: satır grupları
  const rank = M.buildFromRows(
    [
      ['Yönerge', 'Etiket', 'Değer', 'Gösterim', 'Yön', 'Konu'],
      ['Bu gezegenleri çapına göre sırala', 'Jüpiter', '139820', '139.820 km', 'Büyükten küçüğe', 'Uzay'],
      ['Bu gezegenleri çapına göre sırala', 'Dünya', '12742', '12.742 km', 'Büyükten küçüğe', 'Uzay'],
      ['Bu gezegenleri çapına göre sırala', 'Mars', '6779', '6.779 km', 'Büyükten küçüğe', 'Uzay'],
      ['Yarım grup', 'Tek', '1', '1', 'Büyükten küçüğe', 'Uzay']
    ],
    { current: 'rank', titleFallback: '' }
  )
  ok(rank && rank.template === 'rank', 'rank: dosya sezildi')
  eq(rank.content.items.length, 1, 'rank: tam grup kabul, yarım grup düşer')
  eq(rank.content.items[0].entries.map((e) => e.rank).join(','), '1,2,3', 'rank: sıra dosya sırasına göre değil DEĞERE göre kurulur')
  eq(rank.content.items[0].direction, 'desc', 'rank: yön sütunu çözüldü')
  eq(rank.topic, 'Uzay', 'rank: Konu sütunu akar')
  // sayısal olmayan değer satırı düşürür (gerekçesiyle)
  const rankBad = M.buildFromRows(
    [
      ['Yönerge', 'Etiket', 'Değer'],
      ['Sırala', 'A', 'bilinmiyor'],
      ['Sırala', 'B', '5'],
      ['Sırala', 'C', '1']
    ],
    { current: 'rank', titleFallback: '' }
  )
  ok(!rankBad || rankBad.content.items.length === 0, 'rank: sayısal olmayan değer grubu düşürür')
  // birim YAZILABİLİR (gösterim sütunu taşır): "139.820 km" → 139820
  const rankUnit = M.buildFromRows(
    [
      ['Yönerge', 'Etiket', 'Değer', 'Gösterim'],
      ['Çapına göre sırala', 'Jüpiter', '139.820 km', '139.820 km'],
      ['Çapına göre sırala', 'Dünya', '12.742 km', '12.742 km'],
      ['Çapına göre sırala', 'Mars', '6.779 km', '6.779 km']
    ],
    { current: 'rank', titleFallback: '' }
  )
  ok(rankUnit && rankUnit.accepted === 3, 'rank: birimli değerler kabul edilir')
  eq(rankUnit?.content.items[0].entries[0].value, 139820, 'rank: TR binlik ayracı çözüldü')
  // beraberlik düşer
  const rankTie = M.buildFromRows(
    [
      ['Yönerge', 'Etiket', 'Değer'],
      ['Sırala', 'A', '10'],
      ['Sırala', 'B', '10'],
      ['Sırala', 'C', '5']
    ],
    { current: 'rank', titleFallback: '' }
  )
  ok(!rankTie || rankTie.content.items.length === 0, 'rank: beraberlik içeren grup düşer')

  // Kelime Tahmini
  const wd = M.buildFromRows(
    [
      ['Kelime', 'Tahminler', 'Tür', 'Konu'],
      ['MARTI', 'ARMUT | KAVUN | LİMON', 'Hayvan', 'Kelimeler'],
      ['ZZZZZ', 'ARMUT | KAVUN', 'Yok', 'Kelimeler'],
      ['KİTAP', 'SALON | BEYAZ', 'Okul', 'Kelimeler']
    ],
    { current: 'wordle', titleFallback: '' }
  )
  ok(wd && wd.template === 'wordle', 'wordle: dosya sezildi')
  eq(wd.accepted, 1, 'wordle: yalnızca tek anlamlı çözülen bulmaca kabul')
  eq(wd.content.items[0].answer, 'MARTI', 'wordle: cevap korundu')
  eq(wd.content.items[0].guesses.length, 3, 'wordle: üç tahmin satırı kuruldu')
  ok(wd.issues.some((s) => /ZZZZZ/.test(s)), 'wordle: sözlükte olmayan kelime gerekçesiyle raporlandı')
  ok(wd.issues.some((s) => /KİTAP|belirsiz|Belirsiz/.test(s)), 'wordle: belirsiz bulmaca gerekçesiyle raporlandı')

  // Mini Sudoku
  const sdPuzzle = M.generateSudokuItems(1, 'easy', [], 42)[0]
  const sd = M.buildFromRows(
    [
      ['Bulmaca', 'Çözüm', 'Konu'],
      [sdPuzzle.puzzle.map((v) => (v === 0 ? '.' : String(v))).join(' '), '', 'Bulmaca'],
      ['1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0', '', 'Bulmaca']
    ],
    { current: 'sudoku', titleFallback: '' }
  )
  ok(sd && sd.template === 'sudoku', 'sudoku: dosya sezildi')
  eq(sd.accepted, 1, 'sudoku: geçerli ızgara kabul, bozuk ızgara düştü')
  eq(sd.content.items[0].puzzle.join(''), sdPuzzle.puzzle.join(''), 'sudoku: nokta boş hücre sayıldı')
  eq(M.countSolutions(sd.content.items[0].puzzle, 3), 1, 'sudoku: içe aktarılan bulmacanın tek çözümü var')
  // dosyadaki çözüm denetlenir
  const sdWrong = M.buildFromRows([['Bulmaca', 'Çözüm'], [sdPuzzle.puzzle.join(' '), '1111111111111111']], { current: 'sudoku', titleFallback: '' })
  ok(!sdWrong || sdWrong.accepted === 0, 'sudoku: yanlış çözüm sütunu satırı düşürür')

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
    ['wordle', ['Şablon', 'Kelime', 'Tahminler']],
    ['sudoku', ['Şablon', 'Bulmaca']],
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
  eq(M.detectTemplate(M.mapHeaders(['Bulmaca']), 'quiz'), 'sudoku', 'detect: Bulmaca sütunu → Mini Sudoku')
  eq(M.detectTemplate(M.mapHeaders(['Tahminler', 'Kelime']), 'quiz'), 'wordle', 'detect: Tahminler sütunu → Kelime Tahmini')
  eq(M.detectTemplate(M.mapHeaders(['İfade 1', 'İfade 2', 'İfade 3', 'Yanlış']), 'quiz'), 'falseone', 'detect: İfade sütunları → Yanlış Hangisi?')
  eq(M.detectTemplate(M.mapHeaders(['Yönerge', 'Etiket', 'Değer', 'Gösterim']), 'quiz'), 'rank', 'detect: Yönerge+Etiket+Gösterim → Büyükten Küçüğe')
  eq(M.detectTemplate(M.mapHeaders(['Yönerge', 'Etiket', 'Değer', 'Yön']), 'quiz'), 'rank', 'detect: Yön sütunu → Büyükten Küçüğe')
  // Gösterim/Yön YOKSA hücre içeriği karar verir: ölçüler → rank, yıllar → order
  const rankRows = [['Sırala', 'Jüpiter', '139820'], ['Sırala', 'Dünya', '12742'], ['Sırala', 'Mars', '6779']]
  const yearRows = [['Sırala', 'Rönesans', '1400'], ['Sırala', 'Sanayi Devrimi', '1760'], ['Sırala', 'Cumhuriyet', '1923']]
  const bareCols = M.mapHeaders(['Yönerge', 'Etiket', 'Değer'])
  eq(M.detectTemplate(bareCols, 'quiz', rankRows), 'rank', 'detect: birimsiz BÜYÜK sayılar → Büyükten Küçüğe')
  eq(M.detectTemplate(bareCols, 'quiz', yearRows), 'order', 'detect: yıl biçimli değerler → Kronolojik Sıra')
  eq(M.detectTemplate(bareCols, 'rank'), 'rank', 'detect: aktif şablon Büyükten Küçüğe ise korunur')
  eq(M.detectTemplate(M.mapHeaders(['Kod', 'Ülke']), 'map'), 'map', 'detect: aktif şablon haritayken Kod → Harita Tanı')
  // eski şablonların sezgisi BOZULMADI (regresyon)
  eq(M.detectTemplate(M.mapHeaders(['Soru', 'A Değer', 'B Değer']), 'quiz'), 'duel', 'detect regresyon: düello')
  eq(M.detectTemplate(M.mapHeaders(['Komut', 'Etiket', 'Yıl']), 'quiz'), 'order', 'detect regresyon: kronolojik sıra')
  eq(M.detectTemplate(M.mapHeaders(['İşlem']), 'quiz'), 'math', 'detect regresyon: hızlı işlem')
  eq(M.detectTemplate(M.mapHeaders(['Kod', 'Ülke']), 'flag'), 'flag', 'detect regresyon: ülkeyi bil')
  eq(M.detectTemplate(M.mapHeaders(['İpucu', 'Cevap', 'Yön']), 'crossword'), 'crossword', 'detect regresyon: kare bulmaca')
  // hata raporu yeni şablonların kurallarını da anlatıyor
  const report = M.importFailureReport([['Bilinmeyen'], ['x']], 'sequence')
  ok(report.length > 40, 'import: çözümlenemeyen dosya için ayrıntılı rapor')
  const emptyReport = M.importFailureReport([['Dizi'], ['', '']], 'sequence')
  ok(/geçerli değil|HİÇBİR/i.test(emptyReport), 'import: hiçbir satır geçerli değilse net mesaj')
}

/* ---------- 8) UI KABLOLAMASI ---------- */
{
  const lp = read('src/renderer/components/LeftPanel.tsx')
  for (const id of ALL_IDS) ok(lp.includes(`id: '${id}'`), `LeftPanel'de ${id} kartı`)
  eq((lp.match(/^    id: '/gm) ?? []).length, 21, 'LeftPanel 21 şablon kartı listeler')

  const pp = read('src/renderer/components/PreviewPanel.tsx')
  for (const id of IDS) {
    ok(pp.includes(`${id}: ${VIDEO[id]} as unknown as AnyComp`), `PreviewPanel COMPOSITIONS'ta ${id} → ${VIDEO[id]}`)
    ok(pp.includes(`if (template === '${id}') return ${COMPOSITION[id].replace('Reel', '')}Timeline`.replace('buildSequence', 'buildSequence')) || pp.includes(`build${id === 'falseone' ? 'FalseOne' : id[0].toUpperCase() + id.slice(1)}Timeline(content as never, opts)`), `PreviewPanel zaman çizelgesi dalı ${id}`)
  }
  eq((pp.match(/as unknown as AnyComp/g) ?? []).length, 21, 'PreviewPanel 21 kompozisyon eşler')

  const root = read('src/video/Root.tsx')
  for (const id of IDS) {
    ok(root.includes(`id="${COMPOSITION[id]}"`), `Root.tsx'te ${COMPOSITION[id]} kompozisyonu`)
    ok(root.includes(`component={${VIDEO[id]}`), `Root.tsx'te ${VIDEO[id]} bileşeni`)
    ok(root.includes(`calculateMetadata`), 'Root.tsx calculateMetadata kullanıyor')
  }
  eq((root.match(/<Composition/g) ?? []).length, 21, 'Root.tsx 21 kompozisyon tanımlar')

  const rp = read('src/renderer/components/RightPanel.tsx')
  for (const id of IDS) {
    const editor = { sequence: 'SequenceEditor', rank: 'RankEditor', wordle: 'WordleEditor', sudoku: 'SudokuEditor', map: 'MapEditor', falseone: 'FalseOneEditor' }[id]
    ok(rp.includes(`const ${editor}`) && rp.includes(`<${editor} />`), `RightPanel ${editor} tanımlı ve bağlı`)
  }
  ok(rp.includes('isLocalTemplate(template)'), 'RightPanel yerel şablon kararını kayıt defterinden verir')
  ok(rp.includes('LOCAL_HELP'), 'RightPanel yerel şablon açıklamaları kayıt defterinde')
  for (const id of IDS) ok(rp.includes(`${id}:`), `RightPanel LOCAL_HELP içinde ${id} açıklaması var`)
  eq((rp.match(/<IntroFields \/>/g) ?? []).length, 21, 'RightPanel 21 editörün hepsinde giriş kartı alanları')
  ok(rp.includes("template === 'map'"), 'RightPanel: Harita Tanı ipucu ayarlarını paylaşır')

  const store = read('src/renderer/store.ts')
  for (const id of IDS) {
    const slot = id
    ok(store.includes(`${slot}: { ...clone(SAMPLE_`), `store: ${id} başlangıç yuvası`)
    ok(store.includes(`case '${id}':`), `store: ${id} dalı (patchContent/rawSlotFor)`)
  }
  for (const setter of ['setSequence', 'setRank', 'setWordle', 'setSudoku', 'setMap', 'setFalseOne']) {
    ok(store.includes(`${setter}:`), `store: ${setter} tanımlı`)
  }
  for (const gen of ['generateSequenceItems', 'generateRankItems', 'generateWordleItems', 'generateSudokuItems', 'generateMapItems', 'generateFalseOneItems']) {
    ok(store.includes(gen), `store: ${gen} çağrılıyor`)
  }
  ok(store.includes('isLocalTemplate(template)'), 'store: generate() yerel şablonları AI yoluna sokmaz')
  for (const p of Object.values(PREFIX)) ok(store.includes(`\`${p}\${i + 1}\``) || store.includes(`'${p}1-cta'`), `store: ${p} ses anahtarları üretiliyor`)

  const ea = read('src/main/services/exportAudio.ts')
  for (const id of IDS) ok(ea.includes(`case '${id}':`), `exportAudio.timelineFor ${id} dalı`)

  const cp = read('src/shared/contentPipeline.ts')
  for (const id of IDS) ok(cp.includes(`case '${id}':`), `contentPipeline ${id} doğrulama dalı`)
  ok(cp.includes('V16_TEMPLATES'), 'contentPipeline: v1.6.0 şablon listesi tek yerde')

  // video bileşenleri
  for (const id of IDS) {
    const f = `src/video/${VIDEO[id]}.tsx`
    ok(exists(f), `${f} var`)
    const src = read(f)
    ok(src.includes(`audioPrefix="${PREFIX[id]}"`), `${VIDEO[id]}: ses öneki ${PREFIX[id]}`)
    if (id === 'rank') {
      // Büyükten Küçüğe kendi zaman çizelgesini KURMAZ — OrderVideo'ya devreder
      ok(!/\bbuild\w*Timeline\(/.test(src), 'RankVideo: kendi zaman çizelgesini uydurmaz (OrderVideo hesaplar)')
    } else {
      ok(src.includes('Timeline(') || src.includes('timeline ='), `${VIDEO[id]}: zaman çizelgesi ortak kaynaktan`)
    }
    ok(/layout\?: LayoutProps/.test(src), `${VIDEO[id]}: taşıma modu prop'u`)
    ok(src.includes('lang?:') && src.includes('channel?:'), `${VIDEO[id]}: dil + kanal prop'ları`)
  }
  // Büyükten Küçüğe yeni bir animasyon İCAT ETMEZ — Kronolojik Sıra'yı sarar
  const rv = read('src/video/RankVideo.tsx')
  ok(rv.includes('<OrderVideo'), 'RankVideo: OrderVideo bileşenini sarar (aynı şerit animasyonu)')
  ok(rv.includes('rankToOrderContent'), 'RankVideo: içeriği order biçimine çevirir')
  ok(rv.includes('statusHint'), 'RankVideo: yön etiketini durum şeridinde gösterir')
  ok(!/interpolate\(/.test(rv), 'RankVideo: kendi kare matematiğini uydurmaz')
  // OrderVideo genelleştirildi (eski davranış bozulmadan)
  const ov = read('src/video/OrderVideo.tsx')
  ok(ov.includes('audioPrefix') && ov.includes('statusHint') && ov.includes('formatLabelOverride'), 'OrderVideo: genel önek/durum/etiket prop\'ları')
  ok(ov.includes("(audioPrefix ?? 'o')"), 'OrderVideo: varsayılan önek "o" (Kronolojik Sıra davranışı bozulmadı)')
  // Harita Tanı silueti BAŞTAN gösterir (bulanıklaştırma yok)
  const mv = read('src/video/MapVideo.tsx')
  ok(!/blur|Blur|pixel|unblurFrames/i.test(mv), 'MapVideo: bulanıklaştırma/pikselleştirme YOK (siluet baştan görünür)')
  ok(mv.includes('mapShapeSvgPath'), 'MapVideo: siluet paketteki veriden çizilir')
  ok(mv.includes('countryCluesFor') && mv.includes('countryClueStamps'), 'MapVideo: ipuçları ortak motordan + ortak damga kareleri')
  ok(mv.includes('SimpleFrame'), 'MapVideo: ortak SimpleFrame iskeleti')
  // Kelime Tahmini kategoriyi ÇİZMEZ
  const wv = read('src/video/WordleVideo.tsx')
  ok(!/entry\.category|entry\?\.category/.test(wv), 'WordleVideo: kategori ipucu ekranda çizilmez')
  ok(wv.includes('marks'), 'WordleVideo: renkler öğedeki kod hesabından gelir')
  // Yanlış Hangisi? düzeltmeyi yalnızca ekranda gösterir
  const fv = read('src/video/FalseOneVideo.tsx')
  ok(fv.includes('correction'), 'FalseOneVideo: düzeltme cümlesi ekranda')
  ok(fv.includes('SimpleFrame'), 'FalseOneVideo: ortak SimpleFrame iskeleti')
  // Mini Sudoku dolma animasyonu zaman çizelgesiyle aynı modeli kullanır
  const sv = read('src/video/SudokuVideo.tsx')
  ok(sv.includes('SUDOKU_FILL_SECONDS') && sv.includes('SUDOKU_SETTLE_SECONDS'), 'SudokuVideo: dolma süreleri ortak sabitlerden')
  ok(sv.includes('SimpleFrame'), 'SudokuVideo: ortak SimpleFrame iskeleti')
  // Sıradaki Sayı
  const sqv = read('src/video/SequenceVideo.tsx')
  ok(sqv.includes('SimpleFrame') && sqv.includes('answer'), 'SequenceVideo: ortak iskelet + cevap açılışı')
}

/* ---------- 9) SÜRÜM ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  eq(pkg.version, '1.6.0', 'package.json 1.6.0')
  eq(M.APP_VERSION, '1.6.0', 'bundle APP_VERSION 1.6.0')
  ok(/APP_VERSION = '1\.6\.0'/.test(read('src/shared/version.ts')), 'version.ts 1.6.0')
  ok(/Paper-Reel-Studio-Setup-v1\.6\.0/.test(read('src/shared/version.ts')), 'kurulum adı v1.6.0')
  eq(M.INSTALLER_BASENAME, 'Paper-Reel-Studio-Setup-v1.6.0', 'INSTALLER_BASENAME v1.6.0')
  const wf = read('.github/workflows/release-windows.yml')
  ok(wf.includes('v125.test.mjs'), 'workflow v125 kapısını koşuyor')
  ok(wf.includes('v124.test.mjs') && wf.includes('v119.test.mjs'), 'eski kapılar korunuyor')
  ok(/Gate 25\/25/.test(wf), 'workflow 25 kapı etiketliyor')
  const readme = read('README.md')
  ok(/1\.6\.0/.test(readme) || /21/i.test(readme), 'README v1.6.0 / 21 şablondan söz ediyor')
}

console.log(fail === 0 ? 'v125: PASS (v1.6.0 — altı yeni yerel şablon)' : `v125: ${fail} FAIL`)
process.exit(fail === 0 ? 0 : 1)
