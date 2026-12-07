/**
 * v1.5.5 doğrulama kapısı — KAVRAM ŞERİDİ (concept line) + MİT KARAR MÜHRÜ:
 *
 *   1) AYARLAR: `render.conceptLine` varsayılan AÇIK, yalnızca açıkça `false`
 *      kapatır; `render.conceptText` normalize edilir (etiket/satır sonu yok,
 *      70 karakter tavanı); `voice.conceptVoice` bozuk kayıtlarda kapanmaz.
 *   2) METİN: TR/EN varsayılan konsept cümlesi; kullanıcı metni kazanır;
 *      seslendirme metni asla sistem etiketi taşımaz.
 *   3) ZAMAN ÇİZELGESİ (15 ŞABLON): kavram klibi YOKSA giriş süresi v1.5.4 ile
 *      BİREBİR aynı; klip VARSA giriş = temel + klip + 0.3 sn pay (tavan 6 sn),
 *      `items[0].start === introFrames` korunur, toplam süre uzar, şerit
 *      kapalıyken klip olsa bile UZAMAZ. Builder saf/deterministiktir.
 *   4) SESLENDİRME: `concept` satırı 15 şablonun hepsinde İLK sıradadır ve tam
 *      bir kez üretilir; şerit/ses kapalıyken, Sadece SFX modunda ve BOŞ
 *      içerikte üretilmez; script düzenlemesi kavram satırını da değiştirir.
 *   5) BÖLME: kavram klibi her parçaya (genel splitContent + Passaparola
 *      Part 1/2) aynen taşınır — her parçanın kendi giriş kartı vardır.
 *   6) MİKS: `collectExportClips` kavram klibini kare 0'da, yüksek öncelikle
 *      koyar; şerit kapalıyken/seslendirme kapalıyken koymaz.
 *   7) MİT KARAR MÜHRÜ: myth-true.wav / myth-false.wav PAKETTE (geçerli RIFF,
 *      ≤1.5 sn); mikste her öğe kendi karar sesini revealStart + 0.15 sn'de
 *      yüksek öncelikle alır; diğer şablonlarda bu sesler YOKTUR; önizleme
 *      (SimpleFrame/MythVideo) ile miks aynı dosya + aynı gecikmeyi kullanır.
 *   8) UI KABLOLAMASI: RightPanel'de şerit aç/kapa + metin + seslendirme;
 *      TopicCard şeridi çizer ve klibi kare 0'da oynatır; 9 giriş kartı çağrısı
 *      `render` + `audio` geçirir.
 *   9) SÜRÜM: 1.6.0 her yerde.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v124.test.mjs
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8')
let fail = 0
const ok = (cond, msg) => {
  if (!cond) {
    console.log('FAIL:', msg)
    fail++
  }
}
const eq = (a, b, msg) => ok(a === b, `${msg} (bulunan: ${JSON.stringify(a)}, beklenen: ${JSON.stringify(b)})`)

const M = await import(pathToFileURL(path.resolve('.verify/builders.mjs')).href)
const V = await import(pathToFileURL(path.resolve('.verify/vo.mjs')).href)
const X = require(path.resolve('.verify/media.cjs'))

// TEMPLATE_META kayıt defteri (15 şablon) — types.ts'teki TEMPLATE_IDS ile aynı küme
const TEMPLATE_IDS = Object.keys(M.TEMPLATE_META)
const SAMPLES = {
  quiz: M.SAMPLE_QUIZ,
  crossword: M.SAMPLE_CROSSWORD,
  duel: M.SAMPLE_DUEL,
  order: M.SAMPLE_ORDER,
  clue: M.SAMPLE_CLUE,
  passaparola: M.SAMPLE_PASSAPAROLA,
  proverb: M.SAMPLE_PROVERB,
  myth: M.SAMPLE_MYTH,
  odd: M.SAMPLE_ODD,
  anagram: M.SAMPLE_ANAGRAM,
  match: M.SAMPLE_MATCH,
  flag: M.SAMPLE_FLAG,
  /* v1.6.0: üç yeni yerel şablon */
  sequence: M.SAMPLE_SEQUENCE,
  map: M.SAMPLE_MAP,
  falseone: M.SAMPLE_FALSE_ONE
}
eq(TEMPLATE_IDS.length, 15, 'kayıt defteri: 15 şablon (v1.6.0: 6 şablon kaldırıldı)')
ok(TEMPLATE_IDS.every((id) => SAMPLES[id]), 'her şablonun örnek içeriği var')

const RENDER = M.sanitizeRender({ fps: 30 })
const FPS = RENDER.fps
const BASE_INTRO = Math.round(RENDER.introSeconds * FPS)
/** v1.6.0 (2.2): giriş kartı 3 sn tavanlı iki ülke şablonu */
const COUNTRY_GUESS_IDS = ['flag', 'map']
const CONCEPT_SECONDS = 3
const conceptClip = (seconds = CONCEPT_SECONDS) => ({
  kind: 'concept',
  file: 'audio/concept.wav',
  durationSeconds: seconds
})
const withConcept = (content, seconds) => ({
  ...content,
  audio: { ...(content?.audio ?? {}), concept: conceptClip(seconds) }
})

/* ---------- 1) AYARLAR ---------- */
{
  eq(M.DEFAULT_RENDER.conceptLine, true, 'DEFAULT_RENDER: kavram şeridi varsayılan AÇIK')
  eq(RENDER.conceptLine, true, 'sanitizeRender({}): şerit açık')
  eq(M.sanitizeRender({ conceptLine: false }).conceptLine, false, 'sanitizeRender: açıkça false → kapalı')
  eq(M.sanitizeRender({ conceptLine: 'yes' }).conceptLine, true, 'sanitizeRender: bozuk değer → açık')
  eq(M.sanitizeRender({ conceptText: '  Her   gün \n yeni  ' }).conceptText, 'Her gün yeni', 'conceptText: boşluk/satır sonu normalize')
  eq(M.sanitizeRender({ conceptText: '[sistem] sessiz ol' }).conceptText, 'sessiz ol', 'conceptText: köşeli etiket temizlenir')
  eq(M.sanitizeRender({ conceptText: 42 }).conceptText, '', 'conceptText: sayısal değer düşer')
  const long = 'a'.repeat(40) + ' ' + 'b'.repeat(60)
  const cut = M.sanitizeRender({ conceptText: long }).conceptText
  ok(Array.from(cut).length <= M.CONCEPT_TEXT_MAX, `conceptText tavanı (${Array.from(cut).length} ≤ ${M.CONCEPT_TEXT_MAX})`)
  ok(cut.endsWith('…'), 'conceptText: kısaltma üç nokta ile biter')
  ok(!cut.includes(' '), 'conceptText: kısaltma kelime sınırında (boşluk kalmadı)')
  eq(M.CONCEPT_DEFAULTS.tr.length <= M.CONCEPT_TEXT_MAX, true, 'TR varsayılan metin tavan içinde')
  eq(M.CONCEPT_DEFAULTS.en.length <= M.CONCEPT_TEXT_MAX, true, 'EN varsayılan metin tavan içinde')

  eq(M.DEFAULT_SETTINGS.voice.conceptVoice, true, 'DEFAULT_SETTINGS: kavram seslendirmesi varsayılan AÇIK')
  eq(M.DEFAULT_SETTINGS.render.conceptLine, true, 'DEFAULT_SETTINGS.render: şerit açık')
  const s0 = M.sanitizeSettings({}, M.DEFAULT_SETTINGS)
  eq(s0.voice.conceptVoice, true, 'sanitizeSettings({}): kavram sesi açık')
  eq(s0.render.conceptLine, true, 'sanitizeSettings({}): şerit açık')
  const s1 = M.sanitizeSettings({ voice: { conceptVoice: false }, render: { conceptLine: false, conceptText: 'Kısa cümle' } }, M.DEFAULT_SETTINGS)
  eq(s1.voice.conceptVoice, false, 'sanitizeSettings: kavram sesi kapatılabiliyor')
  eq(s1.render.conceptLine, false, 'sanitizeSettings: şerit kapatılabiliyor')
  eq(s1.render.conceptText, 'Kısa cümle', 'sanitizeSettings: kullanıcı metni korunur')
  const s2 = M.sanitizeSettings({ voice: { conceptVoice: 'bozuk' } }, M.DEFAULT_SETTINGS)
  eq(s2.voice.conceptVoice, true, 'sanitizeSettings: bozuk kayıtta kavram sesi kapanmaz')
  // intro süresi AYNI kaldı (v1.5.4 davranışı korunur)
  eq(s0.render.introSeconds, 1.8, 'giriş süresi varsayılanı değişmedi')
}

/* ---------- 2) METİN ---------- */
{
  eq(M.conceptSpeechText({ lang: 'tr' }), M.CONCEPT_DEFAULTS.tr, 'TR varsayılan konsept cümlesi')
  eq(M.conceptSpeechText({ lang: 'en' }), M.CONCEPT_DEFAULTS.en, 'EN varsayılan konsept cümlesi')
  eq(M.conceptSpeechText({}), M.CONCEPT_DEFAULTS.tr, 'dil yoksa TR varsayılanı')
  eq(M.conceptSpeechText({ lang: 'tr', custom: 'Kanalın kısa tanıtımı' }), 'Kanalın kısa tanıtımı', 'kullanıcı metni kazanır')
  eq(M.conceptSpeechText({ lang: 'en', render: { conceptText: 'Puzzles daily' } }), 'Puzzles daily', 'render.conceptText kullanılır')
  eq(M.conceptSpeechText({ lang: 'tr', custom: '   ' }), M.CONCEPT_DEFAULTS.tr, 'boş kullanıcı metni → varsayılan')
  eq(M.conceptSpeechText({ lang: 'tr', custom: '<b>Etiket</b> yok' }), 'Etiket yok', 'HTML etiketi temizlenir')
  eq(M.conceptLineEnabled(undefined), true, 'conceptLineEnabled(undefined) → true')
  eq(M.conceptLineEnabled({ conceptLine: false }), false, 'conceptLineEnabled(false) → false')
  eq(M.CONCEPT_AUDIO_KEY, 'concept', 'ses anahtarı: concept')
}

/* ---------- 3) ZAMAN ÇİZELGESİ — 15 ŞABLON ---------- */
{
  eq(M.conceptExtraFrames(undefined, FPS), 0, 'klip yoksa ek süre 0')
  eq(M.conceptExtraFrames(0, FPS), 0, 'sıfır saniyelik klip → ek süre 0')
  eq(M.conceptExtraFrames(CONCEPT_SECONDS, FPS), Math.round((CONCEPT_SECONDS + M.CONCEPT_PAD_SECONDS) * FPS), 'ek süre = klip + pay')
  eq(M.conceptExtraFrames(CONCEPT_SECONDS, FPS, { conceptLine: false }), 0, 'şerit kapalıyken ek süre 0')
  eq(M.conceptExtraFrames(60, FPS), Math.round(M.CONCEPT_MAX_EXTRA_SECONDS * FPS), 'çok uzun klip tavana kırpılır')
  eq(M.conceptExtraFrames(NaN, FPS), 0, 'bozuk süre → 0')

  for (const id of TEMPLATE_IDS) {
    const plain = X.timelineFor(id, SAMPLES[id], RENDER)
    eq(plain.introFrames, BASE_INTRO, `${id}: klip yokken giriş süresi v1.5.4 ile aynı`)

    const voiced = X.timelineFor(id, withConcept(SAMPLES[id]), RENDER)
    const uncapped = BASE_INTRO + Math.round((CONCEPT_SECONDS + M.CONCEPT_PAD_SECONDS) * FPS)
    // v1.6.0 (2.2): Ülkeyi Bil + Harita Tanı giriş kartı 3 sn TAVANLI (klip kesilmez)
    const expected = COUNTRY_GUESS_IDS.includes(id)
      ? M.countryIntroFrames(uncapped, CONCEPT_SECONDS, FPS)
      : uncapped
    eq(
      voiced.introFrames,
      expected,
      COUNTRY_GUESS_IDS.includes(id)
        ? `${id}: giriş = temel + kavram klibi + pay, 3 sn tavanına kırpılır`
        : `${id}: giriş = temel + kavram klibi + pay`
    )
    if (COUNTRY_GUESS_IDS.includes(id)) {
      ok(expected <= Math.round(M.COUNTRY_INTRO_MAX_SECONDS * FPS) + FPS, `${id}: giriş tavanı makul (klip payı korunur)`)
    }
    ok(voiced.items.length > 0, `${id}: öğe listesi dolu`)
    eq(voiced.items[0].start, voiced.introFrames, `${id}: ilk öğe girişin bitiminde başlar`)
    ok(voiced.totalFrames > plain.totalFrames, `${id}: toplam süre kavram şeridiyle uzar`)
    eq(voiced.fps, FPS, `${id}: fps değişmedi`)

    // şerit KAPALI: klip olsa bile giriş uzamaz (görsel/ses yok)
    const off = X.timelineFor(id, withConcept(SAMPLES[id]), M.sanitizeRender({ ...RENDER, conceptLine: false }))
    eq(off.introFrames, BASE_INTRO, `${id}: şerit kapalıyken giriş uzamaz`)
    eq(off.totalFrames, plain.totalFrames, `${id}: şerit kapalıyken toplam süre aynı`)

    // belirleyicilik: aynı girdi → aynı kare sayısı (idempotent builder)
    const twice = X.timelineFor(id, withConcept(SAMPLES[id]), RENDER)
    eq(JSON.stringify(twice), JSON.stringify(voiced), `${id}: builder deterministik`)
  }

  // tavan: 30 saniyelik (saçma) klip bile girişi en fazla 6 sn uzatır
  const capped = X.timelineFor('quiz', withConcept(M.SAMPLE_QUIZ, 30), RENDER)
  eq(capped.introFrames - BASE_INTRO, Math.round(M.CONCEPT_MAX_EXTRA_SECONDS * FPS), 'tavan: giriş en fazla 6 sn uzar')
  // farklı fps'te de tutarlı (kare matematiği fps'e göre ölçeklenir)
  const r24 = M.sanitizeRender({ fps: 24 })
  const at24 = X.timelineFor('myth', withConcept(M.SAMPLE_MYTH), r24)
  eq(
    at24.introFrames,
    Math.round(r24.introSeconds * 24) + Math.round((CONCEPT_SECONDS + M.CONCEPT_PAD_SECONDS) * 24),
    '24 fps: giriş kareleri fps ile ölçeklenir'
  )
}

/* ---------- 4) SESLENDİRME SATIRLARI ---------- */
{
  const mk = (template, settings, content) => ({
    template,
    settings: { language: 'tr', voice: { enabled: true, sfxOnly: false }, ...settings },
    quiz: M.SAMPLE_QUIZ, crossword: M.SAMPLE_CROSSWORD, duel: M.SAMPLE_DUEL, order: M.SAMPLE_ORDER,
    clue: M.SAMPLE_CLUE, passaparola: M.SAMPLE_PASSAPAROLA,
    proverb: M.SAMPLE_PROVERB, myth: M.SAMPLE_MYTH, odd: M.SAMPLE_ODD,
    anagram: M.SAMPLE_ANAGRAM, match: M.SAMPLE_MATCH, flag: M.SAMPLE_FLAG,
    /* v1.6.0: üç yeni yerel şablonun yuvaları */
    sequence: M.SAMPLE_SEQUENCE, map: M.SAMPLE_MAP, falseone: M.SAMPLE_FALSE_ONE,
    ...(content ? { [template]: content } : {}),
    scriptByTemplate: {}
  })

  for (const id of TEMPLATE_IDS) {
    const items = V.voiceItemsFor(mk(id))
    const concepts = items.filter((i) => i.key === 'concept')
    eq(concepts.length, 1, `${id}: kavram satırı tam bir kez`)
    eq(concepts[0].kind, 'concept', `${id}: kavram satırının türü 'concept'`)
    eq(items[0].key, 'concept', `${id}: kavram satırı İLK sırada (videodaki yeri)`)
    eq(concepts[0].text, M.CONCEPT_DEFAULTS.tr, `${id}: varsayılan TR konsept cümlesi okunur`)
    // kapanış hâlâ SON satır (kavram satırı sona kaymaz)
    eq(items[items.length - 1].key.startsWith('outro'), true, `${id}: kapanış son satır`)
  }

  // EN mod
  const enItems = V.voiceItemsFor(mk('quiz', { language: 'en' }))
  eq(enItems[0].text, M.CONCEPT_DEFAULTS.en, 'EN: konsept cümlesi İngilizce')
  // kullanıcı metni
  const custom = V.voiceItemsFor(mk('quiz', { render: { conceptText: 'Kısa kanal tanıtımı' } }))
  eq(custom[0].text, 'Kısa kanal tanıtımı', 'kullanıcının konsept metni okunur')
  // şerit kapalı → satır yok
  eq(V.voiceItemsFor(mk('quiz', { render: { conceptLine: false } })).some((i) => i.key === 'concept'), false, 'şerit kapalıyken kavram satırı yok')
  // seslendirme kapalı → satır yok (şerit görsel kalır)
  eq(V.voiceItemsFor(mk('quiz', { voice: { enabled: true, sfxOnly: false, conceptVoice: false } })).some((i) => i.key === 'concept'), false, 'kavram sesi kapalıyken satır yok')
  // Sadece SFX → hiç satır yok (0 API isteği)
  eq(V.voiceItemsFor(mk('quiz', { voice: { enabled: false, sfxOnly: true } })).length, 0, 'Sadece SFX: 0 TTS satırı')
  // boş içerik → kavram satırı da yok (boş video seslendirilmez)
  eq(V.voiceItemsFor(mk('quiz', {}, { title: 'T', questions: [] })).length, 0, 'boş içerik: kavram satırı üretilmez')
  // CTA hâlâ tek (kavram satırı CTA sayısını değiştirmez)
  for (const id of ['quiz', 'myth', 'flag', 'clue']) {
    eq(V.voiceItemsFor(mk(id)).filter((i) => i.kind === 'cta').length, 1, `${id}: tek CTA korunuyor`)
  }
  // script düzenlemesi kavram satırını da değiştirir
  const edited = V.voiceItemsFor({ ...mk('myth'), scriptByTemplate: { myth: { concept: 'Elle yazılmış konsept.' } } })
  eq(edited[0].text, 'Elle yazılmış konsept.', 'script override: kavram satırı düzenlenebilir')
  // etiket
  const labels = read('src/renderer/scriptLabels.ts')
  ok(/kind === 'concept'/.test(labels) && /Kavram şeridi/.test(labels), 'scriptLabels: concept etiketi var')
  // normalizasyon: kayıtlı projede kavram klibi türü korunur
  const normalized = M.normalizeContent('quiz', { ...M.SAMPLE_QUIZ, audio: { concept: conceptClip(2.4), 'q1-question': { kind: 'question', file: 'audio/q1.wav', durationSeconds: 2 } } })
  eq(normalized.audio?.concept?.kind, 'concept', 'normalizeContent: concept türü korunur')
  eq(normalized.audio?.concept?.file, 'audio/concept.wav', 'normalizeContent: concept dosyası korunur')
  eq(normalized.audio?.concept?.durationSeconds, 2.4, 'normalizeContent: concept süresi korunur')
}

/* ---------- 5) BÖLME (her parçanın kendi giriş kartı var) ---------- */
{
  const quiz4 = {
    ...M.SAMPLE_QUIZ,
    questions: [1, 2, 3, 4].map((n) => ({
      id: `q${n}`,
      question: `${n}. soru?`,
      options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B', correct: true }],
      explanation: `${n}. cevap.`
    })),
    audio: {
      concept: conceptClip(),
      'q1-question': { kind: 'question', file: 'audio/q1-question.wav', durationSeconds: 2 },
      'q2-question': { kind: 'question', file: 'audio/q2-question.wav', durationSeconds: 2 },
      'q3-question': { kind: 'question', file: 'audio/q3-question.wav', durationSeconds: 2 },
      'q4-question': { kind: 'question', file: 'audio/q4-question.wav', durationSeconds: 2 },
      'q1-cta': { kind: 'cta', file: 'audio/q1-cta.wav', durationSeconds: 2 },
      outro: { kind: 'outro', file: 'audio/outro.wav', durationSeconds: 2 }
    }
  }
  for (const part of [1, 2]) {
    const piece = M.splitContent('quiz', quiz4, part, 2, 'tr')
    ok(piece, `quiz ${part}. parça bölünebildi`)
    eq(piece?.content?.audio?.concept?.file, 'audio/concept.wav', `quiz ${part}. parça: kavram klibi taşındı`)
    eq(piece?.content?.audio?.concept?.kind, 'concept', `quiz ${part}. parça: kavram türü korundu`)
  }
  const all = M.splitAllParts('quiz', quiz4, 2, 'tr')
  ok(all && all.every((p) => p.content?.audio?.concept), 'splitAllParts: tüm parçalarda kavram klibi var')

  const pass = {
    ...M.SAMPLE_PASSAPAROLA,
    audio: { ...(M.SAMPLE_PASSAPAROLA.audio ?? {}), concept: conceptClip(), 'p1-cta': { kind: 'cta', file: 'audio/p1-cta.wav', durationSeconds: 2 } }
  }
  for (const part of [1, 2]) {
    const piece = M.splitPassaparola(pass, part)
    eq(piece?.audio?.concept?.file, 'audio/concept.wav', `Passaparola PART ${part}: kavram klibi taşındı`)
  }
  // her parçanın giriş süresi de aynı uzar
  const part1 = M.splitContent('quiz', quiz4, 1, 2, 'tr')
  const t1 = M.buildQuizTimeline(part1.content, { render: RENDER })
  eq(t1.introFrames, BASE_INTRO + Math.round((CONCEPT_SECONDS + M.CONCEPT_PAD_SECONDS) * FPS), 'parça zaman çizelgesi: giriş uzadı')
}

/* ---------- 6) MİKS (collectExportClips) ---------- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `prs-v124-${process.pid}-`))
const bundleDir = tmp
const publicDir = path.join(tmp, 'public')
fs.mkdirSync(path.join(publicDir, 'audio'), { recursive: true })
fs.mkdirSync(path.join(publicDir, 'sfx'), { recursive: true })
fs.copyFileSync(path.resolve('assets/sfx/tick.wav'), path.join(publicDir, 'audio', 'concept.wav'))
for (const f of fs.readdirSync(path.resolve('assets/sfx'))) {
  fs.copyFileSync(path.join(path.resolve('assets/sfx'), f), path.join(publicDir, 'sfx', f))
}
const VOICE_ON = { enabled: true, volume: 1, sfxEnabled: true, sfxVolume: 0.55, engine: 'gemini', edgeVoice: 'tr-TR-EmelNeural', geminiVoice: 'Sadaltager', rate: 1 }

const mixFor = (template, content, render, voice) => {
  const timeline = X.timelineFor(template, content, render)
  return {
    timeline,
    clips: X.collectExportClips({
      template,
      content,
      timeline,
      voice,
      render,
      bundleDir,
      durationSeconds: timeline.totalFrames / timeline.fps
    })
  }
}
const nameOf = (c) => path.basename(c.file)

{
  const { timeline, clips } = mixFor('quiz', withConcept(M.SAMPLE_QUIZ), RENDER, VOICE_ON)
  const concepts = clips.filter((c) => nameOf(c) === 'concept.wav')
  eq(concepts.length, 1, 'miks: kavram klibi tam bir kez')
  eq(concepts[0].startSeconds, 0, 'miks: kavram klibi kare 0 (giriş kartıyla birlikte)')
  eq(concepts[0].priority, 2, 'miks: kavram sesi yüksek öncelikli (efekt kırpımında korunur)')
  eq(concepts[0].volume, 1, 'miks: kavram sesi seslendirme seviyesiyle çalar')
  ok(timeline.introFrames > BASE_INTRO, 'miks: giriş süresi klip kadar uzadı')
  ok(concepts[0].startSeconds + CONCEPT_SECONDS <= timeline.introFrames / timeline.fps + 0.001, 'miks: kavram cümlesi giriş kartı içinde bitiyor')

  // şerit kapalı → klip mikse girmez
  const off = mixFor('quiz', withConcept(M.SAMPLE_QUIZ), M.sanitizeRender({ ...RENDER, conceptLine: false }), VOICE_ON)
  eq(off.clips.filter((c) => nameOf(c) === 'concept.wav').length, 0, 'miks: şerit kapalıyken kavram sesi yok')
  // seslendirme kapalı → TTS klipleri mikste yok
  const muted = mixFor('quiz', withConcept(M.SAMPLE_QUIZ), RENDER, { ...VOICE_ON, enabled: false })
  eq(muted.clips.filter((c) => nameOf(c) === 'concept.wav').length, 0, 'miks: seslendirme kapalıyken kavram sesi yok')
  // klip yok → hiçbir şey eklenmez, miks yine de kurulur
  const noClip = mixFor('quiz', M.SAMPLE_QUIZ, RENDER, VOICE_ON)
  eq(noClip.clips.filter((c) => nameOf(c) === 'concept.wav').length, 0, 'miks: klip yokken kavram sesi yok')
  ok(noClip.clips.length > 0, 'miks: klip yokken de efektler var')
}

/* ---------- 7) MİT KARAR MÜHRÜ ---------- */
{
  eq(M.MYTH_VERDICT_SFX.true, 'myth-true.wav', 'karar sesi: GERÇEK')
  eq(M.MYTH_VERDICT_SFX.myth, 'reveal-miss.wav', 'karar sesi: MİT')
  eq(M.mythVerdictSfx('myth'), 'reveal-miss.wav', 'mythVerdictSfx(myth)')
  eq(M.mythVerdictSfx('true'), 'myth-true.wav', 'mythVerdictSfx(true)')
  eq(M.mythVerdictSfx(undefined), 'myth-true.wav', 'mythVerdictSfx(bilinmeyen) → GERÇEK (güvenli düşüş)')
  eq(M.MYTH_VERDICT_DELAY_SECONDS, 0.15, 'mühür gecikmesi 0.15 sn')

  // dosyalar PAKETTE ve geçerli
  for (const f of ['myth-true.wav', 'myth-false.wav', 'reveal-miss.wav']) {
    const p = path.resolve('assets/sfx', f)
    ok(fs.existsSync(p), `assets/sfx/${f} var`)
    const buf = fs.readFileSync(p)
    eq(buf.slice(0, 4).toString('ascii'), 'RIFF', `${f}: RIFF başlığı`)
    eq(buf.slice(8, 12).toString('ascii'), 'WAVE', `${f}: WAVE biçimi`)
    const channels = buf.readUInt16LE(22)
    const rate = buf.readUInt32LE(24)
    const dataLen = buf.readUInt32LE(40)
    eq(channels, 1, `${f}: mono`)
    eq(rate, 44100, `${f}: 44.1 kHz`)
    const seconds = dataLen / (rate * channels * 2)
    ok(seconds > 0.2 && seconds <= 1.5, `${f}: süre makul (${seconds.toFixed(2)} sn)`)
    ok(buf.length > 8000, `${f}: dosya boş değil`)
  }
  ok(read('scripts/gen-sfx.mjs').includes("writeWav('myth-true.wav'"), 'gen-sfx: myth-true.wav kodda sentezleniyor (telifsiz)')
  ok(read('scripts/gen-sfx.mjs').includes("writeWav('reveal-miss.wav'"), 'gen-sfx: myth-false.wav kodda sentezleniyor (telifsiz)')

  // mikste her öğe kendi karar sesini alır
  const mythContent = M.SAMPLE_MYTH
  const items = Array.isArray(mythContent.items) ? mythContent.items : []
  ok(items.length >= 2, 'örnek mit içeriğinde en az 2 iddia var')
  const wantTrue = items.filter((i) => i.verdict !== 'myth').length
  const wantMyth = items.filter((i) => i.verdict === 'myth').length
  ok(wantTrue > 0 && wantMyth > 0, 'örnek içerikte hem GERÇEK hem MİT var')

  const { timeline, clips } = mixFor('myth', mythContent, RENDER, VOICE_ON)
  const delayFrames = Math.round(M.MYTH_VERDICT_DELAY_SECONDS * timeline.fps)
  const trues = clips.filter((c) => nameOf(c) === 'myth-true.wav')
  const myths = clips.filter((c) => nameOf(c) === 'reveal-miss.wav')
  eq(trues.length, wantTrue, 'miks: GERÇEK mührü sayısı')
  eq(myths.length, wantMyth, 'miks: MİT mührü sayısı')
  timeline.items.forEach((item, i) => {
    const want = items[i].verdict === 'myth' ? 'reveal-miss.wav' : 'myth-true.wav'
    const hit = clips.find((c) => nameOf(c) === want && Math.abs(c.startSeconds - (item.revealStart + delayFrames) / timeline.fps) < 1e-6)
    ok(Boolean(hit), `miks: ${i + 1}. iddia ${want} revealStart+0.15sn`)
    eq(hit?.priority, 2, `miks: ${i + 1}. iddia karar sesi yüksek öncelikli`)
  })
  // diğer şablonlarda karar mührü YOK
  for (const id of TEMPLATE_IDS.filter((t) => t !== 'myth')) {
    const { clips: other } = mixFor(id, SAMPLES[id], RENDER, VOICE_ON)
    eq(other.filter((c) => /^myth-(true|false)\.wav$/.test(nameOf(c))).length, 0, `${id}: karar mührü sesi yok`)
  }

  // önizleme ile miks AYNI dosya + AYNI gecikme (kaynak seviyesi parite)
  const sf = read('src/video/components/SimpleFrame.tsx')
  ok(/revealAccentSfxFor/.test(sf), 'SimpleFrame: öğeye göre vurgu efekti')
  ok(/revealAccentDelaySeconds/.test(sf), 'SimpleFrame: vurgu gecikmesi ayarlanabilir')
  ok(/from=\{Math\.max\(0, item\.revealStart \+ accentDelayFrames\)\}/.test(sf), 'SimpleFrame: vurgu Sequence revealStart + gecikme')
  ok(/accentFile/.test(sf) && /<Sfx file=\{accentFile\} volume=\{voice\.sfxVolume\} \/>/.test(sf), 'SimpleFrame: vurgu sesi çalınıyor')
  const mv = read('src/video/MythVideo.tsx')
  ok(/mythVerdictSfx\(e\?\.verdict\)/.test(mv), 'MythVideo: karar sesini verdict seçiyor')
  ok(/MYTH_VERDICT_DELAY_SECONDS/.test(mv), 'MythVideo: ortak gecikme sabitini kullanıyor')
  const ea = read('src/main/services/exportAudio.ts')
  ok(/mythVerdictSfx\(verdictEntry\.verdict\)/.test(ea), 'exportAudio: karar sesi miksleniyor')
  ok(/MYTH_VERDICT_DELAY_SECONDS \* fps/.test(ea), 'exportAudio: aynı gecikme kareye çevriliyor')
}

/* ---------- 8) KAVRAM ŞERİDİ KABLOLAMASI ---------- */
{
  const tc = read('src/video/components/TopicCard.tsx')
  ok(/conceptSpeechText\(/.test(tc), 'TopicCard: konsept metnini ortak kaynaktan alır')
  ok(/conceptLineEnabled\(/.test(tc), 'TopicCard: şerit açık/kapalı kararı ortak kaynak')
  ok(/conceptClipOf\(/.test(tc), 'TopicCard: kavram klibini ses haritasından bulur')
  ok(/<VoiceClip audio=\{conceptClip\} volume=\{voice\.enabled \? voice\.volume : 0\} \/>/.test(tc), 'TopicCard: kavram klibi kartın başında çalar')
  ok(/data-concept-strip/.test(tc), 'TopicCard: şerit işaretli (test/erişilebilirlik çapası)')
  ok(/toLocaleUpperCase\(lang === 'en' \? 'en-US' : 'tr-TR'\)/.test(tc), 'TopicCard: Türkçe büyük harf (i → İ)')
  ok(/render\?: RenderSettings/.test(tc) && /audio\?: Record<string, SyncedAudio>/.test(tc), 'TopicCard: render + audio prop tipleri')

  // giriş kartı çağrılarının HEPSİ render + audio geçirir (yeni şablonlar SimpleFrame'den)
  const callers = [
    'src/video/QuizVideo.tsx',
    'src/video/CrosswordVideo.tsx',
    'src/video/DuelVideo.tsx',
    'src/video/OrderVideo.tsx',
    'src/video/ClueVideo.tsx',
    'src/video/PassaparolaVideo.tsx',
    'src/video/components/SimpleFrame.tsx'
  ]
  for (const f of callers) {
    const src = read(f)
    const i = src.indexOf('<TopicCard')
    ok(i >= 0, `${f}: TopicCard kullanılıyor`)
    const block = src.slice(i, src.indexOf('/>', i))
    ok(/render=\{render\}/.test(block), `${f}: TopicCard'a render geçiriliyor`)
    ok(/audio=\{content\?\.audio\}/.test(block), `${f}: TopicCard'a ses haritası geçiriliyor`)
  }

  // zaman çizelgesi motoru: 8 builder çekirdeği ortak introFramesFor'u kullanır
  // (v1.6.0: buildSimpleTimeline + buildCountryGuessTimeline çekirdekleri;
  //  üç yeni şablon bu iki çekirdeği ve buildOrderTimeline'ı paylaşıyor)
  const tl = read('src/shared/timeline.ts')
  const uses = (tl.match(/introFramesFor\(content, rs, fps\)/g) ?? []).length
  eq(uses, 8, 'timeline.ts: 8 builder çekirdeği ortak giriş süresini kullanıyor')
  ok(/export function introFramesFor/.test(tl), 'timeline.ts: introFramesFor dışa açık')
  ok(!/const introFrames = Math\.round\(rs\.introSeconds \* fps\)/.test(tl), 'timeline.ts: eski sabit giriş satırı kalmadı')

  // ses üretim zinciri
  const store = read('src/renderer/store.ts')
  ok(/CONCEPT_AUDIO_KEY/.test(store) && /conceptSpeechText/.test(store), 'store: kavram satırı üretiliyor')
  ok(/items\.unshift\(\{ key: CONCEPT_AUDIO_KEY, kind: 'concept'/.test(store), 'store: kavram satırı ilk sıraya ekleniyor')
  ok(/hasContentItems/.test(store), 'store: boş içerikte kavram satırı üretilmez')
  const parts = read('src/shared/parts.ts')
  ok(/CONCEPT_AUDIO_KEY/.test(parts), 'parts: kavram klibi parçalara taşınıyor')
  const pp = read('src/shared/passaparolaParts.ts')
  eq((pp.match(/CONCEPT_AUDIO_KEY/g) ?? []).length >= 3, true, 'passaparolaParts: her iki parça dalı kavram klibini taşır')
  const ea = read('src/main/services/exportAudio.ts')
  ok(/pushVoice\(CONCEPT_AUDIO_KEY, 0, voiceVolume\)/.test(ea), 'exportAudio: kavram klibi kare 0')
  ok(/conceptLineEnabled\(render\)/.test(ea), 'exportAudio: şerit kapalıyken kavram sesi yok')

  // UI: şerit aç/kapa + metin + seslendirme (15 editörün hepsinde görünür)
  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(/conceptLine: true/.test(rp) && /conceptLine: false/.test(rp), 'RightPanel: şerit aç/kapa düğmeleri')
  ok(/render: \{ conceptText: e\.target\.value \}/.test(rp), 'RightPanel: konsept metni düzenlenebilir')
  ok(/voice: \{ conceptVoice: true \}/.test(rp) && /voice: \{ conceptVoice: false \}/.test(rp), 'RightPanel: kavram seslendirmesi aç/kapa')
  ok(/CONCEPT_TEXT_MAX/.test(rp), 'RightPanel: metin tavanı görünür')
  eq((rp.match(/<IntroFields \/>/g) ?? []).length, 15, 'RightPanel: 15 editörün hepsinde giriş kartı alanları')
  const types = read('src/shared/types.ts')
  ok(/'concept'/.test(types) && /conceptLine\?: boolean/.test(types) && /conceptText\?: string/.test(types) && /conceptVoice\?: boolean/.test(types), 'types: yeni alanlar tanımlı')
}

/* ---------- 9) SÜRÜM ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  eq(pkg.version, '1.6.2', 'package.json 1.6.2')
  eq(M.APP_VERSION, '1.6.2', 'bundle APP_VERSION 1.6.2')
  ok(/APP_VERSION = '1\.6\.2'/.test(read('src/shared/version.ts')), 'version.ts 1.6.2')
  ok(/Paper-Reel-Studio-Setup-v1\.6\.2/.test(read('src/shared/version.ts')), 'kurulum adı v1.6.2')
  const wf = read('.github/workflows/release-windows.yml')
  ok(wf.includes('v124.test.mjs'), 'workflow v124 kapısını koşuyor')
  ok(wf.includes('v123.test.mjs') && wf.includes('v119.test.mjs'), 'eski kapılar korunuyor')
  // v1.6.0 BÖLÜM 2: kapı sayısı 26'ya çıktı (v126 = bildirilen sorunların kapısı)
  ok(/Gate 24\/26/.test(wf), 'workflow v1.6.0 kapısını 24/26 olarak etiketliyor')
  ok(/Gate 26\/26/.test(wf), 'workflow 26 kapı etiketliyor')
  ok(wf.includes('v126.test.mjs'), 'workflow BÖLÜM 2 kapısını (v126) koşuyor')
}

fs.rmSync(tmp, { recursive: true, force: true })
console.log(fail === 0 ? 'v124: PASS (v1.5.5 — kavram şeridi + mit karar mührü)' : `v124: ${fail} FAIL`)
process.exit(fail === 0 ? 0 : 1)
