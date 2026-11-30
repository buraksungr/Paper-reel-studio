/**
 * v1.0.4 doğrulama kapısı: ÇOKLU ÜCRETSİZ API ANAHTARI HAVUZU.
 *
 *  (a) tek/çok anahtar ayrıştırma, boş/tekrar satır temizliği, geriye dönük uyum
 *  (b) mock 429/503 → anahtar soğumaya alınır, klip SIRADAKİ anahtarla
 *      BEKLEMEDEN tamamlanır (başarısız sayılmaz)
 *  (c) tüm anahtarlar başarısız → gerçek HTTP kodu + model + anahtar özeti
 *      kullanıcı mesajına TAM taşınır
 *  (d) ham Gemini PCM (audio/L16;rate=24000) → 44 baytlık geçerli WAV başlığı,
 *      süre doğrulamasını geçer (sağlam ses "boş" diye elenmez)
 *
 * Ağ gerekmez: fetch test içinde taklit edilir.
 */
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const VERIFY_DIR = process.env.VERIFY_DIR ?? path.resolve('.verify')
const T = await import(pathToFileURL(path.join(VERIFY_DIR, 'tts.mjs')).href)
import fs from 'node:fs'
import os from 'node:os'
const ok = (cond, label, extra = '') => { if (!cond) { console.log('FAIL', label, extra); fail++ } else console.log('✓', label, extra ? `→ ${extra}` : '') }
let fail = 0
const eq = (a, b, label) => { if (a !== b) { console.log('FAIL', label, a, '!=', b); fail++ } else console.log('✓', label, '→', a) }

/* ---- (a) anahtar ayrıştırma + maskeleme + geriye dönük uyum ---- */
{
  eq(T.parseApiKeys('AIzaSINGLE').join(','), 'AIzaSINGLE', 'tek anahtar (eski kayıt) aynen korunur')
  eq(T.parseApiKeys('AIzaA\nAIzaB\nAIzaC').length, 3, 'satır başına bir anahtar → 3 anahtar')
  eq(T.parseApiKeys('AIzaA, AIzaB; AIzaC\tAIzaD AIzaE').length, 5, 'virgül/noktalı virgül/sekme/boşluk ayracı')
  eq(T.parseApiKeys('\n  AIzaA \n\n AIzaB \n AIzaA \n').join(','), 'AIzaA,AIzaB', 'boş satırlar atılır + tekrarlar tekilleştirilir')
  eq(T.parseApiKeys('').length, 0, 'boş alan → 0 anahtar')
  eq(T.parseApiKeys(null).length, 0, 'null → 0 anahtar')
  eq(T.parseApiKeys(['AIzaA', 'AIzaB\nAIzaA']).join(','), 'AIzaA,AIzaB', 'dizi girdi de desteklenir')
  const masked = T.maskApiKey('AIzaSyD-1234567890abcdefXYZW')
  ok(masked.startsWith('AIza') && masked.endsWith('XYZW') && masked.includes('•'), 'maske: ilk 4 + son 4 görünür, ortası •', masked)
  ok(!masked.includes('1234567890'), 'maskelenmiş anahtar gerçek değeri sızdırmaz')
  eq(T.maskApiKey(''), '', 'boş anahtar maskesi boş')
  eq(T.isGeminiKeyShape('AIzaSyD-1234567890abcdefXYZW'), true, 'AIza… biçimi geçerli sayılır')
  eq(T.isGeminiKeyShape('sk-proj-abc'), false, 'başka sağlayıcı biçimi uyarı alır')
}

/* ---- hata sınıflandırma + soğutma politikası ---- */
{
  eq(T.classifyGeminiError(429, 'Resource exhausted: requests per minute'), 'quota-rpm', '429 RPM → quota-rpm')
  eq(T.classifyGeminiError(429, 'You exceeded your current quota per day'), 'quota-rpd', '429 günlük → quota-rpd')
  eq(T.classifyGeminiError(503, 'Model is overloaded'), 'busy', '503 → busy')
  eq(T.classifyGeminiError(400, 'Invalid JSON payload received'), 'bad-request', '400 → bad-request')
  eq(T.classifyGeminiError(404, 'models/x is not found'), 'not-found', '404 → not-found')
  eq(T.classifyGeminiError(403, 'API key not valid'), 'auth', '403/geçersiz anahtar → auth')
  eq(T.classifyGeminiError(0, 'fetch failed'), 'network', 'ağ hatası → network')
  eq(T.cooldownMsFor('quota-rpm'), 65000, 'RPM soğutması ~1 dakika')
  eq(T.cooldownMsFor('busy'), 20000, 'yoğunluk soğutması 20 sn')
  eq(T.cooldownMsFor('auth'), 24 * 3600000, 'geçersiz anahtar 24 saat soğur')
  eq(T.cooldownMsFor('bad-request'), 0, 'model düzeyli 400 anahtarı soğutmaz')
  eq(T.isKeyLevelReason('quota-rpm'), true, 'kota anahtar düzeyinde (rotasyon)')
  eq(T.isKeyLevelReason('bad-request'), false, '400 anahtar düzeyinde değil')
  const label = T.describeKeyAttempt({ keyIndex: 0, model: 'gemini-2.5-flash-preview-tts', httpStatus: 429, reason: 'quota-rpm' })
  eq(label, 'Anahtar #1 · gemini-2.5-flash-preview-tts → HTTP 429 (Kota/RPM limiti)', 'arayüz satırı: gerçek kod + model + anahtar #')
}

/* ---- havuz: round-robin, soğutma atlama, durum koruma ---- */
{
  const pool = T.createKeyPool(['k1', 'k2', 'k3'])
  eq(pool.entries.length, 3, 'havuz 3 anahtarla kurulur')
  const a = T.acquireKey(pool); const b = T.acquireKey(pool); const c = T.acquireKey(pool)
  eq([a.key, b.key, c.key].join(','), 'k1,k2,k3', 'round-robin sıra')
  eq(T.acquireKey(pool).key, 'k1', 'imleç başa sarar')
  // k2 429 görsün → soğumaya alınır, acquire ATLAR
  T.reportKey(pool, 1, { ok: false, httpStatus: 429, reason: 'quota-rpm' })
  eq(pool.entries[1].status, 'quota', '429 gören anahtar kota durumunda')
  ok(pool.entries[1].cooldownUntil > Date.now(), 'soğutma geleceğe kurulur')
  eq(T.usableKeys(pool).length, 2, 'kullanılabilir anahtar sayısı 2')
  const next = T.acquireKey(pool)
  ok(next.key !== 'k2', 'soğuyan anahtar atlanır', next.key)
  // başarı → soğutma temizlenir
  T.reportKey(pool, 1, { ok: true, model: 'gemini-3.8-flash-tts' })
  eq(pool.entries[1].cooldownUntil, 0, 'başarı soğutmayı sıfırlar')
  eq(pool.entries[1].status, 'ok', 'başarılı anahtar ✓ durumunda')
  // peek imleci İLERLETMEZ
  const before = pool.cursor
  T.peekKey(pool)
  eq(pool.cursor, before, 'peek imleci değiştirmez')
  // senkron: aynı anahtarın durumu korunur, sıra kullanıcı listesini izler
  T.reportKey(pool, 0, { ok: false, httpStatus: 503, reason: 'busy' })
  const synced = T.syncKeyPool(pool, ['k3', 'k1', 'k2', 'k4'])
  eq(synced.entries.length, 4, 'yeni anahtar havuza eklenir')
  eq(synced.entries.find((e) => e.key === 'k1').status, 'busy', 'senkronda mevcut durum KORUNUR')
  eq(synced.entries.find((e) => e.key === 'k4').status, 'idle', 'yeni anahtar temiz başlar')
  // snapshot: gerçek anahtar sızmaz
  const snap = T.keyPoolSnapshot(synced)
  ok(snap.entries.every((e) => !e.masked.includes('k1') || e.masked.includes('•')), 'snapshot maskeli')
  eq(snap.total, 4, 'snapshot toplamı')
  ok(JSON.stringify(snap).includes('•'), 'snapshot • maskesi içerir')
}

/* ---- (b) 429 → anahtar soğur, klip SIRADAKİ anahtarla BEKLEMEDEN tamamlır ---- */
const realFetch = globalThis.fetch
function fakeResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}
function tonePcmB64(seconds = 1, rate = 24000) {
  const buf = Buffer.alloc(rate * 2 * seconds)
  for (let i = 0; i < buf.length / 2; i++) buf.writeInt16LE(Math.round(Math.sin(i / 12) * 9000), i * 2)
  return buf.toString('base64')
}
{
  const seen = []
  globalThis.fetch = async (url) => {
    const u = String(url)
    seen.push(u)
    if (u.includes('key=KEY1')) {
      return fakeResponse(429, { error: { message: 'Resource exhausted: You exceeded your current quota (requests per minute).' } })
    }
    return fakeResponse(200, {
      candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;rate=24000', data: tonePcmB64() } }] } }]
    })
  }
  const port = T.localKeyPoolPort(['KEY1', 'KEY2'])
  const t0 = Date.now()
  const wav = await T.geminiTts(
    { engine: 'gemini', voice: 'Kore', rate: 1, volume: 1, text: 'Deneme', language: 'tr', apiKeys: ['KEY1', 'KEY2'] },
    port
  )
  const elapsed = Date.now() - t0
  globalThis.fetch = realFetch
  ok(T.isWavBuffer(wav), '(b) 429 sonrası sıradaki anahtarla klip ÜRETİLDİ (geçerli WAV)')
  ok(T.isValidAudioClip(wav) && !T.isSilentWav(wav), '(b) üretilen klip doğrulamayı geçer (boş/sessiz değil)')
  ok(elapsed < 1000, '(b) rotasyon BEKLEMEDEN oldu (backoff sadece aynı anahtar zorunluysa)', `${elapsed}ms`)
  ok(seen.some((u) => u.includes('key=KEY1')) && seen.some((u) => u.includes('key=KEY2')), '(b) iki anahtar da denendi: KEY1 → 429, KEY2 → başarı')
  ok(seen.every((u) => /models\/gemini-[0-9.]+-?(flash|lite)[-a-z]*tts(-preview)?(:|%3A)/i.test(u) || u.includes('tts')), '(b) istekler yalnızca TTS modellerine gitti', seen[0]?.slice(0, 90))
  // payload biçimi: responseModalities AUDIO + speechConfig.voiceConfig
  ok(seen[0].includes('gemini-3.8-flash-tts'), '(b) zincir güncel GA TTS modeliyle başlar')
}

/* ---- (c) TÜM anahtarlar başarısız → gerçek kod + model + anahtar özeti ---- */
{
  const seen = []
  globalThis.fetch = async (url) => {
    seen.push(String(url))
    return fakeResponse(400, { error: { message: 'Invalid JSON payload received. Unknown name.' } })
  }
  let err = null
  try {
    await T.geminiTts({ engine: 'gemini', voice: 'Kore', rate: 1, volume: 1, text: 'Deneme', language: 'tr', apiKeys: ['KEY1', 'KEY2'] })
  } catch (e) {
    err = e
  }
  globalThis.fetch = realFetch
  ok(err instanceof T.GeminiTtsError, '(c) tüm anahtarlar tükenince zengin GeminiTtsError fırlar')
  eq(err.httpStatus, 400, '(c) gerçek HTTP kodu hatada taşınır')
  ok(Array.isArray(err.attempts) && err.attempts.length >= 2, '(c) deneme geçmişi dolu', `${err.attempts?.length} deneme`)
  ok(err.attempts.every((a) => typeof a.keyIndex === 'number' && a.model), '(c) her denemede anahtar # + model var')
  const msg = String(err.message)
  ok(/HTTP 400/.test(msg), '(c) kullanıcı mesajında HTTP kodu var')
  ok(/Anahtar #\d/.test(msg), '(c) kullanıcı mesajında anahtar numarası var')
  ok(/gemini-3\.8-flash-tts/.test(msg), '(c) kullanıcı mesajında model adı var')
  ok(!/edge/i.test(msg.replace(/Edge TTS'e otomatik geçilmez/i, '')), '(c) Edge yedeği KULLANILMADI (mesaj yalnızca bilgi amaçlı)')
  ok(seen.length >= 4, '(c) her iki anahtar × model denendi', `${seen.length} istek`)
  // tek satırlık özet (arayüz rozeti)
  const detail = err.detail
  ok(/Anahtar #\d+ · gemini-.+ → HTTP 400 \(Geçersiz istek\/model\)/.test(detail), '(c) tek satırlık özet: kod + model + neden', detail)
}

/* ---- 503 → busy sınıflandırması + soğutma (aynı havuz mantığı) ---- */
{
  const pool = T.createKeyPool(['k1', 'k2'])
  T.reportKey(pool, 0, { ok: false, httpStatus: 503, reason: T.classifyGeminiError(503, 'The model is overloaded.') })
  eq(pool.entries[0].status, 'busy', '503 → anahtar busy durumunda')
  ok(pool.entries[0].cooldownUntil > Date.now(), '503 kısa soğutma uygular')
  eq(T.acquireKey(pool).key, 'k2', '503 sonrası istek ANINDA k2 ile devam eder')
}

/* ---- (d) ham PCM → geçerli 44 bayt WAV başlığı + süre doğrulaması ---- */
{
  // 2.5/3.1-preview headerless PCM döndürür: audio/L16;rate=24000
  const pcm = Buffer.alloc(24000 * 2) // 1 sn mono 16-bit
  for (let i = 0; i < pcm.length / 2; i++) pcm.writeInt16LE(Math.round(Math.sin(i / 12) * 9000), i * 2)
  const wav = T.geminiAudioToWav(pcm.toString('base64'), 'audio/L16;rate=24000')
  eq(wav.toString('ascii', 0, 4), 'RIFF', '(d) WAV RIFF başlığı')
  eq(wav.toString('ascii', 8, 12), 'WAVE', '(d) WAV WAVE imzası')
  eq(wav.length, pcm.length + 44, '(d) başlık tam 44 bayt')
  eq(T.parseL16Rate('audio/L16;rate=16000'), 16000, '(d) mimeType hızı okunur')
  eq(T.parseL16Rate('audio/L16', 24000), 24000, '(d) hız yoksa varsayılan 24000')
  ok(T.isValidAudioClip(wav), '(d) sarılmış klip geçerli sayılır')
  ok(!T.isSilentWav(wav), '(d) sağlıklı ses YANLIŞLA "sessiz/boş" diye elenmez')
  const p = path.join(os.tmpdir(), `prs-keypool-${Date.now()}.wav`)
  fs.writeFileSync(p, wav)
  const dur = T.wavDurationSeconds(p)
  ok(Math.abs(dur - 1) < 0.01, '(d) süre doğrulaması 1.0 sn okur', dur.toFixed(3))
  fs.rmSync(p, { force: true })
  // 3.8 GA unary TAM WAV döndürür → DOKUNULMAZ (çift başlık sarılmaz)
  const already = T.pcmToWav(pcm, 24000, 1)
  const pass = T.geminiAudioToWav(already.toString('base64'), 'audio/wav')
  eq(pass.length, already.length, '(d) hazır WAV aynen geçer (yeniden başlık sarılmaz)')
  ok(pass.equals(already), '(d) hazır WAV bayt bayt korunur')
}

/* ---- TTS model zinciri: metin-only modeller SIZAMAZ ---- */
{
  const chain = T.ttsModelChain(undefined)
  eq(chain.join(','), T.GEMINI_TTS_MODELS.join(','), 'varsayılan zincir = GEMINI_TTS_MODELS')
  ok(chain.every((m) => T.isGeminiTtsModel(m)), 'zincirde yalnızca gerçek TTS modeli var', chain.join(', '))
  ok(!chain.includes('gemini-3.8-flash') && !chain.includes('gemini-2.5-flash'), 'metin modelleri TTS zincirine GİREMEZ')
  const wanted = T.ttsModelChain('gemini-2.5-flash-preview-tts')
  eq(wanted[0], 'gemini-2.5-flash-preview-tts', 'kullanıcı modeli seçilirse başa alınır')
  const bogus = T.ttsModelChain('gemini-3.8-flash')
  eq(bogus[0], 'gemini-3.8-flash-tts', 'metin modeli istenirse zincir yine TTS ile başlar')
  // voiceConfig şekilleri: GA → {voice}, preview → {prebuiltVoiceConfig:{voiceName}} önce
  const ga = T.voiceConfigShapes('gemini-3.8-flash-tts', 'Kore')
  ok('voice' in ga[0], 'GA model: modern {voice} şekli önce')
  const pv = T.voiceConfigShapes('gemini-2.5-flash-preview-tts', 'Kore')
  ok('prebuiltVoiceConfig' in pv[0], 'preview model: legacy prebuiltVoiceConfig önce')
  eq(pv[0].prebuiltVoiceConfig.voiceName, 'Kore', 'legacy şekil ses adını taşır')
}

/* ---- v1.0.4 akıllı tempo: farklı anahtara rotasyonda bekleme KISALIR ---- */
{
  T.resetKeyPool()
  T.syncPoolFromSettings({ apiKey: 'KEYA\nKEYB' })
  eq(T.keyCount(), 2, 'main havuzu ayarlardan kurulur')
  const waits = []
  let n = 0
  const items = [1, 2, 3, 4].map((i) => ({ key: `q${i}`, kind: 'question', text: `Soru ${i}` }))
  const pack = await T.runSynthPack(
    { engine: 'gemini', voice: 'Kore', rate: 1, volume: 1, language: 'tr', items, apiKeys: ['KEYA', 'KEYB'] },
    { apiKey: 'KEYA\nKEYB' },
    async () => {
      // synth anahtarları dönüşümlü kullansın (0,1,0,1)
      const keyIndex = n++ % 2
      return { ok: true, file: `audio/k${n}.wav`, durationSeconds: 1.2, engine: 'gemini', keyIndex, model: 'gemini-3.8-flash-tts' }
    },
    async (ms) => { waits.push(ms) }
  )
  T.resetKeyPool()
  eq(pack.missing.length, 0, 'rotasyonlu üretimde eksik yok')
  ok(waits.some((w) => w === T.SYNTH_ROTATE_PACING_MS), 'farklı anahtara geçişte KISA tempo (kota anahtar başına)', waits.join(','))
  eq(pack.usedKeys, 2, 'özet: 2 anahtar kullanıldı')
  ok(/2 anahtar kullanıldı/.test(pack.summary ?? ''), 'başarı özeti anahtar sayısını söyler', pack.summary)
  ok(/gemini-3\.8-flash-tts/.test(pack.summary ?? ''), 'başarı özeti modeli söyler')
  eq(pack.files[0].usedKeyIndex, 0, 'klip başına kullanılan anahtar kaydı')
  eq(pack.files[1].usedKeyIndex, 1, 'ikinci klip diğer anahtarla üretildi')
}

/* ---- başarısız klip: gerçek neden (errorDetail) pakete taşınır ---- */
{
  T.resetKeyPool()
  const items = [{ key: 'q1', kind: 'question', text: 'Soru' }]
  const pack = await T.runSynthPack(
    { engine: 'gemini', voice: 'Kore', rate: 1, volume: 1, language: 'tr', items },
    {},
    async () => ({
      ok: false,
      error: 'detaylı hata',
      errorDetail: 'Anahtar #2 · gemini-3.8-flash-tts → HTTP 429 (Kota/RPM limiti)',
      httpStatus: 429,
      model: 'gemini-3.8-flash-tts',
      keyIndex: 1,
      reason: 'quota-rpm'
    }),
    async () => undefined
  )
  T.resetKeyPool()
  eq(pack.files[0].status, 'failed', 'başarısız klip işaretli')
  eq(pack.files[0].errorDetail, 'Anahtar #2 · gemini-3.8-flash-tts → HTTP 429 (Kota/RPM limiti)', 'klip gerçek nedeni taşır')
  eq(pack.files[0].httpStatus, 429, 'HTTP kodu klip kaydında')
  ok(/HTTP 429/.test(pack.summary ?? ''), 'özet gerçek kodu içerir', (pack.summary ?? '').slice(0, 120))
  ok(pack.details.length === 1, 'paket ayrıntı listesi döner')
}

console.log(fail === 0 ? 'KEYPOOL TEST OK' : `KEYPOOL TEST FAIL (${fail})`)
process.exit(fail ? 1 : 0)
