/**
 * v1.5.3 doğrulama kapısı — DÖRT SORUN düzeltmesi:
 *   1) SES KİLİDİ: bir projenin tüm klipleri (parçalar, CTA, köprü konuşması
 *      dahil) aynı motor+model+ses+dille üretilir. Model zinciri YALNIZCA
 *      ilk başarılı klip için çalışır; kilitliyken başka modele DÜŞÜLMEZ.
 *      Kota biterse üretim DURUR, üretilenler saklanır, kalanlar 'pending'
 *      işaretlenir ("Kaldığı yerden devam et"). Kalıcı TTS önbelleği
 *      (metin+ses+model+dil anahtarı) krediyi korur.
 *   2) DİL: Gemini payload'ında languageCode tr-TR/en-US AÇIK; içerik
 *      talimatı EKLENMEZ (v1.0.5 saflığı). Konuşma hazırlığı: tümü-büyük
 *      kelimeler Türkçe İ/ı kurallarıyla normal yazıma iner, "Part 2'de" →
 *      "Part ikide" (sayılar Türkçe okunur), telaffuz sözlüğü.
 *   3) GERİ SAYIM: sahne-merkezli, eşit aralıklı rakamlar (countdownDigitFor)
 *      — ses süresi/birikmiş zaman rakamları kaydıramaz; soru okuma fazında
 *      rozette rakam DONMAZ ("…" gösterilir). Önizleme=MP4 (aynı bileşenler).
 *   4) KÖPRÜ SESİ: splitPassaparola Part 1 artık 'outro-part2' klibini
 *      'outro' anahtarına eşler → "Devamı Part 2'de! …" hem yazıyla hem
 *      AYNI sesle; Türkçe ekler doğru (2'de, 3'te, 4'te, 5'te, 6'da, 7'de,
 *      8'de, 9'da, 10'da); kapanış kartı süresi klip süresinden gelir.
 *   5) SÜRÜM 1.6.0 her yerde.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v122.test.mjs
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const VERIFY_DIR = process.env.VERIFY_DIR ?? path.resolve('.verify')
const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8')
let fail = 0
const ok = (cond, msg, extra = '') => {
  if (!cond) {
    console.log('FAIL:', msg, extra)
    fail++
  }
}
const eq = (a, b, msg) => ok(a === b, msg, a === b ? '' : `bulunan=${JSON.stringify(a)} beklenen=${JSON.stringify(b)}`)

const M = await import(pathToFileURL(path.join(VERIFY_DIR, 'builders.mjs')).href)
const T = await import(pathToFileURL(path.join(VERIFY_DIR, 'tts.mjs')).href)

/* ---------- 1) SES KİLİDİ: model zinciri kilitliyken TEK model ---------- */
{
  const locked = T.ttsModelChain('gemini-2.5-flash-preview-tts', true)
  eq(locked.length, 1, 'kilitli model → zincir YALNIZCA o model (başka modele düşüş yok)')
  eq(locked[0], 'gemini-2.5-flash-preview-tts', 'kilitli model korunur')
  const open = T.ttsModelChain('gemini-2.5-flash-preview-tts', false)
  ok(open.length > 1 && open[0] === 'gemini-2.5-flash-preview-tts', 'kilitsiz: zincir istenen modelle başlar (yalnız İLK klip seçimi)')
  const bogusLocked = T.ttsModelChain('gemini-3.8-flash', true)
  ok(bogusLocked.length > 1, 'metin modeli kilit SAYILMAZ (TTS değil) → zincir açık kalır')

  // runSynthPack: ilk başarılı klip kilidi kurar, kalanı aynı modelle gider
  const calls = []
  const pack = await T.runSynthPack(
    {
      engine: 'gemini', voice: 'Sadaltager', rate: 1, volume: 1, language: 'tr',
      model: 'gemini-3.8-flash', // TEXT modeli — TTS kilidi değil
      items: [
        { key: 'p1-question', kind: 'question', text: 'Soru bir' },
        { key: 'p1-answer', kind: 'answer', text: 'Cevap bir' },
        { key: 'outro-part2', kind: 'outro', text: 'Devamı Part 2\u2019de!' }
      ]
    },
    {},
    async (opts) => {
      calls.push({ model: opts.model, modelLock: opts.modelLock, voice: opts.voice })
      return { ok: true, file: `audio/${opts.fileName}.wav`, durationSeconds: 1.4, engine: 'gemini', model: 'gemini-3.8-flash-tts', keyIndex: 0 }
    },
    async () => undefined
  )
  eq(calls[0].modelLock, false, 'İLK klip: zincir açık (model seçimi yapılır)')
  eq(calls[1].model, 'gemini-3.8-flash-tts', '2. klip: ilk başarılı model KİLİTLENDİ')
  eq(calls[1].modelLock, true, '2. klip: modelLock=true (zincir kapalı)')
  eq(calls[2].model, 'gemini-3.8-flash-tts', 'köprü klibi de aynı modelle')
  eq(calls.every((c) => c.voice === 'Sadaltager'), true, 'tüm klipler aynı sesle (Sadaltager)')
  eq(pack.lock?.model, 'gemini-3.8-flash-tts', 'paket kilidi renderer’a döner (kalıcılaştırılır)')
  eq(pack.lock?.voice, 'Sadaltager', 'paket kilidi sesi taşır')
  eq(pack.lock?.engine, 'gemini', 'paket kilidi motoru taşır')

  // renderer kilidi baştan verirse İLK klipten itibaren kilitli
  const calls2 = []
  const pack2 = await T.runSynthPack(
    {
      engine: 'gemini', voice: 'Kore', rate: 1, volume: 1, language: 'tr',
      model: 'gemini-3.8-flash-lite-tts', modelLock: true,
      items: [{ key: 'q1', kind: 'question', text: 'Soru' }]
    },
    {},
    async (opts) => {
      calls2.push(opts)
      return { ok: true, file: 'audio/q1.wav', durationSeconds: 1.1, engine: 'gemini', model: opts.model }
    },
    async () => undefined
  )
  eq(calls2[0].modelLock, true, 'kalıcı kilit: İLK klip de modelLock=true')
  eq(pack2.lock?.model, 'gemini-3.8-flash-lite-tts', 'kilit aynen korunur')
}

/* ---------- 1b) KOTA DURDURMASI: üretim durur, eksikler pending ---------- */
{
  const pack = await T.runSynthPack(
    {
      engine: 'gemini', voice: 'Sadaltager', rate: 1, volume: 1, language: 'tr',
      model: 'gemini-3.8-flash-tts', modelLock: true,
      items: [
        { key: 'p1-question', kind: 'question', text: 'Soru 1' },
        { key: 'p1-answer', kind: 'answer', text: 'Cevap 1' },
        { key: 'p2-question', kind: 'question', text: 'Soru 2' },
        { key: 'p2-answer', kind: 'answer', text: 'Cevap 2' }
      ]
    },
    {},
    async (opts) =>
      opts.text === 'Soru 1'
        ? { ok: true, file: 'audio/p1q.wav', durationSeconds: 1.2, engine: 'gemini', model: opts.model }
        : { ok: false, error: 'HTTP 429', errorDetail: 'Anahtar #1 · HTTP 429 (Kota/RPM limiti)', httpStatus: 429, reason: 'quota-rpm' },
    async () => undefined
  )
  ok(Boolean(pack.quotaStopped), 'kota bitince quotaStopped döner')
  eq(pack.files[0].status, 'ok', 'üretilen klip SAKLANIR')
  eq(pack.files[1].status, 'failed', 'kotaya takılan klip failed')
  eq(pack.files[2].status, 'pending', 'denenmeyen klip pending (üst üste API çağrısı YOK)')
  eq(pack.files[3].status, 'pending', 'kalan tüm klipler pending')
  ok(pack.missing.includes('p2-answer'), 'eksik listesi pending klipleri de içerir')
  ok(/kotası bitti/i.test(pack.summary ?? ''), 'özet: hangi motorun kotası bitti')
  ok(/BAŞKA SESLE DOLDURULMAZ/.test(pack.summary ?? ''), 'özet: eksikler başka sesle doldurulmaz')
  ok(/Kaldığı yerden devam et/.test(pack.summary ?? ''), 'özet: devam düğmesi adı')
}

/* ---------- 1c) KALICI TTS ÖNBELLEĞİ (metin+ses+model+dil) ---------- */
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prs-ttscache-'))
  const src = path.join(dir, 'src.wav')
  fs.writeFileSync(src, Buffer.from('RIFFxxxxWAVEfmt data-fake-audio-bytes-here'))
  const parts = { engine: 'gemini', model: 'gemini-3.8-flash-tts', voice: 'Sadaltager', language: 'tr', rate: 1, volume: 1, text: 'Fosil nedir?' }
  const key = T.ttsCacheKey(parts)
  eq(T.ttsCacheGet(dir, parts), null, 'önbellek başta boş')
  const put = T.ttsCachePut(dir, parts, src, { durationSeconds: 1.7, model: parts.model, voice: parts.voice, engine: 'gemini', language: 'tr' })
  ok(put && fs.existsSync(put.file), 'klip önbelleğe yazıldı')
  const hit = T.ttsCacheGet(dir, parts)
  ok(hit && hit.durationSeconds === 1.7, 'aynı anahtar → önbellek vuruşu (0 API isteği)')
  eq(T.ttsCacheGet(dir, { ...parts, model: '' }), null, 'model belirsizken ARAMA YAPILMAZ (ilk klip daima gerçek üretim)')
  ok(T.ttsCacheGet(dir, { ...parts, text: 'Başka metin' }) === null, 'metin değişince vuruş yok')
  ok(T.ttsCacheGet(dir, { ...parts, voice: 'Kore' }) === null, 'ses değişince vuruş yok (karışık ses asla)')
  for (const [field, value] of Object.entries({ engine: 'edge', model: 'gemini-other', language: 'en', rate: 1.1, volume: 0.8, pronunciationVersion: 'tr-dict-next', style: 'warm' })) {
    ok(T.ttsCacheKey({ ...parts, [field]: value }) !== key, `cache anahtarı ${field} değişince değişir`)
  }
  eq(T.ttsCacheKey(parts), key, 'anahtar kararlı (hash)')
  // kablolama: runSynthPack önbelleği gerçekten kullanıyor
  const audioSrc = read('src/main/services/audio.ts')
  ok(/ttsCacheGet\(cacheDir, cacheParts\(item\.text, item\.kind\)\)/.test(audioSrc), 'runSynthPack: üretimden önce önbellek araması')
  ok(/ttsCachePut\(cacheDir, cacheParts\(item\.text, item\.kind\)/.test(audioSrc), 'runSynthPack: başarılı klip önbelleğe yazılır')
  ok(/req\.force !== true/.test(audioSrc), 'force (Bu klibi yenile) önbelleği atlar')
  ok(audioSrc.includes('TTS_PRONUNCIATION_VERSION') && audioSrc.includes('ANSWER_CARRIER_VERSION') && audioSrc.includes('style: kind && usesAnswerCarrier'), 'cache key pronunciation version + answer carrier style alanlarını alır')
  fs.rmSync(dir, { recursive: true, force: true })
}

/* ---------- 1d) provider HTTP hata sınıfları + Retry-After ---------- */
{
  const cases = [[401, 'auth'], [403, 'auth'], [404, 'model'], [429, 'rate'], [500, 'server'], [503, 'server']]
  for (const [status, kind] of cases) {
    const error = T.classifyProviderHttp('groq', status, 'mock response')
    eq(error.kind, kind, `HTTP ${status} doğru hata sınıfı`)
    eq(error.status, status, `HTTP ${status} kodu korunur`)
  }
  eq(T.retryAfterMsFrom('40', 0), 40_000, 'Retry-After saniye değeri milisaniyeye çevrilir')
  eq(T.retryAfterMsFrom('Thu, 01 Jan 1970 00:00:10 GMT', 0), 10_000, 'Retry-After HTTP-date okunur')
  eq(T.retryAfterMsFrom(null, 0), undefined, 'Retry-After yoksa exponential fallback kullanılabilir')
  eq(T.providerCooldownMs(429, 1, 12_000, () => 0), 12_000, 'Retry-After, provider cooldown süresini belirler')
  eq(T.providerCooldownMs(429, 1, undefined, () => 0), 40_000, '429 ilk tekrar exponential backoff 40 sn')
  eq(T.providerCooldownMs(429, 2, undefined, () => 0), 60_000, '429 ikinci hata capped exponential backoff uygular')
  eq(T.providerCooldownMs(503, 2, undefined, () => 0), 30_000, '503 backoff üstel artar')
  eq(T.providerCooldownMs(429, 1, undefined, () => 0.5), 41_000, 'jitter deterministik aralık içinde eklenir')
  eq(T.providerCooldownMs(429, 1, undefined, () => 1), 42_000, 'jitter 2 sn üst sınırına uyar')
  const now = 1_000
  const cooldownUntil = now + T.providerCooldownMs(429, 1, 5_000, () => 0)
  ok(cooldownUntil > now && cooldownUntil - now === 5_000, 'cooldown expiry timestamp is calculated from retry delay')
  ok(cooldownUntil <= now + 5_000, 'retry eligible once the cooldown has elapsed')
  eq(T.providerCooldownMs(401, 1, undefined, () => 0), 0, 'auth failure does not set rate cooldown')
  eq(new T.ProviderError('timeout', 'groq', 'timeout').kind, 'timeout', 'timeout ayrı sınıftır')
  eq(new T.ProviderError('parse', 'openrouter', 'bad JSON').kind, 'parse', 'JSON/şema hatası sağlayıcı HTTP hatasından ayrıdır')
}

/* ---------- 1e) slot identity/rotation (not a multi-project system) ---------- */
{
  const templates = ['quiz', 'duel']
  const ids1 = T.createContentSlotIds(templates, (id) => `slot-${id}-first`)
  const idsReopened = T.createContentSlotIds(templates, (id) => `slot-${id}-reopened`)
  ok(idsReopened.quiz !== ids1.quiz, 'app restart starts a fresh unsaved content workspace')
  ok(ids1.quiz !== ids1.duel, 'template slots receive distinct identities')
  const locks = { [ids1.quiz]: { engine: 'gemini', model: 'm1', voice: 'Kore', language: 'tr', lockedAt: 1 } }
  const rotated = T.rotateContentSlot('quiz', ids1, locks, 'slot-quiz-imported')
  eq(rotated.ids.quiz, 'slot-quiz-imported', 'Template Yükle yeni slot kimliği üretir')
  eq(rotated.ids.duel, ids1.duel, 'diğer şablonun slot kimliği değişmez')
  ok(!rotated.locks[ids1.quiz], 'slot değişince eski kilit yeni slota taşınmaz')
  const storeSource = read('src/renderer/store.ts')
  ok(storeSource.includes('rotateContentSlot(built.template') && storeSource.includes('AI ile içerik yenileme bu akıştan geçmez'), 'import slot rotates; regeneration bypass preserves locks')
  ok(storeSource.includes('activeSlots.has(k)') && !storeSource.includes("localStorage.getItem('prs-voicelocks-v1')"), 'restart drops stale slot locks instead of restoring one onto a different workspace')
  ok(storeSource.includes('AI ile içerik yenileme bu akıştan geçmez') && (storeSource.match(/rotateContentSlot\(/g) || []).length === 1, 'only import flow rotates the slot; regeneration retains its existing lock')
  const newContentIds = T.createContentSlotIds(templates, (id) => `slot-${id}-new-content`)
  ok(!locks[newContentIds.quiz], 'new content gets no inherited voice lock')
  ok(storeSource.includes('persistVoiceLocks(out)'), 'restart persists only locks associated with fresh active slots')
}

/* ---------- 1f) sağlayıcı sayaçlarının dosyada kalıcılığı + yerel gün sıfırlama ---------- */
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prs-provider-runtime-'))
  const file = path.join(dir, 'provider-runtime.json')
  const today = new Date(2026, 3, 8, 12, 0, 0)
  const tomorrow = new Date(2026, 3, 9, 12, 0, 0)
  const rows = T.emptyProviderRuntime(today)
  const groq = rows.find((row) => row.provider === 'groq')
  groq.successes = 4; groq.failures = 2; groq.lastError = 'rate (429)'; groq.lastRequestAt = 1234
  T.saveProviderRuntime(file, rows)
  const reopened = T.loadProviderRuntime(file, today).find((row) => row.provider === 'groq')
  eq(reopened.successes, 4, 'app yeniden açıldığında günlük başarı sayısı korunur')
  eq(reopened.failures, 2, 'app yeniden açıldığında günlük hata sayısı korunur')
  eq(reopened.lastError, 'rate (429)', 'app yeniden açıldığında son hata korunur')
  const nextDay = T.loadProviderRuntime(file, tomorrow).find((row) => row.provider === 'groq')
  eq(nextDay.successes, 0, 'yerel gün değişince başarı sayacı sıfırlanır')
  eq(nextDay.failures, 0, 'yerel gün değişince hata sayacı sıfırlanır')
  eq(nextDay.lastError, 'rate (429)', 'günlük sayaç sıfırlanırken son hata teşhis için kalır')
  fs.rmSync(dir, { recursive: true, force: true })
}

/* ---------- 1e) RENDERER kablolama: kilit, uyarılar, devam düğmesi ---------- */
{
  const store = read('src/renderer/store.ts')
  ok(/voiceLocks: loadVoiceLocks\(\)/.test(store), 'store: kilitler localStorage’dan yüklenir (yeniden açılışta korunur)')
  ok(/prs-voicelocks-v2/.test(store) && /createContentSlotIds\(TEMPLATE_IDS\)/.test(store), 'voice locks are keyed to ephemeral content slots, not saved-project IDs')
  ok(/state\.contentSlotIds\[targetTemplate\]/.test(store), 'synthKeys içerik yuvası kimliğinin kilidini seçer')
  ok(store.includes('rotateContentSlot(built.template, get().contentSlotIds, get().voiceLocks)'), 'Template Yükle yeni slot kimliği üretip eski slot kilidini ayırır')
  ok((store.match(/rotateContentSlot\(/g) || []).length === 1 && store.includes('AI ile içerik yenileme bu akıştan geçmez'), 'normal içerik yenileme kimlik döndürmeyerek kilidi korur')
  ok(/modelLock: Boolean\(lock\?\.model\)/.test(store), 'synthKeys: kilitli model zinciri kapatır')
  ok(/const engine: 'gemini' \| 'edge' = lock\?\.engine \?\? settings\.voice\.engine/.test(store), 'üretim ayarlardan DEĞİL kilitten gider')
  ok(/force: opts\?\.force === true/.test(store), 'istek force bayrağını taşır')
  ok(/applyVoiceSettingsToProject/.test(store) && /synthesizeMismatched/.test(store), 'yeni eylemler: yeni sesle tümünü üret + karışık klipleri düzelt')
  ok(/kotası bitti — üretim durduruldu/i.test(store), 'kota mesajı: ne üretildi/ne eksik/hangi motor')
  ok(/export function mixedVoiceKeysFor/.test(store), 'karışık ses algılama yardımcısı')
  // mixedVoiceKeysFor davranışı
  const lock = { engine: 'gemini', model: 'm1', voice: 'Sadaltager', language: 'tr', lockedAt: 1 }
  const audio = {
    'q1-question': { kind: 'question', file: 'a.wav', durationSeconds: 1, model: 'm1', voice: 'Sadaltager', engine: 'gemini' },
    'q2-question': { kind: 'question', file: 'b.wav', durationSeconds: 1, model: 'm2', voice: 'Sadaltager', engine: 'gemini' },
    'q3-question': { kind: 'question', file: 'c.wav', durationSeconds: 1 } // kayıtsız (eski sürüm) → uyuşmazlık değil
  }
  const mixed = M.mixedVoiceKeysFor(audio, lock)
  eq(mixed.join(','), 'q2-question', 'yalnız FARKLI modelle üretilen klip işaretlenir')
  eq(M.mixedVoiceKeysFor(audio, null).length, 0, 'kilit yoksa uyarı yok')

  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(rp.includes('Ses kilidi:'), 'sağ panel: ses kilidi rozeti')
  ok(rp.includes('Tüm klipleri yeni sesle yeniden üret'), 'ayar değişimi uyarısı + yeniden üretim düğmesi')
  ok(rp.includes('Kilidi aç') && rp.includes('Kilidi değiştir ve tüm klipleri yenile'), 'kilit değiştir/aç eylemleri')
  ok(rp.includes('Ses Testi') && rp.includes('openFile(result.file)'), 'gerçek TTS ses testi üretilip dinlemeye açılıyor')
  ok(rp.includes('Sağlayıcı Durumu') && rp.includes('Bağlantıyı test et') && rp.includes('Soğutmayı sıfırla'), 'sağlayıcı paneli ve kontroller')
  ok(rp.includes('farklı ses/modelle üretilmiş'), 'karışık ses uyarısı')
  ok(rp.includes('Kaldığı yerden devam et'), 'kota sonrası devam düğmesi etiketi')
  ok(rp.includes('Klip süresi olağan dışı'), 'süre denetimi rozeti')
  const providers = read('src/main/services/providerAdapters.ts')
  ok(providers.includes('opts.validate(text)') && providers.includes('parseTry < 2'), 'JSON/şema reddinde aynı sağlayıcı tekrar deneniyor')
  const httpErrors = read('src/main/services/providerHttp.ts')
  ok(httpErrors.includes("status === 404") && httpErrors.includes("status === 429"), '404 model ve 429 kota ayrı sınıflanıyor')
  ok(providers.includes("new ProviderError('timeout'") && httpErrors.includes('status === 401 || status === 403'), 'timeout, 401 ve 403 ayrıştırılıyor')
  ok(providers.includes("res.headers.get('retry-after')") && providers.includes('withProviderQueue'), 'Retry-After ve sağlayıcı başına kuyruk mevcut')
  ok(providers.includes('providerRuntimeSnapshot') && providers.includes('resetProviderCooldown'), 'durum ve cooldown API mevcut')
  const ttsMain = read('src/main/services/tts.ts')
  ok(ttsMain.includes("language: req.language ?? (settings.language === 'en' ? 'en' : 'tr')") && ttsMain.includes('voice: req.voice, model: req.model'), 'voice preview çıktısı gerçek ayarları raporlar ve dili açıkça varsayılanlar')
  ok(ttsMain.includes('modelLock: true') && ttsMain.includes('edgeVoiceFor'), 'voice test seçili Gemini modelini kilitler ve Edge sesini locale ile eşler')
}

/* ---------- 2) DİL: languageCode açık + talimat ASLA seslendirilmez ---------- */
{
  eq(T.geminiLanguageCode('tr'), 'tr-TR', 'TR → tr-TR (otomatik tahmin YOK)')
  eq(T.geminiLanguageCode('en'), 'en-US', 'EN → en-US')
  eq(T.geminiLanguageCode(undefined), 'tr-TR', 'belirsiz → tr-TR')
  const body = T.ttsRequestBody('Fosil nedir?', { voice: 'Sadaltager' }, 'tr-TR')
  eq(body.generationConfig.speechConfig.languageCode, 'tr-TR', 'payload: languageCode speechConfig’te AÇIK')
  const json = JSON.stringify(body)
  ok(!/systemInstruction/.test(json), 'systemInstruction yok')
  ok(!/okuyarak|sunucu gibi|Read this|sadece metni/i.test(json), 'contents talimat cümlesi İÇERMEZ (v1.0.5 saflığı) — dil bilgisi yapılandırmada, asla seslendirilmez')
  const bodyEn = T.ttsRequestBody('What is a fossil?', { voice: 'Sadaltager' }, 'en-US')
  eq(bodyEn.generationConfig.speechConfig.languageCode, 'en-US', 'EN içerik en-US')
}

/* ---------- 2b) KONUŞMA HAZIRLIĞI: büyük harf, Part sayıları, sözlük ---------- */
{
  eq(M.prepareSpeechText('FOSİL', 'tr'), 'Fosil', 'eski heceleme kapalı; cevap yazımı korunur')
  eq(M.prepareSpeechText('IŞIK', 'tr'), 'Işık', 'Türkçe I/ı kuralı: IŞIK → Işık')
  eq(M.prepareSpeechText('İSTANBUL', 'tr'), 'İstanbul', 'Türkçe İ/i kuralı: İSTANBUL → İstanbul')
  eq(M.prepareSpeechText('ANKARA\u2019DA', 'tr'), 'Ankara\u2019da', 'kesme ekli büyük kelime: ANKARA\u2019DA → Ankara\u2019da')
  eq(M.prepareSpeechText('Devamı Part 2\u2019de! Sen ilk 2 partta kaç tanesini bildin?', 'tr'),
    'Devamı Part ikide! Sen ilk iki partta kaç tanesini bildin?',
    'köprü konuşması: sayılar Türkçe okunur (Part iki, ilk iki partta)')
  eq(M.prepareSpeechText('Devamı Part 10\u2019da!', 'tr'), 'Devamı Part onda!', 'Part 10 → Part onda')
  eq(M.prepareSpeechText('Quiz zamanı, vb. örnekler', 'tr'), 'Kuiz zamanı, ve benzeri. örnekler', 'telaffuz sözlüğü: quiz→kuiz, vb.→ve benzeri.')
  // v1.6.6: shared CTA retains the visible handle; speech preparation uses a pronunciation spelling, or strips unsupported handles.
  eq(M.prepareSpeechText('@CluePaperTR hesabını takip et', 'tr'), 'Klu Peypır Ti Ar hesabını takip et', 'CTA handle Türkçe telaffuz sözlüğüyle okunur')
  eq(M.prepareSpeechText('follow @CluePaper!', 'en'), 'follow Clue Paper!', 'CTA handle İngilizce TTS için temizlenir')
  eq(M.prepareSpeechText('follow @UnknownChannel!', 'en'), 'follow !', 'sözlükte olmayan kanal handleı yalnızca TTS metninden çıkarılır')
  const en = M.prepareSpeechText('PART 2 IS READY', 'en')
  ok(/Part 2 Is Ready/i.test(en) && !/iki/.test(en), 'EN modda Part sayısı Türkçeye ÇEVRİLMEZ')
  // saflık: hazırlık metne talimat EKLEMEZ
  const prepared = M.sanitizeTtsText(M.prepareSpeechText('FOSİL nedir? Part 3\u2019te görüşürüz', 'tr'))
  ok(!/oku|gibi|read|instruction/i.test(prepared), 'hazırlık+saflaştırma talimat üretmez')
}

/* ---------- 3) SAHNE-MERKEZLİ EŞİT ARALIKLI GERİ SAYIM ---------- */
{
  const item = { index: 0, start: 40, countdownStart: 100, ctaStart: undefined, revealStart: 190, end: 250 }
  eq(M.countdownDigitFor(item, 99, 3), 0, 'soru okuma fazında rakam YOK (donmuş "3" izlenimi bitti)')
  eq(M.countdownDigitFor(item, 100, 3), 3, 'sahne kendi başlangıcından: ilk rakam 3')
  eq(M.countdownDigitFor(item, 129, 3), 3, '3 → eşit aralık (1. saniye sonu)')
  eq(M.countdownDigitFor(item, 130, 3), 2, '2. saniye: rakam 2')
  eq(M.countdownDigitFor(item, 160, 3), 1, '3. saniye: rakam 1')
  eq(M.countdownDigitFor(item, 189, 3), 1, 'pencere sonunda hâlâ 1 (0’a düşmez)')
  eq(M.countdownDigitFor(item, 190, 3), 0, 'reveal fazında rakam yok')
  // pencere nominalden saparsa (örn. kesirli ayar) rakamlar YİNE eşit paylaşılır
  const wide = { index: 0, start: 0, countdownStart: 0, ctaStart: undefined, revealStart: 150, end: 200 }
  eq(M.countdownDigitFor(wide, 0, 3), 3, 'geniş pencere: 3')
  eq(M.countdownDigitFor(wide, 49, 3), 3, 'geniş pencere: 3 (eşit üçte bir)')
  eq(M.countdownDigitFor(wide, 50, 3), 2, 'geniş pencere: 2 tam 50. karede')
  eq(M.countdownDigitFor(wide, 100, 3), 1, 'geniş pencere: 1 tam 100. karede')
  eq(M.countdownDigitFor(undefined, 10, 3), 0, 'öğe yoksa 0')
  // kaynak kablolama: tüm video bileşenleri TEK yardımcıyı kullanır (önizleme=MP4)
  const vids = ['ClueVideo', 'CrosswordVideo', 'DuelVideo', 'OrderVideo', 'PassaparolaVideo', 'QuizVideo']
  for (const v of vids) {
    const src = read(`src/video/${v}.tsx`)
    ok(/countdownDigitFor\(/.test(src), `${v}: countdownDigitFor kullanılıyor`)
    ok(!/Math\.ceil\(\(countdownEndOf/.test(src), `${v}: eski ses/birikim-duyarlı rakam hesabı kalktı`)
    ok(!/'✓' : String\(countdownSeconds\)/.test(src), `${v}: soru okuma fazında statik rakam DONMASI yok ("…")`)
  }
  const sf = read('src/video/components/SimpleFrame.tsx')
  ok(/countdownDigitFor\(/.test(sf), 'SimpleFrame (7 yeni şablon): countdownDigitFor')
  ok(!/'✓' : String\(countdownSeconds\)/.test(sf), 'SimpleFrame: statik rakam yok')
}

/* ---------- 4) SESLENDİRİLEN PARÇA KÖPRÜLERİ ---------- */
{
  // splitPassaparola (Bilgi Çarkı 2 parça eski yolu) — KÖK NEDEN düzeltmesi
  const rounds = ['A', 'B', 'C', 'D'].map((l, i) => ({ id: `p${i + 1}`, letter: l, rule: 'starts', clue: `${l} tanımı`, answer: `${l}CEVAP` }))
  const audio = {
    'p1-cta': { kind: 'cta', file: 'cta.wav', durationSeconds: 2 },
    outro: { kind: 'outro', file: 'final.wav', durationSeconds: 2.6 },
    'outro-part2': { kind: 'outro', file: 'bridge2.wav', durationSeconds: 3.4 }
  }
  rounds.forEach((r, i) => {
    audio[`p${i + 1}-question`] = { kind: 'question', file: `q${i}.wav`, durationSeconds: 1.4 }
    audio[`p${i + 1}-answer`] = { kind: 'answer', file: `a${i}.wav`, durationSeconds: 1 }
  })
  const content = { title: 'ÇARK', wheelSize: 4, rounds, audio }
  const p1 = M.splitPassaparola(content, 1)
  eq(p1.audio['outro']?.file, 'bridge2.wav', 'Part 1: köprü konuşması klibi SESLENDİRİLİR (outro-part2 → outro)')
  eq(p1.partNext, true, 'Part 1 köprü modu korunur (mühür çalmaz)')
  const p2 = M.splitPassaparola(content, 2)
  eq(p2.audio['outro']?.file, 'final.wav', 'Part 2: tam kapanış klibi')
  // köprü klibi yoksa eski davranış: Part 1 sessiz köprü (v107 uyumu)
  const noBridge = M.splitPassaparola({ ...content, audio: { ...audio, 'outro-part2': undefined } }, 1)
  ok(!noBridge.audio['outro'], 'köprü klibi üretilmemişse Part 1 outro’suz kalır (geriye uyumlu)')
  // kapanış kartı süresi konuşmadan gelir (önizleme=MP4 aynı hesap)
  const tl = M.buildPassaparolaTimeline(p1, { render: M.DEFAULT_RENDER })
  const frames = tl.outroEnd - tl.outroStart
  const expected = Math.round(3.4 * tl.fps) + Math.round(0.4 * tl.fps)
  eq(frames, expected, 'Part 1 kapanış kartı = köprü klibi süresi + 0.4 sn nefes (konuşma yarıda kesilmez)')

  // Türkçe ek kuralları: 2'de, 3'te, 4'te, 5'te, 6'da, 7'de, 8'de, 9'da, 10'da
  const want = { 2: 'de', 3: 'te', 4: 'te', 5: 'te', 6: 'da', 7: 'de', 8: 'de', 9: 'da', 10: 'da' }
  for (const [n, suf] of Object.entries(want)) {
    eq(M.partLocativeTr(Number(n)), suf, `Part ${n} eki: ’${suf}`)
    const speech = M.partBridgeSpeechText(Number(n) - 1, 10, 'tr')
    ok(speech.includes(`Part ${n}\u2019${suf}!`), `konuşma metni: Devamı Part ${n}’${suf}!`, speech)
  }
  eq(M.partBridgeSpeechText(1, 2, 'tr'), 'Devamı Part 2\u2019de! Sen Part 1\u2019de kaç tanesini bildin?', '2 parça köprüsü birebir')
  eq(M.partBridgeSpeechText(1, 2, 'en'), 'To be continued in Part 2! How many did you get in Part 1?', 'EN köprü birebir')
  eq(M.partBridgeText(2, 3, 'tr'), 'PART 3\u2019TE', 'rozet: PART 3\u2019TE (ek uyumu)')
  eq(M.partBridgeText(1, 2, 'tr'), 'PART 2\u2019DE', 'rozet: PART 2\u2019DE')

  // ekran yazısı ile SESLENDİRİLEN metin birebir aynı kaynak
  const items = M.voiceItemsFor({
    template: 'quiz',
    settings: { language: 'tr', voice: { sfxOnly: false } },
    quiz: { title: 'T', questions: [
      { id: 'q1', question: 'S1', options: [{ text: 'a', correct: true }, { text: 'b', correct: false }], explanation: '' },
      { id: 'q2', question: 'S2', options: [{ text: 'c', correct: true }, { text: 'd', correct: false }], explanation: '' }
    ] },
    partCount: 3
  })
  const bridges = items.filter((i) => /^outro-part\d+$/.test(i.key))
  eq(bridges.length, 2, '3 parça → 2 köprü klibi (son parça hariç her parça)')
  eq(bridges[0].text, M.partBridgeSpeechText(1, 3, 'tr'), 'köprü klibi = ekrandaki yazı (aynı fonksiyon)')
  eq(bridges[1].text, M.partBridgeSpeechText(2, 3, 'tr'), 'Part 2 köprüsü: Devamı Part 3\u2019te')
  // tek parça → köprü yok
  const items1 = M.voiceItemsFor({
    template: 'quiz',
    settings: { language: 'tr', voice: { sfxOnly: false } },
    quiz: { title: 'T', questions: [{ id: 'q1', question: 'S1', options: [{ text: 'a', correct: true }, { text: 'b', correct: false }], explanation: '' }] },
    partCount: 1
  })
  ok(items1.every((i) => !/^outro-part/.test(i.key)), '1 parça: geçiş klibi üretilmez')
  ok(items1.some((i) => i.key === 'outro'), '1 parça: yalnız normal kapanış')
  // Sadece SFX: köprü konuşması üretilmez, ekran yazısı bileşende kalır
  const sfxItems = M.voiceItemsFor({
    template: 'quiz',
    settings: { language: 'tr', voice: { sfxOnly: true } },
    quiz: { title: 'T', questions: [{ id: 'q1', question: 'S1', options: [{ text: 'a', correct: true }, { text: 'b', correct: false }], explanation: '' }] },
    partCount: 2
  })
  eq(sfxItems.length, 0, 'Sadece SFX + 2 parça: 0 TTS satırı')
  const sfSrc = read('src/video/components/SimpleFrame.tsx')
  ok(/partNext \? partBridgeSpeechText/.test(sfSrc), 'ekran yazısı köprü metnini göstermeye DEVAM eder (SFX modunda da)')
  // genel splitContent her şablonda köprü klibini eşler (regresyon)
  const quizContent = {
    title: 'T', audio: { outro: { kind: 'outro', file: 'final.wav', durationSeconds: 2 }, 'outro-part2': { kind: 'outro', file: 'b2.wav', durationSeconds: 3 } },
    questions: [
      { id: 'q1', question: 'S1', options: [{ text: 'a', correct: true }, { text: 'b', correct: false }] },
      { id: 'q2', question: 'S2', options: [{ text: 'c', correct: true }, { text: 'd', correct: false }] }
    ]
  }
  const parts = M.splitAllParts('quiz', quizContent, 2, 'tr')
  eq(parts[0].content.audio['outro']?.file, 'b2.wav', 'quiz Part 1: köprü klibi seslendirilir')
  eq(parts[1].content.audio['outro']?.file, 'final.wav', 'quiz Part 2: tam kapanış')
}

/* ---------- 5) SÜRÜM 1.6.0 ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  eq(pkg.version, '1.6.6', 'package.json 1.6.6')
  ok(/APP_VERSION = '1\.6\.6'/.test(ver), 'version.ts 1.6.6 (rozet + pencere başlığı)')
  ok(/Paper-Reel-Studio-Setup-v1\.6\.6/.test(ver), 'kurulum dosyası adı v1.6.6')
  eq(M.APP_VERSION, '1.6.6', 'bundle APP_VERSION 1.6.6')
}

console.log(fail === 0 ? 'v122: PASS (v1.5.3 — ses kilidi + dil + geri sayım + köprü sesi)' : `v122: ${fail} FAIL`)
process.exit(fail === 0 ? 0 : 1)
