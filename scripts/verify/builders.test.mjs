import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const VERIFY_DIR = process.env.VERIFY_DIR ?? path.resolve('.verify')
const M = await import(pathToFileURL(path.join(VERIFY_DIR, 'builders.mjs')).href)
const opts = { render: M.DEFAULT_RENDER }
const badOpts = [undefined, {}, { render: undefined }, { render: { fps: 'otuz', introSeconds: null, countdownSeconds: -5, revealSeconds: {} } }]
const cases = [
  ['quiz', M.buildQuizTimeline, M.SAMPLE_QUIZ],
  ['crossword', (c, o) => { const p = M.prepareCrossword(c); return M.buildCrosswordTimeline({ ...c, clues: p.clues }, o) }, M.SAMPLE_CROSSWORD],
  ['duel', M.buildDuelTimeline, M.SAMPLE_DUEL],
  ['order', M.buildOrderTimeline, M.SAMPLE_ORDER],
  ['clue', M.buildClueTimeline, M.SAMPLE_CLUE],
  ['passaparola', M.buildPassaparolaTimeline, M.SAMPLE_PASSAPAROLA]
]
const garbage = [
  {}, null, undefined, { questions: null }, { items: null }, { rounds: null }, { clues: null },
  { questions: [null, { options: null }] }, { items: [{ a: null }] },
  { clues: [{ answer: null, clue: undefined }] }, { audio: null }, { audio: { 'q1-question': { durationSeconds: 'uzun' } } },
  { title: 42, questions: [{ id: 1, question: 2, options: [{ text: 3, correct: 'evet' }] }] },
  { rounds: null }, { rounds: [{ letter: 'ZZ', rule: 'sideways', clue: '', answer: '' }] },
  { wheelSize: -9, rounds: [{ letter: 'b', rule: 'contains', clue: 'tanım', answer: 'kitap' }] },
  { wheelSize: 999, rounds: [{ letter: 'Ç', rule: 'starts', clue: 'ç', answer: 'ÇANTA' }, { letter: 'Ç', rule: 'starts', clue: 'ç2', answer: 'ÇORAP' }] }
]
let fail = 0
for (const [name, fn, sample] of cases) {
  // 1) varsayılan veri
  const t0 = fn(sample, opts)
  if (!(t0.totalFrames > 0 && t0.items.length > 0)) { console.log('FAIL default', name); fail++ }
  // 2) bozuk/eksik içerik x bozuk render ayarı
  for (const g of garbage) {
    for (const o of badOpts) {
      try {
        const t = fn(g, o)
        if (!Number.isFinite(t.totalFrames) || t.totalFrames <= 0) { console.log('FAIL finite', name, JSON.stringify(g)?.slice(0, 40)); fail++ }
      } catch (err) {
        console.log('THROW', name, String(g && g.questions ? 'questions' : JSON.stringify(g)?.slice(0, 40)), err.message.split('\n')[0]); fail++
      }
    }
  }
  // 3) normalize edilmiş şekil her zaman geçerli
  const template = name === 'crossword' ? 'crossword' : name
  for (const g of garbage) {
    const norm = M.normalizeContent(template, g)
    const t = name === 'crossword' ? (() => { const p = M.prepareCrossword(norm); return M.buildCrosswordTimeline({ ...norm, clues: p.clues }, opts) })() : fn(norm, opts)
    if (!Number.isFinite(t.totalFrames) || t.totalFrames <= 0) { console.log('FAIL normalized', name); fail++ }
  }
  console.log(`✓ ${name}: default ${t0.items.length} öğe / ${t0.totalFrames} kare · ${garbage.length * badOpts.length} bozuk girdi + ${garbage.length} normalize turu hatasız`)
}
// bilgi çarkı: TAM alfabe halkası (TR Ğ hariç 28, EN 26), tekil harfler
for (const g of [{}, null, undefined, ...garbage]) {
  try {
    const letters = M.wheelLetters(g ?? {}, 'tr')
    if (!Array.isArray(letters) || letters.length !== 28) { console.log('FAIL wheel TR boyutu', letters.length); fail++ }
    if (letters.includes('Ğ')) { console.log('FAIL wheel TR Ğ içermemeli'); fail++ }
    if (new Set(letters).size !== letters.length) { console.log('FAIL wheel tekrarlı harf'); fail++ }
    const rounds = M.sanitizeRounds(g ?? {}, 'tr')
    if (!Array.isArray(rounds) || rounds.length > 28) { console.log('FAIL sanitizeRounds'); fail++ }
    if (rounds.some((r) => !r.letter || !r.clue || !r.answer)) { console.log('FAIL round boş alan'); fail++ }
    if (rounds.some((r) => r.letter === 'Ğ')) { console.log('FAIL round Ğ harfi'); fail++ }
  } catch (e) { console.log('THROW bilgicarki', e.message.split('\n')[0]); fail++ }
}
{
  const tr = M.wheelLetters(M.SAMPLE_PASSAPAROLA, 'tr')
  const en = M.wheelLetters(M.SAMPLE_PASSAPAROLA, 'en')
  if (tr.length !== 28 || tr.includes('Ğ')) { console.log('FAIL TR çark 28 harf (Ğ hariç) olmalı', tr.join(' ')); fail++ }
  if (en.length !== 26 || en[0] !== 'A' || en[25] !== 'Z') { console.log('FAIL EN çark A–Z 26 harf olmalı'); fail++ }
  const trExpected = ['A','B','C','Ç','D','E','F','G','H','I','İ','J','K','L','M','N','O','Ö','P','R','S','Ş','T','U','Ü','V','Y','Z']
  if (tr.join() !== trExpected.join()) { console.log('FAIL TR alfabe sırası', tr.join(' ')); fail++ }
  console.log(`✓ bilgi çarkı: TR 28 harf (Ğ yok) · EN 26 harf · çark her zaman tam alfabe`)
  if (M.wheelLetters(M.SAMPLE_PASSAPAROLA, 'tr').join() !== tr.join()) { console.log('FAIL bilgi çarkı determinizm'); fail++ }
  const rounds = M.sanitizeRounds(M.SAMPLE_PASSAPAROLA, 'tr')
  if (rounds.length !== M.SAMPLE_PASSAPAROLA.rounds.length) { console.log('FAIL bilgi çarkı tur kaybı'); fail++ }
  // v1.1.1: TEK kural — harfle başlar; her cevap ATANDIĞI harfle başlar
  if (!rounds.every((r) => r.rule === 'starts')) { console.log('FAIL bilgi çarkı kuralı (tek kural: starts)'); fail++ }
  if (!rounds.every((r) => r.answer.startsWith(r.letter))) { console.log('FAIL her cevap harfiyle başlamıyor', JSON.stringify(rounds)); fail++ }
  if (M.normalizeLetter('i', 'tr') !== 'İ' || M.normalizeLetter('ı', 'tr') !== 'I') { console.log('FAIL Türkçe i/İ eşlemesi'); fail++ }
  if (M.normalizeLetter('ğ', 'tr') !== 'G' && M.normalizeLetter('Ğ', 'tr') !== 'G') { console.log('FAIL Ğ → G eşlemesi'); fail++ }
  if (M.ruleLabel({ letter: 'B', rule: 'starts' }, 'tr') !== 'B harfiyle başlar') { console.log('FAIL ruleLabel TR'); fail++ }
  // v1.1.1: contains etiketi kalktı — eski kural değeri bile 'starts' etiketi üretir
  if (M.ruleLabel({ letter: 'B', rule: 'contains' }, 'en') !== 'Starts with B') { console.log('FAIL ruleLabel EN'); fail++ }
  // wheelPositions: 360°/N eşit açı, 12 yönünden saat yönüne
  const pos = M.wheelPositions(tr, rounds)
  let posFail = 0
  pos.forEach((p, i) => {
    const angle = -Math.PI / 2 + (i / tr.length) * Math.PI * 2
    if (Math.abs(p.x - Math.cos(angle)) > 1e-9 || Math.abs(p.y - Math.sin(angle)) > 1e-9) posFail++
    if (Math.abs(Math.hypot(p.x, p.y) - 1) > 1e-9) posFail++
  })
  if (Math.abs(pos[0].x) > 1e-9 || Math.abs(pos[0].y + 1) > 1e-9) posFail++ // 12 yönü tam üstte
  if (posFail) { console.log('FAIL wheelPositions geometri', posFail); fail += posFail }
  else console.log('✓ bilgi çarkı geometri: birim çember, 12 yönü başlangıç, saat yönü, eşit açı')
  console.log('✓ bilgi çarkı: kural-cevap tutarlılığı + Ğ→G eşlemesi doğrulandı')
}

// prepareCrossword doğrudan çöp ile
for (const g of garbage) {
  try { M.prepareCrossword(g) } catch (e) { console.log('THROW prepareCrossword', e.message.split('\n')[0]); fail++ }
}
// sürüm tek kaynak: package.json ile shared/version.ts aynı olmalı
{
  const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'))
  if (pkg.version !== M.APP_VERSION) { console.log('FAIL sürüm uyuşmuyor', pkg.version, M.APP_VERSION); fail++ }
  else console.log(`✓ sürüm: package.json = shared/version.ts = ${M.APP_VERSION} · kurulum adı ${M.INSTALLER_BASENAME}.exe`)
}

console.log(fail === 0 ? 'BUILDERS TEST OK' : `BUILDERS TEST FAIL (${fail})`)
process.exit(fail ? 1 : 0)
