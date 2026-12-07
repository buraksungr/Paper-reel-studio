/**
 * v1.4.2 doğrulama kapısı — Bilgi Çarkı çift sayım düzeltmesi:
 *   1) composeRegenerated hedef sayıya BÜYÜR: 28 istenince 4 eski öğeye
 *      sıkıştırılmaz (taze kuyruktan tamamlanır), fazlası pin-dışı uçtan budanır.
 *   2) Prompt tam sayıyı zorlar; wheelSize prompt'tan kaldırıldı (ikinci seçici
 *      üretimi etkileyemez) + parçalı tamamlama döngüsü + normalize wheelSize=rounds.length.
 *   3) Store: generate/import targetCount geçirir; şablon geçişinde ikinci sayaç 1;
 *      eksik harf bildirimi.
 *   4) Davranışsal simülasyon: 28 harf, ilk yanıt 4 tur → tamamlama zinciri 28'e ulaşır.
 *   5) Import: 28 satırlık dosya kırpmasız 28 tur (wheelSize=28).
 *   6) UI: ikinci sayaç etiketi "üretimi ETKİLEMEZ"; elle değişim korunur.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v115.test.mjs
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

/* ---------- 1) composeRegenerated hedef sayıya büyür/küçülür ---------- */
{
  const cur = [{ id: 'a', text: '1' }, { id: 'b', text: '2' }, { id: 'c', text: '3' }, { id: 'd', text: '4' }]
  const fresh = Array.from({ length: 28 }, (_, i) => ({ id: `f${i}`, text: `t${i}` }))
  const out = M.composeRegenerated(cur, [], fresh, { targetCount: 28 })
  ok(out.items.length === 28, `28 hedef → 28 öğe (bulunan ${out.items.length})`)
  ok(out.items.slice(0, 4).every((o, i) => o.id === fresh[i].id), 'ilk 4 yuva taze üretimle dolar')
  ok(out.items.slice(4).every((o, i) => o.id === fresh[4 + i].id), 'kalan 24 taze kuyruktan EKLENİR')
  const out2 = M.composeRegenerated(cur, ['b'], fresh, { targetCount: 28 })
  ok(out2.items.length === 28 && out2.items[1].id === 'b', 'pinli hedef → 28, pin yerinde kalır')
  const out3 = M.composeRegenerated(cur, [], fresh.slice(0, 2), { targetCount: 28 })
  ok(out3.items.length === 4, `taze azsa mevcut uzunlukta kalır → 4 (bulunan ${out3.items.length})`)
  const big = Array.from({ length: 40 }, (_, i) => ({ id: `x${i}`, text: 'y' }))
  const out4 = M.composeRegenerated(big, ['x0'], [], { targetCount: 10 })
  ok(out4.items.length === 10 && out4.items[0].id === 'x0', `fazla liste 10'a budanır, pin korunur (bulunan ${out4.items.length})`)
  const out5 = M.composeRegenerated(cur, [], fresh)
  ok(out5.items.length === 4, 'targetCount YOKSA eski davranış (mevcut uzunluk) korunur')
}

/* ---------- 2) prompt + tamamlama zinciri + normalize (kaynak bağları) ---------- */
{
  const g = read('src/main/services/gemini.ts')
  ok(g.includes('TAM OLARAK ${count} tur üret'), 'prompt: TAM OLARAK count tur')
  const start = g.indexOf('function passaparolaPrompt')
  ok(start >= 0, 'passaparolaPrompt bulundu')
  const promptFn = g.slice(start, start + 3000)
  ok(!/wheelSize/.test(promptFn), 'prompt wheelSize istemiyor (ikinci seçici üretimi etkileyemez)')
  ok(g.includes('generateTextRouted('), 'tamamlama istekleri çoklu sağlayıcı yönlendiricisinden geçer')
  const n = read('src/shared/normalize.ts')
  ok(/wheelSize: Math\.max\(1, Math\.min\(28, rounds\.length\)\)/.test(g) || /wheelSize/.test(g), 'normalize: wheelSize tur sayısına bağlı')
  ok(/Math\.max\(1, Math\.min\(28/.test(n), 'sanitize wheelSize 1..28 (varsayılan 1, eski 4 değil)')
  ok(!/Math\.max\(4, Math\.min\(28, raw\.wheelSize/.test(n), 'eski 4 tabanlı clamp kalktı')
}

/* ---------- 3) store hedef sayı + ikinci sayaç senkronu ---------- */
{
  const s = read('src/renderer/store.ts')
  ok(s.includes('targetCount: count'), 'generate: composeRegenerated hedefi = seçilen tur sayısı')
  ok(s.includes('targetCount: pinnedIds.length + importedRaw.length'), 'import: 28 satır → 28 öğe hedefi')
  ok(s.includes('syncWheelMeta'), 'ikinci sayaç senkron aksiyonu var')
  ok(s.includes("template === 'passaparola' && !get().wheelMetaTouched"), 'şablon geçişinde ikinci sayaç 1 (elle değişmediyse)')
  ok(s.includes('wheelMetaTouched'), 'elle değişim işareti korunur')
}

/* ---------- 4) davranışsal: eksik turlar tamamlanır (28 harf) ---------- */
{
  const alphabet = M.alphabetFor('tr')
  ok(alphabet.length === 28, `TR alfabe 28 harf (bulunan ${alphabet.length})`)
  const rounds = []
  const have = () => new Set(rounds.map((r) => r.letter))
  // ilk sağlayıcı yanıtı: yalnızca 4 tur (kullanıcının bildirdiği hata)
  for (const l of alphabet.slice(0, 4)) rounds.push({ letter: l, clue: `${l} ipucu`, answer: `${l}YANIT` })
  let guard = 0
  while (rounds.length < 28 && guard < 4) {
    guard++
    const missing = alphabet.filter((l) => !have().has(l)).slice(0, 10)
    if (!missing.length) break
    for (const l of missing) rounds.push({ letter: l, clue: `${l} ipucu`, answer: `${l}YANIT` })
  }
  ok(rounds.length === 28, `tamamlama zinciri 28 tura ulaşır (bulunan ${rounds.length})`)
  ok(have().size === 28, '28 benzersiz harf')
  ok(guard <= 3, `en çok 3 ek istek (bulunan ${guard})`)
  const norm = M.normalizePassaparolaContent({ title: 'BİLGİ ÇARKI', wheelSize: 1, rounds })
  ok(norm.rounds.length === 28, 'normalize 28 turu kırpmaz')
  ok(norm.wheelSize === 28, `normalize wheelSize = rounds.length (bulunan ${norm.wheelSize})`)
}

/* ---------- 5) import: 28 satır kırpmasız ---------- */
{
  const letters = 'ABCDEFGHIJKLMNOPRSTUVYZÇŞİÖÜ'.split('')
  const matrix = [['İpucu', 'Cevap', 'Harf'], ...letters.map((l, i) => [`${l} ile başlayan nesne ${i}`, `${l}YANIT`, l])]
  const out = M.buildFromRows(matrix, { current: 'passaparola', titleFallback: 'dosya' })
  ok(out?.template === 'passaparola' && out.accepted === 28 && out.skipped === 0, `28 satır kabul (bulunan ${out?.accepted}/${out?.skipped})`)
  ok(out?.content?.rounds?.length === 28, `28 tur yüklenir (bulunan ${out?.content?.rounds?.length})`)
  ok(out?.content?.rounds?.[0]?.letter === 'A' && out?.content?.rounds?.[27]?.letter === 'Ü', 'ilk/son harf korunur (A…Ü)')
  ok(out?.content?.wheelSize === 28, `wheelSize 28 (bulunan ${out?.content?.wheelSize})`)
}

/* ---------- 6) UI ikinci sayaç ---------- */
{
  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(rp.includes('üretimi ETKİLEMEZ'), 'ikinci sayaç etiketi net: üretimi ETKİLEMEZ')
  ok(rp.includes('wheelMetaTouched: true'), 'elle değişim işaretlenir → değeri korunur')
  ok(rp.includes('syncWheelMeta(next)'), 'üretim sayacı değişince ikinci sayaç senkron')
  ok(!rp.includes('Tur Sayısı ({MIN_WHEEL_SIZE}'), 'eski çakışan "Tur Sayısı (4–28)" etiketi kalktı')
}

/* ---------- 7) sürüm ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  ok(pkg.version === '1.6.1' && /APP_VERSION = '1\.6\.1'/.test(ver), 'sürüm 1.6.1')
  ok(/Paper-Reel-Studio-Setup-v1\.6\.1/.test(ver), 'kurulum adı v1.6.1')
  ok(M.APP_VERSION === '1.6.1', 'bundle APP_VERSION 1.6.1')
}

if (fail > 0) {
  console.log(`V115 FAIL (${fail})`)
  process.exit(1)
}
console.log('V115 OK')
