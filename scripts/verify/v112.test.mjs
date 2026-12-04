/**
 * v1.2.0 doğrulama kapısı:
 *   1) Sağlayıcı yönlendirme: yalnızca kimlikli sağlayıcılar seçilir; random
 *      mod ≥2 sağlayıcıda ardışık tekrarı önler; failover zinciri doğru sıra;
 *      belirli mod yalnızca o sağlayıcıyı dener.
 *   2) Pin birleştirme: sabitli öğeler konum/nesne olarak korunur, taze öğe
 *      yalnızca pinlenmemiş yuvalara girer, eksik taze listede eski öğe kalır.
 *   3) Kullanım geçmişi: normalizeKey Türkçe-duyarlı, benzerlik eşiği,
 *      mergeUsedEntry sayaç/cap davranışı.
 *   4) Çeşitlilik: katalog TR/EN dolu, pickAngles tekrarsız, varietyBlock
 *      son üretim + yasaklı listelerini prompt'a taşır.
 *   5) Ortak pipeline: Bilgi Çarkı harf onarımı + avoid dedup'u; düello
 *      yön onarımı; öğe çıkarım/yazım_roundtrip.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v112.test.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const read = (rel) => fs.readFileSync(path.resolve(rel), 'utf8')
let fail = 0
const ok = (cond, msg) => {
  if (!cond) {
    console.log('FAIL:', msg)
    fail++
  }
}
const M = await import(pathToFileURL(path.resolve('.verify/builders.mjs')).href)

/* ---------- 1) sağlayıcı yönlendirme ---------- */
{
  const creds = {
    geminiKeys: ['AIza-x'],
    groqKey: 'gsk-y',
    openrouterKey: '',
    cloudflareKey: 'cf-z',
    cloudflareAccountId: '', // Account ID yok → cloudflare yapılandırılmamış
    models: {}
  }
  const configured = M.configuredProviders(creds)
  ok(configured.join() === 'gemini,groq', `yalnızca kimlikli sağlayıcılar: ${configured.join()}`)
  const creds2 = { ...creds, cloudflareAccountId: 'acc-1', openrouterKey: 'sk-or' }
  ok(M.configuredProviders(creds2).length === 4, 'dört sağlayıcı birden yapılandırılabilir')

  // random: son sağlayıcı yeniden seçilmez (≥2 sağlayıcı)
  const first = M.pickFirstProvider('random', configured, 'gemini', () => 0.99)
  ok(first === 'groq', `random ardışık tekrar yok (gemini sonrası → ${first})`)
  // tek sağlayıcıdayken tekrar kaçınması zinciri kırmaz
  ok(M.pickFirstProvider('random', ['gemini'], 'gemini', () => 0) === 'gemini', 'tek sağlayıcıda seçim korunur')
  // fallback: kanonik sıra
  ok(M.failoverChain('fallback', configured, null).join() === 'gemini,groq', 'fallback zinciri sıralı')
  // random: ilk + kalanlar
  const chain = M.failoverChain('random', configured, 'groq')
  ok(chain[0] === 'groq' && chain.length === 2, 'random zinciri ilk + yedek')
  // belirli mod: yalnızca o; yapılandırılmamışsa boş
  ok(M.failoverChain('openrouter', configured, null).length === 0, 'yapılandırılmamış belirli mod → temiz zincirsiz')
  ok(M.failoverChain('groq', configured, null).join() === 'groq', 'belirli mod tek sağlayıcı')
  ok(M.modelFor(creds2, 'groq') === M.DEFAULT_MODELS.groq, 'varsayılan Groq modeli')
  ok(M.modelFor({ ...creds2, models: { groq: 'custom-1' } }, 'groq') === 'custom-1', 'model ezmesi')
}

/* ---------- 2) pin birleştirme ---------- */
{
  const current = [{ id: 'a', t: 1 }, { id: 'b', t: 2 }, { id: 'c', t: 3 }, { id: 'd', t: 4 }]
  const fresh = [{ id: 'x', t: 9 }, { id: 'y', t: 8 }]
  const res = M.composeRegenerated(current, ['b', 'd'], fresh)
  ok(res.items.map((i) => i.id).join() === 'x,b,y,d', `pinler yerinde: ${res.items.map((i) => i.id).join()}`)
  ok(res.pinnedKept === 2 && res.consumed === 2, 'pin/tüketim sayaçları')
  const short = M.composeRegenerated(current, ['a'], [{ id: 'z', t: 5 }])
  ok(short.items.map((i) => i.id).join() === 'a,z,c,d', 'taze liste eksikse eski öğe yerinde kalır')
  ok(M.prunePins(['a', 'zz'], ['a', 'b']).join() === 'a', 'pin listesi mevcut öğelere budanır')
}

/* ---------- 3) kullanım geçmişi ---------- */
{
  ok(M.normalizeKey('  Kahve, NASIL demlenir? ') === 'kahve nasıl demlenir', `normalizeKey: ${M.normalizeKey('  Kahve, NASIL demlenir? ')}`)
  ok(M.normalizeKey('İSLAM', 'tr') === 'islam' && M.normalizeKey('IŞIK', 'tr') === 'ışık', 'Türkçe İ/I duyarlı küçültme')
  ok(M.similarity('kahve nasıl demlenir', 'kahve nasıl demlenir') === 1, 'birebir eşitlik')
  ok(
    M.similarity(M.normalizeKey('Fenerbahçe\'nin efsane kalecisi, Rüştü Reçber soyadı!'), M.normalizeKey('fenerbahçenin efsane kalecisi Rüştü Reçber soyadı')) === 1,
    'noktalama/büyük-küçük farkı normalize edilince aynı soru'
  )
  ok(M.matchesAny(M.normalizeKey('Kahve nasıl demlenir?'), [M.normalizeKey('kahve nasıl demlenir')]) === true, 'matchesAny normalize anahtarla yakalar')
  ok(M.similarity('kahve nasıl demlenir', 'mars yüzeyinde su buzu') < 0.4, 'alakasız sorular düşük benzerlik')
  let h = M.mergeUsedEntry([], { key: 'k1', text: 'Soru 1', template: 'quiz', usedAt: 1 })
  h = M.mergeUsedEntry(h, { key: 'k1', text: 'Soru 1', template: 'quiz', usedAt: 2 })
  ok(h.length === 1 && h[0].count === 2, 'aynı soru sayacı artar')
  ok(M.matchesAny('k1x', ['k1'], 0.99) === false, 'yüksek eşik gevşek eşleşmeyi reddeder')
}

/* ---------- 4) çeşitlilik ---------- */
{
  ok(M.ANGLE_CATALOG.tr.length >= 8 && M.ANGLE_CATALOG.en.length >= 8, 'açı katalogları dolu')
  const a = M.pickAngles('tr', 3, () => 0.5)
  ok(a.length === 3 && new Set(a).size === 3, 'açılar tekrarsız seçilir')
  const block = M.varietyBlock('tr', a, ['son soru metni'], ['yasak soru'])
  ok(block.includes('son soru metni') && block.includes('yasak soru') && block.includes(a[0]), 'varietyBlock listeleri taşır')
  const blockEn = M.varietyBlock('en', M.pickAngles('en', 2, () => 0.1), [], [])
  ok(/VARIETY \(v1\.2\.0\)/.test(blockEn), 'EN blok başlığı')
}

/* ---------- 5) ortak pipeline + öğe erişimi ---------- */
{
  // öğe çıkarım/yazım roundtrip
  const quiz = { title: 'T', questions: [{ id: 'q1', question: 'Soru?', options: [], explanation: '' }] }
  ok(M.extractItems('quiz', quiz)[0].text === 'Soru?', 'quiz öğe çıkarımı')
  const back = M.withItems('quiz', quiz, [{ id: 'q1', question: 'Yeni?', options: [], explanation: '' }])
  ok(back.questions[0].question === 'Yeni?', 'quiz öğe yazımı')

  // passaparola: yanlış harf onarılır + avoid dedup'u düşürür
  const pass = {
    title: 'Ç',
    wheelSize: 7,
    rounds: [
      { id: 'p1', letter: 'G', rule: 'starts', clue: 'Efsane kaleci Rüştü Reçber soyadı', answer: 'RECEP' },
      { id: 'p2', letter: 'K', rule: 'starts', clue: 'Yasaklı tekrar', answer: 'KAHVE' }
    ]
  }
  const pipe = M.runValidationLayer('passaparola', pass, { lang: 'tr', avoidKeys: [M.normalizeKey('Yasaklı tekrar KAHVE')] })
  const rounds = pipe.content.rounds
  ok(rounds[0]?.letter === 'R', `harf otomatik onarılır (G→R): ${rounds[0]?.letter}`)
  ok(rounds.length === 1, `avoid dedup'u tekrar öğeyi düşürür (${rounds.length} tur)`)
  ok(pipe.dropped.length === 1 && pipe.repaired.length >= 1, 'pipeline raporu dolu')

  // düello: yön onarımı
  const duel = {
    title: 'D',
    items: [{ id: 'd1', question: 'Hangisi daha fazla?', compare: 'lower', a: { label: 'A', value: 3, display: '3' }, b: { label: 'B', value: 5, display: '5' } }]
  }
  const dp = M.runValidationLayer('duel', duel, {})
  ok(dp.content.items[0].compare === 'higher', 'düello yönü soruyla hizalanır')
}

/* ---------- 6) kaynak düzeyi: router + UI bağları ---------- */
{
  const adapters = read('src/main/services/providerAdapters.ts')
  ok(/api\.groq\.com\/openai\/v1\/chat\/completions/.test(adapters), 'Groq uç noktası')
  ok(/openrouter\.ai\/api\/v1\/chat\/completions/.test(adapters), 'OpenRouter uç noktası')
  ok(/api\.cloudflare\.com\/client\/v4\/accounts/.test(adapters), 'Cloudflare uç noktası')
  ok(/opts\.validate\(text\)/.test(adapters), 'bozuk JSON zinciri ilerletir')
  const gem = read('src/main/services/gemini.ts')
  ok(/generateTextRouted\(/.test(gem), 'üretim router üzerinden')
  ok(/varietyBlock\(/.test(gem) && /runValidationLayer\(/.test(gem), 'çeşitlilik + ortak katman bağlı')
  const store = read('src/renderer/store.ts')
  ok(/composeRegenerated\(/.test(store) && /markUsedNow\(\)/.test(store), 'pin birleştirme + export damgası bağlı')
  ok(/localStorage\.setItem\(PINS_KEY/.test(store) && /localStorage\.setItem\(USED_KEY/.test(store), 'pin/geçmiş kalıcı')
  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(/📍 Sabitle/.test(rp) && /Kullanıldı/.test(rp) && /Tümünü bırak/.test(rp) && /Geçmişi temizle/.test(rp), 'pin/kullanıldı UI')
  const lp = read('src/renderer/components/LeftPanel.tsx')
  ok(/Rastgele \(yapılandırılmışlar arasında\)/.test(lp) && /Cloudflare Workers AI — API Token \+ Account ID/.test(lp), 'sağlayıcı ayarları UI')
}

/* ---------- 7) sürüm ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  const ver = read('src/shared/version.ts')
  ok(pkg.version === '1.4.2' && /APP_VERSION = '1\.4\.2'/.test(ver), 'sürüm 1.4.2')
  ok(/Paper-Reel-Studio-Setup-v1\.4\.2/.test(ver), 'kurulum adı v1.4.2')
}

console.log(fail === 0 ? 'V112 OK — tüm kapılar yeşil' : `V112 FAIL (${fail})`)
process.exit(fail === 0 ? 0 : 1)
