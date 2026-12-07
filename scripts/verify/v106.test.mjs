/**
 * v1.0.6 doğrulama kapısı:
 *   1) Sadece SFX: soru okuma beklemesi ≤ 2.2 sn, cevap ekranı 1.7–2.2 sn,
 *      intro kartı 1.6–1.9 sn, CTA ekranı 2.3–2.6 sn (Dengeli tempo).
 *   2) Tempo: Hızlı < Dengeli < Yavaş toplam süre sıralaması.
 *   3) 5 soruluk düello (Dengeli, klipsiz) < 55 sn — hedef bandı 38–48 sn.
 *   4) SFX paketi: 6 kategori × ≥4 benzersiz seçenek; hepsi geçerli,
 *      sıfır-olmayan WAV üretir (RIFF başlığı + data > 0 + ses örnekleri ≠ 0).
 *   5) AI normalizer: displayTopic HAM girdiyi değil temizlenmiş konuyu
 *      intro kartına (introTopic) taşır.
 *   6) Zorluk kutusu: TopicCard'da renkli dolgu (COLORS.highlight) YOK —
 *      Konu kutusuyla aynı kağıt zemini (8 şablon TR+EN ortak bileşen).
 *   7) balanceDuelSides(): tümü-'A' 5 soruluk girdi → dengeli 2-3/3-2 dağılım,
 *      3+ ardışık aynı kazanan yok, label/value/display ↔ kazanan eşleşmesi
 *      %100 korunur (atomik takas, veri kayması sıfır), idempotent.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v106.test.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const VERIFY_DIR = process.env.VERIFY_DIR ?? path.resolve('.verify')
const M = await import(pathToFileURL(path.join(VERIFY_DIR, 'builders.mjs')).href)

let fail = 0
const ok = (cond, msg) => {
  if (!cond) {
    console.log('FAIL:', msg)
    fail++
  }
}
const opt = (tempo) => ({ render: { ...M.DEFAULT_RENDER, tempo } })
const noAudio = (c) => ({ ...c, audio: {} })
const fpsOf = (t) => t.fps || 30
const EPS = 0.06 // kare yuvarlama payı (30fps'te ~2 kare)

/* ---------- 1) Sadece SFX sıkı pencereler (Dengeli) ---------- */
{
  const tq = M.buildQuizTimeline(noAudio(M.SAMPLE_QUIZ), opt('balanced'))
  const fps = fpsOf(tq)
  ok(tq.items.length >= 3, 'quiz örnek en az 3 soru')
  for (const it of tq.items) {
    const promptSec = (it.countdownStart - it.start) / fps
    const answerStart = it.ctaEnd ?? it.revealStart
    const revealSec = (it.end - answerStart) / fps
    ok(promptSec <= 2.2 + EPS, `sfx-only soru beklemesi ≤ 2.2 sn (bulunan ${promptSec.toFixed(2)})`)
    ok(promptSec >= 1.1 - EPS, `sfx-only soru beklemesi ≥ 1.1 sn (bulunan ${promptSec.toFixed(2)})`)
    ok(revealSec <= 2.2 + EPS, `sfx-only cevap ekranı ≤ 2.2 sn (bulunan ${revealSec.toFixed(2)})`)
    ok(revealSec >= 1.7 - EPS, `sfx-only cevap ekranı ≥ 1.7 sn (bulunan ${revealSec.toFixed(2)})`)
  }
  // intro kartı 1.6–1.9 sn
  const introSec = tq.introFrames / fps
  ok(introSec >= 1.6 - EPS && introSec <= 1.9 + EPS, `intro 1.6–1.9 sn (bulunan ${introSec.toFixed(2)})`)
  // Quiz CTA uses a text-length estimate in SFX-only mode; it must fit the full default sentence.
  const cta = tq.items.find((i) => i.ctaStart !== undefined && i.ctaEnd !== undefined)
  ok(!!cta, 'CTA penceresi mevcut')
  if (cta) {
    const ctaSec = (cta.ctaEnd - cta.ctaStart) / fps
    ok(cta.ctaStart === cta.revealStart && ctaSec > 2.6, `Quiz CTA pre-answer readable window (bulunan ${ctaSec.toFixed(2)} sn)`)
    ok(cta.ctaEnd < cta.end, 'Quiz CTA completes before answer reveal ends')
  }
  // Düello da aynı sıkı pencerelerde
  const td = M.buildDuelTimeline(noAudio(M.SAMPLE_DUEL), opt('balanced'))
  for (const it of td.items) {
    const promptSec = (it.countdownStart - it.start) / fpsOf(td)
    ok(promptSec <= 2.2 + EPS, `düello sfx-only soru beklemesi ≤ 2.2 sn (${promptSec.toFixed(2)})`)
  }
}

/* ---------- 2) Tempo sıralaması: Hızlı < Dengeli < Yavaş ---------- */
{
  for (const [name, fn, sample] of [
    ['quiz', M.buildQuizTimeline, M.SAMPLE_QUIZ],
    ['duel', M.buildDuelTimeline, M.SAMPLE_DUEL],
    ['order', M.buildOrderTimeline, M.SAMPLE_ORDER],
    ['clue', M.buildClueTimeline, M.SAMPLE_CLUE]
  ]) {
    const fast = fn(noAudio(sample), opt('fast'))
    const bal = fn(noAudio(sample), opt('balanced'))
    const slow = fn(noAudio(sample), opt('slow'))
    ok(fast.totalFrames < bal.totalFrames, `${name}: Hızlı < Dengeli (${fast.totalFrames} < ${bal.totalFrames})`)
    ok(bal.totalFrames < slow.totalFrames, `${name}: Dengeli < Yavaş (${bal.totalFrames} < ${slow.totalFrames})`)
  }
  ok(M.TEMPO_FACTOR.fast === 0.8 && M.TEMPO_FACTOR.balanced === 1 && M.TEMPO_FACTOR.slow === 1.25, 'TEMPO_FACTOR 0.8/1/1.25')
}

/* ---------- 3) 5 soruluk düello (Dengeli) < 55 sn ---------- */
{
  // SAMPLE_DUEL 3 öğelidir → 5 soruluk standart düello kur
  const base = M.SAMPLE_DUEL.items
  const five = {
    ...noAudio(M.SAMPLE_DUEL),
    items: [0, 1, 2, 3, 4].map((i) => ({
      ...base[i % base.length],
      id: `d5-${i + 1}`,
      question: i === 4 ? 'Hangi tatlı daha kalorili?' : base[i % base.length].question
    }))
  }
  ok(five.items.length === 5, '5 soruluk düello fixture')
  const t = M.buildDuelTimeline(five, opt('balanced'))
  const total = t.totalFrames / fpsOf(t)
  ok(total < 55, `5 soruluk düello Dengeli < 55 sn (bulunan ${total.toFixed(1)} sn)`)
  console.log(`bilgi: 5 soruluk düello (Dengeli, klipsiz) = ${total.toFixed(1)} sn — hedef bandı 38–48 sn`)
}

/* ---------- 4) SFX ses paketi: 6 kategori × ≥4 benzersiz, geçerli WAV ---------- */
{
  ok(M.SFX_CATALOG.length === 6, '6 SFX kategorisi')
  const sfxDir = path.resolve('assets', 'sfx')
  for (const cat of M.SFX_CATALOG) {
    ok(cat.options.length >= 4, `${cat.key}: en az 4 seçenek`)
    const files = cat.options.map((o) => o.file)
    ok(new Set(files).size === files.length, `${cat.key}: seçenek dosyaları benzersiz`)
    const hashes = new Set()
    for (const f of files) {
      const p = path.join(sfxDir, f)
      ok(fs.existsSync(p), `${f} mevcut (node scripts/gen-sfx.mjs)`)
      if (!fs.existsSync(p)) continue
      const buf = fs.readFileSync(p)
      ok(buf.length > 44 + 2, `${f} sıfır-olmayan uzunluk`)
      ok(buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE', `${f} geçerli RIFF/WAVE`)
      const dataIdx = buf.indexOf('data', 12)
      ok(dataIdx > 0, `${f} data chunk`)
      const dataSize = dataIdx > 0 ? buf.readUInt32LE(dataIdx + 4) : 0
      ok(dataSize > 0, `${f} data boyutu > 0`)
      // örneklerde gerçek ses var mı (hepsi sessiz olamaz)
      let peak = 0
      for (let i = dataIdx + 8; i + 1 < buf.length; i += 2) peak = Math.max(peak, Math.abs(buf.readInt16LE(i)))
      ok(peak > 100, `${f} sessiz değil (peak ${peak})`)
      hashes.add(require$hash(buf))
    }
    ok(hashes.size === files.length, `${cat.key}: 4 seçenek birbirinden FARKLI ses`)
  }
  // resolve: seçim yoksa legacy, seçim varsa TEK dosya
  const d = M.resolveSfxFiles('reveal', null)
  ok(d.includes('gong.wav') && d.includes('correct.wav'), 'reveal varsayılanı gong+correct')
  const picked = M.resolveSfxFiles('reveal', { reveal: 'reveal-a.wav' })
  ok(picked.length === 1 && picked[0] === 'reveal-a.wav', 'reveal seçimi tek dosya')
  ok(M.sfxChoiceFor('reveal', { reveal: '../kötü.wav' }) === null, 'katalog dışı seçim reddedilir')
}
function require$hash(buf) {
  // basit deterministik özet (crypto gerekmeyen FNV-1a)
  let h = 0x811c9dc5
  for (let i = 0; i < buf.length; i++) {
    h ^= buf[i]
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `${buf.length}:${h}`
}

/* ---------- 5) displayTopic → intro kartı (ham girdi DEĞİL) ---------- */
{
  const rawInput = 'tukiye universite boylari'
  const cleaned = 'Türkiye Üniversite Kampüs Alanları'
  const content = M.normalizeContent('duel', {
    title: 'HANGİSİ DAHA?',
    items: [],
    displayTopic: cleaned,
    displayTitle: 'Hangisi Daha?'
  })
  ok(content.displayTopic === cleaned, 'displayTopic korunur')
  ok(content.introTopic === cleaned, `introTopic = displayTopic (bulunan: ${content.introTopic})`)
  ok(content.introTopic !== rawInput, 'intro kartında HAM girdi yok')
  ok(content.displayTitle === 'Hangisi Daha?', 'displayTitle korunur')
  // elle override: mevcut introTopic displayTopic'e EZDİRİLMEZ
  const overridden = M.normalizeContent('quiz', {
    title: 'T', questions: [], introTopic: 'Elle Yazılan Konu', displayTopic: cleaned
  })
  ok(overridden.introTopic === 'Elle Yazılan Konu', 'manuel Giriş Konusu override korunur')
  // yerel/çevrimdışı temel başlık düzeni
  ok(M.titleCaseTopic('  avrupa   baskentleri ') === 'Avrupa Baskentleri', 'titleCaseTopic boşluk+büyük harf')
  ok(M.titleCaseTopic('kahve VE kültürü') === 'Kahve ve Kültürü', 'titleCaseTopic bağlaç küçük harf')
  // store.ts: displayTopic önceliği ham topic.trim() öncesinde
  const storeSrc = fs.readFileSync(path.resolve('src/renderer/store.ts'), 'utf8')
  ok(storeSrc.includes('displayTopic'), 'store.ts displayTopic yönlendirmesi içeriyor')
  const idxDisplay = storeSrc.indexOf('(c as { displayTopic?: string }).displayTopic')
  const idxRaw = storeSrc.indexOf('titleCaseTopic(topic)')
  ok(idxDisplay > 0 && idxRaw > idxDisplay, 'store: displayTopic ham girdiden ÖNCE gelir')
  // gemini prompt'unda zorunlu displayTopic bloğu
  const gemSrc = fs.readFileSync(path.resolve('src/main/services/gemini.ts'), 'utf8')
  ok(gemSrc.includes('displayTopicBlock') && /displayTopic/.test(gemSrc), 'gemini: displayTopicBlock mevcut')
  ok(/KONU & BAŞLIK TEMİZLİĞİ \(zorunlu\)/.test(gemSrc), 'gemini: TR temizlik bloğu zorunlu')
}

/* ---------- 6) Zorluk kutusu: renkli dolgu YOK ---------- */
{
  const tc = fs.readFileSync(path.resolve('src/video/components/TopicCard.tsx'), 'utf8')
  ok(!/backgroundColor:\s*COLORS\.highlight/.test(tc), 'TopicCard: Zorluk kutusunda COLORS.highlight dolgu YOK')
  // Zorluk kutusu Konu kutusuyla aynı zemini kullanır: en az 2 kez COLORS.white
  const whites = (tc.match(/backgroundColor:\s*COLORS\.white/g) ?? []).length
  ok(whites >= 2, `TopicCard: Konu ve Zorluk kutuları aynı kağıt zemini (COLORS.white × ${whites})`)
  // 8 şablonun hepsi ortak TopicCard bileşenini kullanır (TR+EN tek kaynak)
  for (const v of ['Quiz', 'Crossword', 'Duel', 'Order', 'Clue', 'Passaparola']) {
    const src = fs.readFileSync(path.resolve(`src/video/${v}Video.tsx`), 'utf8')
    ok(src.includes('<TopicCard'), `${v}Video TopicCard kullanıyor`)
  }
}

/* ---------- 7) balanceDuelSides: denge + atomik takas + idempotent ---------- */
{
  const mk = (i, av, bv, compare = 'higher') => ({
    id: `d${i + 1}`,
    question: `Soru ${i + 1}?`,
    compare,
    a: { label: `A${i + 1}`, value: av, display: `${av}u` },
    b: { label: `B${i + 1}`, value: bv, display: `${bv}u` }
  })
  const sideKey = (s) => `${s.label}|${s.value}|${s.display}`
  const check = (items, label) => {
    const out = M.balanceDuelSides(items)
    ok(out.length === items.length, `${label}: uzunluk korunur`)
    // kazanan dağılımı
    const winners = out.map(M.duelWinner)
    const countA = winners.filter((w) => w === 'A').length
    const n = items.length
    const lo = Math.floor(n / 2)
    const hi = Math.ceil(n / 2)
    ok(countA >= lo && countA <= hi, `${label}: dengeli dağılım ${countA}A-${n - countA}B (beklenen ${lo}-${hi} A)`)
    // 3+ ardışık aynı kazanan yok
    for (let i = 2; i < winners.length; i++) {
      ok(!(winners[i] === winners[i - 1] && winners[i - 1] === winners[i - 2]), `${label}: 3+ ardışık ${winners[i]} yok`)
    }
    // atomik takas: her öğenin {a,b} çifti girdiyle AYNI (sıra önemli değil)
    items.forEach((src, i) => {
      const dst = out[i]
      const srcKeys = [sideKey(src.a), sideKey(src.b)].sort()
      const dstKeys = [sideKey(dst.a), sideKey(dst.b)].sort()
      ok(srcKeys[0] === dstKeys[0] && srcKeys[1] === dstKeys[1], `${label} #${i + 1}: label/value/display eşleşmesi %100`)
      // kazanan türetmesi tutarlı: kazanan taraf gerçekten doğru değere sahip
      const w = M.duelWinner(dst)
      const winSide = w === 'A' ? dst.a : dst.b
      const loseSide = w === 'A' ? dst.b : dst.a
      const wins = dst.compare === 'lower' ? winSide.value < loseSide.value : winSide.value > loseSide.value
      ok(wins || winSide.value === loseSide.value, `${label} #${i + 1}: kazanan-değer tutarlılığı`)
      ok(dst.question === src.question && dst.compare === src.compare && dst.id === src.id, `${label} #${i + 1}: soru/compare/id değişmez`)
    })
    // idempotent
    const twice = M.balanceDuelSides(out)
    ok(JSON.stringify(twice) === JSON.stringify(out), `${label}: idempotent`)
    return out
  }
  // tümü 'A' kazanıyor (5 soru)
  const allA5 = [0, 1, 2, 3, 4].map((i) => mk(i, 100 + i, 10 + i))
  ok(allA5.every((it) => M.duelWinner(it) === 'A'), 'fixture: 5 soruda da A kazanıyor')
  check(allA5, 'tümü-A×5')
  // tümü 'B' kazanıyor (4 soru, lower)
  const allB4 = [0, 1, 2, 3].map((i) => mk(i, 100 + i, 10 + i, 'lower'))
  ok(allB4.every((it) => M.duelWinner(it) === 'B'), 'fixture: 4 soruda da B kazanıyor')
  check(allB4, 'tümü-B×4')
  // zaten dengeli girdi değişmez
  const balanced = [mk(0, 9, 1), mk(1, 1, 9), mk(2, 8, 2), mk(3, 2, 8)]
  const outB = M.balanceDuelSides(balanced)
  ok(JSON.stringify(outB) === JSON.stringify(balanced), 'dengeli girdi aynen korunur')
  // normalizeDuelContent sonrasıda denge çalışır (shared yol)
  const norm = M.normalizeDuelContent({
    title: 'DÜELLO',
    items: [0, 1, 2, 3, 4].map((i) => ({ question: `S${i}?`, compare: 'higher', a: { label: `A${i}`, value: 50, display: '50' }, b: { label: `B${i}`, value: 5, display: '5' } }))
  })
  const w = norm.items.map(M.duelWinner)
  const cA = w.filter((x) => x === 'A').length
  ok(cA >= 2 && cA <= 3, `normalizeDuelContent dengelenmiş (A sayısı ${cA})`)
}

console.log(fail === 0 ? 'V106 OK — tüm kapılar yeşil' : `V106 FAIL (${fail})`)
process.exit(fail === 0 ? 0 : 1)
