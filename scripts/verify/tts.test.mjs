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
eq(T.GEMINI_TEXT_MODEL_CHAIN[0], 'gemini-3.8-flash', 'v1.0.4: metin zinciri 3.8-flash ile başlar (güncel ücretsiz katman)')
ok(
  T.GEMINI_TEXT_MODEL_CHAIN.indexOf('gemini-3.5-flash-lite') > T.GEMINI_TEXT_MODEL_CHAIN.indexOf('gemini-3.8-flash') &&
    T.GEMINI_TEXT_MODEL_CHAIN.indexOf('gemini-2.5-flash') > T.GEMINI_TEXT_MODEL_CHAIN.indexOf('gemini-3.1-flash-lite'),
  'metin zinciri katmanlı: 3.8-flash → 3.5-flash-lite → … → eski 2.5-flash',
  T.GEMINI_TEXT_MODEL_CHAIN.join(' → ')
)
ok(
  T.GEMINI_TTS_MODELS.every((m) => T.isGeminiTtsModel(m)) && !T.isGeminiTtsModel('gemini-3.8-flash') && !T.isGeminiTtsModel('gemini-2.5-flash'),
  'isGeminiTtsModel: metin modelleri TTS sayılmaz (400 ile kota harcamaz)',
  T.GEMINI_TTS_MODELS.join(', ')
)
eq(T.GEMINI_TTS_MODELS[0], 'gemini-3.8-flash-tts', 'TTS zinciri güncel GA modelle başlar')
ok(T.GEMINI_TTS_MODELS.includes('gemini-2.5-flash-preview-tts'), 'eski ücretsiz preview TTS zincirde yedek olarak durur')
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

/* ---- 10) v1.0.3: SIKI klip doğrulaması (boş/kısa/sessiz klip BAŞARISIZ) ---- */
eq(T.MIN_CLIP_SECONDS, 0.25, 'en az klip süresi 0.25 sn')
{
  // 16-bit mono PCM: sessiz (tüm örnekler 0) vs gerçek ton
  const silence = T.pcmToWav(Buffer.alloc(24000 * 2), 24000, 1)
  const tone = Buffer.alloc(24000 * 2)
  for (let i = 0; i < tone.length / 2; i++) tone.writeInt16LE(Math.round(Math.sin(i / 12) * 9000), i * 2)
  const voiced = T.pcmToWav(tone, 24000, 1)
  eq(T.isSilentWav(silence), true, 'sessiz WAV reddedilir')
  eq(T.isSilentWav(voiced), false, 'konuşan WAV kabul edilir')
  eq(T.isSilentWav(null), true, 'null klip sessiz sayılır')
  eq(T.isSilentWav(Buffer.alloc(10)), true, 'bozuk/çok kısa klip sessiz sayılır')
  const stats = T.wavLevelStats(voiced)
  ok(stats.peak > 0.2 && stats.rms > 0.05, 'seviye ölçümü gerçek sinyal görüyor', `peak=${stats.peak.toFixed(2)} rms=${stats.rms.toFixed(2)}`)
  const silentStats = T.wavLevelStats(silence)
  eq(silentStats.peak, 0, 'sessiz klip tepe seviyesi 0')
  // kaynak kapısı: finishAudio sıkı doğrulama yapıyor
  const ttsSrc = fs.readFileSync(new URL('../../src/main/services/tts.ts', import.meta.url), 'utf8')
  ok(/durationSeconds > MIN_CLIP_SECONDS/.test(ttsSrc), 'tts.ts: süre eşiği MIN_CLIP_SECONDS (0.05 değil)')
  ok(/isSilentWav\(written\)/.test(ttsSrc), 'tts.ts: sessiz klip kontrolü var')
  const audioSrc = fs.readFileSync(new URL('../../src/main/services/audio.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
  ok(/\['finish\.wav', finishSfx\(\)\]/.test(audioSrc), 'audio.ts: kapanış efekti (finish.wav) SFX listesinde')
  ok(/try \{\n\s*ensureSfx\(\)/.test(audioSrc), 'audio.ts: SFX üretimi ses paketini durduramaz')
}

/* ---- 11) v1.0.3: başarısız klip SESSİZCE YUTULMAZ + akıllı tempo ---- */
{
  const items = [
    { key: 'q1-question', kind: 'question', text: 'Soru 1' },
    { key: 'q1-answer', kind: 'answer', text: 'Cevap 1' },
    { key: 'q2-question', kind: 'question', text: 'Soru 2' },
    { key: 'q2-answer', kind: 'answer', text: 'Cevap 2' },
    { key: 'outro', kind: 'outro', text: 'Kapanış' }
  ]
  const baseReq = { engine: 'gemini', voice: 'Sadaltager', rate: 1, volume: 1, language: 'tr', apiKey: 'k', items }

  // a) 2 klip başarısız → missing listesi + status:'failed' (asla "üretildi" sayılmaz)
  {
    const failKeys = new Set(['q2-question', 'q2-answer'])
    const calls = []
    const pack = await T.runSynthPack(
      baseReq,
      {},
      async (opts) => {
        calls.push(opts)
        if (failKeys.has(opts.fileName.replace('gemini-', ''))) {
          return { ok: false, error: 'Gemini TTS boş/geçersiz ses verisi döndürdü.' }
        }
        return { ok: true, file: `audio/${opts.fileName}.wav`, durationSeconds: 1.4, engine: 'gemini' }
      },
      async () => undefined
    )
    eq(pack.files.length, items.length, 'paket her satır için bir kayıt döner (başarısız dahil)')
    eq(pack.missing.length, 2, 'eksik klip sayısı')
    ok(pack.missing.includes('q2-question') && pack.missing.includes('q2-answer'), 'eksik anahtarlar doğru', pack.missing.join(', '))
    ok(
      pack.files.filter((f) => f.status === 'failed').every((f) => f.file === '' && f.durationSeconds === 0),
      'başarısız klip dosya/süre UYDURMAZ (boş + 0 sn)'
    )
    ok(pack.files.filter((f) => f.status === 'ok').length === 3, 'başarılı klipler işaretli')
    ok(/2 klip üretilemedi/.test(pack.summary ?? ''), 'özet eksikleri söylüyor', pack.summary)
    ok(pack.warnings.length === 2, 'uyarılar eksik klip başına bir')
    eq(pack.ok, true, 'kısmi başarı → paket kullanılabilir')
    ok(calls.every((c) => c.engine === 'gemini'), 'Edge TTS\'e OTOMATİK geçiş YOK (motor isteği korunur)')
  }

  // b) hiçbiri üretilemezse: ok=false + net mesaj (Edge\'e geçilmedi)
  {
    const pack = await T.runSynthPack(
      baseReq,
      {},
      async () => ({ ok: false, error: 'Gemini TTS erişimi reddedildi. API anahtarınızı kontrol edin.' }),
      async () => undefined
    )
    eq(pack.ok, false, 'tümü başarısız → ok=false')
    eq(pack.missing.length, items.length, 'tüm klipler eksik listesinde')
    eq(pack.files.filter((f) => f.file).length, 0, 'hiçbir sahte dosya yolu dönmez')
    ok(/Edge TTS\'e otomatik geçilmedi/.test(pack.summary ?? ''), 'özet otomatik Edge geçişi olmadığını söyler', (pack.summary ?? '').slice(0, 60))
    ok(/erişimi reddedildi/.test(pack.warnings.join(' ')), 'gerçek hata nedeni kullanıcıya taşınır')
  }

  // c) 429/RPM limiti → KADEMELİ backoff ile aynı klip yeniden denenir
  {
    const waits = []
    let attempts = 0
    const pack = await T.runSynthPack(
      { ...baseReq, items: [items[0]] },
      {},
      async () => {
        attempts++
        if (attempts < 3) return { ok: false, error: 'Gemini TTS hatası: HTTP 429 Too Many Requests (rate limit)' }
        return { ok: true, file: 'audio/q1-question.wav', durationSeconds: 1.8, engine: 'gemini' }
      },
      async (ms) => { waits.push(ms) }
    )
    eq(attempts, 3, 'limit hatasında klip 3 kez denenir')
    eq(pack.missing.length, 0, 'backoff sonrası klip kurtarıldı (eksik değil)')
    eq(pack.files[0].status, 'ok', 'kurtarılan klip başarılı işaretlenir')
    eq(waits.slice(0, 2).join(','), T.SYNTH_BACKOFF_MS.slice(0, 2).join(','), 'beklemeler kademeli (2.5sn → 6sn)', waits.join(','))
    ok(T.isRateLimitedTtsError('HTTP 429 Too Many Requests'), '429 limit hatası sayılır')
    ok(T.isRateLimitedTtsError('Resource exhausted'), 'Resource exhausted limit hatası sayılır')
    ok(!T.isRateLimitedTtsError('API anahtarı geçersiz'), 'anahtar hatası limit sayılmaz (boşuna beklenmez)')
  }

  // d) limit hatası SONRAKI kliplerin temposunu da yavaşlatır + sıra sıra üretim
  {
    const waits = []
    let n = 0
    await T.runSynthPack(
      { ...baseReq, items: items.slice(0, 4) },
      {},
      async () => {
        n++
        if (n === 1) return { ok: false, error: 'Gemini TTS hatası: HTTP 503 high demand' }
        return { ok: true, file: `audio/k${n}.wav`, durationSeconds: 1, engine: 'gemini' }
      },
      async (ms) => { waits.push(ms) }
    )
    const pacing = waits.filter((w) => w >= T.SYNTH_PACING_MS)
    ok(pacing.length >= 3, 'her klip arasında tempo beklemesi var (sıralı üretim)', pacing.join(','))
    ok(Math.max(...pacing) > T.SYNTH_PACING_MS, 'yoğunluk sonrası tempo yavaşlatıldı', `max=${Math.max(...pacing)}ms`)
    ok(T.synthPacingMs(0) >= T.SYNTH_PACING_MS, 'temel tempo ≥ 750 ms')
    ok(T.synthPacingMs(3) > T.synthPacingMs(0), 'kısılma adımı tempoyu artırır')
    ok(T.SYNTH_THROTTLE_STEPS.length >= 3, 'en az 3 kısılma kademesi')
  }

  // e) onlyKeys: tek klip yenileme tüm paketi yeniden üretmez
  {
    const seen = []
    const pack = await T.runSynthPack(
      { ...baseReq, onlyKeys: ['q2-question', 'outro'] },
      {},
      async (opts) => {
        seen.push(opts.fileName.replace('gemini-', ''))
        return { ok: true, file: `audio/${opts.fileName}.wav`, durationSeconds: 1.1, engine: 'gemini' }
      },
      async () => undefined
    )
    eq(seen.length, 2, 'yalnızca istenen klipler üretilir')
    ok(seen.includes('q2-question') && seen.includes('outro'), 'doğru anahtarlar seçildi', seen.join(', '))
    eq(pack.files.length, 2, 'paket yalnızca üretilenleri raporlar')
    eq(pack.missing.length, 0, 'kısmi üretimde eksik yok')
  }

  // f) limit dışı hata → boşuna beklenmez (tek deneme)
  {
    const waits = []
    let attempts = 0
    const pack = await T.runSynthPack(
      { ...baseReq, items: [items[0]] },
      {},
      async () => { attempts++; return { ok: false, error: 'Gemini TTS erişimi reddedildi. API anahtarı geçersiz.' } },
      async (ms) => { waits.push(ms) }
    )
    eq(attempts, 1, 'kalıcı hatada tekrar deneme yok')
    eq(waits.filter((w) => w >= T.SYNTH_BACKOFF_MS[0]).length, 0, 'kalıcı hatada backoff beklemesi yok')
    eq(pack.missing.length, 1, 'kalıcı hata eksik listesine düşer')
  }
}

console.log(fail === 0 ? 'TTS TEST OK' : `TTS TEST FAIL (${fail})`)
process.exit(fail ? 1 : 0)
