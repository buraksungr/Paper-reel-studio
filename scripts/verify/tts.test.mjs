import path from 'node:path'
import { pathToFileURL } from 'node:url'
const VERIFY_DIR = process.env.VERIFY_DIR ?? path.resolve('.verify')
const T = await import(pathToFileURL(path.join(VERIFY_DIR, 'tts.mjs')).href)
import fs from 'node:fs'
import os from 'node:os'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const ok = (cond, label, extra = '') => { if (!cond) { console.log('FAIL', label, extra); fail++ } else console.log('✓', label, extra ? `→ ${extra}` : '') }
let fail = 0
const eq = (a, b, label) => { if (a !== b) { console.log('FAIL', label, a, '!=', b); fail++ } else console.log('✓', label, '→', a) }

// 1) Gemini adı ASLA edge'e gitmez
eq(T.edgeVoiceFor('Sadaltager'), 'tr-TR-AhmetNeural', 'Sadaltager → Ahmet')
eq(T.edgeVoiceFor('Kore'), 'tr-TR-EmelNeural', 'Kore → Emel')
eq(T.edgeVoiceFor('Kore|pitch+50Hz'), 'tr-TR-EmelNeural|pitch+50Hz', 'perde eki korunur')
eq(T.edgeVoiceFor('Puck'), 'tr-TR-AhmetNeural', 'Puck → Ahmet')
eq(T.edgeVoiceFor('Aoede'), 'tr-TR-EmelNeural', 'Aoede → Emel')
eq(T.edgeVoiceFor('BilinmeyenSes'), 'tr-TR-AhmetNeural', 'bilinmeyen → Ahmet varsayılan')
eq(T.edgeVoiceFor('tr-TR-EmelNeural'), 'tr-TR-EmelNeural', 'geçerli edge adı aynen')
eq(T.edgeVoiceFor('tr-TR-AhmetNeural|pitch+30Hz'), 'tr-TR-AhmetNeural|pitch+30Hz', 'edge adı + ek aynen')
eq(T.edgeVoiceFor('', 'tr-TR-EmelNeural'), 'tr-TR-EmelNeural', 'boş → tercih edilen edge sesi')
eq(T.isEdgeVoiceName('Sadaltager'), false, 'Sadaltager edge adı değil')
eq(T.isEdgeVoiceName('tr-TR-AhmetNeural'), true, 'Ahmet edge adı')

// 2) voiceLocale türetilebilirlik (setMetadata'in regexi gibi)
for (const v of ['tr-TR-AhmetNeural', 'tr-TR-EmelNeural']) {
  const m = /^[a-z]{2}-[A-Z]{2,}/i.exec(v)
  if (!m) { console.log('FAIL locale regex', v); fail++ }
}
console.log('✓ voiceLocale türetme regexi her eşlemede tutuyor')

// 3) yoğunluk/ağ hata sınıflaması
eq(T.isBusyTtsError(new Error('This model is currently experiencing high demand.')), true, 'high demand')
eq(T.isBusyTtsError(new Error('Gemini TTS hatası: HTTP 503')), true, '503')
eq(T.isBusyTtsError(new Error('fetch failed')), true, 'fetch failed')
eq(T.isBusyTtsError(new Error('Gemini TTS ses verisi döndürmedi.')), true, 'boş veri')
eq(T.isBusyTtsError(new Error('API anahtarı geçersiz.')), false, 'anahtar hatası retry EDİLMEZ')

// 4) withTtsRetry: 2 geçici hatadan sonra başarı (1.5sn + 3sn backoff)
const t0 = Date.now()
let calls = 0
const val = await T.withTtsRetry(async () => {
  calls++
  if (calls < 3) throw new Error('high demand (503)')
  return 'ses'
}, T.isBusyTtsError)
const elapsed = Date.now() - t0
eq(val, 'ses', 'retry sonrası başarı')
eq(calls, 3, '3 deneme (1 + 2 backoff)')
if (elapsed < 4400) { console.log('FAIL backoff süresi', elapsed); fail++ } else console.log('✓ backoff ~4.5sn', elapsed + 'ms')

// 5) retry edilemez hata hemen fırlar
let threw = false
try { await T.withTtsRetry(async () => { throw new Error('API anahtarı geçersiz.') }, T.isBusyTtsError) } catch { threw = true }
eq(threw, true, 'retry-edilemez hata hemen fırlar')

// 6) WAV yardımcıları: oynatılabilir başlık
const wav = T.pcmToWav(Buffer.alloc(44100 * 4), 44100, 2)
const wavPath = path.join(os.tmpdir(), 'prs-tts-check.wav')
fs.writeFileSync(wavPath, wav)
const dur = T.wavDurationSeconds(wavPath)
if (Math.abs(dur - 1) > 0.01) { console.log('FAIL wav süre', dur); fail++ } else console.log('✓ wav 1.0sn oynatılabilir başlık')

// 7) Dil modu: EN sesleri (Gemini adı asla edge'e gitmez, locale asla ayrışmaz)
eq(T.edgeVoiceFor('Sadaltager', undefined, 'en'), 'en-US-AndrewNeural', 'EN: Sadaltager → Andrew')
eq(T.edgeVoiceFor('Kore', undefined, 'en'), 'en-US-AvaNeural', 'EN: Kore → Ava')
eq(T.edgeVoiceFor('Kore|pitch+50Hz', undefined, 'en'), 'en-US-AvaNeural|pitch+50Hz', 'EN: perde eki korunur')
eq(T.edgeVoiceFor('tr-TR-AhmetNeural', undefined, 'en'), 'en-US-AndrewNeural', 'EN modda TR sesi → EN varsayılan')
eq(T.edgeVoiceFor('en-US-AvaNeural', undefined, 'en'), 'en-US-AvaNeural', 'EN: geçerli ad aynen')
eq(T.edgeVoiceFor('en-US-AvaNeural', undefined, 'tr'), 'tr-TR-EmelNeural', 'TR modda EN kadın sesi → Emel')
eq(T.edgeVoiceFor('BilinmeyenSes', undefined, 'en'), 'en-US-AndrewNeural', 'EN: bilinmeyen → Andrew')
eq(T.defaultEdgeVoice('en'), 'en-US-AndrewNeural', 'defaultEdgeVoice en erkek')
eq(T.defaultEdgeVoice('en', true), 'en-US-AvaNeural', 'defaultEdgeVoice en kadın')
eq(T.defaultEdgeVoice('tr', true), 'tr-TR-EmelNeural', 'defaultEdgeVoice tr kadın')

// 8) Klip doğrulama: >1KB + geçerli RIFF/WAV başlığı
const goodWav = T.pcmToWav(Buffer.alloc(44100 * 2), 44100, 1)
eq(T.isValidAudioClip(goodWav), true, 'geçerli wav kabul')
eq(T.isValidAudioClip(Buffer.alloc(100)), false, '1KB altı reddedilir')
eq(T.isValidAudioClip(Buffer.concat([Buffer.from('MP3FAKEHEADER'), Buffer.alloc(4096)])), false, 'bozuk başlık reddedilir')
eq(T.isValidAudioClip(Buffer.concat([Buffer.from('MP3FAKEHEADER'), Buffer.alloc(4096)]), false), true, 'mp3 için başlık şart değil')
eq(T.isValidAudioClip(null), false, 'null reddedilir')

// 9) v1.0.1: motor izolasyonu + katmanlı ÜCRETSİZ Gemini zincirleri
eq(T.DEFAULT_SETTINGS.voice.engine, 'gemini', 'varsayılan motor Gemini (Edge yalnızca elle seçilirse)')
ok(Array.isArray(T.GEMINI_TTS_MODELS) && T.GEMINI_TTS_MODELS.length >= 4, 'Gemini TTS zinciri en az 4 model', `${T.GEMINI_TTS_MODELS.length} model`)
ok(T.GEMINI_TTS_MODELS.every((m) => /tts/i.test(m)), 'zincirdeki tüm modeller TTS modeli', T.GEMINI_TTS_MODELS.join(', '))
eq(new Set(T.GEMINI_TTS_MODELS).size, T.GEMINI_TTS_MODELS.length, 'TTS zincirinde tekrar yok')
eq(T.GEMINI_TEXT_MODEL_CHAIN[0], 'gemini-2.5-flash', 'metin zinciri 2.5-flash ile başlar')
ok(
  T.GEMINI_TEXT_MODEL_CHAIN.indexOf('gemini-2.5-flash-lite') > T.GEMINI_TEXT_MODEL_CHAIN.indexOf('gemini-2.5-flash') &&
    T.GEMINI_TEXT_MODEL_CHAIN.indexOf('gemini-2.0-flash') > T.GEMINI_TEXT_MODEL_CHAIN.indexOf('gemini-2.5-flash-lite'),
  'metin zinciri katmanlı: 2.5-flash → 2.5-flash-lite → 2.0-flash',
  T.GEMINI_TEXT_MODEL_CHAIN.join(' → ')
)
eq(new Set(T.GEMINI_TEXT_MODEL_CHAIN).size, T.GEMINI_TEXT_MODEL_CHAIN.length, 'metin zincirinde tekrar yok')
ok(T.GEMINI_CONTENT_MODELS.every((m) => T.GEMINI_TEXT_MODEL_CHAIN.includes(m.id)), 'Ayarlar listesi zincirin alt kümesi')

// Gemini anahtarı yoksa: NET hata, Edge'e OTOMATİK geçiş YOK
{
  const settings = { ...T.DEFAULT_SETTINGS, apiKey: '' }
  const res = await T.synthesizeVoice(
    { engine: 'gemini', voice: 'Sadaltager', rate: 1, volume: 1, text: 'Deneme metni', fileName: 'verify-nokey', language: 'tr' },
    settings
  )
  eq(res.ok, false, 'anahtarsız Gemini → başarısız (sessiz dosya üretilmez)')
  ok(/anahtar/i.test(res.error ?? ''), 'hata mesajı API anahtarını işaret ediyor', (res.error ?? '').split('\n')[0])
  ok(!/edge/i.test(res.error ?? ''), 'hata mesajında Edge yedeği YOK (otomatik geçiş kalktı)')
  eq(res.engine, undefined, 'başarısız çağrıda motor damgası yok')
}

// Edge anahtarsız/elle seçildiğinde de Gemini'ye düşmez (kaynak seviyesinde doğrulandı)
{
  const src = require('node:fs').readFileSync(new URL('../../src/main/services/tts.ts', import.meta.url), 'utf8')
  ok(/engine === 'edge' \? attemptEdge : attemptGemini/.test(src), 'tts.ts: tek motor çalışır (çapraz yedek yok)')
  ok(!/sapiTts\(/.test(src), 'tts.ts: SAPI çağrısı yok')
}

console.log(fail === 0 ? 'TTS TEST OK' : `TTS TEST FAIL (${fail})`)
process.exit(fail ? 1 : 0)
