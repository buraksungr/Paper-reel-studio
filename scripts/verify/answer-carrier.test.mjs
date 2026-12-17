import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const require = createRequire(import.meta.url)
const dir=process.env.VERIFY_DIR ?? path.resolve('.verify')
const M=require(path.join(dir,'media.cjs'))
const T=await import(pathToFileURL(path.join(dir,'tts.mjs')).href)
const root=path.resolve('.')
assert.equal(M.ANSWER_CARRIER_TEXT,'Doğru cevap,')
assert.equal(M.shortAnswerPayload('İşte doğru cevap: Aslan.'),'Aslan')
assert.equal(M.makeAnswerCarrierText('aslan'),'Doğru cevap, aslan.')
assert.equal(M.shouldUseAnswerCarrier('gemini','tr','answer','aslan'),true)
assert.equal(M.shouldUseAnswerCarrier('gemini','tr','answer','İşte doğru cevap: Kahve.'),true)
assert.equal(M.shouldUseAnswerCarrier('gemini','tr','answer','üç kelimelik cevap metni'),false)
assert.equal(M.shouldUseAnswerCarrier('edge','tr','answer','aslan'),false)
assert.equal(M.shouldUseAnswerCarrier('gemini','en','answer','lion'),false)
assert.equal(M.shouldUseAnswerCarrier('gemini','tr','question','aslan'),false)
assert.ok(M.ANSWER_CARRIER_VERSION)
assert.match(M.answerCarrierFailureWarning('q1-answer','taşıyıcı ile cevap arasında belirgin sessizlik bulunamadı'),/q1-answer: kırpılamadı.*tam olarak saklandı/)
const cacheBase={engine:'gemini',model:'gemini-3.8-flash-tts',voice:'Kore',language:'tr',rate:1,volume:1,pronunciationVersion:T.TTS_PRONUNCIATION_VERSION,text:'aslan'}
assert.notEqual(T.ttsCacheKey({...cacheBase,style:M.ANSWER_CARRIER_VERSION}),T.ttsCacheKey({...cacheBase,style:''}),'carrier generation has a distinct cache key')
const audioSrc=fs.readFileSync(path.join(root,'src/main/services/audio.ts'),'utf8').replace(/\r\n/g,'\n')
assert.match(audioSrc,/text:\s*useAnswerCarrier\s*\?\s*makeAnswerCarrierText\(answerPayload\)\s*:\s*item\.text/,'carrier is only the eligible short answer Gemini synth text')
assert.match(audioSrc,/answerCarrierFailureWarning\(item\.key, crop\.reason\)/,'failed crop logs a warning and retains full carrier clip')
assert.match(audioSrc,/Never expose or persist a carrier sentence if answer extraction failed/,'failed crop is dropped rather than exposed or cached')
const store=fs.readFileSync(path.join(root,'src/renderer/store.ts'),'utf8').replace(/\r\n/g,'\n')
assert.match(store,/pack\.warnings\?\.length[\s\S]{0,100}pack\.warnings\.join/,'crop-failure warning reaches visible synthesis status')
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'answer-carrier-'))
const source=path.join(temp,'carrier.wav')
const rate=24000, lead=.6, silence=.4, answer=.7
const count=Math.round((lead+silence+answer)*rate)
const pcm=Buffer.alloc(count*2)
for(let i=0;i<count;i++) {
 const time=i/rate
 const sample=time<lead ? Math.sin(2*Math.PI*400*time)*.35 : time>=lead+silence ? Math.sin(2*Math.PI*880*time)*.35 : 0
 pcm.writeInt16LE(Math.round(sample*32767),i*2)
}
const wav=Buffer.alloc(44+pcm.length)
wav.write('RIFF',0); wav.writeUInt32LE(36+pcm.length,4); wav.write('WAVE',8); wav.write('fmt ',12)
wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22); wav.writeUInt32LE(rate,24); wav.writeUInt32LE(rate*2,28); wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34); wav.write('data',36); wav.writeUInt32LE(pcm.length,40); pcm.copy(wav,44)
fs.writeFileSync(source,wav)
try {
 const bins=M.binariesInfo()
 if(!bins.ffmpegFound || !bins.ffprobeFound) {
   console.log('SKIP answer-carrier WAV integration: local FFmpeg/ffprobe unavailable (Windows CI executes the synthetic-WAV integration)')
 } else {
   const crop=await M.cropAnswerCarrierWav(source,lead+silence+answer)
   assert.equal(crop.cropped,true,`silence boundary recognized: ${crop.reason ?? ''}`)
   assert.ok(Math.abs(crop.cutStartSeconds-(lead+silence-.04))<.04,`cut begins 40 ms before end of carrier pause (${crop.cutStartSeconds})`)
   assert.ok(crop.durationSeconds>=.25,'cropped answer is at least 250 ms')
   const out=fs.readFileSync(source)
   // FFmpeg may add optional RIFF chunks before `data` (e.g. LIST/JUNK on Windows).
   let byteRate=0, dataBytes=0, chunkOffset=12
   while(chunkOffset+8<=out.length) {
     const chunkName=out.toString('ascii',chunkOffset,chunkOffset+4)
     const chunkSize=out.readUInt32LE(chunkOffset+4)
     if(chunkName==='fmt ') byteRate=out.readUInt32LE(chunkOffset+16)
     if(chunkName==='data') { dataBytes=chunkSize; break }
     chunkOffset+=8+chunkSize+(chunkSize%2)
   }
   assert.ok(byteRate>0 && dataBytes>0,'FFmpeg output has valid PCM RIFF fmt/data chunks')
   const duration=dataBytes/byteRate
   assert.ok(duration<=.82 && duration>=.65,`output starts in pause and preserves full answer (${duration.toFixed(3)}s)`)
   let speechEnergy=0, firstAudibleSeconds=null
   for(let frame=0;frame<12;frame++) {
     let frameEnergy=0
     for(let i=frame*rate*.01;i<(frame+1)*rate*.01;i++) frameEnergy+=Math.abs(out.readInt16LE(chunkOffset+8+i*2))
     if(frameEnergy/(rate*.01)>1000 && firstAudibleSeconds===null) firstAudibleSeconds=frame*.01
   }
   for(let i=Math.floor(rate*.12);i<Math.floor(rate*.24);i++) speechEnergy+=Math.abs(out.readInt16LE(chunkOffset+8+i*2))
   assert.ok(firstAudibleSeconds!==null && firstAudibleSeconds<=.12,'answer speech begins within 120 ms of cropped clip start')
   assert.ok(speechEnergy/(rate*.12)>3000,'answer speech is retained after leading pause')
   const uncut=path.join(temp,'uncut.wav')
   const continuous=Buffer.alloc(Math.round(rate*.8)*2)
   for(let i=0;i<continuous.length/2;i++) continuous.writeInt16LE(Math.round(Math.sin(2*Math.PI*400*i/rate)*.35*32767),i*2)
   const uw=Buffer.from(wav.subarray(0,44)); uw.writeUInt32LE(36+continuous.length,4); uw.writeUInt32LE(continuous.length,40)
   fs.writeFileSync(uncut,Buffer.concat([uw,continuous])); const before=fs.readFileSync(uncut)
   const fail=await M.cropAnswerCarrierWav(uncut,.8)
   assert.equal(fail.cropped,false,'no detectable silence means no crop')
   assert.equal(fail.reason,'taşıyıcı ile cevap arasında belirgin sessizlik bulunamadı')
   assert.deepEqual(fs.readFileSync(uncut),before,'failed crop preserves full carrier WAV')
   console.log('✓ answer carrier: synthetic speech–silence–speech WAV cropped at pause; no-silence WAV preserved with warning path')
 }
} finally { fs.rmSync(temp,{recursive:true,force:true}) }
console.log('✓ answer carrier is limited to short TR Gemini answer clips; question/CTA/Edge/EN stay unchanged')
