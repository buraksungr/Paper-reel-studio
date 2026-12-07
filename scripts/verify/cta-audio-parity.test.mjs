import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const dir = process.env.VERIFY_DIR ?? path.resolve('.verify')
const B = await import(pathToFileURL(path.join(dir, 'builders.mjs')).href)
const { createRequire } = await import('node:module')
const require = createRequire(import.meta.url)
const A = require(path.join(dir, 'media.cjs'))
const fpsOpts = { render: B.DEFAULT_RENDER }
const templates = [
 ['quiz', B.buildQuizTimeline, B.SAMPLE_QUIZ, 'questions','q'], ['crossword', B.buildCrosswordTimeline, B.SAMPLE_CROSSWORD,'clues','c'],
 ['duel', B.buildDuelTimeline,B.SAMPLE_DUEL,'items','d'],['order',B.buildOrderTimeline,B.SAMPLE_ORDER,'items','o'],['clue',B.buildClueTimeline,B.SAMPLE_CLUE,'items','k'],
 ['passaparola',B.buildPassaparolaTimeline,B.SAMPLE_PASSAPAROLA,'rounds','p'],['proverb',B.buildProverbTimeline,B.SAMPLE_PROVERB,'items','pv'],['myth',B.buildMythTimeline,B.SAMPLE_MYTH,'items','my'],
 ['odd',B.buildOddTimeline,B.SAMPLE_ODD,'items','od'],['anagram',B.buildAnagramTimeline,B.SAMPLE_ANAGRAM,'items','an'],['match',B.buildMatchTimeline,B.SAMPLE_MATCH,'items','ma'],
 ['flag',B.buildFlagTimeline,B.SAMPLE_FLAG,'items','fl'],['sequence',B.buildSequenceTimeline,B.SAMPLE_SEQUENCE,'items','sq'],['map',B.buildMapTimeline,B.SAMPLE_MAP,'items','mp'],['falseone',B.buildFalseOneTimeline,B.SAMPLE_FALSE_ONE,'items','fo']
]
const temp = fs.mkdtempSync(path.join(os.tmpdir(),'cta-audio-parity-'))
const bundleDir = path.join(temp,'bundle'); fs.mkdirSync(path.join(bundleDir,'public'),{recursive:true}); fs.writeFileSync(path.join(bundleDir,'public','clip.wav'),'fixture')
try {
 for (const [id, builder, raw, field, prefix] of templates) {
   let content = { ...raw, [field]: Array.from({length:3},(_,i)=>raw[field]?.[i] ?? raw[field]?.[0]).filter(Boolean), audio:{} }
   if (id === 'crossword') { const p=B.prepareCrossword(content); content={...content,clues:p.clues.slice(0,3)} }
   const timeline = builder(content,fpsOpts)
   const audio = {}
   for (let i=1;i<=3;i++) audio[`${prefix}${i}-answer`]={file:'clip.wav'}
   audio[`${prefix}1-cta`]={file:'clip.wav'}
   const withAudio={...content,audio}
   const spoken=builder(withAudio,fpsOpts)
   const clips=A.collectExportClips({template:id,content:withAudio,timeline:spoken,voice:{enabled:true,volume:1,sfxEnabled:false},render:B.DEFAULT_RENDER,bundleDir,durationSeconds:spoken.totalFrames/spoken.fps})
   for (let i=0;i<3;i++) {
     const item=spoken.items[i], key=`${prefix}${i+1}-answer`
     const expected=(item.revealStart + (id==='myth'?Math.round(B.MYTH_VERDICT_DELAY_SECONDS*2*spoken.fps):0))/spoken.fps
     const clip=clips.find(c=>c.file.endsWith('clip.wav') && Math.abs(c.startSeconds-expected)<0.001)
     assert.ok(clip,`${id} answer ${i+1} export clip at ${expected}s`)
     assert.ok(item.end-item.revealStart>0,`${id} answer phase remains positive`)
   }
   const first=spoken.items[0]
   const ctaClip=clips.find(c=>Math.abs(c.startSeconds-first.ctaStart/spoken.fps)<0.001)
   assert.ok(ctaClip,`${id} CTA export audio begins at shared ctaStart`)
 }
} finally { fs.rmSync(temp,{recursive:true,force:true}) }
// Preview mounts the same audio keys at revealStart (and the same myth verdict delay).
const simpleFrame=fs.readFileSync(path.resolve('src/video/components/SimpleFrame.tsx'),'utf8')
assert.match(simpleFrame,/item\.revealStart\s*\+\s*Math\.round\(answerVoiceDelaySeconds\s*\*\s*fps\)/,'shared preview mounts answer voice at revealStart plus configured delay')
assert.match(simpleFrame,/content\.audio\?\.\[`\$\{prefix\}\$\{n\}-answer`\]/,'shared preview reads template/index answer audio key')
assert.match(simpleFrame,/answerVoiceDelaySeconds\s*=\s*0/,'shared preview delay defaults to zero')
const myth=fs.readFileSync(path.resolve('src/video/MythVideo.tsx'),'utf8')
assert.match(myth,/answerVoiceDelaySeconds=\{MYTH_VERDICT_DELAY_SECONDS\s*\*\s*2\}/,'myth preview answer delay matches exportAudio double verdict delay')
assert.match(myth,/audioPrefix="my"/,'myth preview prefix matches exportAudio prefix')
console.log('✓ CTA audio parity: all 15 templates export CTA/answer clips on the shared timeline; preview uses matching revealStart audio keys and answer phases remain positive')
