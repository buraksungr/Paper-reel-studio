/**
 * v1.2.1 doğrulama kapısı:
 *   1) Cevap sızıntısı doğrulayıcısı: doğrudan alt dizi, kelime eşleşmesi ve
 *      gövde/çekim/yumuşama çakışmaları (tr-TR + diyakritik katlama).
 *   2) Pipeline: sızıntılı öğe editöre/önizlemeye ulaşmadan düşer (raporlu).
 *   3) Kullanıldı geçmişi: qKey/aKey ayrı anahtarlar; entryMatchesItem soru
 *      VEYA cevap tarafıyla eşleşir; eski kayıtlar geriye uyumlu.
 *   4) Kaynak bağları: prompt sızıntı yasağı, store sert filtresi + export
 *      damgası, UI doğru-şık cevabı ile rozet eşleşmesi.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v113.test.mjs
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

/* ---------- 1) sızıntı doğrulayıcısı ---------- */
{
  //_spec örneği: ipucu cevabı birebir içeriyor
  const leak1 = M.findLeak('Fincanı koyduğumuz küçük tabak', 'TABAK')
  ok(leak1.leaked === true, `doğrudan sızıntı yakalanır: ${JSON.stringify(leak1)}`)
  // çekim ekli biçim (tabağı → tabak, k→ğ yumuşaması)
  ok(M.findLeak('Fincanı koyduğumuz küçük tabağı', 'TABAK').leaked === true, 'çekimli biçim (tabağı) yakalanır')
  // çoğul + ek: kahveler → kahve
  ok(M.findLeak('Sabah kahveleri tek kelimeyle', 'KAHVE').leaked === true, 'çoğul gövde (kahveleri) yakalanır')
  // büyük/küçük + diyakritik farkı önemsenmez
  ok(M.findLeak('ŞEKERlikte duran beyaz küpler', 'şeker').leaked === true, 'diyakritik/büyük-küçük katlanır')
  // temiz ipucu reddedilmez
  ok(M.findLeak('Fincanın altında duran porselen altlık', 'TABAK').leaked === false, 'temiz ipucu kabul edilir')
  ok(M.findLeak('Türkiye’nin başkenti', 'ANKARA').leaked === false, 'alakasız ipucu kabul edilir')
  // 4 karakter altı cevaplar sızıntı denetimi dışında (yanlış pozitif önlemi)
  ok(M.findLeak('İki harfli not', 'LA').leaked === false, 'kısa cevaplar denetim dışı')
  // gövde üretimi
  ok(M.stemsOf('tabağı').some((s) => s === 'tabag'), `stemsOf çekim soyar: ${M.stemsOf('tabağı').join()}`)
  ok(M.foldTr('Çelik-İş, ŞUBELERİ!') === 'celikis subeleri', 'foldTr diyakritik + noktalama')
}

/* ---------- 2) pipeline sızıntılı öğeyi düşürür ---------- */
{
  const cross = {
    title: 'K',
    cols: 9,
    rows: 9,
    clues: [
      { id: 'c1', direction: 'across', number: 0, clue: 'Fincanı koyduğumuz küçük tabak', answer: 'TABAK' },
      { id: 'c2', direction: 'down', number: 0, clue: 'Türkiye’nin başkenti', answer: 'ANKARA' }
    ]
  }
  const pipe = M.runValidationLayer('crossword', cross, {})
  ok(pipe.content.clues.length === 1 && pipe.content.clues[0].id === 'c2', `sızıntılı kelime düşer (${pipe.content.clues.length} kaldı)`)
  ok(pipe.dropped.some((d) => d.includes('sızıntı')), 'düşürme raporu sızıntıyı etiketler')

  const pass = {
    title: 'Ç',
    wheelSize: 7,
    rounds: [
      { id: 'p1', letter: 'T', rule: 'starts', clue: 'Tabak yani fincan altlığı', answer: 'TABAK' },
      { id: 'p2', letter: 'K', rule: 'starts', clue: 'Sabah içilen sıcak içecek', answer: 'KAHVE' }
    ]
  }
  const pp = M.runValidationLayer('passaparola', pass, {})
  ok(pp.content.rounds.length === 1 && pp.content.rounds[0].answer === 'KAHVE', 'çarkta sızıntılı tur düşer')
}

/* ---------- 3) Kullanıldı qKey/aKey ---------- */
{
  const entry = { key: 'kahve nasıl demlenir', qKey: 'kahve nasıl demlenir', aKey: 'cezve', text: 'Kahve nasıl demlenir?', answer: 'CEZVE', template: 'quiz', usedAt: 1, count: 1 }
  ok(M.entryMatchesItem(entry, 'kahve nasıl demlenir', 'baska') === true, 'soru tarafı eşleşir')
  ok(M.entryMatchesItem(entry, 'baska soru', 'cezve') === true, 'cevap tarafı eşleşir')
  ok(M.entryMatchesItem(entry, 'baska soru', 'baska cevap') === false, 'ilgisiz öğe eşleşmez')
  // eski biçim (qKey yok) geriye uyumlu
  const legacy = { key: 'kahve nasıl demlenir', qKey: '', aKey: '', text: 'Kahve nasıl demlenir?', template: 'quiz', usedAt: 1, count: 1 }
  ok(M.entryMatchesItem(legacy, 'kahve nasıl demlenir', '') === true, 'eski kayıtlar birleşik anahtarla eşleşir')
  // birleştirme: qKey/aKey korunur
  let h = M.mergeUsedEntry([], { key: 'k', qKey: 'k', aKey: 'a', text: 'S', answer: 'A', template: 'quiz', usedAt: 1 })
  ok(h[0].qKey === 'k' && h[0].aKey === 'a', 'kayıt qKey/aKey saklar')
}

/* ---------- 4) kaynak bağları ---------- */
{
  const gem = read('src/main/services/gemini.ts')
  ok(/leakRuleBlock\(/.test(gem), 'prompt sızıntı yasağı eki bağlı')
  const store = read('src/renderer/store.ts')
  ok(/const isBlocked = /.test(store) && /findLeak\(v\.text, v\.answer\)/.test(store), 'store: sızıntı + geçmiş sert filtresi')
  ok(/freshRaw/.test(store) && /!isBlocked\(freshView\[i\]/.test(store), 'birleştirmeden önce bloke öğeler atılır')
  ok(/usedKeysFor\(v\.text, v\.answer\)/.test(store), 'export damgası qKey/aKey yazar')
  ok(/entryMatchesItem\(e, qKey, aKey\)/.test(store), 'toggleUsed qKey/aKey ile çalışır')
  ok(/key: keys\.qKey \|\| keys\.aKey \|\| e\.key/.test(store), 'eski kayıtlar migrate edilir')
  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(/entryMatchesItem\(e, qKey, aKey\)/.test(rp), 'rozet soru VEYA cevap eşleşmesiyle yanar')
  ok(/answer=\{q\.options\.find\(\(o\) => o\.correct\)\?\.text/.test(rp), 'quiz rozeti doğru şık üzerinden eşleşir')
  const items = read('src/shared/contentItems.ts')
  ok(/const correct = options\.find\(\(o\) => o\?\.correct === true\)/.test(items), 'quiz öğe cevabı doğru şıktır')
}

/* ---------- 5) sürüm ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  ok(pkg.version === '1.4.1' && /APP_VERSION = '1\.4\.1'/.test(ver), 'sürüm 1.4.1')
  ok(/Paper-Reel-Studio-Setup-v1\.4\.1/.test(ver), 'kurulum adı v1.4.1')
}

console.log(fail === 0 ? 'V113 OK — tüm kapılar yeşil' : `V113 FAIL (${fail})`)
process.exit(fail === 0 ? 0 : 1)
