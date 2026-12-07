/**
 * v1.6.0 — SIRADAKİ SAYI: YEREL ÜRETİCİ + TEK-ANLAMLILIK KANITI.
 *
 * TAMAMEN YERELDİR: yapay zekâ çağrısı YOK, internet YOK, ücret YOK (₺0).
 *
 * İLKE — CEVAP KODDA HESAPLANIR VE TEK ANLAMLIDIR:
 *   1) Bir dizi, KATALOG'daki bir kural ailesinden parametrelerle ÜRETİLİR.
 *   2) Ardından `nextValueCandidates()` ile KATALOG'DAKİ TÜM aileler denenir:
 *      verilen diziyi açıklayan her ailenin öngördüğü devam değeri toplanır.
 *   3) Öngörüler birden fazla FARKLI değere çıkıyorsa dizi BELİRSİZDİR ve
 *      REDDEDİLİR (asla ekrana/önizlemeye/MP4'e ulaşmaz).
 *   4) Tüm aileler aynı değeri öngörüyorsa cevap KESİNDİR.
 *
 * Böylece "2, 4, 6, 8 → ?" hem +2 artan hem ×2 geometric aileyle 10/16 gibi
 * FARKLI sonuçlar verdiğinde öğe düşer; yalnızca tek devamı olan diziler kalır.
 *
 * Tüm fonksiyonlar deterministiktir (tohum → aynı çıktı) ve saf: girdi
 * dizileri değiştirilmez. React #185/#300 kuralı: burada hook YOKTUR.
 */
import type { Difficulty, SequenceItem } from './types'
import { numberToEnglish, numberToTurkish } from './numberWords'

/** Dizide ekranda gösterilecek EN FAZLA sayı ("?" hariç). */
export const SEQUENCE_MAX_NUMBERS = 6
/** Dizide gösterilecek EN AZ sayı (kuralın tanınabilmesi için). */
export const SEQUENCE_MIN_NUMBERS = 4
/** Kabul edilen en büyük mutlak değer (akla yatkın tam sayılar). */
export const SEQUENCE_VALUE_LIMIT = 9999

/** Bir kural ailesi: diziyi açıklıyorsa devamını döner, açıklamıyorsa null. */
export interface SequenceFamily {
  /** Kısa kimlik (rapor/test için) */
  id: string
  /** Ekranda/editörde gösterilmeyen teknik ad */
  nameTr: string
  /** İnsan-okur kural açıklaması (editörde görünür) */
  ruleTr: (numbers: number[]) => string
  ruleEn: (numbers: number[]) => string
  /** Dizi bu aileye uyuyor mu? Uyuyorsa bir sonraki terim, yoksa null. */
  next: (numbers: number[]) => number | null
  /** Zorluk kademeleri: bu aile hangi seviyelerde ÜRETİMDE kullanılır */
  tiers: Difficulty[]
  /** Üretim: tohumla yeni bir dizi kurar (null = bu tohumda üretilemedi) */
  make: (rand: () => number, length: number) => number[] | null
}

/* ------------------------------------------------------------------ */
/* Yardımcılar                                                         */
/* ------------------------------------------------------------------ */

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && Number.isInteger(n)

/** Basit, deterministik tohumlu rastgele üretici (0 ≤ x < 1). */
export function seededRandom(seed: number): () => number {
  let s = (Math.round(seed) || 1) >>> 0
  if (s === 0) s = 0x9e3779b9
  return () => {
    // xorshift32 — kısa, hızlı, tekrarlanabilir
    s ^= s << 13
    s >>>= 0
    s ^= s >>> 17
    s ^= s << 5
    s >>>= 0
    return s / 0x100000000
  }
}

const pickInt = (rand: () => number, lo: number, hi: number): number => lo + Math.floor(rand() * (hi - lo + 1))

const diffs = (xs: number[]): number[] => xs.slice(1).map((x, i) => x - xs[i])

const inLimit = (xs: number[]): boolean => xs.every((x) => isInt(x) && Math.abs(x) <= SEQUENCE_VALUE_LIMIT)

/** Sabit fark varsa farkı, yoksa null. */
function constantDiff(xs: number[]): number | null {
  if (xs.length < 2) return null
  const d = diffs(xs)
  return d.every((x) => x === d[0]) ? d[0] : null
}

/** Sabit oran (tam sayı) varsa oranı, yoksa null. */
function constantRatio(xs: number[]): number | null {
  if (xs.length < 2) return null
  if (xs.some((x) => x === 0)) return null
  const r = xs[1] / xs[0]
  if (!Number.isInteger(r) || Math.abs(r) < 2) return null
  for (let i = 1; i < xs.length; i++) {
    if (xs[i] / xs[i - 1] !== r) return null
    if (!Number.isInteger(xs[i])) return null
  }
  return r
}

/* ------------------------------------------------------------------ */
/* KURAL AİLELERİ KATALOĞU                                             */
/* ------------------------------------------------------------------ */

const ALL_TIERS: Difficulty[] = ['easy', 'medium', 'hard', 'ultra']

export const SEQUENCE_FAMILIES: SequenceFamily[] = [
  {
    id: 'arith',
    nameTr: 'sabit artış',
    ruleTr: (xs) => `Her adımda ${constantDiff(xs) ?? 0} ekleniyor`,
    ruleEn: (xs) => `Adds ${constantDiff(xs) ?? 0} each step`,
    next: (xs) => {
      const d = constantDiff(xs)
      if (d === null || d === 0) return null
      const v = xs[xs.length - 1] + d
      return isInt(v) ? v : null
    },
    tiers: ['easy', 'medium'],
    make: (rand, length) => {
      const d = pickInt(rand, 2, 9) * (rand() < 0.25 ? -1 : 1)
      const start = pickInt(rand, 1, 20)
      const xs = Array.from({ length }, (_, i) => start + d * i)
      return inLimit(xs) && xs.every((x) => x > 0) ? xs : null
    }
  },
  {
    id: 'arith-big',
    nameTr: 'büyük sabit artış',
    ruleTr: (xs) => `Her adımda ${constantDiff(xs) ?? 0} ekleniyor`,
    ruleEn: (xs) => `Adds ${constantDiff(xs) ?? 0} each step`,
    next: (xs) => {
      const d = constantDiff(xs)
      if (d === null || d === 0 || Math.abs(d) < 10) return null
      const v = xs[xs.length - 1] + d
      return isInt(v) ? v : null
    },
    tiers: ['medium', 'hard'],
    make: (rand, length) => {
      const d = pickInt(rand, 11, 45)
      const start = pickInt(rand, 2, 40)
      const xs = Array.from({ length }, (_, i) => start + d * i)
      return inLimit(xs) ? xs : null
    }
  },
  {
    id: 'geo',
    nameTr: 'katlı artış',
    ruleTr: (xs) => `Her terim ${constantRatio(xs) ?? 2} ile çarpılıyor`,
    ruleEn: (xs) => `Each term is multiplied by ${constantRatio(xs) ?? 2}`,
    next: (xs) => {
      const r = constantRatio(xs)
      if (r === null) return null
      const v = xs[xs.length - 1] * r
      return isInt(v) && Math.abs(v) <= SEQUENCE_VALUE_LIMIT ? v : null
    },
    tiers: ['medium', 'hard', 'ultra'],
    make: (rand, length) => {
      const r = pickInt(rand, 2, 3)
      const start = pickInt(rand, 1, 4)
      const n = Math.min(length, r === 3 ? 4 : 5)
      const xs = Array.from({ length: n }, (_, i) => start * Math.pow(r, i))
      return inLimit(xs) && xs.length >= SEQUENCE_MIN_NUMBERS ? xs : null
    }
  },
  {
    id: 'square',
    nameTr: 'kareler',
    ruleTr: () => 'Ardışık sayıların kareleri',
    ruleEn: () => 'Squares of consecutive numbers',
    next: (xs) => {
      if (xs.length < 2) return null
      const root = Math.round(Math.sqrt(xs[0]))
      if (root * root !== xs[0] || root < 1) return null
      for (let i = 0; i < xs.length; i++) {
        if ((root + i) * (root + i) !== xs[i]) return null
      }
      const v = (root + xs.length) * (root + xs.length)
      return v <= SEQUENCE_VALUE_LIMIT ? v : null
    },
    tiers: ['hard', 'ultra'],
    make: (rand, length) => {
      const start = pickInt(rand, 2, 9)
      const n = Math.min(length, 5)
      const xs = Array.from({ length: n }, (_, i) => (start + i) * (start + i))
      return inLimit(xs) && xs.length >= SEQUENCE_MIN_NUMBERS ? xs : null
    }
  },
  {
    id: 'tri',
    nameTr: 'üçgensel sayılar',
    ruleTr: () => 'Üçgensel sayılar (1+2+3+…)',
    ruleEn: () => 'Triangular numbers (1+2+3+…)',
    next: (xs) => {
      if (xs.length < 2) return null
      // n. üçgensel sayı = n(n+1)/2
      const idxOf = (v: number): number | null => {
        const n = Math.round((Math.sqrt(8 * v + 1) - 1) / 2)
        return n >= 1 && (n * (n + 1)) / 2 === v ? n : null
      }
      const first = idxOf(xs[0])
      if (first === null) return null
      for (let i = 0; i < xs.length; i++) {
        if (idxOf(xs[i]) !== first + i) return null
      }
      const k = first + xs.length
      const v = (k * (k + 1)) / 2
      return Number.isInteger(v) && v <= SEQUENCE_VALUE_LIMIT ? v : null
    },
    tiers: ['hard', 'ultra'],
    make: (rand, length) => {
      const start = pickInt(rand, 2, 7)
      const n = Math.min(length, 5)
      const xs = Array.from({ length: n }, (_, i) => {
        const k = start + i
        return (k * (k + 1)) / 2
      })
      return inLimit(xs) && xs.every(Number.isInteger) && xs.length >= SEQUENCE_MIN_NUMBERS ? xs : null
    }
  },
  {
    id: 'fib',
    nameTr: 'toplam dizisi',
    ruleTr: () => 'Her terim önceki iki terimin toplamı',
    ruleEn: () => 'Each term is the sum of the previous two',
    next: (xs) => {
      if (xs.length < 3) return null
      for (let i = 2; i < xs.length; i++) {
        if (xs[i] !== xs[i - 1] + xs[i - 2]) return null
      }
      const v = xs[xs.length - 1] + xs[xs.length - 2]
      return isInt(v) && Math.abs(v) <= SEQUENCE_VALUE_LIMIT ? v : null
    },
    tiers: ['hard', 'ultra'],
    make: (rand, length) => {
      const a = pickInt(rand, 1, 6)
      const b = pickInt(rand, a + 1, a + 8)
      const xs: number[] = [a, b]
      while (xs.length < Math.min(length, 6)) {
        const v = xs[xs.length - 1] + xs[xs.length - 2]
        if (v > SEQUENCE_VALUE_LIMIT) break
        xs.push(v)
      }
      return xs.length >= SEQUENCE_MIN_NUMBERS ? xs : null
    }
  },
  {
    id: 'quad',
    nameTr: 'artan farklar',
    ruleTr: () => 'Farklar her adımda sabit miktarda büyüyor',
    ruleEn: () => 'The gaps grow by a constant amount',
    next: (xs) => {
      if (xs.length < 4) return null
      const d1 = diffs(xs)
      const d2 = diffs(d1)
      if (d2.length === 0 || !d2.every((x) => x === d2[0]) || d2[0] === 0) return null
      const v = xs[xs.length - 1] + d1[d1.length - 1] + d2[0]
      return isInt(v) && Math.abs(v) <= SEQUENCE_VALUE_LIMIT ? v : null
    },
    tiers: ['hard', 'ultra'],
    make: (rand, length) => {
      const step = pickInt(rand, 1, 4)
      let gap = pickInt(rand, 2, 6)
      const xs: number[] = [pickInt(rand, 1, 12)]
      for (let i = 1; i < Math.min(length, 5); i++) {
        xs.push(xs[xs.length - 1] + gap)
        gap += step
      }
      return inLimit(xs) && xs.length >= 4 ? xs : null
    }
  },
  {
    id: 'double-add',
    nameTr: 'iki katı artı sabit',
    ruleTr: () => 'Her terim: öncekinin iki katı + sabit',
    ruleEn: () => 'Each term: double the previous plus a constant',
    next: (xs) => {
      if (xs.length < 3) return null
      const k = xs[1] - 2 * xs[0]
      if (k === 0) return null // k=0 → geometric ailesiyle çakışır (belirsiz)
      for (let i = 1; i < xs.length; i++) {
        if (xs[i] !== 2 * xs[i - 1] + k) return null
      }
      const v = 2 * xs[xs.length - 1] + k
      return isInt(v) && Math.abs(v) <= SEQUENCE_VALUE_LIMIT ? v : null
    },
    tiers: ['ultra'],
    make: (rand, length) => {
      const k = pickInt(rand, 1, 5) * (rand() < 0.4 ? -1 : 1)
      if (k === 0) return null
      const xs: number[] = [pickInt(rand, 2, 8)]
      for (let i = 1; i < Math.min(length, 5); i++) {
        const v = 2 * xs[xs.length - 1] + k
        if (Math.abs(v) > SEQUENCE_VALUE_LIMIT || v <= 0) break
        xs.push(v)
      }
      return xs.length >= SEQUENCE_MIN_NUMBERS ? xs : null
    }
  },
  {
    id: 'alt',
    nameTr: 'dönüşümlü işlem',
    ruleTr: () => 'Bir adımda toplanıyor, sonraki adımda çıkarılıyor',
    ruleEn: () => 'Alternately adds and subtracts',
    next: (xs) => {
      if (xs.length < 4 || xs.length % 2 !== 0) return null
      const d = diffs(xs)
      const up = d[0]
      const down = d[1]
      if (up <= 0 || down >= 0 || up === -down) return null
      for (let i = 0; i < d.length; i++) {
        if (d[i] !== (i % 2 === 0 ? up : down)) return null
      }
      const v = xs[xs.length - 1] + (d.length % 2 === 0 ? up : down)
      return isInt(v) && Math.abs(v) <= SEQUENCE_VALUE_LIMIT ? v : null
    },
    tiers: ['ultra'],
    make: (rand, length) => {
      const up = pickInt(rand, 5, 14)
      const down = -pickInt(rand, 1, 4)
      const xs: number[] = [pickInt(rand, 10, 40)]
      const n = length % 2 === 0 ? length : length - 1
      for (let i = 1; i < Math.min(n, 6); i++) {
        const v = xs[xs.length - 1] + (i % 2 === 1 ? up : down)
        if (v <= 0) return null
        xs.push(v)
      }
      return xs.length >= 4 && xs.length % 2 === 0 && inLimit(xs) ? xs : null
    }
  },
  {
    id: 'interleave',
    nameTr: 'iç içe iki dizi',
    ruleTr: () => 'Tek ve çift konumlar ayrı birer dizi oluşturuyor',
    ruleEn: () => 'Odd and even positions form two separate sequences',
    next: (xs) => {
      if (xs.length < 4 || xs.length % 2 !== 0) return null
      const a = xs.filter((_, i) => i % 2 === 0)
      const b = xs.filter((_, i) => i % 2 === 1)
      const da = constantDiff(a)
      const db = constantDiff(b)
      if (da === null || db === null || da === 0 || db === 0) return null
      // sıradaki terim ÇİFT konumda mı? (dizi uzunluğu çiftse sıradaki indeks çift)
      const v = xs.length % 2 === 0 ? a[a.length - 1] + da : b[b.length - 1] + db
      return isInt(v) && Math.abs(v) <= SEQUENCE_VALUE_LIMIT ? v : null
    },
    tiers: ['ultra'],
    make: (rand, length) => {
      const da = pickInt(rand, 2, 7)
      const db = pickInt(rand, 2, 7)
      if (da === db) return null
      const sa = pickInt(rand, 1, 15)
      const sb = pickInt(rand, 16, 40)
      const n = length % 2 === 0 ? Math.min(length, 6) : Math.min(length - 1, 6)
      const xs: number[] = []
      for (let i = 0; i < n; i++) xs.push(i % 2 === 0 ? sa + da * (i / 2) : sb + db * Math.floor(i / 2))
      return xs.length >= 4 && inLimit(xs) ? xs : null
    }
  }
]

/* ------------------------------------------------------------------ */
/* TEK-ANLAMLILIK KANITI                                               */
/* ------------------------------------------------------------------ */

/**
 * Diziyi açıklayan TÜM kural ailelerinin öngördüğü devam değerleri.
 * Boş dizi = hiçbir aile açıklayamadı (geçersiz dizi).
 */
export function nextValueCandidates(numbers: number[]): number[] {
  const xs = (Array.isArray(numbers) ? numbers : []).map((n) => Number(n)).filter((n) => Number.isFinite(n))
  if (xs.length < SEQUENCE_MIN_NUMBERS) return []
  const out = new Set<number>()
  for (const f of SEQUENCE_FAMILIES) {
    const v = f.next(xs)
    if (v !== null && Number.isFinite(v)) out.add(v)
  }
  return [...out]
}

export interface SequenceVerdict {
  /** Dizi geçerli ve cevabı TEK anlamlı mı? */
  ok: boolean
  /** Tek doğru devam (ok=false ise null) */
  answer: number | null
  /** Diziyi açıklayan aile kimlikleri */
  families: string[]
  /** Reddedilme gerekçesi (ok=true ise '') */
  reason: string
}

/**
 * Bir diziyi DOĞRULAR: en az bir aile açıklamalı ve tüm açıklayan aileler
 * AYNI devamı öngörmeli. Aksi hâlde dizi belirsizdir → reddedilir.
 */
export function verifySequence(numbers: number[], answer?: number | null): SequenceVerdict {
  const xs = (Array.isArray(numbers) ? numbers : []).map((n) => Number(n)).filter((n) => Number.isFinite(n))
  if (xs.length < SEQUENCE_MIN_NUMBERS) {
    return { ok: false, answer: null, families: [], reason: `En az ${SEQUENCE_MIN_NUMBERS} sayı gerekir` }
  }
  if (xs.length > SEQUENCE_MAX_NUMBERS) {
    return { ok: false, answer: null, families: [], reason: `En çok ${SEQUENCE_MAX_NUMBERS} sayı gösterilir` }
  }
  if (!xs.every((x) => Number.isInteger(x))) {
    return { ok: false, answer: null, families: [], reason: 'Yalnızca tam sayılar kabul edilir' }
  }
  if (!inLimit(xs)) {
    return { ok: false, answer: null, families: [], reason: 'Sayılar çok büyük (akla yatkın aralık dışı)' }
  }
  const matching = SEQUENCE_FAMILIES.filter((f) => f.next(xs) !== null)
  if (matching.length === 0) {
    return { ok: false, answer: null, families: [], reason: 'Diziyi açıklayan bir kural bulunamadı' }
  }
  const candidates = nextValueCandidates(xs)
  if (candidates.length !== 1) {
    return {
      ok: false,
      answer: null,
      families: matching.map((f) => f.id),
      reason: `Belirsiz dizi: ${candidates.length} farklı devam öngörülüyor (${candidates.join(', ')})`
    }
  }
  const next = candidates[0]
  if (!Number.isInteger(next) || Math.abs(next) > SEQUENCE_VALUE_LIMIT) {
    return { ok: false, answer: null, families: matching.map((f) => f.id), reason: 'Devam değeri akla yatkın bir tam sayı değil' }
  }
  if (xs.includes(next)) {
    return { ok: false, answer: null, families: matching.map((f) => f.id), reason: 'Devam değeri dizide zaten geçiyor' }
  }
  if (answer !== undefined && answer !== null && Number(answer) !== next) {
    return {
      ok: false,
      answer: next,
      families: matching.map((f) => f.id),
      reason: `Dosyadaki cevap (${Number(answer)}) kuralla çelişiyor; doğru devam ${next}`
    }
  }
  return { ok: true, answer: next, families: matching.map((f) => f.id), reason: '' }
}

/** Dizinin seslendirme metni: sayılar tek tek okunur (sonda "?" yoktur). */
export function sequenceSpoken(numbers: number[], language = 'tr'): string {
  const xs = (Array.isArray(numbers) ? numbers : []).filter((n) => Number.isFinite(Number(n)))
  const say = (n: number) => (language === 'en' ? numberToEnglish(n) : numberToTurkish(n))
  return xs.map((n) => say(Number(n))).join(', ')
}

/** Zorluk → dizi uzunluğu (Kolay daha kısa, Ultra daha uzun/karmaşık). */
export function sequenceLengthFor(difficulty: Difficulty | string): number {
  switch (difficulty) {
    case 'easy':
      return 4
    case 'hard':
      return 5
    case 'ultra':
      return 6
    default:
      return 5
  }
}

/**
 * Yerel üretim: `count` adet TEK ANLAMLI dizi üretir.
 * Aynı video içinde dizi TEKRAR ETMEZ (imza kümesiyle dedup) ve `avoid`
 * listesindeki diziler atlanır (Kullanıldı geçmişi + Pin akışı).
 */
export function generateSequenceItems(
  count: number,
  difficulty: Difficulty | string,
  avoid: Iterable<string> = [],
  seed = 1
): SequenceItem[] {
  const want = Math.max(0, Math.min(12, Math.round(count) || 0))
  if (want === 0) return []
  const tier = (['easy', 'medium', 'hard', 'ultra'] as Difficulty[]).includes(difficulty as Difficulty)
    ? (difficulty as Difficulty)
    : 'medium'
  const length = sequenceLengthFor(tier)
  const pool = SEQUENCE_FAMILIES.filter((f) => f.tiers.includes(tier))
  const families = pool.length > 0 ? pool : SEQUENCE_FAMILIES
  const blocked = new Set([...avoid].map((k) => String(k).replace(/\s+/g, '')))
  const seen = new Set<string>()
  const out: SequenceItem[] = []
  const rand = seededRandom(seed)
  // aile rotasyonu: aynı kural üst üste gelmesin
  let cursor = Math.floor(rand() * families.length)
  for (let guard = 0; guard < want * 60 && out.length < want; guard++) {
    const family = families[cursor % families.length]
    cursor += 1 + Math.floor(rand() * 2)
    const numbers = family.make(rand, length)
    if (!numbers) continue
    const verdict = verifySequence(numbers)
    if (!verdict.ok || verdict.answer === null) continue
    const signature = numbers.join(',')
    if (seen.has(signature) || blocked.has(signature)) continue
    seen.add(signature)
    out.push({
      id: `sq${out.length + 1}`,
      numbers,
      answer: verdict.answer,
      rule: family.ruleTr(numbers),
      spoken: sequenceSpoken(numbers)
    })
  }
  return out
}

/**
 * Dosya/editör satırından öğe kurar. Cevap sütunu varsa KURALLA
 * KARŞILAŞTIRILIR; çelişiyorsa öğe reddedilir ve gerekçe döner.
 */
export function sequenceItemFromRow(
  raw: string,
  answerRaw: string | number | null | undefined,
  index: number,
  language = 'tr'
): { item: SequenceItem | null; reason: string } {
  const numbers = String(raw ?? '')
    .split(/[^0-9\-+]+/)
    .map((s) => s.trim())
    .filter((s) => /^[-+]?\d+$/.test(s))
    .map((s) => Number(s))
  if (numbers.length < SEQUENCE_MIN_NUMBERS) {
    return { item: null, reason: `Dizi en az ${SEQUENCE_MIN_NUMBERS} tam sayı içermeli` }
  }
  const answerCell = answerRaw === null || answerRaw === undefined ? '' : String(answerRaw).trim()
  const answerNum = /^[-+]?\d+$/.test(answerCell.replace(/\s+/g, '')) ? Number(answerCell.replace(/\s+/g, '')) : null
  const verdict = verifySequence(numbers, answerNum)
  if (!verdict.ok || verdict.answer === null) {
    return { item: null, reason: verdict.reason }
  }
  return {
    item: {
      id: `sq${index + 1}`,
      numbers,
      answer: verdict.answer,
      rule: verdict.families.join(' + '),
      spoken: sequenceSpoken(numbers, language)
    },
    // öğe kabul edildi: dosyada cevap yoksa KODDA hesaplandı, varsa zaten uyuşuyor
    reason: ''
  }
}

/** Normalize: ham kaydı güvenli SequenceItem'e çevirir (geçersizse null). */
export function normalizeSequenceItem(raw: unknown, index: number, language = 'tr'): SequenceItem | null {
  const rec = (raw ?? {}) as Record<string, unknown>
  const numbers = (Array.isArray(rec.numbers) ? rec.numbers : [])
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n))
    .slice(0, SEQUENCE_MAX_NUMBERS)
  // Cevap YOKSA kodda hesaplanır (NaN beklenen cevap olarak verilmez — yoksa
  // geçerli dizi bile "dosyadaki cevap çelişiyor" diye reddediliyordu).
  const statedRaw = rec.answer
  const stated =
    typeof statedRaw === 'number'
      ? statedRaw
      : typeof statedRaw === 'string' && statedRaw.trim()
        ? Number(statedRaw.trim().replace(/\s+/g, ''))
        : Number.NaN
  const verdict = verifySequence(numbers, Number.isFinite(stated) ? stated : undefined)
  if (!verdict.ok || verdict.answer === null) return null
  const spokenRaw = typeof rec.spoken === 'string' ? rec.spoken.trim() : ''
  return {
    id: typeof rec.id === 'string' && rec.id.trim() ? rec.id : `sq${index + 1}`,
    numbers,
    answer: verdict.answer,
    rule: typeof rec.rule === 'string' && rec.rule.trim() ? rec.rule.trim() : verdict.families.join(' + '),
    spoken: spokenRaw || sequenceSpoken(numbers, language)
  }
}

void ALL_TIERS
