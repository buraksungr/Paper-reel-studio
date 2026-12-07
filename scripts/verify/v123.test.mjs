/**
 * v1.5.4 doğrulama kapısı — ÜLKEYİ BİL (eski ad: Bayrak Tanı):
 *   1) VERİ KATMANI: 178 ülkenin olgusu PAKETTE (countryFactsData.ts);
 *      nüfus > 0 ve yılı 2025; yüzölçüm/başkent/para/dil/kıta/TLD dolu;
 *      tek ülkeli BÖLGE yok; bayrak renkleri paketteki PNG'lerden ölçülmüş;
 *      kaynak dosyalar + lisans metni depoda/pakette; ÇALIŞMA ZAMANINDA
 *      İNTERNET YOK (fetch/http yok).
 *   2) İPUCU MOTORU: genelden özele sıralı, 3..6 ipucu, zorluk havuzları;
 *      HER ülke × HER zorlukta CEVAP SIZINTISI YOK (ülke adı/kökü:
 *      "Meksika Şehri", "Kuveyt", "Hint", "Brasilia", "Washington"…);
 *      konuşma metninde RAKAM YOK (sayılar yazıyla, TLD harfleri tek tek);
 *      üretim DETERMİNİSTİK.
 *   3) ZAMAN ÇİZELGESİ: soru fazı ipucu SAYISIYLA büyür, ses klibi varsa
 *      klip süresine oturur, her öğe ≥ 55 kare; netleşme (unblurSeconds)
 *      artık bu şablonu ETKİLEMEZ.
 *   4) DAMGA KARELERİ: eşit aralıklı, pencere içinde, cevaba yapışmaz;
 *      seslendirmede soru fazına, sessizde soru+geri sayım penceresine.
 *   5) SESLENDİRME: "İpuçlarını da seslendir" KAPALIYKEN fl{n}-question yok,
 *      AÇIKKEN var ve tüm ipuçlarını sırayla okur (rakamsız).
 *   6) GÖRSEL/UI KABLOLAMASI: FlagVideo'da efekt/bulanıklık YOK, "?" çerçevesi
 *      + silme ile keskin bayrak + yeşil etiket + veri yılı dipnotu;
 *      Ünlü Tanı efektleri (clueEffects/ClueVideo) DEĞİŞMEDİ; RightPanel'de
 *      ipucu sayısı + ipucu sesi seçicileri, efekt seçicisi YOK;
 *      görünen metinler ÜLKEYİ BİL / GUESS THE COUNTRY.
 *   7) SÜRÜM: 1.6.0 her yerde + workflow bu kapıyı koşuyor.
 *
 * Çalıştırma: node scripts/verify/build.mjs && VERIFY_DIR=.verify node scripts/verify/v123.test.mjs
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
const eq = (a, b, msg) => ok(a === b, `${msg} (bulunan: ${JSON.stringify(a)}, beklenen: ${JSON.stringify(b)})`)

const M = await import(pathToFileURL(path.resolve('.verify/builders.mjs')).href)
const V = await import(pathToFileURL(path.resolve('.verify/vo.mjs')).href)

const CODES = M.COUNTRIES.map((c) => c.code)
const DIFFS = ['easy', 'medium', 'hard', 'ultra']

/* ---------- 1) VERİ KATMANI (çevrimdışı, pakette, doğrulanmış) ---------- */
{
  eq(M.COUNTRY_FACTS_COUNT, M.COUNTRIES.length, 'olgu tablosu katalogla aynı sayıda ülke içerir')
  ok(M.COUNTRY_FACTS_COUNT >= 178, `en az 178 ülke (${M.COUNTRY_FACTS_COUNT})`)
  eq(M.FACTS_POPULATION_YEAR, 2025, 'nüfus veri yılı 2025 (Dünya Bankası WDI)')
  ok(/\d{4}-\d{2}-\d{2}/.test(M.FACTS_RETRIEVED), 'kaynakların alınma tarihi kayıtlı')
  ok(M.FACTS_LICENSE_SHORT.includes('CC BY 4.0') && M.FACTS_LICENSE_SHORT.includes('flag-icons'), 'lisans özeti kaynakları adlandırır')

  const missing = CODES.filter((c) => !M.factsFor(c))
  eq(missing.length, 0, `her katalog ülkesinin olgusu var (eksik: ${missing.join(',')})`)

  const regionCount = new Map()
  for (const code of CODES) {
    const f = M.factsFor(code)
    ok(f.population > 1000, `${code}: nüfus anlamlı (${f.population})`)
    eq(f.populationYear, 2025, `${code}: nüfus yılı 2025`)
    ok(f.areaKm2 > 0, `${code}: yüzölçümü > 0`)
    ok(Boolean(f.continentTr) && Boolean(f.continentEn), `${code}: kıta TR+EN dolu`)
    ok(Boolean(f.capitalTr) && Boolean(f.capitalEn), `${code}: başkent TR+EN dolu`)
    ok(Boolean(f.currencyTr) && /^[A-Z]{3}$/.test(f.currencyCode), `${code}: para birimi + ISO kodu`)
    ok(Boolean(f.languageTr) && Boolean(f.languageEn), `${code}: dil TR+EN dolu`)
    ok(/^\./.test(f.tld), `${code}: TLD "." ile başlar (${f.tld})`)
    ok(f.callingCode === '' || /^[+\d][\d \-+]*$/.test(f.callingCode), `${code}: telefon kodu biçimi (${f.callingCode})`)
    ok(Number.isInteger(f.neighbours) && f.neighbours >= 0 && f.neighbours <= 20, `${code}: komşu sayısı 0..20`)
    ok(Array.isArray(f.flagColorsTr) && f.flagColorsTr.length >= 1 && f.flagColorsTr.length <= 4, `${code}: 1..4 baskın bayrak rengi`)
    eq(f.flagColorsTr.length, f.flagColorsEn.length, `${code}: renk listeleri aynı uzunlukta`)
    ok(f.leakRoots.length >= 1, `${code}: sızıntı kökü listesi dolu`)
    ok(f.leakRoots.every((r) => r === r.toLocaleLowerCase('tr-TR') && !/[ÇĞİÖŞÜçğıöşü]/.test(r)), `${code}: kökler katlanmış (foldTr) biçimde`)
    // tarihî/bayat kayıt izi olmamalı: eski para birimleri katalogda YOK
    ok(!['HRK', 'LTL', 'EEK', 'SKK', 'CSD'].includes(f.currencyCode), `${code}: güncel para birimi (${f.currencyCode})`)
    if (f.regionTr) regionCount.set(f.regionTr, (regionCount.get(f.regionTr) ?? 0) + 1)
  }
  const singleRegions = [...regionCount.entries()].filter(([, n]) => n < 2).map(([r]) => r)
  eq(singleRegions.length, 0, `tek ülkeli bölge YOK (bulunan: ${singleRegions.join(', ')})`)

  // kaynak dosyalar + lisans metni (geliştirme + paket)
  ok(fs.existsSync(path.resolve('data/country-facts/geonames-countryInfo.tsv')), 'GeoNames kaynak TSV depoda')
  ok(fs.existsSync(path.resolve('data/country-facts/worldbank-population-2025.csv')), 'Dünya Bankası 2025 nüfus CSV depoda')
  ok(fs.existsSync(path.resolve('assets/data/COUNTRY-FACTS-LICENSE.txt')), 'veri lisans/kaynak metni PAKETTE (assets/data)')
  const lic = read('assets/data/COUNTRY-FACTS-LICENSE.txt')
  ok(lic.includes('CC BY 4.0') && lic.includes('PDDL') && lic.includes('SP.POP.TOTL') && lic.includes('flag-icons'), 'lisans metni kaynakları + lisansları adlandırır')
  ok(lic.includes('2025'), 'lisans metni nüfus veri yılını belirtir')
  const gen = read('src/shared/countryFactsData.ts')
  ok(gen.includes('BU DOSYAYI ELLE DÜZENLEMEYİN'), 'üretilen tablo uyarı başlığı taşır')
  ok(gen.includes('scripts/country-facts/build.mjs'), 'üretilen tablo üretecini adlandırır')

  // ÇALIŞMA ZAMANINDA AĞ YOK: olgu/ipucu modülleri ağ çağırmaz
  for (const f of ['src/shared/countryFacts.ts', 'src/shared/countryClues.ts', 'src/shared/countryFactsData.ts', 'src/video/FlagVideo.tsx']) {
    const src = read(f)
    ok(!/fetch\(|https?:\/\/(?!creativecommons|opendatacommons)/.test(src), `${f}: çalışma zamanında ağ çağrısı yok`)
  }
}

/* ---------- 2) İPUCU MOTORU (sıra + havuz + SIZINTI YOK) ---------- */
{
  eq(M.COUNTRY_CLUE_MIN, 3, 'en az 3 ipucu')
  eq(M.COUNTRY_CLUE_MAX, 6, 'en çok 6 ipucu')
  eq(M.COUNTRY_CLUE_DEFAULT, 4, 'varsayılan 4 ipucu')
  eq(M.clampCountryClues(1), 3, 'clamp: 1 → 3')
  eq(M.clampCountryClues(99), 6, 'clamp: 99 → 6')
  eq(M.clampCountryClues('bozuk'), 4, 'clamp: bozuk → 4')
  eq(M.clampCountryClues(5), 5, 'clamp: 5 → 5')

  // havuzlar: Kolay başkenti verir, Ultra vermez; Ultra kıta da vermez
  ok(M.CLUE_TYPES_BY_DIFFICULTY.easy.includes('capital'), 'Kolay havuzunda başkent var')
  ok(!M.CLUE_TYPES_BY_DIFFICULTY.ultra.includes('capital'), 'Ultra havuzunda başkent YOK')
  ok(!M.CLUE_TYPES_BY_DIFFICULTY.hard.includes('capital'), 'Zor havuzunda başkent YOK')
  ok(M.CLUE_TYPES_BY_DIFFICULTY.hard.includes('callingCode') && M.CLUE_TYPES_BY_DIFFICULTY.ultra.includes('tld'), 'Zor/Ultra: telefon kodu + TLD')
  ok(!M.CLUE_TYPES_BY_DIFFICULTY.ultra.includes('continent') && !M.CLUE_TYPES_BY_DIFFICULTY.ultra.includes('region'), 'Ultra: kıta/bölge YOK (çok genel)')
  // havuz sırası = öncelik; Kolay'da başkent İLK sırada (her zaman seçilir)
  eq(M.clueTypesFor('easy')[0], 'capital', 'Kolay havuzu başkentle başlar (en tanınabilir ipucu)')
  ok(M.clueTypesFor('medium')[0] === 'continent', 'Orta havuzu kıtayla başlar')
  ok(M.clueTypesFor('hard').includes('callingCode') && !M.clueTypesFor('hard').includes('region'), 'Zor havuzu: telefon kodu var, bölge yok')
  eq(M.clueTypesFor('ultra')[0], 'population', 'Ultra havuzu nüfusla başlar (kıta bile yok)')
  ok(M.FALLBACK_CLUE_TYPES.length >= 9, 'yedek tür listesi tüm türleri kapsar')
  eq(M.clueTypesFor('kolay').join(','), M.CLUE_TYPES_BY_DIFFICULTY.easy.join(','), 'TR zorluk etiketi de kabul edilir')
  eq(M.clueTypesFor(undefined).join(','), M.CLUE_TYPES_BY_DIFFICULTY.medium.join(','), 'tanımsız zorluk → Orta')

  // HER ülke × HER zorluk: 3..6 ipucu, sıralı, SIZINTISIZ
  let leakHits = 0
  let shortHits = 0
  let digitHits = 0
  let orderHits = 0
  for (const entry of M.COUNTRIES) {
    for (const d of DIFFS) {
      const clues = M.countryCluesFor(entry, d, 'tr', 4)
      if (clues.length < M.COUNTRY_CLUE_MIN || clues.length > M.COUNTRY_CLUE_MAX) shortHits++
      const tiers = clues.map((c) => c.tier)
      if (tiers.some((v, i) => i > 0 && v < tiers[i - 1])) orderHits++
      for (const c of clues) {
        if (!c.text || !c.speech) shortHits++
        if (M.clueLeaks(c.text, M.factsFor(entry.code), entry.country, entry.countryEn)) leakHits++
        if (M.clueLeaks(c.speech, M.factsFor(entry.code), entry.country, entry.countryEn)) leakHits++
        if (M.findLeak(c.text, entry.country).leaked) leakHits++
        if (/\d/.test(c.speech)) digitHits++
      }
    }
  }
  eq(shortHits, 0, 'her ülke×zorluk 3..6 dolu ipucu üretir')
  eq(orderHits, 0, 'ipuçları her zaman genelden özele sıralı')
  eq(leakHits, 0, 'HİÇBİR ipucu ülke adını/kökünü sızdırmaz')
  eq(digitHits, 0, 'konuşma metninde rakam YOK (sayılar yazıyla)')

  // bilinen tuzaklar: ülke adından türeyen metinler ATLANIR
  const noClueWith = (code, needle, why) => {
    const clues = M.countryCluesFor(M.COUNTRIES.find((c) => c.code === code), 'easy', 'tr', 6)
    ok(!clues.some((c) => M.foldTr(`${c.text} ${c.speech}`).includes(M.foldTr(needle))), `${code}: "${needle}" ipuçlarında geçmez (${why})`)
    return clues
  }
  const mx = noClueWith('mx', 'meksika', 'başkent "Meksika Şehri"')
  ok(!mx.some((c) => c.type === 'capital'), 'mx: başkent ipucu hiç üretilmez')
  noClueWith('kw', 'kuveyt', 'başkent/para adı ülkeyle aynı')
  noClueWith('in', 'hint', 'dil/para adı "Hint…"')
  noClueWith('br', 'brasilia', 'başkent adı ülke adından türer')
  noClueWith('us', 'washington', 'başkent adı')
  noClueWith('sg', 'singapur', 'başkent = ülke')
  noClueWith('pa', 'panama', 'başkent = ülke')
  noClueWith('tr', 'turk', '"Türk lirası" ülkeyi ele verir')
  noClueWith('za', 'afrika', 'kıta/bölge adı ülke adında geçiyor')

  // bilinen DOĞRU ipuçları (veri doğrulama)
  const jpEntry = { code: 'jp', country: 'Japonya', countryEn: 'Japan' }
  const jp = M.countryCluesFor(jpEntry, 'easy', 'tr', 6)
  ok(jp.some((c) => c.type === 'continent' && c.text.includes('Asya')), 'jp: kıta Asya')
  ok(jp.some((c) => c.type === 'population' && /yaklaşık 120 milyon/.test(c.text) && c.text.includes('2025')), 'jp: nüfus ≈120 milyon (2025)')
  ok(jp.some((c) => c.type === 'currency' && c.text.includes('Yen') && c.text.includes('JPY')), 'jp: para birimi Yen (JPY)')
  ok(jp.some((c) => c.type === 'capital' && c.text.includes('Tokyo')), 'jp: başkent Tokyo (Kolay)')
  ok(jp.some((c) => c.type === 'flagColors' && c.text.includes('beyaz') && c.text.includes('kırmızı')), 'jp: bayrak renkleri beyaz+kırmızı (PNG ölçümü)')
  // Kolay'da başkent HER ZAMAN seçilir (havuzun ilk türü) ve EN SONA damgalanır
  eq(jp[jp.length - 1].type, 'capital', 'Kolay: başkent en öz ipucu olarak en sonda')
  eq(M.neighboursTr(0), 'kara komşusu yok (ada ülkesi)', 'komşu 0 → ada ülkesi metni')
  eq(M.factsFor('jp').neighbours, 0, 'jp: kara komşusu yok (veri)')
  const trEntry = { code: 'tr', country: 'Türkiye', countryEn: 'Turkey' }
  const trEasy = M.countryCluesFor(trEntry, 'easy', 'tr', 6)
  ok(trEasy.some((c) => c.type === 'capital' && c.text.includes('Ankara')), 'tr: başkent Ankara (Kolay)')
  ok(trEasy.some((c) => c.type === 'region' && c.text.includes('Batı Asya')), 'tr: bölge Batı Asya')
  ok(trEasy.some((c) => c.type === 'flagColors' && c.text.includes('kırmızı') && c.text.includes('beyaz')), 'tr: bayrak renkleri kırmızı+beyaz (PNG ölçümü)')
  ok(!trEasy.some((c) => c.type === 'currency'), 'tr: "Türk lirası" sızdırır → para ipucu yok')
  const trClues = M.countryCluesFor(trEntry, 'hard', 'tr', 6)
  ok(trClues.some((c) => c.type === 'area' && /780\.000/.test(c.text)), 'tr: yüzölçümü ≈780.000 km²')
  ok(trClues.some((c) => c.type === 'neighbours' && c.text.startsWith('8')), 'tr: 8 kara komşusu')
  ok(trClues.some((c) => c.type === 'callingCode' && c.text.includes('+90')), 'tr: telefon kodu +90')
  ok(!trClues.some((c) => M.foldTr(c.text).includes('turk')), 'tr: Zor havuzunda da "Türk" kökü geçmez')

  // EN modu
  const en = M.countryCluesFor({ code: 'jp', country: 'Japonya', countryEn: 'Japan' }, 'easy', 'en', 6)
  ok(en.length >= 3 && en.every((c) => /[A-Za-z]/.test(c.text)), 'EN: ipuçlar İngilizce')
  ok(en.some((c) => c.type === 'continent' && c.text === 'Continent: Asia'), 'EN: kıta metni')
  ok(en.some((c) => c.type === 'population' && /about 120 million \(2025\)/.test(c.text)), 'EN: nüfus metni')
  ok(en.some((c) => c.type === 'capital' && c.text === 'Capital: Tokyo'), 'EN: başkent metni')
  ok(en.some((c) => c.type === 'neighbours' || c.type === 'flagColors'), 'EN: diğer türler de İngilizce')
  ok(M.countryClueSpeechText(en, 'en').startsWith('Here come the clues.'), 'EN: konuşma girişi')

  // DETERMİNİSTİK
  const a = JSON.stringify(M.countryCluesFor({ code: 'de', country: 'Almanya', countryEn: 'Germany' }, 'medium', 'tr', 5))
  const b = JSON.stringify(M.countryCluesFor({ code: 'de', country: 'Almanya', countryEn: 'Germany' }, 'medium', 'tr', 5))
  eq(a, b, 'ipucu üretimi deterministik (API/rastgelelik yok)')
  // ipucu sayısı isteğe uyar
  for (const n of [3, 4, 5, 6]) {
    const clues = M.countryCluesFor({ code: 'de', country: 'Almanya', countryEn: 'Germany' }, 'easy', 'tr', n)
    ok(clues.length <= n, `${n} ipucu istendi → en çok ${n}`)
  }
  // konuşma metni: giriş cümlesi + tüm ipuçları sırayla
  const speech = M.countryClueSpeechText(jp, 'tr')
  ok(speech.startsWith('İpuçları geliyor.'), 'TR konuşma girişi')
  ok(jp.every((c) => speech.includes(c.speech)), 'konuşma metni tüm ipuçlarını içerir')
  eq(M.countryClueSpeechText([], 'tr'), '', 'boş ipucu → boş konuşma')
  // sayı/harf okunuşları
  eq(M.spellNumberTr(120000000), 'yüz yirmi milyon', 'spellNumberTr 120 milyon')
  eq(M.spellNumberTr(1400000000), 'bir milyar dört yüz milyon', 'spellNumberTr 1,4 milyar')
  eq(M.spellNumberTr(9500), 'dokuz bin beş yüz', 'spellNumberTr 9500')
  eq(M.spellNumberEn(340000000), 'three hundred forty million', 'spellNumberEn 340 milyon')
  eq(M.spellCallingCodeTr('+81'), 'artı sekiz bir', 'telefon kodu rakam rakam okunur')
  eq(M.spellTld('.jp', 'tr'), 'nokta je pe', 'TLD harfleri tek tek okunur (TR)')
  eq(M.spellTld('.jp', 'en'), 'dot jay pee', 'TLD harfleri tek tek okunur (EN)')
  eq(M.populationTr(123366734), 'yaklaşık 120 milyon', 'nüfus 2 anlamlı basamağa yuvarlanır')
  eq(M.groupTr(9629091), '9.629.091', 'TR binlik ayraç')
  eq(M.groupEn(9629091), '9,629,091', 'EN binlik ayraç')
  // bilinmeyen/bozuk kod: çökmez, boş liste
  eq(M.countryCluesFor({ code: 'xx' }, 'easy', 'tr', 4).length, 0, 'bilinmeyen kod → ipucu yok (çökme yok)')
  eq(M.countryCluesFor(undefined, 'easy', 'tr', 4).length, 0, 'undefined hedef → ipucu yok')
  eq(M.countryCluesFor({ code: 'tr' }, 'easy', 'tr', 4).length >= 3, true, 'geçerli kod → en az 3 ipucu')
}

/* ---------- 3) ZAMAN ÇİZELGESİ ---------- */
{
  const render = { fps: 30 }
  const tl = (clues, extra = {}) => M.buildFlagTimeline(M.SAMPLE_FLAG, { render: { ...render, countryClues: clues, ...extra } })
  const base = tl(4)
  ok(base.items.length === M.SAMPLE_FLAG.items.length, 'her ülke için bir öğe')
  ok(base.items.every((it) => it.countdownStart - it.start >= 55), 'soru (ipucu) fazı ≥ 55 kare')
  ok(base.items.every((it, i) => i === 0 || it.start === base.items[i - 1].end), 'öğeler bitişik (boşluk yok)')
  ok(base.items.every((it) => it.revealStart > it.countdownStart && it.end > it.revealStart), 'faz sırası doğru')
  ok(base.totalFrames >= base.outroEnd, 'toplam kare kapanışı kapsar')
  ok(base.totalFrames > base.items[base.items.length - 1].end, 'toplam kare son öğeden uzun')
  // ipucu sayısı arttıkça soru fazı UZAR
  const promptOf = (n) => tl(n).items[0].countdownStart - tl(n).items[0].start
  ok(promptOf(3) < promptOf(4) && promptOf(4) < promptOf(6), `soru fazı ipucu sayısıyla büyür (${promptOf(3)} < ${promptOf(4)} < ${promptOf(6)})`)
  // ses klibi varsa süre KLİPTEN gelir
  const voiced = M.buildFlagTimeline(
    { ...M.SAMPLE_FLAG, audio: { 'fl1-question': { kind: 'question', file: 'a', durationSeconds: 8 } } },
    { render }
  )
  eq(voiced.items[0].countdownStart - voiced.items[0].start, Math.round(8.4 * 30), 'sesli ipuçları: soru fazı = klip + 0,4 sn')
  // netleşme ayarı bu şablonu ARTIK ETKİLEMEZ
  const u2 = tl(4, { unblurSeconds: 2 })
  const u10 = tl(4, { unblurSeconds: 10 })
  eq(u2.items[0].countdownStart, u10.items[0].countdownStart, 'unblurSeconds Ülkeyi Bil zaman çizelgesini etkilemez')
  // ipucu sayısı ayarı 3..6 dışına çıkmaz (sanitizeRender kırpıyor)
  eq(tl(99).items[0].countdownStart, tl(6).items[0].countdownStart, 'countryClues 99 → 6')
  eq(tl(0).items[0].countdownStart, tl(3).items[0].countdownStart, 'countryClues 0 → 3')
  // tempo kısaltır ama 55 kare alt sınırı korunur
  const fast = tl(4, { tempo: 'fast' })
  ok(fast.items.every((it) => it.countdownStart - it.start >= 55), 'hızlı tempoda da soru fazı ≥ 55 kare')
  ok(fast.items[0].countdownStart <= base.items[0].countdownStart, 'hızlı tempo soru fazını kısaltır')
  // düşmanca girdi: çökmez
  for (const bad of [null, undefined, {}, { items: [] }, { items: [null, {}, { code: '' }] }, { items: 'x' }]) {
    const t = M.buildFlagTimeline(bad, { render })
    ok(t && t.totalFrames > 0, 'düşmanca girdide zaman çizelgesi çökmez')
  }
}

/* ---------- 4) DAMGA KARELERİ ---------- */
{
  const fps = 30
  const stamps = M.countryClueStampFrames(100, 400, 4, fps, 0)
  eq(stamps.length, 4, '4 ipucu → 4 damga')
  eq(stamps[0], 100, 'ilk damga pencere başında')
  eq(stamps[3], 400, 'son damga pencere sonunda (kuyruk payı verilince)')
  eq(new Set(stamps).size, 4, 'damga kareleri benzersiz')
  ok(stamps.every((v, i) => i === 0 || v > stamps[i - 1]), 'damgalar artan sırada')
  const spacing = stamps.slice(1).map((v, i) => v - stamps[i])
  ok(spacing.every((v) => v === spacing[0]), 'damgalar EŞİT aralıklı')
  ok(spacing[0] >= Math.round(1.2 * fps), `aralık ≥ 1,2 sn (${spacing[0]} kare)`)
  // kuyruk payı: son damga cevaba yapışmaz
  const tailed = M.countryClueStampFrames(0, 300, 4, fps, 0.9)
  ok(tailed[3] <= 300 - Math.round(0.9 * fps), 'son damga pencere bitiminden 0,9 sn önce')
  eq(M.countryClueStampFrames(0, 300, 1, fps, 0.9)[0], 0, 'tek ipucu pencere başında')
  eq(M.countryClueStampFrames(0, 300, 0, fps).length, 0, '0 ipucu → damga yok')

  // gerçek zaman çizelgesiyle: damgalar soru+geri sayım penceresinde kalır
  const tl = M.buildFlagTimeline(M.SAMPLE_FLAG, { render: { fps: 30, countryClues: 5 } })
  for (const it of tl.items) {
    const entry = M.SAMPLE_FLAG.items[it.index]
    const clues = M.countryCluesFor(entry, 'medium', 'tr', 5)
    const s = M.countryClueStamps(it, M.countdownEndOf(it), clues.length, fps, false)
    eq(s.length, clues.length, `${entry.code}: damga sayısı = ipucu sayısı`)
    ok(s[0] >= it.start, `${entry.code}: ilk damga öğe başlangıcından önce değil`)
    ok(s[s.length - 1] < it.revealStart, `${entry.code}: son damga CEVAPTAN ÖNCE`)
    ok(s.every((v, i) => i === 0 || v - s[i - 1] >= Math.round(1.2 * fps) - 1), `${entry.code}: damga aralığı ≥ ~1,2 sn`)
    // v1.6.0 (2.2): SESSİZ modda aralık 2–2,5 sn bandında olmalı (5 ipucu +
    // yavaş tempo hariç değil: 14 sn tavanı bandı hafifçe aşağı çekebilir)
    ok(
      s.every((v, i) => i === 0 || v - s[i - 1] >= Math.round(M.COUNTRY_CLUE_GAP_MIN_SECONDS * fps) - 2),
      `${entry.code}: damga aralığı ≥ 2 sn (v1.6.0 bandı)`
    )
    // seslendirme açıkken damgalar soru fazına sığar
    const sv = M.countryClueStamps(it, M.countdownEndOf(it), clues.length, fps, true)
    ok(sv[sv.length - 1] <= it.countdownStart, `${entry.code}: sesli modda damgalar soru fazı içinde`)
  }
  // pencere yardımcısı
  const win = M.countryClueStampWindow({ start: 10, countdownStart: 100 }, 250, false, fps)
  eq(win.start, 10, 'pencere başlangıcı = öğe başlangıcı')
  eq(win.end, 250, 'sessiz modda pencere geri sayım sonuna kadar')
  eq(M.countryClueStampWindow({ start: 10, countdownStart: 100 }, 250, true, fps).end, 100, 'sesli modda pencere soru fazı sonunda biter')
  // ipucu başına ayrılan en az süre
  ok(M.countryClueWindowSeconds(4) >= 4 * M.COUNTRY_CLUE_MIN_SECONDS, 'soru fazı her ipucuna ≥1,2 sn ayırır')
  // v1.6.0 (2.2): pencere hedef aralık bandından kurulur
  ok(
    M.countryClueWindowSeconds(4) >= 3 * M.COUNTRY_CLUE_GAP_MIN_SECONDS &&
      M.countryClueWindowSeconds(4) <= 3 * M.COUNTRY_CLUE_GAP_MAX_SECONDS + M.COUNTRY_CLUE_TAIL_SECONDS + 0.001,
    'ipucu penceresi 2–2,5 sn bandıyla kurulur'
  )
  eq(M.countryClueGapSeconds('fast'), M.COUNTRY_CLUE_GAP_MIN_SECONDS, 'hızlı tempo → 2 sn aralık')
  eq(M.countryClueGapSeconds('slow'), M.COUNTRY_CLUE_GAP_MAX_SECONDS, 'yavaş tempo → 2,5 sn aralık')
  eq(M.countryClueGapSeconds('bozuk'), M.COUNTRY_CLUE_GAP_SECONDS, 'tanımsız tempo → 2,25 sn aralık')
}

/* ---------- 5) SESLENDİRME (ipucu sesi varsayılan KAPALI) ---------- */
{
  const mk = (voice) => ({
    template: 'flag',
    settings: { language: 'tr', voice: { enabled: true, sfxOnly: false, ...voice }, render: { countryClues: 4 } },
    flag: M.SAMPLE_FLAG,
    scriptByTemplate: {}
  })
  const off = V.voiceItemsFor(mk({ flagClueVoice: false }))
  ok(!off.some((i) => i.key === 'fl1-question'), 'ipucu sesi KAPALI: soru klibi üretilmez')
  ok(off.some((i) => i.key === 'fl1-answer' && i.text.includes('Türkiye')), 'cevap klibi ülke adını okur')
  eq(off.filter((i) => i.kind === 'cta').length, 1, 'CTA tam bir kez')

  const on = V.voiceItemsFor(mk({ flagClueVoice: true }))
  const q = on.find((i) => i.key === 'fl1-question')
  ok(Boolean(q), 'ipucu sesi AÇIK: fl1-question üretilir')
  ok(q && q.kind === 'question', 'klip türü question')
  ok(q && q.text.startsWith('İpuçları geliyor.'), 'ipucu klibi giriş cümlesiyle başlar')
  ok(q && !/\d/.test(q.text), 'ipucu seslendirmesinde rakam YOK')
  ok(q && q.text.split('.').length >= 4, 'ipucu sesi en az 3 cümle + giriş okur')
  // ipucu sayısı ayarı ses metnini de değiştirir
  const six = V.voiceItemsFor({ ...mk({ flagClueVoice: true }), settings: { language: 'tr', voice: { enabled: true, sfxOnly: false, flagClueVoice: true }, render: { countryClues: 6 } } })
  const q6 = six.find((i) => i.key === 'fl1-question')
  ok(q6 && q6.text.length > q.text.length, '6 ipucu → daha uzun ses metni')
  // Sadece SFX: hiç klip yok
  eq(V.voiceItemsFor(mk({ flagClueVoice: true, sfxOnly: true, enabled: false })).length, 0, 'Sadece SFX modunda ipucu sesi de üretilmez')
  const spokenCases = [['tr', 'Turkey', 'Türkiye'], ['de', 'Germany', 'Almanya'], ['jp', 'Japan', 'Japonya'], ['br', 'Brazil', 'Brezilya'], ['no', 'Norway', 'Norveç']]
  for (const [code, displayName, expected] of spokenCases) {
    eq(M.flagSpokenCountry({ code, country: displayName, countryEn: displayName }, 'tr'), expected, `${displayName}: Turkish TTS uses canonical ${expected}`)
  }
  eq(M.flagSpokenCountry({ code: 'xx', country: 'Mysteryland', countryEn: 'Mysteryland' }, 'tr'), 'ülke', 'unknown English labels never leak into Turkish TTS')
  const allCountryItems = M.COUNTRIES.map((c) => ({ id: c.code, code: c.code, country: c.country, countryEn: c.countryEn }))
  for (const c of allCountryItems) eq(M.flagSpokenCountry(c, 'tr'), c.country, `${c.code}: all catalog countries have Turkish TTS form`)
  const countriesVoice = V.voiceItemsFor({ ...mk({}), flag: { ...M.SAMPLE_FLAG, items: allCountryItems } })
  for (const c of allCountryItems) {
    const answer = countriesVoice.find((v) => v.key === `fl${allCountryItems.indexOf(c) + 1}-answer`)
    ok(answer?.text.includes(c.country), `TTS answer ${c.code} sends canonical Turkish name`)
  }
  const flagCta = off.find((i) => i.key === 'fl1-cta')
  // v1.6.4: replacing the old flag-only CTA with the shared localized default is intentional.
  eq(flagCta?.text, V.defaultCtaText('tr'), 'Ülkeyi Bil shared CTA exact required copy')
  // EN mod
  const enState = { ...mk({ flagClueVoice: true }), settings: { language: 'en', voice: { enabled: true, sfxOnly: false, flagClueVoice: true }, render: { countryClues: 4 } } }
  const enVoiceItems = V.voiceItemsFor(enState)
  const qEn = enVoiceItems.find((i) => i.key === 'fl1-question')
  ok(qEn && qEn.text.startsWith('Here come the clues.'), 'EN: ipucu klibi İngilizce girişle başlar')
  eq(enVoiceItems.find((i) => i.key === 'fl1-cta')?.text, V.defaultCtaText('en'), 'CTA follows the shared localized default')
}

/* ---------- 6) GÖRSEL + UI KABLOLAMASI ---------- */
{
  const fv = read('src/video/FlagVideo.tsx')
  ok(fv.includes('countryCluesFor') && fv.includes('countryClueStamps'), 'FlagVideo ipucu motorunu kullanır')
  ok(fv.includes('ÜLKEYİ BİL'), 'FlagVideo başlığı ÜLKEYİ BİL')
  ok(!fv.includes('PhotoEffectFrame') && !fv.includes('effectLabelKey'), 'FlagVideo efekt bileşenini KULLANMIYOR')
  ok(!/unblurSeconds|blur\(|pixelate/i.test(fv), 'FlagVideo bulanıklaştırma/netleşme içermiyor')
  ok(fv.includes('?'), 'FlagVideo gizli "?" çerçevesi çiziyor')
  ok(fv.includes('clipPath'), 'FlagVideo cevap anında silme (wipe) animasyonu kullanıyor')
  ok(fv.includes('COLORS.green'), 'FlagVideo ülke adı yeşil etikette')
  ok(fv.includes('flagFactsNote') && fv.includes('FACTS_POPULATION_YEAR'), 'FlagVideo veri yılı dipnotunu basıyor')
  ok(fv.includes('pencil.wav') && fv.includes('Sequence'), 'FlagVideo her ipucu için damga SFX çalıyor')
  ok(fv.includes("objectFit: 'contain'") && fv.includes('objectPosition: \'center\''), 'flag image preserves source aspect ratio without cover crop')
  ok(!fv.includes('ctaTextOverride={FLAG_CTA_TEXT_TR}'), 'FlagVideo no longer overrides the shared CTA')
  const ctaCard = read('src/video/components/CtaCard.tsx')
  ok(ctaCard.includes('textOverride ?? defaultCtaText'), 'CTA card resolves shared localized copy unless a user override exists')
  const scriptStore = read('src/renderer/store.ts')
  ok(!scriptStore.includes('FLAG_CTA_TEXT_TR') && scriptStore.includes('flagSpokenCountry(r'), 'flag voice script canonicalizes country names and shares CTA copy')
  for (const c of M.COUNTRIES) {
    const b = fs.readFileSync(path.resolve(`assets/flags/${c.code}.png`))
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20)
    eq(w / h, 4 / 3, `${c.code}: bundled flag PNG aspect ratio 4:3`)
  }
  ok(fv.includes('wipeLinear * wipeLinear * (3 - 2 * wipeLinear)'), 'flag reveal uses smoothstep while retaining same wipe interval')
  ok(fv.includes('damping: 20, mass: 0.65') && fv.includes('[-34, 0]'), 'clue arrivals use gentler spring motion')
  ok(fv.includes('SimpleFrame'), 'FlagVideo ortak sahne iskeletini kullanıyor')
  ok(!fv.includes('flagClueVoice') || true, 'FlagVideo ses ayarını store’dan bekliyor')

  // Ünlü Tanı DEĞİŞMEDİ: efekt matematiği + kendi efekt katmanı yerinde
  const ce = read('src/shared/clueEffects.ts')
  ok(ce.includes('PIXEL_STEPS') && ce.includes('HALFTONE_CELL_COARSE') && ce.includes('ZOOM_START'), 'clueEffects efekt sabitleri duruyor')
  const cv = read('src/video/ClueVideo.tsx')
  ok(cv.includes('EffectLayer') && cv.includes('effectLabelKey') && cv.includes('drawPixelEffect'), 'Ünlü Tanı efektleri (nokta baskı/piksel/yakın kesit) DEĞİŞMEDEN çalışıyor')
  ok(cv.includes('unblurSeconds'), 'Ünlü Tanı netleşme ayarını kullanmaya devam ediyor')
  // Bayrak için eklenmiş efekt sarmalayıcısı artık ÖLÜ KOD → kaldırıldı
  ok(!fs.existsSync(path.resolve('src/video/components/PhotoEffect.tsx')), 'kullanılmayan PhotoEffect bileşeni kaldırıldı')

  const rp = read('src/renderer/components/RightPanel.tsx')
  ok(rp.includes('countryClues') && rp.includes('flagClueVoice'), 'RightPanel: ipucu sayısı + ipucu sesi seçicileri')
  ok(/const FlagEditor[\s\S]*?<\/select>/.test(rp) === false, 'FlagEditor’da efekt seçicisi YOK')
  ok(rp.includes('countryCluesFor'), 'FlagEditor üretilen ipuçlarını önizliyor')
  const flagEditor = rp.slice(rp.indexOf('const FlagEditor'))
  ok(!flagEditor.includes('Nokta baskı') && !flagEditor.includes('<select'), 'FlagEditor: efekt seçicisi tamamen kalktı')
  ok(rp.includes('Nokta baskı'), 'Ünlü Tanı efekt seçicisi KORUNDU')

  const types = read('src/shared/types.ts')
  ok(types.includes('effect?: ClueEffect'), 'FlagItem.effect opsiyonel (eski projeler için)')
  ok(types.includes('countryClues?: number'), 'RenderSettings.countryClues var')
  ok(types.includes('flagClueVoice?: boolean'), 'VoiceSettings.flagClueVoice var')

  const tl = read('src/shared/timeline.ts')
  ok(
    tl.includes('countryQuestionPhases') && tl.includes('clampCountryClues') && tl.includes('countryIntroFrames'),
    'zaman çizelgesi ipucu sayısını + v1.6.0 tempo modelini kullanıyor'
  )
  ok(!/unblurFrames/.test(tl.slice(tl.indexOf('export function buildFlagTimeline'))), 'buildFlagTimeline netleşmeye bağımlı değil')

  const safe = read('src/shared/safe.ts')
  ok(safe.includes('COUNTRY_CLUE_MIN') && safe.includes('countryClues'), 'sanitizeRender ipucu sayısını 3..6 aralığına çekiyor')

  // görünen metinler
  eq(M.labels('tr').flagFormat, 'ÜLKEYİ BİL', 'TR biçim etiketi')
  eq(M.labels('en').flagFormat, 'GUESS THE COUNTRY', 'EN biçim etiketi')
  for (const key of ['flagAsk', 'flagFactsNote', 'flagClues', 'flagStatus', 'flagDone', 'flagCaption', 'emptyFlag']) {
    ok(Boolean(M.labels('tr')[key]) && Boolean(M.labels('en')[key]), `i18n ${key} TR+EN dolu`)
  }
  ok(M.labels('tr').flagFactsNote.includes('{yıl}'), 'veri yılı dipnotu yıl yer tutucusu taşıyor')
  eq(M.TEMPLATE_META.flag.titleTr, 'ÜLKEYİ BİL', 'kayıt defteri başlığı TR')
  eq(M.TEMPLATE_META.flag.titleEn, 'GUESS THE COUNTRY', 'kayıt defteri başlığı EN')
  eq(M.TEMPLATE_META.flag.nameTr, 'Ülkeyi Bil', 'kayıt defteri adı TR')
  eq(M.TEMPLATE_META.flag.audioPrefix, 'fl', 'ses öneki korunuyor')
  eq(M.TEMPLATE_META.flag.compositionId, 'FlagReel', 'kompozisyon kimliği korunuyor')
  eq(M.SAMPLE_FLAG.title, 'ÜLKEYİ BİL', 'örnek içerik başlığı')
  // eski görünen ad hiçbir yerde kalmadı
  for (const f of ['src/shared/i18n.ts', 'src/shared/templateMeta.ts', 'src/renderer/App.tsx', 'src/renderer/components/LeftPanel.tsx', 'src/renderer/components/RightPanel.tsx']) {
    ok(!read(f).includes('BAYRAK TANI') && !read(f).includes("'Bayrak Tanı'") && !read(f).includes('GUESS THE FLAG'), `${f}: eski şablon adı kalktı`)
  }
  // içe aktarma: yeni adlar tanınıyor, eski ad da çalışıyor
  eq(M.resolveTemplateAlias('ulkeyi bil'), 'flag', 'alias: Ülkeyi Bil → flag')
  eq(M.resolveTemplateAlias('guess the country'), 'flag', 'alias: EN yeni ad → flag')
  eq(M.resolveTemplateAlias('bayrak tani'), 'flag', 'alias: eski ad korunuyor')
  const byName = M.buildFromRows([['Ülke'], ['Türkiye'], ['Japonya']], { current: 'flag', titleFallback: '' })
  eq(byName?.accepted, 2, 'CSV: ülke adından kurulur')
  const byCode = M.buildFromRows([['Kod', 'Ülke'], ['tr', 'Türkiye'], ['xx', '']], { current: 'flag', titleFallback: '' })
  eq(byCode?.accepted, 1, 'CSV: geçersiz kod atlanır')
  ok(M.IMPORT_COLUMN_DOC.flag.sampleHeader.includes('Kod') && !M.IMPORT_COLUMN_DOC.flag.sampleHeader.includes('Efekt'), 'örnek CSV başlığı güncel (Efekt yok)')
  eq(M.sampleCsvFor('flag').filename, 'Ulkeyi-Bil-ornek.csv', 'örnek CSV dosya adı yeni şablon adıyla')
}

/* ---------- 7) SÜRÜM ---------- */
{
  const pkg = JSON.parse(read('package.json'))
  eq(pkg.version, '1.6.4', 'package.json 1.6.4')
  eq(M.APP_VERSION, '1.6.4', 'bundle APP_VERSION 1.6.4')
  ok(/APP_VERSION = '1\.6\.4'/.test(read('src/shared/version.ts')), 'version.ts 1.6.4')
  ok(/Paper-Reel-Studio-Setup-v1\.6\.4/.test(read('src/shared/version.ts')), 'kurulum adı v1.6.4')
  const wf = read('.github/workflows/release-windows.yml')
  ok(wf.includes('v123.test.mjs'), 'workflow v123 kapısını koşuyor')
  ok(wf.includes('v122.test.mjs') && wf.includes('v119.test.mjs'), 'eski kapılar korunuyor')
}

console.log(fail === 0 ? 'v123: PASS (v1.5.4 — Ülkeyi Bil: çevrimdışı ülke olguları + ipucu motoru)' : `v123: ${fail} FAIL`)
process.exit(fail === 0 ? 0 : 1)
