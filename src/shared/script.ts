/**
 * Sunucu (host) seslendirme metni kuralları — TEK kaynak.
 *
 * v1.0.3'teki iki kök düzeltme burada yaşar:
 *
 *  1) CEVAP İKİ KEZ OKUNMASIN: Editördeki `explanation` alanı çoğu zaman
 *     cevabın kendisini ("Cevap: 7 gram") tekrar eder. Eski davranış bunu
 *     cevap cümlesinin sonuna ekliyordu → sunucu "Doğru cevap: 7 gram.
 *     Cevap: 7 gram." diyordu. Artık açıklama YALNIZCA yeni bilgi taşıyorsa
 *     eklenir; cevabı tekrar eden/\"Cevap: X\" kalıbındaki açıklamalar asla
 *     eklenmez (`isRedundantExplanation`).
 *
 *  2) Konuşma metni normalizasyonu: noktalama/büyük-küçük harf/boşluk
 *     farkları tekrarı gizlemesin diye karşılaştırmalar `normalizeSpeech`
 *     üzerinden yapılır.
 *
 * Bu modül saf (side-effect yok) olduğu için hem renderer (store), hem
 * main (doğrulama) hem de verify kapıları doğrudan kullanır.
 */

import type { Language } from './i18n'

/** Konuşma metnini karşılaştırılabilir biçime indirger. */
export function normalizeSpeech(value: unknown): string {
  return String(value ?? '')
    .toLocaleLowerCase('tr-TR')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:!?…'"’‘“”()\-–—/\\[\]{}*_#|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Kelime kümesi (tekrarsız) — "yeni bilgi var mı?" kontrolü için. */
function tokens(value: string): string[] {
  return normalizeSpeech(value)
    .split(' ')
    .filter((t) => t.length > 0)
}

/**
 * "Cevap:", "Doğru cevap:", "Answer:", "The correct answer is" gibi
 * sunucu girişi öneklerini söker; geriye saf içerik kalır.
 */
export function stripAnswerLead(value: string): string {
  let out = String(value ?? '').trim()
  const lead =
    /^(?:doğru\s+cevap|cevabın\s+kendisi|cevap|yanıt|doğru\s+yanıt|the\s+correct\s+answer(?:\s+is)?|the\s+answer(?:\s+is)?|correct\s+answer(?:\s+is)?|answer(?:\s+is)?|it(?:’|')?s)\s*[:\-–—.,]?\s*/i
  for (let i = 0; i < 3; i++) {
    const next = out.replace(lead, '')
    if (next === out) break
    out = next.trim()
  }
  return out
}

/** İki metin konuşmada AYNI şeyi mi söylüyor? */
export function isSameSpoken(a: unknown, b: unknown): boolean {
  const na = normalizeSpeech(stripAnswerLead(String(a ?? '')))
  const nb = normalizeSpeech(stripAnswerLead(String(b ?? '')))
  if (!na || !nb) return false
  return na === nb
}

/**
 * Açıklama cevabı tekrar mı ediyor? (→ asla eklenmez)
 *
 * Tekrar sayılan durumlar:
 *  - boş / yalnızca noktalama
 *  - cevabın kendisi ("7 gram" ↔ "7 gram.")
 *  - "Cevap: 7 gram", "Answer: 7 grams", "Doğru cevap 7 gram." kalıbı
 *  - açıklamanın tüm kelimeleri zaten cevapta geçiyor (yeni bilgi yok)
 *  - cevap açıklamanın içinde geçiyor ve geriye en fazla 1 kelime kalıyor
 */
export function isRedundantExplanation(answer: unknown, explanation: unknown): boolean {
  const answerText = String(answer ?? '').trim()
  const raw = String(explanation ?? '').trim()
  if (!raw) return true
  if (!answerText) return false
  const stripped = stripAnswerLead(raw)
  if (!normalizeSpeech(stripped)) return true
  if (isSameSpoken(stripped, answerText)) return true
  const answerTokens = new Set(tokens(answerText))
  const extraTokens = tokens(stripped)
  if (extraTokens.length === 0) return true
  if (extraTokens.every((t) => answerTokens.has(t))) return true
  // Kısa açıklamada cevaptan geriye ANLAMLI bir bilgi kalıyor mu?
  // "7 gram kahve" → geriye tek kelime kalır (tekrar); "UNESCO listesine
  // 2013'te girdi" → geriye gerçek bir cümle kalır (eklenir).
  const normalizedAnswer = normalizeSpeech(answerText)
  const normalizedExtra = normalizeSpeech(stripped)
  if (normalizedExtra.includes(normalizedAnswer)) {
    const remainder = tokens(normalizedExtra.split(normalizedAnswer).join(' '))
    if (remainder.length < 2) return true
  }
  return false
}

/**
 * v1.4.1: TTS için NORMAL YAZIM — "FOSİL" → "Fosil".
 * Tamamı büyük harfli metinler bazı TTS motorlarında harf harf okunur
 * ("F-O-S-İ-L"); ilk harf büyük, gerisi küçük gönderilirse doğru telaffuz
 * edilir. Türkçe İ/I kuralları: 'İ'→'i', 'I'→'ı' (toLocaleLowerCase('tr')),
 * ilk karakter 'i' ise Türkçede 'İ' olarak büyütülür.
 */
export function sentenceCase(value: unknown, lang: Language | string | undefined = 'tr'): string {
  const raw = String(value ?? '').replace(/\s+/g, ' ').trim()
  if (!raw) return ''
  const locale = lang === 'en' ? 'en-US' : 'tr-TR'
  const lower = raw.toLocaleLowerCase(locale)
  const first = lower.charAt(0)
  const head = first === 'i' && locale === 'tr-TR' ? 'İ' : first.toLocaleUpperCase(locale)
  return head + lower.slice(1)
}

/** Cümleyi tek nokta ile bitirir (iç noktalama korunur). */
function endSentence(value: string): string {
  const out = String(value ?? '').replace(/\s+/g, ' ').trim()
  if (!out) return ''
  return /[.!?…]$/.test(out) ? out : `${out}.`
}

export interface AnswerLineOptions {
  /** Sunucu girişi: "Doğru cevap" / "The correct answer is" */
  lead: string
  /** Doğru cevap metni */
  answer: string
  /** Opsiyonel ek açıklama — YALNIZCA yeni bilgi taşıyorsa eklenir */
  explanation?: string
  /** Dil (yalnızca noktalama/boşluk kuralları için) */
  lang?: Language
}

/**
 * Doğru cevap cümlesini TEK ve doğal biçimde kurar.
 *
 * TR: "İşte doğru cevap: Cezve."  /  "Doğru cevap: 7 gram. Türk kahvesi
 *     geleneksel olarak bakır cezvede pişirilir."
 * EN: "The correct answer is: Cezve!"
 *
 * Cevap tekrar eden açıklama ASLA eklenmez (isRedundantExplanation).
 */
export function answerLine(options: AnswerLineOptions): string {
  const answer = String(options.answer ?? '').replace(/\s+/g, ' ').trim().replace(/[.:;]+$/, '')
  const lead = String(options.lead ?? '').replace(/\s+/g, ' ').trim().replace(/[:.]$/, '')
  const extra = String(options.explanation ?? '').replace(/\s+/g, ' ').trim()
  if (!answer) return extra && !isRedundantExplanation('', extra) ? endSentence(extra) : ''
  const head = lead ? `${lead}: ${answer}.` : `${answer}.`
  if (!extra || isRedundantExplanation(answer, extra)) return head
  return `${head} ${endSentence(stripAnswerLead(extra))}`
}

/**
 * "Etiket, gösterim" çiftini tekilleştirir: İkili Düello ve Kronolojik
 * Sıralama'da `display` çoğu zaman `label` ile aynı → "Ahmet, Ahmet." diye
 * okunmasın.
 */
export function pairPhrase(label: unknown, display: unknown): string {
  const a = String(label ?? '').replace(/\s+/g, ' ').trim().replace(/[.,;]+$/, '')
  const b = String(display ?? '').replace(/\s+/g, ' ').trim().replace(/[.,;]+$/, '')
  if (!a) return b
  if (!b || isSameSpoken(a, b)) return a
  return `${a}, ${b}`
}
