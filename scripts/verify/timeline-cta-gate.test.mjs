import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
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
  console.log(`✓ ${name}: three-item answer windows and CTA placement across unpartitioned/part1/part2`)
}

// Historical Yanlış Hangisi? regression: CTA used to consume the reveal and the item ended at frame 422.
const regression = M.insertCtaPhase({ fps: 30, introFrames: 0, outroFrames: 0, outroStart: 422, outroEnd: 422, totalFrames: 422, introCtaFrames: 0,
  items: [{ index: 0, start: 0, countdownStart: 200, revealStart: 270, ctaStart: 348, ctaEnd: 422, end: 422 }] })
const r = regression.items[0]
assert.deepEqual([r.ctaStart, r.ctaEnd, r.revealStart, r.end], [270, 344, 344, 422])
assert.equal(r.end - r.revealStart, 78, 'falseone 348/422 regression now leaves the full 78-frame answer phase')
console.log('✓ falseone regression 348/422: CTA precedes answer and 78 answer frames remain')
