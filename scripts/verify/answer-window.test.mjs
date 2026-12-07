import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
const dir = process.env.VERIFY_DIR ?? path.resolve('.verify')
const M = await import(pathToFileURL(path.join(dir, 'builders.mjs')).href)
const fps = M.DEFAULT_RENDER.fps
const opts = { render: M.DEFAULT_RENDER }
const cases = [
  ['falseone', M.buildFalseOneTimeline, M.SAMPLE_FALSE_ONE],
  ['myth', M.buildMythTimeline, M.SAMPLE_MYTH],
  ['quiz', M.buildQuizTimeline, M.SAMPLE_QUIZ],
  ['proverb', M.buildProverbTimeline, M.SAMPLE_PROVERB]
]
for (const [name, build, sample] of cases) {
  const tl = build(sample, opts)
  const first = tl.items[0]
  assert.ok(first, `${name}: first answer timeline exists`)
  const answerStart = first.ctaEnd ?? first.revealStart
  const answerFrames = first.end - answerStart
  assert.ok(answerFrames > 0, `${name}: answer phase has positive frames`)
  // The 2-second silent answer cap is a country-only policy; other templates
  // preserve their configured reveal floor and any explanation-specific window.
  if (name !== 'quiz') assert.ok(answerFrames >= Math.round(1.6 * fps), `${name}: answer is not clipped to country cap`)
  console.log(`✓ ${name}: first answer ${answerFrames} frames (${(answerFrames / fps).toFixed(2)} s), CTA ${first.ctaStart === undefined ? 'off' : `${first.ctaStart}–${first.ctaEnd}`}`)
}
const withAudio = {
  ...M.SAMPLE_FALSE_ONE,
  audio: { 'fo1-answer': { file: 'spoken.wav', durationSeconds: 5.2 } }
}
const voiced = M.buildFalseOneTimeline(withAudio, opts).items[0]
assert.ok(voiced.end - voiced.revealStart >= Math.round((5.2 + 0.8) * fps), 'falseone answer audio keeps its full reveal window')
console.log(`✓ falseone: spoken 5.2s answer receives ${(voiced.end - voiced.revealStart) / fps}s; no 2s cap`)
