/**
 * v1.5.4 — ÜLKEYİ BİL: İPUCU MOTORU (çevrimdışı, deterministik).
 *
 * Bayrak Tanı'nın yerini alan "Ülkeyi Bil" akışında bayrak başta GİZLİDİR
 * (boş "?" çerçevesi) ve ekrana sırayla İPUÇLARI damgalanır. İpuçları
 * GENELDEN ÖZELE dizilir: kıta → bölge → nüfus → yüzölçümü → komşu sayısı →
 * bayrak renkleri → para birimi → dil → başkent → telefon kodu → TLD.
 *
 * TÜM VERİLER pakete gömülü `countryFactsData.ts` tablosundan gelir
 * (GeoNames CC BY 4.0 + Dünya Bankası WDI 2025): İNTERNET YOK, API YOK,
 * yapay zekâ sayı ÜRETMEZ (₺0).
 *
 * SIZINTI KURALLARI (v1.2.1 leakCheck ile aynı mantık):
 *   1) İpucu metni ülke adını (TR veya EN) İÇEREMEZ.
 *   2) Ülke adından TÜREYEN kökleri de içeremez (demonim/dil/başkent):
 *      "Meksika Şehri", "Kuveyt Dinarı", "Hint Rupisi", "Brasilia" → ipucu
 *      o ülke için ÜRETİLMEZ (tür atlanır, sıradaki genel ipucu gelir).
 *   3) Tek ülkeli BÖLGE olamaz: bölge ipucu yalnızca en az iki katalog
 *      ülkesi aynı bölgedeyse verilir (üreteç bunu veri katmanında denetler).
 *   4) v1.6.0 (2.2) TEKRAR YASAĞI: iki ipucu AYNI bilgiyi veriyorsa (örn.
 *      "Kıta: Güney Amerika" + "Bölge: Güney Amerika") ikincisi atılır ve
 *      yerine başka bir tür (komşu sayısı, telefon kodu, dil, alan adı) gelir.
 *
 * Zorluk havuzları:
 *   Kolay  → kıta, bölge, nüfus, yüzölçümü, komşu, bayrak rengi, para, dil, başkent
 *   Orta   → kıta, bölge, nüfus, yüzölçümü, komşu, bayrak rengi, para, dil, TLD
 *   Zor    → kıta, nüfus, yüzölçümü, komşu, para, dil, telefon kodu, TLD
 *   Ultra  → nüfus, yüzölçümü, komşu, para, telefon kodu, TLD, dil
 * (Başkent Zor/Ultra'da YOKTUR; onun yerine telefon kodu/TLD gelir.)
 */
import { foldTr } from './leakCheck'
import { asNumber } from './safe'
import {
  areaEn,
  areaTr,
  callingCodeText,
  colorListEn,
  colorListTr,
  factsFor,
  groupEn,
  groupTr,
  neighboursEn,
  neighboursTr,
  populationEn,
  populationTr,
  roundSignificant,
  FACTS_POPULATION_YEAR
} from './countryFacts'
import type { CountryFact } from './countryFacts'

/* ------------------------------------------------------------------ */
/* Türler                                                               */
/* ------------------------------------------------------------------ */

export type CountryClueType =
  | 'continent'
  | 'region'
  | 'population'
  | 'area'
  | 'neighbours'
  | 'flagColors'
  | 'currency'
  | 'language'
  | 'capital'
  | 'callingCode'
  | 'tld'

/** İpucu: ekranda görünen metin + konuşulan metin (sayılar YAZIYLA) */
export interface CountryClue {
  type: CountryClueType
  /** Ekranda damgalanan satır (örn. "Nüfus: yaklaşık 120 milyon (2025)") */
  text: string
  /** Seslendirilen cümle (örn. "Nüfusu yaklaşık yüz yirmi milyon.") */
  speech: string
  /** 1 = genel, 2 = orta, 3 = özel (sıralama bu değere göredir) */
  tier: 1 | 2 | 3
}

/** En az / en çok / varsayılan ipucu sayısı */
export const COUNTRY_CLUE_MIN = 3
export const COUNTRY_CLUE_MAX = 6
export const COUNTRY_CLUE_DEFAULT = 4

/**
 * İpucu başına ayrılan MUTLAK EN AZ süre (sn) — damgalar hiçbir durumda
 * bundan sık olamaz. v1.6.0 (2.2) ile HEDEF aralık 2–2,5 sn bandına çıktı
 * (`COUNTRY_CLUE_GAP_*`); bu sabit yalnızca savunmacı zemin olarak kalır.
 */
export const COUNTRY_CLUE_MIN_SECONDS = 1.2

/** İpucu sayısı ayarını güvenli aralığa çeker (3..6, varsayılan 4) */
export function clampCountryClues(value: unknown): number {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return COUNTRY_CLUE_DEFAULT
  return Math.max(COUNTRY_CLUE_MIN, Math.min(COUNTRY_CLUE_MAX, n))
}

/**
 * Zorluk → ipucu havuzu. Liste sırası ÖNCELİKTİR (baştaki türler her zaman
 * seçilir); EKRANDA gösterim sırası ise `tier` alanına göre GENELDEN ÖZELE
 * dizilir (kıta/bölge/nüfus/yüzölçümü/komşu/renkler → para/dil → başkent/
 * telefon kodu/TLD). Böylece hem zorluk "hangi bilgi verilsin"i seçer hem de
 * damga sırası daima genelden özele akar.
 *
 *  • Kolay  : BAŞKENT önceliklidir (en tanınabilir ipucu) + kıta/bölge/renkler
 *  • Orta   : kıta/bölge/nüfus/para birimi (başkent YOK)
 *  • Zor    : kıta/nüfus/para/yüzölçümü/komşu + telefon kodu/TLD (başkent YOK)
 *  • Ultra  : nüfus/komşu/para/renkler + telefon kodu/TLD (kıta da YOK)
 *
 * Hem Difficulty kimlikleri ('easy'…) hem Türkçe etiketler ('kolay'…) kabul
 * edilir; tanınmayan değer Orta havuzuna düşer (asla çökmez).
 */
export const CLUE_TYPES_BY_DIFFICULTY: Record<'easy' | 'medium' | 'hard' | 'ultra', CountryClueType[]> = {
  easy: ['capital', 'continent', 'region', 'flagColors', 'population', 'currency', 'language', 'area', 'neighbours', 'tld', 'callingCode'],
  medium: ['continent', 'region', 'population', 'currency', 'flagColors', 'language', 'area', 'neighbours', 'tld', 'callingCode'],
  hard: ['continent', 'population', 'currency', 'area', 'neighbours', 'language', 'callingCode', 'tld', 'flagColors'],
  ultra: ['population', 'neighbours', 'currency', 'flagColors', 'area', 'callingCode', 'tld', 'language']
}

function difficultyKey(difficulty: unknown): 'easy' | 'medium' | 'hard' | 'ultra' {
  const d = String(difficulty ?? '').toLocaleLowerCase('tr-TR').trim()
  if (d === 'easy' || d === 'kolay') return 'easy'
  if (d === 'hard' || d === 'zor') return 'hard'
  if (d === 'ultra' || d === 'ultra zor' || d === 'ultrazor') return 'ultra'
  return 'medium'
}

export function clueTypesFor(difficulty: unknown): CountryClueType[] {
  return CLUE_TYPES_BY_DIFFICULTY[difficultyKey(difficulty)]
}

/* ------------------------------------------------------------------ */
/* Seslendirme yardımcıları (sayılar YAZIYLA, harfler TEK TEK)          */
/* ------------------------------------------------------------------ */

/** 0..999 → İngilizce (numberWords.numberToEnglish ≥1M'de rakam döndürür) */
const ONES_EN = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const TEENS_EN = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS_EN = ['', 'ten', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

function enGroup(n: number): string {
  if (n >= 1e9) return `${enGroup(Math.floor(n / 1e9))} billion ${enGroup(n % 1e9)}`.trim()
  if (n >= 1e6) return `${enGroup(Math.floor(n / 1e6))} million ${enGroup(n % 1e6)}`.trim()
  if (n >= 1000) return `${enGroup(Math.floor(n / 1000))} thousand ${enGroup(n % 1000)}`.trim()
  if (n >= 100) return `${ONES_EN[Math.floor(n / 100)]} hundred ${enGroup(n % 100)}`.trim()
  if (n >= 20) return `${TENS_EN[Math.floor(n / 10)]} ${ONES_EN[n % 10]}`.trim()
  if (n >= 10) return TEENS_EN[n - 10]
  return ONES_EN[n]
}

/** Tam sayı → İngilizce okunuş (milyar/milyon/bin destekli) */
export function spellNumberEn(n: number): string {
  const v = Math.round(Number(n) || 0)
  if (v === 0) return 'zero'
  return enGroup(Math.abs(v)).trim()
}

const ONES_TR = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz']
const TENS_TR = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan']

function trGroup(n: number): string {
  if (n >= 1e9) return `${trGroup(Math.floor(n / 1e9))} milyar ${trGroup(n % 1e9)}`.trim()
  if (n >= 1e6) return `${trGroup(Math.floor(n / 1e6))} milyon ${trGroup(n % 1e6)}`.trim()
  if (n >= 1000) {
    const th = Math.floor(n / 1000)
    return `${th === 1 ? 'bin' : `${trGroup(th)} bin`} ${trGroup(n % 1000)}`.trim()
  }
  if (n >= 100) return `${Math.floor(n / 100) === 1 ? 'yüz' : `${ONES_TR[Math.floor(n / 100)]} yüz`} ${trGroup(n % 100)}`.trim()
  if (n >= 20) return `${TENS_TR[Math.floor(n / 10)]} ${ONES_TR[n % 10]}`.trim()
  if (n >= 10) return `${TENS_TR[1]} ${ONES_TR[n - 10]}`.trim()
  return ONES_TR[n] ?? ''
}

/** Tam sayı → Türkçe okunuş ("bin" tek başına söylenir: 1000 → "bin") */
export function spellNumberTr(n: number): string {
  const v = Math.round(Number(n) || 0)
  if (v === 0) return 'sıfır'
  return trGroup(Math.abs(v)).replace(/\s+/g, ' ').trim()
}

/** Telefon kodu → harflerle değil RAKAM RAKAM okunur: "+81" → "artı sekiz bir" */
export function spellCallingCodeTr(raw: unknown): string {
  const digits = String(raw ?? '').replace(/\D/g, '')
  if (!digits) return ''
  const spoken = digits.split('').map((d) => ONES_TR[Number(d)] ?? d).join(' ')
  return `artı ${spoken}`
}

export function spellCallingCodeEn(raw: unknown): string {
  const digits = String(raw ?? '').replace(/\D/g, '')
  if (!digits) return ''
  const spoken = digits.split('').map((d) => ONES_EN[Number(d)] ?? d).join(' ')
  return `plus ${spoken}`
}

const LETTER_TR: Record<string, string> = {
  a: 'a', b: 'be', c: 'ce', d: 'de', e: 'e', f: 'fe', g: 'ge', h: 'he', i: 'i',
  j: 'je', k: 'ke', l: 'le', m: 'me', n: 'ne', o: 'o', p: 'pe', r: 're', s: 'se',
  t: 'te', u: 'u', v: 've', y: 'ye', z: 'ze', q: 'kü', w: 'duble ve', x: 'iks'
}
const LETTER_EN: Record<string, string> = {
  a: 'ay', b: 'bee', c: 'cee', d: 'dee', e: 'ee', f: 'ef', g: 'jee', h: 'aitch',
  i: 'eye', j: 'jay', k: 'kay', l: 'el', m: 'em', n: 'en', o: 'oh', p: 'pee',
  q: 'cue', r: 'ar', s: 'ess', t: 'tee', u: 'you', v: 'vee', w: 'double you',
  x: 'ex', y: 'why', z: 'zee'
}

/** ".jp" → TR "nokta je pe" / EN "dot jay pee" (TTS harfleri yutmasın) */
export function spellTld(tld: unknown, lang: 'tr' | 'en'): string {
  const letters = String(tld ?? '').replace(/[^A-Za-z]/g, '').toLocaleLowerCase('en-US').split('')
  if (!letters.length) return ''
  const table = lang === 'en' ? LETTER_EN : LETTER_TR
  const spoken = letters.map((c) => table[c] ?? c).join(' ')
  return lang === 'en' ? `dot ${spoken}` : `nokta ${spoken}`
}

/** Nüfus → konuşma metni: 1.412.000.000 → "bir milyar dört yüz milyon" */
export function populationSpeechTr(value: number): string {
  const n = roundSignificant(value, 2)
  if (n <= 0) return ''
  return `yaklaşık ${spellNumberTr(n)}`
}

export function populationSpeechEn(value: number): string {
  const n = roundSignificant(value, 2)
  if (n <= 0) return ''
  return `about ${spellNumberEn(n)}`
}

/* ------------------------------------------------------------------ */
/* SIZINTI DENETİMİ                                                     */
/* ------------------------------------------------------------------ */

/** Kökler zaten katlanmış (foldTr) biçimde saklanır; metin de katlanır. */
function compactOf(text: string): string {
  return foldTr(text).replace(/\s+/g, '')
}

/**
 * İpucu metni bu ülkeyi ele veriyor mu?
 *  • 4+ karakterli kökler: doğrudan alt dizi araması ("meksika" ⊂ "meksika sehri")
 *  • 3 karakterli kökler: yalnızca TAM kelime eşleşmesi ("cin" ⊄ "icinde")
 */
export function clueLeaks(text: unknown, fact: CountryFact | undefined, country: unknown, countryEn: unknown): boolean {
  const folded = foldTr(text)
  if (!folded) return false
  const compact = compactOf(folded)
  const words = folded.split(' ')
  const roots = new Set<string>([
    ...(fact?.leakRoots ?? []),
    ...foldTr(country).split(' ').filter((w) => w.length >= 3),
    ...foldTr(countryEn).split(' ').filter((w) => w.length >= 3)
  ])
  for (const raw of roots) {
    const root = foldTr(raw).replace(/\s+/g, '')
    if (root.length < 3) continue
    if (root.length >= 4) {
      if (compact.includes(root)) return true
    } else if (words.includes(root)) return true
  }
  return false
}

/* ------------------------------------------------------------------ */
/* İpucu üretimi                                                        */
/* ------------------------------------------------------------------ */

function clueFor(type: CountryClueType, fact: CountryFact, lang: 'tr' | 'en'): CountryClue | null {
  const en = lang === 'en'
  const tier: 1 | 2 | 3 =
    type === 'continent' || type === 'region' || type === 'population' || type === 'area' || type === 'neighbours' || type === 'flagColors'
      ? 1
      : type === 'currency' || type === 'language'
        ? 2
        : 3
  const year = fact.populationYear || FACTS_POPULATION_YEAR

  switch (type) {
    case 'continent': {
      const name = en ? fact.continentEn : fact.continentTr
      if (!name) return null
      return {
        type,
        tier,
        text: en ? `Continent: ${name}` : `Kıta: ${name}`,
        speech: en ? `It is in ${name}.` : `${name} kıtasında.`
      }
    }
    case 'region': {
      const name = en ? fact.regionEn : fact.regionTr
      // tek ülkeli bölge YOKTUR (üreteç boşaltır) → tür atlanır
      if (!name) return null
      return {
        type,
        tier,
        text: en ? `Region: ${name}` : `Bölge: ${name}`,
        speech: en ? `It is in the ${name} region.` : `${name} bölgesinde.`
      }
    }
    case 'population': {
      if (!(fact.population > 0)) return null
      return {
        type,
        tier,
        text: en ? `Population: ${populationEn(fact.population)} (${year})` : `Nüfus: ${populationTr(fact.population)} (${year})`,
        speech: en ? `Its population is ${populationSpeechEn(fact.population)}.` : `Nüfusu ${populationSpeechTr(fact.population)}.`
      }
    }
    case 'area': {
      if (!(fact.areaKm2 > 0)) return null
      return {
        type,
        tier,
        text: en ? `Area: ${areaEn(fact.areaKm2)}` : `Yüzölçümü: ${areaTr(fact.areaKm2)}`,
        speech: en
          ? `Its area is ${populationSpeechEn(fact.areaKm2)} square kilometres.`
          : `Yüzölçümü ${populationSpeechTr(fact.areaKm2)} kilometrekare.`
      }
    }
    case 'neighbours': {
      return {
        type,
        tier,
        text: en ? neighboursEn(fact.neighbours) : neighboursTr(fact.neighbours),
        speech:
          fact.neighbours === 0
            ? en
              ? 'It has no land borders, it is an island country.'
              : 'Hiç kara komşusu yok, bir ada ülkesi.'
            : en
              ? `It has ${spellNumberEn(fact.neighbours)} land border${fact.neighbours === 1 ? '' : 's'}.`
              : `${spellNumberTr(fact.neighbours)} kara komşusu var.`
      }
    }
    case 'flagColors': {
      const list = en ? colorListEn(fact.flagColorsEn) : colorListTr(fact.flagColorsTr)
      if (!list) return null
      return {
        type,
        tier,
        text: en ? `Dominant flag colours: ${list}` : `Bayraktaki baskın renkler: ${list}`,
        speech: en ? `The dominant colours of its flag are ${list}.` : `Bayrağındaki baskın renkler ${list}.`
      }
    }
    case 'currency': {
      const name = en ? fact.currencyEn : fact.currencyTr
      if (!name) return null
      return {
        type,
        tier,
        // ekranda ISO kodu da görünür (aynı adlı paralar ayırt edilsin)
        text: en ? `Currency: ${name} (${fact.currencyCode})` : `Para birimi: ${name} (${fact.currencyCode})`,
        // konuşmada ISO kodu OKUNMAZ (TTS harf harf hecelemesin)
        speech: en ? `Its currency is the ${name}.` : `Para birimi ${name}.`
      }
    }
    case 'language': {
      const name = en ? fact.languageEn : fact.languageTr
      if (!name) return null
      return {
        type,
        tier,
        text: en ? `Main language: ${name}` : `Başlıca dili: ${name}`,
        speech: en ? `Its main language is ${name}.` : `Başlıca dili ${name}.`
      }
    }
    case 'capital': {
      const name = en ? fact.capitalEn : fact.capitalTr
      if (!name) return null
      return {
        type,
        tier,
        text: en ? `Capital: ${name}` : `Başkenti: ${name}`,
        speech: en ? `Its capital is ${name}.` : `Başkenti ${name}.`
      }
    }
    case 'callingCode': {
      const shown = callingCodeText(fact.callingCode)
      if (!shown) return null
      return {
        type,
        tier,
        text: en ? `Calling code: ${shown}` : `Telefon kodu: ${shown}`,
        speech: en ? `Its international calling code is ${spellCallingCodeEn(fact.callingCode)}.` : `Uluslararası telefon kodu ${spellCallingCodeTr(fact.callingCode)}.`
      }
    }
    case 'tld': {
      if (!fact.tld) return null
      return {
        type,
        tier,
        text: en ? `Internet TLD: ${fact.tld}` : `İnternet uzantısı: ${fact.tld}`,
        speech: en ? `Its internet domain extension is ${spellTld(fact.tld, 'en')}.` : `İnternet uzantısı ${spellTld(fact.tld, 'tr')}.`
      }
    }
    default:
      return null
  }
}

export interface CountryClueTarget {
  code?: unknown
  country?: unknown
  countryEn?: unknown
}

/**
 * Bir ülke için sıralı ipucu listesi (genelden özele, sızıntısız).
 *
 * @param target     {code, country, countryEn}
 * @param difficulty 'easy'|'medium'|'hard'|'ultra' (TR etiketleri de olur)
 * @param lang       'tr' | 'en'
 * @param count      istenen ipucu sayısı (3..6; varsayılan 4)
 *
 * Verisi olmayan ya da ülke adını sızdıran türler ATLANIR; bu yüzden her
 * ülkenin listesi farklı uzunlukta olabilir. Liste asla boş dönmez: kıta,
 * nüfus, yüzölçümü, komşu sayısı ve bayrak renkleri her ülkede vardır.
 */
export function countryCluesFor(
  target: CountryClueTarget | undefined,
  difficulty: unknown,
  lang: 'tr' | 'en' = 'tr',
  count: number = COUNTRY_CLUE_DEFAULT
): CountryClue[] {
  const fact = factsFor(target?.code)
  if (!fact) return []
  const want = clampCountryClues(count)
  const clean = (type: CountryClueType): CountryClue | null => {
    const clue = clueFor(type, fact, lang)
    if (!clue) return null
    // SIZINTI DENETİMİ: ipucu metni/konuşması ülke adını veya kökünü
    // içeriyorsa (demonim, dil adı, başkent yakını kök) ipucu ÜRETİLMEZ.
    if (clueLeaks(clue.text, fact, target?.country, target?.countryEn)) return null
    if (clueLeaks(clue.speech, fact, target?.country, target?.countryEn)) return null
    return clue
  }
  const out: CountryClue[] = []
  /**
   * v1.6.0 (2.2): TEKRAR DENETİMİ. Aynı bilgiyi veren ikinci ipucu ALINMAZ;
   * onun yerine havuzdaki BAŞKA bir tür denenir (komşu sayısı, telefon kodu,
   * resmî dil, alan adı…). `relaxed` yalnızca 3 ipucuna ulaşılamadığında
   * (veri çok fakir) devreye girer ve tekrara izin verir.
   */
  const take = (type: CountryClueType, relaxed = false) => {
    if (out.length >= want || out.some((c) => c.type === type)) return
    const clue = clean(type)
    if (!clue) return
    if (!relaxed && isDuplicateClue(clue, out)) return
    out.push(clue)
  }
  // 1) zorluk havuzu (öncelik sırasıyla)
  for (const type of clueTypesFor(difficulty)) {
    if (out.length >= want) break
    take(type)
  }
  // 2) havuz yetmediyse (ör. çok sızıntı ya da tekrar atıldı) GENEL türlerden
  //    İSTENEN SAYIYA kadar tamamla — komşu/telefon kodu/dil/alan adı yedekleri
  for (const type of FALLBACK_CLUE_TYPES) {
    if (out.length >= want) break
    take(type)
  }
  // 3) SON ÇARE: 3 ipucuna hâlâ ulaşılamadıysa (veri çok fakir) tekrar pahasına
  //    doldur — asla 3'ün altında ipucu kalmaz
  for (const type of FALLBACK_CLUE_TYPES) {
    if (out.length >= COUNTRY_CLUE_MIN) break
    take(type, true)
  }
  // 4) EKRAN SIRASI: genelden özele (tier 1 → 2 → 3); aynı kademede havuz sırası
  return out.slice(0, want).sort((a, b) => a.tier - b.tier)
}

/** Havuz tükenirse devreye giren genel yedek türler (genelden özele). */
export const FALLBACK_CLUE_TYPES: CountryClueType[] = [
  'continent',
  'region',
  'population',
  'area',
  'neighbours',
  'flagColors',
  'currency',
  'language',
  'capital',
  'callingCode',
  'tld'
]

/* ------------------------------------------------------------------ */
/* v1.6.0 (2.2) — İPUCU TEKRARI DENETİMİ                                */
/* ------------------------------------------------------------------ */

/**
 * Bir ipucunun TAŞIDIĞI BİLGİ (etiketten arındırılmış değer).
 * "Kıta: Kuzey Amerika" ve "Bölge: Kuzey Amerika" → aynı anahtar
 * ("kuzey amerika"), dolayısıyla İKİNCİSİ atılır. Etiketli satırlarda
 * iki noktadan sonrası alınır; etiketsiz cümlelerde (komşu sayısı) satırın
 * kendisi anahtardır. Parantez içi notlar (yıl, ISO kodu) korunur:
 * "Real (BRL)" ile "Real" aynı şeydir ama "Nüfus … (2025)" farklı bir nottur.
 */
export function clueValueKey(text: unknown): string {
  const raw = String(text ?? '').trim()
  if (!raw) return ''
  const body = raw.includes(':') ? raw.slice(raw.indexOf(':') + 1) : raw
  return foldTr(body)
    .replace(/[.,;:!?()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Aynı bilgiyi veren ipucu türü çiftleri (yedek denetim): değer anahtarları
 * birebir tutmasa da bu çiftler AYNI şeyi söylüyorsa ikincisi atılır.
 * Örn. kıta adı ile bölge adı aynıysa ("Güney Amerika") bölge ipucu gereksiz.
 */
export const CLUE_DUPLICATE_TYPE_PAIRS: ReadonlyArray<readonly [CountryClueType, CountryClueType]> = [
  ['continent', 'region'],
  ['currency', 'language'],
  ['callingCode', 'tld']
]

/**
 * Bu ipucu, listede zaten olan bir ipucuyla AYNI bilgiyi mi veriyor?
 * Kural: değer anahtarı birebir aynıysa VEYA boşsa (bilgi taşımayan satır)
 * tekrar sayılır. "Kıta: Avrupa" + "Bölge: Kuzey Avrupa" tekrar DEĞİLDİR
 * (bölge ek bilgi verir); "Kıta: Güney Amerika" + "Bölge: Güney Amerika"
 * tekrardır.
 */
export function isDuplicateClue(clue: CountryClue | null | undefined, chosen: CountryClue[]): boolean {
  if (!clue) return true
  const key = clueValueKey(clue.text)
  if (!key) return true
  return (chosen ?? []).some((c) => clueValueKey(c?.text) === key)
}

/**
 * Seslendirme metni: tüm ipuçları tek klipte sırayla okunur
 * (`fl{n}-question`). Sayılar YAZIYLA, ISO kodları okunmaz.
 */
export function countryClueSpeechText(clues: CountryClue[], lang: 'tr' | 'en' = 'tr'): string {
  const list = (clues ?? []).filter((c) => c && c.speech)
  if (!list.length) return ''
  const lead = lang === 'en' ? 'Here come the clues.' : 'İpuçları geliyor.'
  return `${lead} ${list.map((c) => c.speech).join(' ')}`.trim()
}

/** Ekranda gösterilecek ipucu satırları (damgalama sırasıyla) */
export function countryClueLines(clues: CountryClue[]): string[] {
  return (clues ?? []).map((c) => c.text).filter(Boolean)
}

/**
 * İpucu DAMGA kareleri: pencere içinde EŞİT aralıklı, son ipucu pencere
 * bitiminden `tailSeconds` önce damgalanır (cevap anına yapışmaz).
 * Önizleme Player'ı ile FFmpeg render aynı fonksiyonu kullanır → kareler
 * birebir aynıdır.
 *
 * @param start  pencere başlangıcı (mutlak kare) — item.start
 * @param end    pencere bitişi (mutlak kare) — countdownEndOf(item)
 * @param count  damgalanacak ipucu sayısı
 * @param fps    kare hızı
 * @param tailSeconds sonda boş bırakılacak süre (varsayılan 0.9 sn)
 */
export function countryClueStampFrames(
  start: number,
  end: number,
  count: number,
  fps: number,
  tailSeconds = COUNTRY_CLUE_TAIL_SECONDS
): number[] {
  const n = Math.max(0, Math.round(count))
  const rate = Math.max(1, fps)
  if (n === 0) return []
  const from = Math.round(start)
  const tail = Math.round(tailSeconds * rate)
  const to = Math.max(from + 1, Math.round(end) - tail)
  if (n === 1) return [from]
  const step = (to - from) / (n - 1)
  const out: number[] = []
  for (let i = 0; i < n; i++) out.push(Math.round(from + step * i))
  return out
}

/* ------------------------------------------------------------------ */
/* v1.6.0 (2.2) — ÜLKE SORUSU TEMPOSU (TEK KAYNAK)                     */
/* ------------------------------------------------------------------ */

/**
 * İki ipucu damgası arasındaki HEDEF süre (sn). Kullanıcı geri bildirimi:
 * eskiden ipuçları ~3 sn arayla geliyor, soru ~14 sn sürüyordu. Yeni bant
 * 2–2,5 sn: `fast` alt sınıra, `slow` üst sınıra, `balanced` ortaya oturur.
 */
export const COUNTRY_CLUE_GAP_MIN_SECONDS = 2
export const COUNTRY_CLUE_GAP_MAX_SECONDS = 2.5
export const COUNTRY_CLUE_GAP_SECONDS = 2.25

/**
 * Son ipucundan cevap anına bırakılan pay (sn) — damga cevaba yapışmaz.
 * TEK KAYNAK: `countryClueStampWindow` / `countryClueStamps` varsayılanı da
 * bu sabittir, dolayısıyla süre modeli ile damga kareleri asla ayrışmaz.
 */
export const COUNTRY_CLUE_TAIL_SECONDS = 0.9

/**
 * BİR ÜLKE SORUSUNUN TAVANI (sn): ipuçları + geri sayım + cevap.
 * Bu sınır aşıldığında ÖNCE geri sayım kısalır (alt sınırına kadar), sonra
 * soru fazı; SESLİ modda klip ASLA kesilmez.
 */
export const COUNTRY_QUESTION_MAX_SECONDS = 14

/** Geri sayımın kısaltılabileceği alt sınır (sn). */
export const COUNTRY_COUNTDOWN_MIN_SECONDS = 2

/** Giriş kartı + kavram cümlesi TOPLAM tavanı (sn). */
export const COUNTRY_INTRO_MAX_SECONDS = 3

/** İlk ipucu, giriş kartı kapandıktan en geç bu kadar sonra damgalanır (sn). */
export const COUNTRY_FIRST_CLUE_MAX_DELAY_SECONDS = 1

/** Kavram cümlesi seslendiriliyorsa kartın altında bırakılan nefes payı (sn). */
export const COUNTRY_INTRO_CONCEPT_HOLD_SECONDS = 0.3

/** Tempo → hedef ipucu aralığı (sn). Tanımsız/bozuk tempo 'balanced' sayılır. */
export function countryClueGapSeconds(tempo?: unknown): number {
  const t = String(tempo ?? '').trim().toLocaleLowerCase('tr-TR')
  if (t === 'fast' || t === 'hızlı' || t === 'hizli') return COUNTRY_CLUE_GAP_MIN_SECONDS
  if (t === 'slow' || t === 'yavaş' || t === 'yavas') return COUNTRY_CLUE_GAP_MAX_SECONDS
  return COUNTRY_CLUE_GAP_SECONDS
}

/**
 * İpucu damgalarının SIĞDIĞI pencere süresi (sn) — zaman çizelgesi soru
 * fazını buna göre kurar, böylece ipuçları asla üst üste binmez.
 *
 * v1.6.0 (2.2): ilk ipucu pencerenin BAŞINDA (giriş kartı kapanır kapanmaz),
 * sonrakiler hedef aralıkla (2–2,5 sn) gelir; son ipucundan cevap anına
 * `COUNTRY_CLUE_TAIL_SECONDS` pay bırakılır.
 */
export function countryClueWindowSeconds(count: number, tempo?: unknown): number {
  const n = clampCountryClues(count)
  return (n - 1) * countryClueGapSeconds(tempo) + COUNTRY_CLUE_TAIL_SECONDS
}

/**
 * v1.6.0 (2.2): Ülkeyi Bil / Harita Tanı GİRİŞ kartı süresi (kare).
 *
 * Giriş kartı + kavram cümlesi TOPLAM en fazla `COUNTRY_INTRO_MAX_SECONDS`
 * (3 sn) olur; böylece ilk ipucu kart kapanır kapanmaz (~0 sn, tavan 1 sn)
 * gelir ve boş "?" beklemesi olmaz. Kavram cümlesi SESLENDİRİLİYORSA klip
 * asla kesilmez: tavan, klip süresi + nefes payının altına düşmez.
 *
 * @param introFrames   ortak motorun hesapladığı giriş süresi (base + kavram payı)
 * @param conceptSeconds kavram klibinin süresi (0 = seslendirme yok)
 */
export function countryIntroFrames(introFrames: number, conceptSeconds: number, fps: number): number {
  const rate = Math.max(1, Math.round(fps || 30))
  const given = Math.max(0, Math.round(introFrames || 0))
  const cap = Math.round(COUNTRY_INTRO_MAX_SECONDS * rate)
  const speech = asNumber(conceptSeconds, 0)
  const floor = speech > 0 ? Math.round((speech + COUNTRY_INTRO_CONCEPT_HOLD_SECONDS) * rate) : 0
  return Math.min(given, Math.max(cap, floor))
}

/** Ülke sorusu faz girdisi (kare cinsinden). */
export interface CountryPhaseInput {
  /** ipucu sayısı (3..6) */
  count: number
  fps: number
  /** kullanıcının geri sayım ayarı (kare) */
  countdown: number
  /** cevap fazı (kare) */
  reveal: number
  /** soru klibinin süresi (kare); 0 = ipuçları seslendirilmiyor */
  promptAudio: number
  /** soru fazının alt sınırı (kare) — FLAG_MIN_PROMPT_FRAMES */
  minPrompt: number
  tempo?: unknown
}

/** Ülke sorusu faz çıktısı (kare). */
export interface CountryPhaseResult {
  prompt: number
  countdown: number
  /** ipucu damgalarının yayıldığı pencere (soru + geri sayım, kuyruk payı düşülmüş) */
  clueSpan: number
  /** 14 sn tavanı ya da aralık bandı için geri sayım kısaltıldı mı? */
  trimmed: boolean
}

/**
 * v1.6.0 (2.2): ÜLKE SORUSU SÜRE MODELİ (önizleme ≡ MP4 ≡ FFmpeg miksi).
 *
 * Kurallar:
 *  1) İlk ipucu soru fazının BAŞINDA damgalanır (giriş kartından 0 sn sonra).
 *  2) İpuçları arası HEDEF 2–2,5 sn (`countryClueGapSeconds`).
 *  3) Soru + geri sayım + cevap TOPLAMI 14 sn'yi geçmez: aşım önce geri
 *     sayımdan (2 sn altına inmeden), sonra soru fazından düşülür.
 *  4) Sesli modda soru klibi ASLA kesilmez; klip uzunsa aralık bandı
 *     gevşeyebilir ama 14 sn tavanı geri sayım kısaltılarak korunur.
 */
export function countryQuestionPhases(input: CountryPhaseInput): CountryPhaseResult {
  const fps = Math.max(1, Math.round(input?.fps || 30))
  const n = clampCountryClues(input?.count)
  const minPrompt = Math.max(1, Math.round(asNumber(input?.minPrompt, 0)))
  const reveal = Math.max(0, Math.round(asNumber(input?.reveal, 0)))
  const wanted = Math.max(0, Math.round(asNumber(input?.countdown, 0)))
  const audio = Math.max(0, Math.round(asNumber(input?.promptAudio, 0)))
  const cdFloor = Math.min(wanted, Math.round(COUNTRY_COUNTDOWN_MIN_SECONDS * fps))
  const tail = Math.round(COUNTRY_CLUE_TAIL_SECONDS * fps)
  let trimmed = false

  let prompt: number
  let countdown: number
  if (audio > 0) {
    /**
     * SESLİ: soru fazı klipten gelir (+0,4 sn nefes payı) ve klip ASLA kesilmez.
     * v1.6.0 (2.2): klip KISA olsa bile damgalar 2 sn'den sık gelmez — soru
     * fazı alt bant kadar uzatılır (ipuçları okunduktan sonra ekranda kalır).
     */
    const minSpan = Math.round((n - 1) * COUNTRY_CLUE_GAP_MIN_SECONDS * fps) + tail
    prompt = Math.max(minPrompt, audio + Math.round(0.4 * fps), minSpan)
    // aralık tavanı: pencere (n-1)×2,5 sn + kuyruktan uzun olmasın
    const maxSpan = Math.round((n - 1) * COUNTRY_CLUE_GAP_MAX_SECONDS * fps) + tail
    countdown = Math.min(wanted, Math.max(cdFloor, maxSpan - prompt))
    if (countdown !== wanted) trimmed = true
  } else {
    // SESSİZ: pencere HEDEF aralıktan kurulur, geri sayım ayarı korunur
    const span = Math.round((n - 1) * countryClueGapSeconds(input?.tempo) * fps) + tail
    countdown = Math.min(wanted, Math.max(cdFloor, span - minPrompt))
    if (countdown !== wanted) trimmed = true
    prompt = Math.max(minPrompt, span - countdown)
  }

  // 14 sn tavanı: önce geri sayım, sonra (yalnızca sessiz modda) soru fazı
  const maxItem = Math.round(COUNTRY_QUESTION_MAX_SECONDS * fps)
  let over = prompt + countdown + reveal - maxItem
  if (over > 0) {
    const cut = Math.min(over, Math.max(0, countdown - cdFloor))
    countdown -= cut
    over -= cut
    if (cut > 0) trimmed = true
  }
  if (over > 0 && audio === 0) {
    const cut = Math.min(over, Math.max(0, prompt - minPrompt))
    prompt -= cut
    over -= cut
    if (cut > 0) trimmed = true
  }
  const clueSpan = Math.max(1, prompt + countdown - tail)
  return { prompt, countdown, clueSpan, trimmed }
}

/**
 * Gerçekleşen ipucu aralığı (sn) — pencereye eşit dağıtılan damgaların adımı.
 * Kapı doğrulaması ve hata ayıklama için; önizleme/render `countryClueStamps`
 * kullanır (aynı pencere, aynı kareler).
 */
export function countryClueGapActualSeconds(count: number, clueSpanFrames: number, fps: number): number {
  const n = clampCountryClues(count)
  const rate = Math.max(1, Math.round(fps || 30))
  if (n < 2) return 0
  return Math.max(0, Math.round(asNumber(clueSpanFrames, 0))) / rate / (n - 1)
}

/**
 * Damga penceresi (mutlak kareler):
 *  • ipuçları SESLENDİRİLİYORSA → yalnızca SORU fazı (anlatımla senkron)
 *  • seslendirme KAPALIYSA      → soru + geri sayım (tüm düşünme süresi)
 * Son ipucu pencere bitiminden `tailSeconds` önce damgalanır: cevap anına
 * yapışmaz. Önizleme Player'ı ile FFmpeg render aynı pencereyi hesaplar.
 */
export function countryClueStampWindow(
  item: { start: number; countdownStart: number } | undefined,
  countdownEnd: number,
  voiced: boolean,
  fps: number,
  tailSeconds = COUNTRY_CLUE_TAIL_SECONDS
): { start: number; end: number } {
  if (!item) return { start: 0, end: 1 }
  const rate = Math.max(1, fps)
  const start = Math.round(item.start)
  const rawEnd = voiced ? Math.round(item.countdownStart) : Math.round(countdownEnd)
  const end = Math.max(start + Math.round(rate), rawEnd)
  void tailSeconds
  return { start, end }
}

/** Pencere + kuyruk payından damga karelerini üretir (kısayol). */
export function countryClueStamps(
  item: { start: number; countdownStart: number } | undefined,
  countdownEnd: number,
  count: number,
  fps: number,
  voiced: boolean,
  tailSeconds = COUNTRY_CLUE_TAIL_SECONDS
): number[] {
  const win = countryClueStampWindow(item, countdownEnd, voiced, fps, tailSeconds)
  const rate = Math.max(1, fps)
  const end = Math.max(win.start + 1, win.end - Math.round(tailSeconds * rate))
  return countryClueStampFrames(win.start, end, count, fps, 0)
}

/** Advisory shown for deliberately extended clue/countdown settings. */
export function countryTimingWarning(clueCount: unknown, countdownSeconds: unknown): boolean {
  return clampCountryClues(clueCount) >= 6 && Math.max(0, Number(countdownSeconds) || 0) >= 5
}
