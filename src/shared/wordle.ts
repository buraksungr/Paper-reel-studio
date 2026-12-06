/**
 * v1.6.0 — KELİME TAHMİNİ: renk hesaplama + TEK-ANLAMLILIK ÇÖZÜCÜSÜ.
 *
 * TAMAMEN YERELDİR (₺0): kelime haznesi `shared/wordleWords` içine gömülüdür;
 * yapay zekâ çağrısı YOK, internet YOK.
 *
 * ÜÇ KURAL:
 *   1) Kutu renkleri (yeşil / sarı / gri) KODDA hesaplanır — `wordleMarks()`.
 *      Elle yazılmış renk kabul edilmez; dosyadan gelen renk YENİDEN hesaplanır.
 *   2) Hazır tahminler, cevabı hazne içinde TEK ANLAMLI belirlemelidir:
 *      `wordleCandidates()` tahminlerle uyumlu tüm kelimeleri döner; sonuç
 *      yalnızca cevap kelimeyse öğe geçerlidir, aksi hâlde REDDEDİLİR.
 *      Tahminler açgözlü arama ile seçilir ve gerektiğinde EKLENİR (en çok 5).
 *   3) Türkçe karolar DOĞRUDUR: İ ve I ayrı harftir. Bu yüzden hiçbir yerde
 *      `.toUpperCase()` (dilsiz) ya da `.normalize()` kullanılmaz; saklanan
 *      biçim zaten Türkçe büyük harftir ve karşılaştırma birebir karakterdir.
 *
 * Deterministik: aynı tohum + aynı hazne → aynı tahminler (önizleme ≡ MP4).
 */
import type { Difficulty, WordleGuess, WordleItem, WordleMark } from './types'
import { WORDLE_ALPHABET, WORDLE_CATEGORY_BY_WORD, WORDLE_WORDS } from './wordleWords'
import { seededRandom } from './sequence'
import { asArray, asString } from './safe'

/** Her satır TAM 5 harf. */
export const WORDLE_LENGTH = 5
/** Ekranda hazır görünen EN AZ tahmin kutusu. */
export const WORDLE_MIN_GUESSES = 2
/** Ekranda hazır görünen EN ÇOK tahmin kutusu. */
export const WORDLE_MAX_GUESSES = 3
/** Çözücünün cevabı tek anlamlı belirlemek için deneyebileceği EN ÇOK tahmin. */
export const WORDLE_SOLVER_LIMIT = 5
/** Bir adımda puanlanan EN ÇOK aday tahmin (üretim hızı için). */
export const WORDLE_MAX_SCORED_GUESSES = 60

export const WORDLE_MARKS: readonly WordleMark[] = ['green', 'yellow', 'grey']

/* ------------------------------------------------------------------ */
/* Harf işlemleri (Türkçe-doğru)                                       */
/* ------------------------------------------------------------------ */

/**
 * Türkçe büyük harf: i → İ, ı → I. Karolar bu biçimde saklanır; küçük harfle
 * gelen girdi `toLocaleUpperCase('tr-TR')` ile çevrilir (dilsiz toUpperCase
 * İ/ı ayrımını bozar).
 */
export function wordleUpper(raw: unknown): string {
  return asString(raw)
    .trim()
    .toLocaleUpperCase('tr-TR')
    .replace(/\s+/g, '')
    .slice(0, WORDLE_LENGTH)
}

export function isWordleWord(word: string): boolean {
  return WORDLE_WORDS.includes(word)
}

export function wordleCategoryOf(word: string): string {
  return WORDLE_CATEGORY_BY_WORD[word] ?? ''
}

/**
 * Resmî kutu renkleri:
 *   1. tur — aynı konumdaki harf: YEŞİL
 *   2. tur — harf cevapta başka yerde ve HÂLÂ kota varsa: SARI (mükerrer harf
 *            kotası tükenirse gri kalır)
 *   aksi hâlde GRİ.
 */
export function wordleMarks(answer: string, guess: string): WordleMark[] {
  const a = wordleUpper(answer)
  const g = wordleUpper(guess)
  const marks: WordleMark[] = Array.from({ length: WORDLE_LENGTH }, () => 'grey' as WordleMark)
  const quota: Record<string, number> = {}
  for (let i = 0; i < WORDLE_LENGTH; i++) {
    const ch = a[i] ?? ''
    if (ch && (g[i] ?? '') === ch) {
      marks[i] = 'green'
    } else if (ch) {
      quota[ch] = (quota[ch] ?? 0) + 1
    }
  }
  for (let i = 0; i < WORDLE_LENGTH; i++) {
    if (marks[i] === 'green') continue
    const ch = g[i] ?? ''
    if (ch && (quota[ch] ?? 0) > 0) {
      marks[i] = 'yellow'
      quota[ch] = (quota[ch] ?? 0) - 1
    }
  }
  return marks
}


/* ------------------------------------------------------------------ */
/* HIZLI YOL (yalnızca çözücü içindir — davranış `wordleMarks` ile aynı) */
/* ------------------------------------------------------------------ */

const LETTER_INDEX: Readonly<Record<string, number>> = WORDLE_ALPHABET.split('').reduce(
  (acc, ch, i) => {
    acc[ch] = i
    return acc
  },
  {} as Record<string, number>
)

const LETTER_COUNT = WORDLE_ALPHABET.length
const CODE_GREY = 2
const CODE_YELLOW = 1
const CODE_GREEN = 0

/**
 * Renk desenini 0..242 arası bir SAYIYA indirger (3 tabanlı). Çözücü binlerce
 * karşılaştırma yaptığı için dizi/metin üretmek yerine sayı karşılaştırır;
 * sonuç `wordleMarks` ile birebir aynıdır (aynı kota kuralı).
 */
export function wordleMarksCode(answer: string, guess: string): number {
  const quota = new Int8Array(LETTER_COUNT)
  const green: boolean[] = []
  let code = 0
  for (let i = 0; i < WORDLE_LENGTH; i++) {
    const a = answer[i] ?? ''
    const g = guess[i] ?? ''
    if (a !== '' && a === g) {
      green.push(true)
    } else {
      green.push(false)
      const idx = LETTER_INDEX[a]
      if (idx !== undefined) quota[idx] = quota[idx] + 1
    }
  }
  for (let i = 0; i < WORDLE_LENGTH; i++) {
    let mark = CODE_GREY
    if (green[i]) {
      mark = CODE_GREEN
    } else {
      const idx = LETTER_INDEX[guess[i] ?? '']
      if (idx !== undefined && quota[idx] > 0) {
        mark = CODE_YELLOW
        quota[idx] = quota[idx] - 1
      }
    }
    code = code * 3 + mark
  }
  return code
}

const MARK_BY_CODE = ['green', 'yellow', 'grey'] as const

/** Sayı kodunu renk dizisine çevirir (yalnızca iç kullanım). */
function codeToMarks(code: number): WordleMark[] {
  const out: WordleMark[] = []
  let rest = code
  for (let i = WORDLE_LENGTH - 1; i >= 0; i--) {
    const digit = rest % 3
    rest = Math.floor(rest / 3)
    out[i] = MARK_BY_CODE[digit] ?? 'grey'
  }
  return out
}


/** Aday kelime, verilmiş (tahmin, renkler) çiftiyle uyumlu mu? */
export function wordleConsistent(candidate: string, guess: string, marks: WordleMark[]): boolean {
  const target = marks.map((m) => (m === 'green' ? CODE_GREEN : m === 'yellow' ? CODE_YELLOW : CODE_GREY))
  let code = 0
  for (const t of target) code = code * 3 + t
  return wordleMarksCode(candidate, guess) === code
}

/** Verilen tahmin zinciriyle uyumlu TÜM kelimeler (cevabın tek anlamlılığı). */
export function wordleCandidates(guesses: WordleGuess[], pool: readonly string[] = WORDLE_WORDS): string[] {
  const chain = asArray<WordleGuess>(guesses).filter((g) => wordleUpper(g?.word).length === WORDLE_LENGTH)
  return pool.filter((word) => chain.every((g) => wordleConsistent(word, g.word, g.marks)))
}

/* ------------------------------------------------------------------ */
/* ÇÖZÜCÜ                                                              */
/* ------------------------------------------------------------------ */

/**
 * Cevabı hazne içinde TEK başına bırakan tahmin zinciri kurar.
 * Açgözlü arama: her adımda kalan aday sayısını en çok azaltan kelime seçilir
 * (eşitlikte hazne sırası → deterministik). Zorluk, BAŞLANGIÇ tahmin sayısını
 * belirler; çözüm yetmiyorsa çözücü EK tahmin ekler (WORDLE_SOLVER_LIMIT'e kadar).
 *
 * Dönen dizi her zaman EN AZ `seedGuesses` tahmin içerir; sınır aşılırsa null.
 */
export function solveWordleGuesses(
  answer: string,
  options: { seedGuesses?: number; pool?: readonly string[]; limit?: number; maxScored?: number } = {}
): WordleGuess[] | null {
  const target = wordleUpper(answer)
  if (target.length !== WORDLE_LENGTH) return null
  const pool = options.pool ?? WORDLE_WORDS
  if (!pool.includes(target)) return null
  const seedGuesses = Math.max(
    WORDLE_MIN_GUESSES,
    Math.min(WORDLE_MAX_GUESSES, Math.round(options.seedGuesses ?? WORDLE_MAX_GUESSES))
  )
  const limit = Math.max(seedGuesses, Math.min(WORDLE_SOLVER_LIMIT, Math.round(options.limit ?? WORDLE_SOLVER_LIMIT)))
  const maxScored = Math.max(8, Math.round(options.maxScored ?? WORDLE_MAX_SCORED_GUESSES))

  const guesses: WordleGuess[] = []
  let candidates: string[] = pool.slice()

  for (let step = 0; step < limit; step++) {
    // çözüm bulunduysa ve ekranda yeterli kutu varsa dur
    if (candidates.length === 1 && guesses.length >= seedGuesses) break
    const used = new Set(guesses.map((g) => g.word))
    const pick = bestGuess(target, candidates, used, pool, maxScored)
    if (!pick) break
    const code = wordleMarksCode(target, pick)
    guesses.push({ word: pick, marks: codeToMarks(code) })
    candidates = candidates.filter((w) => wordleMarksCode(w, pick) === code)
  }
  // TEK ANLAMLILIK: havuzda yalnızca cevap kalmalı
  if (candidates.length !== 1 || candidates[0] !== target) return null
  if (guesses.length < WORDLE_MIN_GUESSES) return null
  return guesses
}

/**
 * Bir adımdaki en iyi tahmin: kalan adayları, cevabın gerçek renk deseniyle
 * eşleşen EN KÜÇÜK kümeye indiren kelime. Eşitlikte hazne sırası kazanır
 * (deterministik → önizleme ile MP4 birebir aynı).
 *
 * `maxScored` ilk adımda puanlanan tahmin sayısını sınırlar: hazne büyükken
 * tam tarama gereksiz yere yavaştır; çözüm zaten sonraki adımlarda daralan
 * havuzda kesinleşir.
 */
function bestGuess(
  target: string,
  candidates: readonly string[],
  used: ReadonlySet<string>,
  pool: readonly string[],
  maxScored: number
): string | null {
  // cevap tek başına kaldıysa kalan kutular "dolgu" tahminidir: havuzdan seç
  const source = candidates.length > 1 ? candidates : pool
  const scored = source.filter((w) => w !== target && !used.has(w)).slice(0, maxScored)
  let best: string | null = null
  let bestScore = Number.POSITIVE_INFINITY
  for (const guess of scored) {
    const key = wordleMarksCode(target, guess)
    let size = 0
    for (const word of candidates) {
      if (wordleMarksCode(word, guess) === key) size++
    }
    if (size < bestScore) {
      bestScore = size
      best = guess
    }
    if (size === 1) break // cevap tek başına kaldı: bundan iyisi yok
  }
  return best
}

/* ------------------------------------------------------------------ */
/* DOĞRULAMA                                                           */
/* ------------------------------------------------------------------ */

export interface WordleVerdict {
  ok: boolean
  reason: string
  item: WordleItem | null
}

/**
 * Bir öğeyi doğrular: cevap haznede olmalı, tahminler gerçek kelime olmalı,
 * renkler KODDA yeniden hesaplanmalı ve tahmin zinciri cevabı TEK ANLAMLI
 * belirlemeli. Dosyadan gelen renkler/cevap çelişiyorsa öğe reddedilir.
 */
export function verifyWordleItem(
  answerRaw: unknown,
  guessesRaw: unknown,
  categoryRaw: unknown = '',
  index = 0
): WordleVerdict {
  const answer = wordleUpper(answerRaw)
  if (answer.length !== WORDLE_LENGTH) {
    return { ok: false, reason: `Cevap tam ${WORDLE_LENGTH} harf olmalı (${answer.length || 0} verildi)`, item: null }
  }
  if (!isWordleWord(answer)) {
    return { ok: false, reason: `"${answer}" gömülü 5 harfli Türkçe kelime listesinde yok`, item: null }
  }
  const rawGuesses = asArray<unknown>(guessesRaw)
    .map((g) => {
      const rec = (g ?? {}) as Record<string, unknown> | string
      return typeof rec === 'string' ? wordleUpper(rec) : wordleUpper((rec as Record<string, unknown>).word)
    })
    .filter((g) => g.length === WORDLE_LENGTH)
  if (rawGuesses.length < WORDLE_MIN_GUESSES) {
    return { ok: false, reason: `En az ${WORDLE_MIN_GUESSES} hazır tahmin gerekir`, item: null }
  }
  const unique = [...new Set(rawGuesses)]
  if (unique.length !== rawGuesses.length) {
    return { ok: false, reason: 'Aynı tahmin birden fazla kutuda geçiyor', item: null }
  }
  if (unique.includes(answer)) {
    return { ok: false, reason: 'Tahmin kutularında cevabın kendisi olamaz', item: null }
  }
  const invalid = unique.find((g) => !isWordleWord(g))
  if (invalid) {
    return { ok: false, reason: `"${invalid}" gömülü kelime listesinde yok`, item: null }
  }
  const guesses: WordleGuess[] = unique.map((word) => ({ word, marks: wordleMarks(answer, word) }))
  const candidates = wordleCandidates(guesses)
  if (candidates.length !== 1 || candidates[0] !== answer) {
    return {
      ok: false,
      reason: `Belirsiz bulmaca: tahminler ${candidates.length} kelimeyi de açıklıyor (${candidates.slice(0, 4).join(', ')}${candidates.length > 4 ? '…' : ''})`,
      item: null
    }
  }
  const category = asString(categoryRaw).trim().toLocaleUpperCase('tr-TR') || wordleCategoryOf(answer)
  if (category && categoryLeak(category, answer)) {
    return { ok: false, reason: 'Kategori ipucu cevabı ele veriyor', item: null }
  }
  return {
    ok: true,
    reason: '',
    item: { id: `wd${index + 1}`, answer, guesses, category }
  }
}

/** Kategori cevabı içeriyor mu? (alt dize ya da 3+ ortak harf bloğu) */
export function categoryLeak(category: string, answer: string): boolean {
  const c = wordleUpper(category)
  const a = wordleUpper(answer)
  if (!c || !a) return false
  if (c.includes(a) || a.includes(c)) return true
  for (let i = 0; i + 3 <= c.length; i++) {
    if (a.includes(c.slice(i, i + 3))) return true
  }
  return false
}

/** Ham kaydı güvenli WordleItem'e çevirir (geçersizse null). */
export function normalizeWordleItem(raw: unknown, index = 0): WordleItem | null {
  const rec = (raw ?? {}) as Record<string, unknown>
  const guesses = asArray<unknown>(rec.guesses).map((g) => {
    const gr = (g ?? {}) as Record<string, unknown> | string
    return typeof gr === 'string' ? gr : gr.word
  })
  const verdict = verifyWordleItem(rec.answer ?? rec.word, guesses, rec.category ?? rec.hint, index)
  return verdict.item
}

/* ------------------------------------------------------------------ */
/* YEREL ÜRETİM                                                        */
/* ------------------------------------------------------------------ */

/** Zorluk → başlangıç tahmin kutusu sayısı (Kolay daha çok yardım eder). */
export function wordleSeedGuessesFor(difficulty: Difficulty | string): number {
  switch (difficulty) {
    case 'easy':
    case 'medium':
      return WORDLE_MAX_GUESSES
    default:
      return WORDLE_MIN_GUESSES
  }
}

/**
 * `count` adet TEK ANLAMLI bulmaca üretir. Aynı videoda kelime TEKRAR ETMEZ,
 * `avoid` listesi (Kullanıldı geçmişi + Pin akışı) atlanır ve kategoriler
 * ardışık öğelerde mümkün olduğunca çeşitlenir.
 */
export function generateWordleItems(
  count: number,
  difficulty: Difficulty | string,
  avoid: Iterable<string> = [],
  seed = 1
): WordleItem[] {
  const want = Math.max(0, Math.min(12, Math.round(count) || 0))
  if (want === 0) return []
  const seedGuesses = wordleSeedGuessesFor(difficulty)
  const blocked = new Set([...avoid].map((w) => wordleUpper(w)))
  const rand = seededRandom(seed * 7919 + 13)
  const order = WORDLE_WORDS.slice()
  // deterministik karıştırma (Fisher–Yates, tohumlu)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = order[i]
    order[i] = order[j]
    order[j] = tmp
  }
  const out: WordleItem[] = []
  const usedCategories: string[] = []
  for (const answer of order) {
    if (out.length >= want) break
    if (blocked.has(answer)) continue
    const guesses = solveWordleGuesses(answer, { seedGuesses })
    if (!guesses) continue // belirsiz → reddedildi
    const verdict = verifyWordleItem(answer, guesses.map((g) => g.word), wordleCategoryOf(answer), out.length)
    if (!verdict.ok || !verdict.item) continue
    // kategori çeşitliliği: son iki öğeyle aynı kategori olmasın
    if (verdict.item.category && usedCategories.slice(-2).includes(verdict.item.category) && out.length < want) {
      // yine de kabul edilebilir ama sona bırak: havuzda başka kelime kalmadıysa kullan
      const alternative = order.slice(order.indexOf(answer) + 1).find((w) => wordleCategoryOf(w) !== verdict.item!.category)
      if (alternative) continue
    }
    usedCategories.push(verdict.item.category)
    out.push(verdict.item)
  }
  return out
}

/**
 * Dosya satırından öğe kurar. Kutular tek sütunda virgül/noktalı virgül ile
 * ayrılmış tahminler ya da ayrı sütunlar olabilir; renkler HER ZAMAN kodda
 * hesaplanır (dosyadaki renk metni yok sayılır).
 */
export function wordleItemFromRow(
  answerRaw: unknown,
  guessesRaw: unknown,
  categoryRaw: unknown = '',
  index = 0
): { item: WordleItem | null; reason: string } {
  const guesses = asArray<unknown>(guessesRaw).length
    ? asArray<unknown>(guessesRaw)
    : asString(guessesRaw)
        .split(/[,;|]+/)
        .map((s) => s.trim())
        .filter(Boolean)
  const verdict = verifyWordleItem(answerRaw, guesses, categoryRaw, index)
  return { item: verdict.item, reason: verdict.reason }
}
