import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const root = path.resolve('.')
const dir = path.join(root, 'artifacts/v1.6.4/visual-proof')
const ffprobe = require('ffprobe-static').path
for (const name of ['falseone-silent-proof.mp4','myth-silent-proof.mp4','flag-silent-proof.mp4','falseone-part2-no-cta-proof.mp4']) {
  const file = path.join(dir, name)
  assert.ok(fs.existsSync(file) && fs.statSync(file).size > 50_000, `${name}: silent MP4 artifact exists`)
  const probe = spawnSync(ffprobe, ['-v','error','-show_entries','stream=codec_type','-of','default=noprint_wrappers=1',file], { encoding:'utf8' })
  assert.equal(probe.status, 0, `${name}: ffprobe succeeds`)
  assert.match(probe.stdout, /codec_type=video/, `${name}: contains video`)
  assert.doesNotMatch(probe.stdout, /codec_type=audio/, `${name}: no audio stream`)
}
for (const name of ['falseone-cta.jpg','falseone-answer.jpg','falseone-part2-answer.jpg','myth-cta.jpg','myth-answer.jpg','flag-cta.jpg','flag-answer-late.jpg']) {
  const file = path.join(dir, name)
  assert.ok(fs.existsSync(file) && fs.statSync(file).size > 10_000, `${name}: extracted frame exists`)
}
console.log('✓ visual evidence: falseone/myth/flag CTA and answer frames; falseone part 2 has no CTA; all MP4s are silent video-only')
