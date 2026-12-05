/**
 * v1.4.2 doğrulama kapısı:
 *   1) CSV/ayraç ayrıştırıcı: ; , \t sezgisi + tırnak/kaçış.
 *   2) Başlık eşleme: TR/EN eşanlamlılar (soru/ipucu/cevap/yon/harf/siklar/
 *      kategori/yil/etiket/komut/ad soyad/a-b değer).
 *   3) Şablon sezme + satır→öğe inşası: quiz (doğru şık eşleşmesi), crossword
 *      (yön), passaparola, clue, duel, order (4'lü grup + rank); bozuk/boş
 *      satırlar atlanır ve sayacı raporlanır.
 *   4) Katlamalı Kullanıldı anahtarları: usedKeysFor İ/I Ş/S Ğ/G Ü/U Ö/O Ç/C;
 *      entryMatchesItem diyakritik varyantlarıyla eşleşir.
 *   5) Kaynak bağları: Template Yükle düğmesi + gizli input, store importFile
 *      + compose-SONRASI bloke filtresi (kök neden fixi), csv kodlama fallback.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v114.test.mjs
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

/* ---------- 1) ayrıştırıcı ---------- */
{
  const csv = 'Soru;Cevap\r\n"Türkçe, noktalı";TABAK\r\nİkinci soru;KAHVE'
  const rows = M.parseDelimited(csv)
  ok(rows.length === 3 && rows[1][0] === 'Türkçe, noktalı', `tırnak içinde ayraç korunur: ${JSON.stringify(rows[1])}`)
  const tsv = 'soru\tcevap\na\tb'
  ok(M.parseDelimited(tsv)[1][1] === 'b', 'sekme ayracı')
  ok(M.parseDelimited('')[0] === undefined, 'boş metin → boş matris')
}

/* ---------- 2) başlık eşleme ---------- */
{
  const cols = M.mapHeaders(['Soru', 'Şıklar', 'Cevap', 'Kategori'])
  ok(cols.question === 0 && cols.options === 1 && cols.answer === 2 && cols.title === 3, `TR başlıklar: ${JSON.stringify(cols)}`)
  const cols2 = M.mapHeaders(['İpucu', 'Yanıt', 'Harf', 'Yön'])
  ok(cols2.clue === 0 && cols2.answer === 1 && cols2.letter === 2 && cols2.direction === 3, 'ipucu/yanıt/harf/yön')
  const cols3 = M.mapHeaders(['Komut', 'Etiket', 'Yıl'])
  ok(cols3.prompt === 0 && cols3.label === 1 && cols3.year === 2, 'komut/etiket/yıl')
  const cols4 = M.mapHeaders(['Clue', 'Answer', 'Direction'])
  ok(cols4.clue === 0 && cols4.answer === 1 && cols4.direction === 2, 'EN başlıklar')
}

/* ---------- 3) sezme + inşa ---------- */
{
  const quizMatrix = [
    ['Soru', 'Şıklar', 'Cevap'],
    ['Hangisi sıcak içecektir?', 'Su|Kahve|Cola|Ayran', 'Kahve'],
    ['Bozuk satır', 'tekşık', 'X']
  ]
  const q = M.buildFromRows(quizMatrix, { current: 'quiz', titleFallback: 'dosya' })
  // v1.5.2: bozuk satır (tek şık) artık ATLANMAZ — cevap şıkkı korunur,
  // kalan şıklar düzenlenebilir yer tutucu olarak kurulur (taslağa dönüşür)
  ok(q?.template === 'quiz' && q.accepted === 2 && q.skipped === 0, `quiz inşa + bozuk satır → taslak: ${q?.accepted}/${q?.skipped}`)
  const qs = q?.content.questions ?? []
  ok(qs[1] && qs[1].options.length >= 2 && qs[1].options[0].correct === true, 'taslak satırda cevap doğru şık olarak korunur')
  const q0 = q?.content.questions?.[0]
  ok(q0?.options?.[1]?.correct === true, 'doğru şık cevap sütunundan eşleşir')

  const crossMatrix = [
    ['İpucu', 'Cevap', 'Yön'],
    ['Başkent', 'ANKARA', 'dikey'],
    ['Liman şehri', 'İZMİR', 'yatay'],
    ['', '', '']
  ]
  const c = M.buildFromRows(crossMatrix, { current: 'crossword', titleFallback: 'f' })
  ok(c?.template === 'crossword' && c.content.clues.length === 2, 'crossword inşa')
  ok(c.content.clues[0].direction === 'down' && c.content.clues[1].direction === 'across', 'yon sütunu eşlenir')

  const passMatrix = [
    ['Harf', 'İpucu', 'Cevap'],
    ['K', 'Sabah içeceği', 'KAHVE'],
    ['T', 'Fincan altlığı', 'TABAK']
  ]
  const p = M.buildFromRows(passMatrix, { current: 'quiz', titleFallback: 'f' })
  ok(p?.template === 'passaparola', 'harf sütunu çarkı sezdirir')

  const clueMatrix = [
    ['İpucu', 'Ad Soyad'],
    ['Ünlü kaleci', 'RÜŞTÜ REÇBER']
  ]
  const k = M.buildFromRows(clueMatrix, { current: 'clue', titleFallback: 'f' })
  ok(k?.template === 'clue' && k.content.items[0].name === 'RÜŞTÜ REÇBER', 'ünlü tanı inşa')

  const duelMatrix = [
    ['Soru', 'A', 'B'],
    ['Hangisi fazla?', '3', '5']
  ]
  const d = M.buildFromRows(duelMatrix, { current: 'duel', titleFallback: 'f' })
  ok(d?.template === 'duel' && d.content.items[0].b.value === 5, 'düello değer sütunları')

  const orderMatrix = [
    ['Komut', 'Etiket', 'Yıl'],
    ['Kahve zincirlerini sırala', 'Kurukahveci', '1871'],
    ['Kahve zincirlerini sırala', 'Nescafe', '1938'],
    ['Kahve zincirlerini sırala', 'Starbucks', '1971'],
    ['Kahve zincirlerini sırala', 'Third wave', '2002'],
    ['Eksik grup', 'A', '1'],
    ['Eksik grup', 'B', '2']
  ]
  const o = M.buildFromRows(orderMatrix, { current: 'order', titleFallback: 'f' })
  ok(o?.template === 'order' && o.content.items.length === 1, '4lü olmayan grup atlanır')
  ok(o.content.items[0].entries.find((e) => e.label === 'Nescafe').rank === 2, 'rank yıl sırasından')

  ok(M.buildFromRows([['x'], ['y']], { current: 'quiz', titleFallback: 'f' }) === null, 'tanınmayan sütunlar → null')
}

/* ---------- 4) katlamalı Kullanıldı anahtarları ---------- */
{
  const keys = M.usedKeysFor('İSTANBUL, Şehircilik!  ĞÜÇ', 'IŞIK')
  ok(keys.qKey === 'istanbul sehircilik guc' || keys.qKey === 'istanbul sehircilik guc', `katlama: ${keys.qKey}`)
  ok(keys.aKey === 'isik', `İ/I katlama: ${keys.aKey}`)
  const entry = { key: 'istanbul sehircilik guc', qKey: 'istanbul sehircilik guc', aKey: 'isik', text: 'İstanbul şehircilik', answer: 'IŞIK', template: 'quiz', usedAt: 1, count: 1 }
  const cand1 = M.usedKeysFor('İSTANBUL, Şehircilik! ĞÜÇ', 'ışık')
  ok(M.entryMatchesItem(entry, cand1.qKey, cand1.aKey) === true, 'diyakritik varyantı geçmişle eşleşir')
  const cand2 = M.usedKeysFor('baska soru', 'IŞIK')
  ok(M.entryMatchesItem(entry, cand2.qKey, cand2.aKey) === true, 'cevap tarafı katlamalı eşleşir')
}

/* ---------- 5) kaynak bağları ---------- */
{
  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(/Template Yükle \(xlsx \/ xls \/ csv\)/.test(rp), 'Template Yükle düğmesi')
  ok(/accept=\{SPREADSHEET_ACCEPT\}/.test(rp) && /type="file"/.test(rp), 'gizli yerel dosya seçici')
  const store = read('src/renderer/store.ts')
  // v1.4.2: dosya adı (titleFallback) artık hiçbir alanda kullanılmaz
  ok(/applyImportMatrix: async \(matrix, _titleFallback\) =>/.test(store), 'store applyImportMatrix aksiyonu')
  ok(/introTopic: built\.topic \|\| ''/.test(store), 'Giriş Konusu yalnız "Konu" sütunundan (dosya adı asla)')
  ok(/readSpreadsheetRows\(/.test(rp), 'dosya okuma renderer tarafında')
  ok(/buildFromRows\(matrix/.test(store) && /runValidationLayerShared\(/.test(store), 'ithal içerik ortak katmandan geçer')
  ok(/const safeItems = composed\.items\.filter/.test(store) && /pinnedSet2\.has\(id\)/.test(store), 'compose-SONRASI bloke filtresi (pin hariç)')
  const imp = read('src/renderer/importSpreadsheet.ts')
  ok(/windows-1254/.test(imp) && /XLSX\.read/.test(imp), 'xlsx + csv kodlama fallback')
  const builder = read('src/shared/importBuilder.ts')
  ok(/HEADER_SYNONYMS/.test(builder) && /detectTemplate/.test(builder), 'başlık sözlüğü + sezici')
}

/* ---------- 6) sürüm ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  ok(pkg.version === '1.5.2' && /APP_VERSION = '1\.5\.2'/.test(ver), 'sürüm 1.5.2')
  ok(/Paper-Reel-Studio-Setup-v1\.5\.2/.test(ver), 'kurulum adı v1.5.2')
}

console.log(fail === 0 ? 'V114 OK — tüm kapılar yeşil' : `V114 FAIL (${fail})`)
process.exit(fail === 0 ? 0 : 1)
