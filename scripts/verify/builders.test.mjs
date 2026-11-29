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
  ['shell', M.buildShellTimeline, M.SAMPLE_SHELL],
  ['clue', M.buildClueTimeline, M.SAMPLE_CLUE]
]
const garbage = [
  {}, null, undefined, { questions: null }, { items: null }, { rounds: null }, { clues: null },
  { questions: [null, { options: null }] }, { items: [{ a: null }] }, { rounds: [{ speed: '???', swaps: -3, seed: 'x' }] },
  { clues: [{ answer: null, clue: undefined }] }, { audio: null }, { audio: { 'q1-question': { durationSeconds: 'uzun' } } },
  { title: 42, questions: [{ id: 1, question: 2, options: [{ text: 3, correct: 'evet' }] }] }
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
// prepareCrossword doğrudan çöp ile
for (const g of garbage) {
  try { M.prepareCrossword(g) } catch (e) { console.log('THROW prepareCrossword', e.message.split('\n')[0]); fail++ }
}
console.log(fail === 0 ? 'BUILDERS TEST OK' : `BUILDERS TEST FAIL (${fail})`)
process.exit(fail ? 1 : 0)
