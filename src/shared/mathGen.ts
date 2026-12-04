/**
 * Hızlı İşlem (math) — TAMAMEN YEREL üretim.
 *
 * İnternet/AI çağrısı YOKTUR. Her işlemin sonucu kod içinde hesaplanır ve
 * bağımsız bir ayrıştırıcıyla DOĞRULANIR (verifyExpression): bölme her zaman
 * tam bölünür, sonuç her zaman POZİTİF TAM SAYI'dır. Aynı işlem bir üretimin
 * içinde tekrar etmez.
 *
 * Zorluk → işlem türü ve sayı aralığı:
 *   kolay       : 2 basamaklı toplama/çıkarma
 *   orta        : çarpma (2×1–2 basamak) + basit tam bölme
 *   zor         : 3 basamaklı toplama/çıkarma + iki işlemli ifadeler
 *   ultra zor   : parantezli / karışık 4 işlem
 */
import type { Difficulty, MathItem } from './types'

export const MATH_TEMPLATE = 'math' as const

/* ------------------------------------------------------------------ */
/* Türkçe sayı okunuşu (TTS için; 0 … 999.999)                         */
/* ------------------------------------------------------------------ */

const ONES_TR = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz']
const TENS_TR = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan']

function threeDigitsTr(n: number): string {
  const parts: string[] = []
  const h = Math.floor(n / 100)
  const rest = n % 100
  if (h > 0) {
    parts.push(h === 1 ? 'yüz' : `${ONES_TR[h]} yüz`)
  }
  const t = Math.floor(rest / 10)
  const o = rest % 10
  if (t > 0) parts.push(TENS_TR[t])
  if (o > 0) parts.push(ONES_TR[o])
  return parts.join(' ')
}

/** Tam sayı → Türkçe okunuş (örn. 102 → "yüz iki", 17 → "on yedi"). */
export function numberToTurkish(n: number): string {
  const v = Math.round(n)
  if (!Number.isFinite(v)) return ''
  if (v === 0) return 'sıfır'
  const neg = v < 0
  let x = Math.abs(v)
  const groups: number[] = []
  while (x > 0) {
    groups.push(x % 1000)
    x = Math.floor(x / 1000)
  }
  const names = ['', 'bin', 'milyon', 'milyar']
  const out: string[] = []
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i]
    if (g === 0) continue
    const word = threeDigitsTr(g)
    if (i === 1 && g === 1) out.push('bin')
    else out.push(`${word}${names[i] ? ` ${names[i]}` : ''}`)
  }
  return `${neg ? 'eksi ' : ''}${out.join(' ')}`.trim()
}

/** Tam sayı → İngilizce okunuş (EN dil modu) */
const ONES_EN = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const TEENS_EN = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS_EN = ['', 'ten', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

export function numberToEnglish(n: number): string {
  const v = Math.round(n)
  if (!Number.isFinite(v)) return ''
  if (v === 0) return 'zero'
  if (v < 1000000) return enGroup(v)
  return String(v)
}

function enGroup(n: number): string {
  if (n >= 1000000) return `${enGroup(Math.floor(n / 1000000))} million ${enGroup(n % 1000000)}`.trim()
  if (n >= 1000) return `${enGroup(Math.floor(n / 1000))} thousand ${enGroup(n % 1000)}`.trim()
  if (n >= 100) return `${ONES_EN[Math.floor(n / 100)]} hundred ${enGroup(n % 100)}`.trim()
  if (n >= 20) return `${TENS_EN[Math.floor(n / 10)]} ${ONES_EN[n % 10]}`.trim()
  if (n >= 10) return TEENS_EN[n - 10]
  return ONES_EN[n]
}

/* ------------------------------------------------------------------ */
/* Küçük tam sayı ayrıştırıcısı (doğrulama + içe aktarma)              */
/* ------------------------------------------------------------------ */

const OP_SYMBOLS: Record<string, string> = {
  '*': '×',
  'x': '×',
  'X': '×',
  '×': '×',
  '/': '÷',
  ':': '÷',
  '÷': '÷',
  '+': '+',
  '-': '−',
  '−': '−',
  '–': '−'
}

/** Kullanıcı metnini standart gösterime çevirir (× ÷ − parantez). */
export function canonicalExpression(raw: string): string {
  let s = String(raw || '')
    .replace(/=\s*\??\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  const chars = [...s]
  return chars.map((ch) => OP_SYMBOLS[ch] ?? ch).join('').replace(/\?/g, '').trim()
}

/** Parantezli 4 işlemli tam sayı ifadesini hesaplar; geçersizse null. */
export function evaluateExpression(raw: string): number | null {
  const src = canonicalExpression(raw)
  if (!src) return null
  let pos = 0
  const peek = () => src[pos]
  const skipWs = () => {
    while (pos < src.length && /\s/.test(src[pos])) pos++
  }
  const parseNum = (): number | null => {
    skipWs()
    let digits = ''
    while (pos < src.length && /[0-9]/.test(src[pos])) digits += src[pos++]
    if (!digits) return null
    return Number(digits)
  }
  const parseFactor = (): number | null => {
    skipWs()
    if (peek() === '(') {
      pos++
      const v = parseExpr()
      skipWs()
      if (src[pos] !== ')') return null
      pos++
      return v
    }
    return parseNum()
  }
  const parseTerm = (): number | null => {
    let left = parseFactor()
    if (left === null) return null
    for (;;) {
      skipWs()
      const op = peek()
      if (op === '×' || op === '÷') {
        pos++
        const right = parseFactor()
        if (right === null) return null
        if (op === '×') left = left * right
        else {
          if (right === 0) return null
          if (!Number.isInteger(left / right)) return null // tam bölünmeyen ifade geçersiz
          left = left / right
        }
      } else return left
    }
  }
  const parseExpr = (): number | null => {
    skipWs()
    let negate = false
    if (peek() === '−') {
      negate = true
      pos++
    }
    let left = parseTerm()
    if (left === null) return null
    if (negate) left = -left
    for (;;) {
      skipWs()
      const op = peek()
      if (op === '+' || op === '−') {
        pos++
        const right = parseTerm()
        if (right === null) return null
        left = op === '+' ? left + right : left - right
      } else return left
    }
  }
  const value = parseExpr()
  skipWs()
  if (value === null || pos !== src.length) return null
  if (!Number.isInteger(value)) return null
  return value
}

/** Sonuç pozitif tam sayı mı? (kabul kriteri) */
export function isValidMathResult(value: number | null): value is number {
  return value !== null && Number.isInteger(value) && value > 0 && value < 1_000_000
}

/**
 * Kullanıcının verdiği işlem/cevap çiftini doğrular.
 * @returns { ok, computed } — ok=false ise kullanıcı uyarılır (içeri alınmaz).
 */
export function verifyMathPair(expression: string, answer: number | null | undefined): { ok: boolean; computed: number | null } {
  const computed = evaluateExpression(expression)
  if (!isValidMathResult(computed)) return { ok: false, computed }
  if (answer === undefined || answer === null || Number.isNaN(Number(answer))) return { ok: true, computed }
  return { ok: Number(answer) === computed, computed }
}

/* ------------------------------------------------------------------ */
/* Üretim                                                             */
/* ------------------------------------------------------------------ */

function rnd(seed: { v: number }, min: number, max: number): number {
  // deterministik ama yayın başına farklı; üretimde Math.random kullanılır
  seed.v = (seed.v * 1103515245 + 12345) % 2147483648
  return min + (seed.v % Math.max(1, max - min + 1))
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function int(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1))
}

interface Draft {
  expression: string
  spoken: string
  answer: number
}

function draftEasy(): Draft | null {
  if (Math.random() < 0.5) {
    const a = int(11, 89)
    const b = int(11, 99 - a > 10 ? 99 : 10)
    const answer = a + b
    return { expression: `${a} + ${b} = ?`, spoken: `${numberToTurkish(a)} artı ${numberToTurkish(b)}`, answer }
  }
  const answer = int(10, 80)
  const b = int(11, 99)
  const a = answer + b
  if (a > 999) return null
  return { expression: `${a} − ${b} = ?`, spoken: `${numberToTurkish(a)} eksi ${numberToTurkish(b)}`, answer }
}

function draftMedium(): Draft | null {
  if (Math.random() < 0.55) {
    const a = int(11, 39)
    const b = int(3, 12)
    return { expression: `${a} × ${b} = ?`, spoken: `${numberToTurkish(a)} çarpı ${numberToTurkish(b)}`, answer: a * b }
  }
  const b = int(3, 12)
  const q = int(4, 24)
  const a = b * q
  return { expression: `${a} ÷ ${b} = ?`, spoken: `${numberToTurkish(a)} bölü ${numberToTurkish(b)}`, answer: q }
}

function draftHard(): Draft | null {
  const kind = int(0, 2)
  if (kind === 0) {
    const a = int(101, 899)
    const b = int(21, 99)
    return { expression: `${a} + ${b} = ?`, spoken: `${numberToTurkish(a)} artı ${numberToTurkish(b)}`, answer: a + b }
  }
  if (kind === 1) {
    const answer = int(50, 700)
    const b = int(101, 500)
    const a = answer + b
    if (a > 9999) return null
    return { expression: `${a} − ${b} = ?`, spoken: `${numberToTurkish(a)} eksi ${numberToTurkish(b)}`, answer }
  }
  // iki işlemli: a × b + c
  const a = int(6, 19)
  const b = int(3, 9)
  const c = int(11, 89)
  const answer = a * b + c
  return {
    expression: `${a} × ${b} + ${c} = ?`,
    spoken: `${numberToTurkish(a)} çarpı ${numberToTurkish(b)} artı ${numberToTurkish(c)}`,
    answer
  }
}

function draftUltra(): Draft | null {
  const kind = int(0, 3)
  if (kind === 0) {
    const a = int(4, 15)
    const b = int(3, 12)
    const c = int(5, 40)
    const answer = (a + b) * c
    return {
      expression: `(${a} + ${b}) × ${c} = ?`,
      spoken: `parantez içinde ${numberToTurkish(a)} artı ${numberToTurkish(b)} çarpı ${numberToTurkish(c)}`,
      answer
    }
  }
  if (kind === 1) {
    const b = int(3, 9)
    const q = int(6, 25)
    const a = b * q
    const c = int(10, 90)
    const answer = a / b + c
    return {
      expression: `${a} ÷ ${b} + ${c} = ?`,
      spoken: `${numberToTurkish(a)} bölü ${numberToTurkish(b)} artı ${numberToTurkish(c)}`,
      answer
    }
  }
  if (kind === 2) {
    const a = int(20, 90)
    const b = int(5, 19)
    const c = int(2, 9)
    const inner = a - b
    if (inner <= 0) return null
    const answer = inner * c
    return {
      expression: `(${a} − ${b}) × ${c} = ?`,
      spoken: `parantez içinde ${numberToTurkish(a)} eksi ${numberToTurkish(b)} çarpı ${numberToTurkish(c)}`,
      answer
    }
  }
  const a = int(3, 12)
  const b = int(3, 12)
  const c = int(2, 9)
  const d = int(5, 40)
  const answer = a * b * c - d
  if (answer <= 0) return null
  return {
    expression: `${a} × ${b} × ${c} − ${d} = ?`,
    spoken: `${numberToTurkish(a)} çarpı ${numberToTurkish(b)} çarpı ${numberToTurkish(c)} eksi ${numberToTurkish(d)}`,
    answer
  }
}

function draftFor(difficulty: Difficulty | string): Draft | null {
  switch (String(difficulty || 'kolay')) {
    case 'orta':
      return draftMedium()
    case 'zor':
      return draftHard()
    case 'ultra zor':
      return draftUltra()
    default:
      return draftEasy()
  }
}

/**
 * Yerel Hızlı İşlem üretimi: `count` adet BENZERSİZ işlem.
 * Her taslak evaluateExpression ile DOĞRULANIR; pozitif tam sayı olmayan ya da
 * tekrar eden işlem kabul edilmez (yeni taslak üretilir).
 */
export function generateMathItems(count: number, difficulty: Difficulty | string, language = 'tr'): MathItem[] {
  const want = Math.max(1, Math.min(15, Math.floor(count)))
  const seen = new Set<string>()
  const out: MathItem[] = []
  let guard = 0
  while (out.length < want && guard < want * 80 + 200) {
    guard++
    const draft = draftFor(difficulty)
    if (!draft) continue
    const computed = evaluateExpression(draft.expression)
    if (!isValidMathResult(computed) || computed !== draft.answer) continue
    const key = canonicalExpression(draft.expression).replace(/\s+/g, '')
    if (seen.has(key)) continue
    seen.add(key)
    const spoken = language === 'en' ? '' : draft.spoken
    out.push({
      id: `math-${out.length + 1}-${Math.random().toString(36).slice(2, 7)}`,
      expression: draft.expression,
      answer: computed,
      // EN modda okunuş İngilizce sayılarla kurulur
      spoken: language === 'en' ? englishSpoken(draft.expression) : spoken || draft.spoken
    })
  }
  return out
}

function englishSpoken(expression: string): string {
  const nums = (canonicalExpression(expression).match(/\d+/g) ?? []).map((n) => numberToEnglish(Number(n)))
  const ops: string[] = []
  for (const ch of canonicalExpression(expression)) {
    if (ch === '+') ops.push('plus')
    else if (ch === '−') ops.push('minus')
    else if (ch === '×') ops.push('times')
    else if (ch === '÷') ops.push('divided by')
  }
  const parts: string[] = []
  nums.forEach((n, i) => {
    parts.push(n)
    if (ops[i]) parts.push(ops[i])
  })
  return parts.join(' ')
}

/** Kullanıcının yüklediği satırdan MathItem üretir (cevap YENİDEN hesaplanır). */
export function mathItemFromRow(expression: string, answerRaw: number | string | null | undefined, index: number): { item: MathItem | null; mismatch: boolean } {
  const computed = evaluateExpression(expression)
  if (!isValidMathResult(computed)) return { item: null, mismatch: true }
  let mismatch = false
  if (answerRaw !== null && answerRaw !== undefined && String(answerRaw).trim() !== '') {
    const given = Number(String(answerRaw).replace(',', '.'))
    mismatch = !Number.isNaN(given) && Math.round(given) !== computed
  }
  const exprText = `${canonicalExpression(expression)} = ?`
  return {
    item: {
      id: `math-${index}-${computed}-${Math.abs(exprText.length)}`,
      expression: exprText,
      answer: computed,
      spoken: spokenForExpression(expression) // v1.5.0: Türkçe okunuş (seslendirme spoken'dan okunur)
    },
    mismatch
  }
}

/** İçe aktarılan işlem için Türkçe okunuş kurar (kod → metin). */
export function spokenForExpression(expression: string, language = 'tr'): string {
  const canon = canonicalExpression(expression)
  const tokens = canon.split(/\s+/).filter(Boolean)
  const words: string[] = []
  for (const t of tokens) {
    if (/^\d+$/.test(t)) words.push(language === 'en' ? numberToEnglish(Number(t)) : numberToTurkish(Number(t)))
    else if (t === '+') words.push(language === 'en' ? 'plus' : 'artı')
    else if (t === '−') words.push(language === 'en' ? 'minus' : 'eksi')
    else if (t === '×') words.push(language === 'en' ? 'times' : 'çarpı')
    else if (t === '÷') words.push(language === 'en' ? 'divided by' : 'bölü')
    else if (t === '(') words.push(language === 'en' ? 'open bracket' : 'parantez içinde')
    else if (t === ')') words.push(language === 'en' ? 'close bracket' : 'parantez')
    else words.push(t)
  }
  // deterministik olmayan seed kullanımını önle (rnd yalnızca dahili yardımcı)
  return words.join(' ')
}
