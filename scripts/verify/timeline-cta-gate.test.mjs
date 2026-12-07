import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
const dir = process.env.VERIFY_DIR ?? path.resolve('.verify')
const M = await import(pathToFileURL(path.join(dir, 'builders.mjs')).href)
const opts = { render: M.DEFAULT_RENDER }
const three = (content, field) => ({ ...content, [field]: Array.from({ length: 3 }, (_, i) => content[field]?.[i] ?? content[field]?.[0]).filter(Boolean), audio: {} })
const cases = [
  ['quiz', M.buildQuizTimeline, three(M.SAMPLE_QUIZ, 'questions')],
  ['crossword', (c, o) => { const p=M.prepareCrossword(c); return M.buildCrosswordTimeline({ ...c, clues: p.clues.slice(0,3) }, o) }, { ...M.SAMPLE_CROSSWORD, clues: M.SAMPLE_CROSSWORD.clues.slice(0,3), audio: {} }],
  ['duel', M.buildDuelTimeline, three(M.SAMPLE_DUEL, 'items')], ['order', M.buildOrderTimeline, three(M.SAMPLE_ORDER, 'items')],
  ['clue', M.buildClueTimeline, three(M.SAMPLE_CLUE, 'items')], ['passaparola', M.buildPassaparolaTimeline, three(M.SAMPLE_PASSAPAROLA, 'rounds')],
  ['proverb', M.buildProverbTimeline, three(M.SAMPLE_PROVERB, 'items')], ['myth', M.buildMythTimeline, three(M.SAMPLE_MYTH, 'items')],
  ['odd', M.buildOddTimeline, three(M.SAMPLE_ODD, 'items')], ['anagram', M.buildAnagramTimeline, three(M.SAMPLE_ANAGRAM, 'items')],
  ['match', M.buildMatchTimeline, three(M.SAMPLE_MATCH, 'items')], ['flag', M.buildFlagTimeline, three(M.SAMPLE_FLAG, 'items')],
  ['sequence', M.buildSequenceTimeline, three(M.SAMPLE_SEQUENCE, 'items')], ['map', M.buildMapTimeline, three(M.SAMPLE_MAP, 'items')],
  ['falseone', M.buildFalseOneTimeline, three(M.SAMPLE_FALSE_ONE, 'items')]
]
for (const [name, build, content] of cases) {
  for (const [mode, partIndex, expectCta] of [['unpartitioned', undefined, true], ['part1-of-2', 1, true], ['part2-of-2', 2, false]]) {
    const input = { ...content, ...(partIndex === undefined ? {} : { partIndex, partCount: 2 }) }
    const timeline = build(input, opts)
    assert.equal(timeline.items.length, 3, `${name}/${mode}: three items`)
    for (const item of timeline.items) {
      const answerStart = item.ctaEnd ?? item.revealStart
      assert.ok(item.end - answerStart > 0, `${name}/${mode}/item${item.index+1}: answer phase positive`)
      if (item.ctaStart !== undefined) {
        assert.ok(item.ctaEnd > item.ctaStart, `${name}/${mode}: CTA phase positive`)
        assert.ok(item.ctaEnd <= answerStart && answerStart === item.ctaEnd, `${name}/${mode}: CTA ends before answer phase starts`)
        assert.equal(M.countdownEndOf(item), item.ctaStart, `${name}/${mode}: countdown ends at CTA`)
      }
    }
    const ctas = timeline.items.filter((i) => i.ctaStart !== undefined)
    assert.equal(ctas.length, expectCta ? 1 : 0, `${name}/${mode}: CTA count`)
    if (expectCta) assert.equal(ctas[0].index, 0, `${name}/${mode}: CTA only first item`)
  }
  const ctaKey = { quiz:'q1-cta', crossword:'c1-cta', duel:'d1-cta', order:'o1-cta', clue:'k1-cta', passaparola:'p1-cta', proverb:'pv1-cta', myth:'my1-cta', odd:'od1-cta', anagram:'an1-cta', match:'ma1-cta', flag:'fl1-cta', sequence:'sq1-cta', map:'mp1-cta', falseone:'fo1-cta' }[name]
  const withTts = { ...content, audio: { [ctaKey]: { kind:'cta', file:'cta.wav', durationSeconds:4.2 } } }
  const spokenTimeline = build(withTts, opts)
  const first = spokenTimeline.items[0]
  const cardFrames = first.ctaEnd - first.ctaStart
  const voiceFrames = Math.round(4.2 * spokenTimeline.fps)
  assert.ok(cardFrames >= voiceFrames && cardFrames - voiceFrames <= Math.round(0.5 * spokenTimeline.fps), `${name}: CTA TTS window + <=0.5s tail`)
  assert.equal(M.countdownEndOf(first), first.ctaStart, `${name}: no empty countdown-to-CTA frames`)
  const silentFirst = build(content, opts).items[0]
  const silentCardSeconds = (silentFirst.ctaEnd - silentFirst.ctaStart) / spokenTimeline.fps
  assert.ok(silentCardSeconds >= 3 && silentCardSeconds <= 4, `${name}: SFX-only CTA estimate is 3–4 seconds`)
  console.log(`✓ ${name}: three-item answer windows, CTA placement and TTS timing across unpartitioned/part1/part2`)
}

// Heart badge and card share the same CTA phase boundary: card mounts on ctaStart,
// while the CTA badge is shown/hidden from that same phase (zero-frame handoff).
const directCards = new Set(['quiz','crossword','duel','order','clue','passaparola'])
for (const [name] of cases) {
  const source = directCards.has(name) ? fs.readFileSync(path.resolve(`src/video/${({quiz:'Quiz',crossword:'Crossword',duel:'Duel',order:'Order',clue:'Clue',passaparola:'Passaparola'})[name]}Video.tsx`), 'utf8') : fs.readFileSync(path.resolve(`src/video/${({falseone:'FalseOne',myth:'Myth',proverb:'Proverb',odd:'Odd',anagram:'Anagram',match:'Match',flag:'Flag',sequence:'Sequence',map:'Map'})[name]}Video.tsx`), 'utf8')
  assert.ok(!source.includes("phase === 'reveal' || phase === 'cta'"), `${name}: CTA never enables answer visuals early`)
  if (directCards.has(name)) assert.ok(/<CtaCard[^>]*startFrame=\{(?:item|activeItem)\.ctaStart\}/s.test(source), `${name}: card starts at CTA frame`)
  else assert.ok(source.includes('<SimpleFrame') && fs.readFileSync(path.resolve('src/video/components/SimpleFrame.tsx'), 'utf8').includes('startFrame={item.ctaStart}'), `${name}: shared card starts at CTA frame`)
  if (name === 'quiz') assert.ok(source.includes("phase !== 'cta'"), 'quiz badge hides exactly as CTA card phase begins')
  else if (directCards.has(name)) assert.ok(source.includes("iconOnly={phase === 'cta'}"), `${name}: heart badge shares CTA phase`)
  else assert.ok(fs.readFileSync(path.resolve('src/video/components/SimpleFrame.tsx'), 'utf8').includes("iconOnly={phase === 'cta'}"), `${name}: shared heart badge uses CTA phase`)
}

// Historical Yanlış Hangisi? regression: CTA used to consume the reveal and the item ended at frame 422.
const regression = M.insertCtaPhase({ fps: 30, introFrames: 0, outroFrames: 0, outroStart: 422, outroEnd: 422, totalFrames: 422, introCtaFrames: 0,
  items: [{ index: 0, start: 0, countdownStart: 200, revealStart: 270, ctaStart: 348, ctaEnd: 422, end: 422 }] })
const r = regression.items[0]
assert.deepEqual([r.ctaStart, r.ctaEnd, r.revealStart, r.end], [270, 344, 344, 422])
assert.equal(r.end - r.revealStart, 78, 'falseone 348/422 regression now leaves the full 78-frame answer phase')
console.log('✓ falseone regression 348/422: CTA precedes answer and 78 answer frames remain')
