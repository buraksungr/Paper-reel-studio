import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const dir=process.env.VERIFY_DIR ?? path.resolve('.verify')
const T=await import(pathToFileURL(path.join(dir,'tts.mjs')).href)
const body=T.ttsRequestBody('Fosil',{voice:'Kore'},T.geminiLanguageCode('tr'))
assert.equal(T.geminiLanguageCode('tr'),'tr-TR')
assert.equal(body.generationConfig.speechConfig.languageCode,'tr-TR')
assert.deepEqual(body.contents,[{role:'user',parts:[{text:'Fosil'}]}], 'contents contain only the requested speech, no language instruction/prefix')
assert.equal(T.ENABLE_TR_SHORT_ANSWER_SYLLABIFICATION,true,'feature flag defaults on')
for(const [word, expected] of [['Fosil','Fo-sil'],['Japonya','Ja-pon-ya'],['Mısır','Mı-sır']]) {
 const spoken=T.prepareSpeechText(word,'tr')
 assert.equal(spoken,expected,`${word}: dictionary-only Turkish syllabification applied to TTS copy`)
 assert.equal(T.prepareSpeechText(word,'tr',false),word,`${word}: one-argument rollback disables syllabification`)
 assert.equal(T.prepareSpeechText(word,'en'),word,`${word}: English mode remains unchanged`)
 assert.ok(!/cevap|Türkçe|Turkish|language/i.test(spoken),'no instruction is appended')
}
assert.equal(T.prepareSpeechText('İstanbul','tr'),'İstanbul','unknown answer is passed unchanged')
const audio=fs.readFileSync(path.resolve('src/main/services/audio.ts'),'utf8')
assert.match(audio,/req\s*=\s*\{\s*\.\.\.req,\s*language:\s*req\.language\s*\?\?\s*\(settingsLanguage\s*===\s*'en'\s*\?\s*'en'\s*:\s*'tr'\)/,'synth-pack canonicalizes language before answer item dispatch/cache')
assert.match(audio,/language:\s*req\.language,/,'answer/question/CTA synth calls receive canonical request language')
const tts=fs.readFileSync(path.resolve('src/main/services/tts.ts'),'utf8')
assert.match(tts,/const language:\s*'tr'\s*\|\s*'en'\s*=\s*opts\.language\s*\?\?\s*\(settings\.language\s*===\s*'en'\s*\?\s*'en'\s*:\s*'tr'\)/,'direct generation defaults language explicitly')
assert.match(tts,/req\.language\s*\?\?\s*\(settings\.language\s*===\s*'en'\s*\?\s*'en'\s*:\s*'tr'\)/,'preview defaults language explicitly')
const cache=fs.readFileSync(path.resolve('src/main/services/ttsCache.ts'),'utf8')
assert.match(cache,/parts\.language\s*\?\?\s*'tr'/,'cache key includes normalized language')
assert.match(cache,/parts\.pronunciationVersion/,'cache key includes pronunciation dictionary version')
const audioBuilt=fs.readFileSync(path.resolve('src/main/services/audio.ts'),'utf8')
assert.ok(audioBuilt.includes('TTS_PRONUNCIATION_VERSION'))
assert.equal(T.ttsCacheKey({engine:'gemini',model:'gemini-3.8-flash-tts',voice:'Kore',language:'tr',rate:1,volume:1,pronunciationVersion:T.TTS_PRONUNCIATION_VERSION,text:'Fosil'}),T.ttsCacheKey({engine:'gemini',model:'gemini-3.8-flash-tts',voice:'Kore',language:'tr',rate:1,volume:1,pronunciationVersion:T.TTS_PRONUNCIATION_VERSION,text:'Fosil'}))
assert.notEqual(T.ttsCacheKey({engine:'gemini',model:'gemini-3.8-flash-tts',voice:'Kore',language:'tr',rate:1,volume:1,pronunciationVersion:T.TTS_PRONUNCIATION_VERSION,text:'Fosil'}),T.ttsCacheKey({engine:'gemini',model:'gemini-3.8-flash-tts',voice:'Kore',language:'en',rate:1,volume:1,pronunciationVersion:T.TTS_PRONUNCIATION_VERSION,text:'Fosil'}),'cache separates language')
console.log('✓ Turkish short answers: explicit TR request/locale, cache separation/version, dictionary and instruction-free contents')
