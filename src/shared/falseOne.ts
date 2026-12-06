/**
 * v1.6.0 — YANLIŞ HANGİSİ?: doğrulama + yerel üretim.
 *
 * TAMAMEN YERELDİR (₺0): ifadeler `shared/falseOneData` içindeki elle
 * denetlenmiş havuzdan gelir; yapay zekâ çağrısı YOKTUR (doğruluk garantisi
 * için bilinçli tercih).
 *
 * KODDA DOĞRULANAN KURALLAR:
 *   1) TAM 3 ifade olmalı, hepsi boş olmamalı ve birbirinden farklı olmalı,
 *   2) her ifade EN ÇOK 10 kelime olmalı (ekranda taşmasın),
 *   3) yanlışın indeksi 0..2 aralığında olmalı (tek yanlış),
 *   4) düzeltme cümlesi boş olmamalı ve 90 karakteri aşmamalı,
 *   5) YASAKLI KONULAR (siyaset, din, sağlık/tedavi tavsiyesi, tartışmalı
 *      güncel başlıklar) taranır ve eşleşen öğe REDDEDİLİR,
 *   6) tarih/sayısal yıl iddiası bu şablonda kullanılmaz (havuzda yoktur;
 *      dosyadan gelirse "yıl" biçimleri ayrıca elenir),
 *   7) yanlışın KONUMU üretimde kodda karıştırılır: yanlış hep aynı harfte
 *      (C) durmaz, aynı videoda konumlar dengelenir.
 *
 * Deterministik: aynı tohum → aynı öğeler (önizleme ≡ MP4).
 */
import type { Difficulty, FalseOneItem } from './types'
import { FALSE_ONE_SEEDS, type FalseOneSeed } from './falseOneData'
import { seededRandom } from './sequence'
import { asArray, asNumber, asString } from './safe'

/** Bir ifadede izin verilen EN ÇOK kelime. */
export const FALSE_ONE_MAX_WORDS = 10
/** Düzeltme cümlesinin ekran sınırı. */
export const FALSE_ONE_CORRECTION_MAX = 90
/** İfade sayısının sabit değeri. */
export const FALSE_ONE_STATEMENT_COUNT = 3

/**
 * YASAKLI İÇERİK: siyaset, din, sağlık/tedavi tavsiyesi ve tartışmalı güncel
 * başlıklar. Havuzda bunlar yoktur; denetim DOSYADAN GELEN veriyi de kapsar.
 *
 * DESENLER KELİME SINIRINDA ARANIR. Aksi halde masum kelimeler yanlış alarm
 * veriyordu: "Mer·kür" ve "·kür·e" sağlık "kür"ü, "·parti·kül" siyasi "parti"
 * sayılıyordu. Sınır için \p{L} kullanılır (ASCII \b Türkçe harfleri bilmez).
 */
/** Tam kelime araması: öncesi ve sonrası harf olmamalı. */
const wholeWord = (body: string): RegExp => new RegExp(`(?<![\\p{L}])(?:${body})(?![\\p{L}])`, 'iu')
/** Kök araması: sonu Türkçe ek alabilir ("siyas" → siyaset/siyasi/siyasetçi). */
const wordStem = (body: string): RegExp => new RegExp(`(?<![\\p{L}])(?:${body})`, 'iu')

const BANNED_PATTERNS: readonly RegExp[] = [
  wordStem('cumhurbaşkan|başbakan|milletvekili|bakanlar kurulu|siyas'),
  wholeWord('parti|seçim|seçimleri|oy verme|referandum'),
  wordStem('dinî|dini|mezhep|ibadet|peygamber|tanrı|allah|kutsal kitap|ayet|hadis'),
  wholeWord('ilaç|ilaçlar|ilaçları|tedavi|tedavisi|reçete|doz|ameliyat|kür|terapi|şifa|zayıfla|zayıflatır|diyet'),
  wholeWord('alkol|sigara|uyuşturucu|kumar|bahis'),
  wholeWord('savaş suçu|soykırım|terör|darbe'),
  wholeWord('ırk|ırkı|etnik köken|cinsel yönelim|cinsiyet kimliği')
]

/**
 * Yalnızca rakamla yazılmış YIL iddiaları (bu şablon tarih vermez).
 * Aralık 1400-2099 ile sınırlı: aksi halde "Bir kilometre 1000 metredir"
 * gibi meşru ölçü ifadeleri yıl sanılıp reddediliyordu.
 */
const YEAR_PATTERN = /\b(?:1[4-9][0-9]{2}|20[0-9]{2})\b/

const wordCount = (text: string): number => text.trim().split(/\s+/).filter(Boolean).length

/** İfade metni ekranda güvenli mi? (uzunluk + yasaklı içerik + yıl) */
export function falseOneStatementIssue(text: unknown): string {
  const value = asString(text).trim()
  if (!value) return 'İfade boş'
  if (wordCount(value) > FALSE_ONE_MAX_WORDS) return `İfade ${FALSE_ONE_MAX_WORDS} kelimeden uzun: "${value}"`
  if (YEAR_PATTERN.test(value)) return `Tarih/yıl iddiası içeriyor: "${value}"`
  for (const pattern of BANNED_PATTERNS) {
    if (pattern.test(value)) return `Yasaklı konu (siyaset/din/sağlık/tartışmalı): "${value}"`
  }
  return ''
}

/** Düzeltme cümlesi güvenli mi? */
export function falseOneCorrectionIssue(text: unknown): string {
  const value = asString(text).trim()
  if (!value) return 'Düzeltme cümlesi boş'
  if (value.length > FALSE_ONE_CORRECTION_MAX) return `Düzeltme cümlesi ${FALSE_ONE_CORRECTION_MAX} karakterden uzun`
  for (const pattern of BANNED_PATTERNS) {
    if (pattern.test(value)) return 'Düzeltme cümlesi yasaklı konu içeriyor'
  }
  return ''
}

export interface FalseOneVerdict {
  ok: boolean
  reason: string
  item: FalseOneItem | null
}

/**
 * Bir öğeyi DOĞRULAR. `falseIndex` verilen ifadelerle tutarlı olmalıdır;
 * tutmuyorsa öğe reddedilir (yanlışın hangisi olduğu dosyaya bırakılmaz).
 */
export function verifyFalseOneItem(
  statementsRaw: unknown,
  falseIndexRaw: unknown,
  correctionRaw: unknown,
  options: { id?: string; question?: unknown } = {}
): FalseOneVerdict {
  const statements = asArray<unknown>(statementsRaw).map((s) => asString(s).trim())
  if (statements.length !== FALSE_ONE_STATEMENT_COUNT) {
    return { ok: false, reason: `Tam ${FALSE_ONE_STATEMENT_COUNT} ifade gerekir (${statements.length} verildi)`, item: null }
  }
  for (let i = 0; i < statements.length; i++) {
    const issue = falseOneStatementIssue(statements[i])
    if (issue) return { ok: false, reason: `${i + 1}. ifadede sorun: ${issue}`, item: null }
  }
  const unique = new Set(statements.map((s) => s.toLocaleLowerCase('tr-TR')))
  if (unique.size !== statements.length) {
    return { ok: false, reason: 'İfadeler birbirinin aynısı', item: null }
  }
  const index = Math.trunc(asNumber(falseIndexRaw, Number.NaN))
  if (!Number.isFinite(index) || index < 0 || index > FALSE_ONE_STATEMENT_COUNT - 1) {
    return { ok: false, reason: `Yanlış ifade indeksi 0-${FALSE_ONE_STATEMENT_COUNT - 1} aralığında olmalı`, item: null }
  }
  const correctionIssue = falseOneCorrectionIssue(correctionRaw)
  if (correctionIssue) return { ok: false, reason: correctionIssue, item: null }
  const question = asString(options.question).trim()
  if (question) {
    const issue = falseOneStatementIssue(question)
    if (issue) return { ok: false, reason: `Başlık satırında sorun: ${issue}`, item: null }
  }
  return {
    ok: true,
    reason: '',
    item: {
      id: options.id && String(options.id).trim() ? String(options.id) : 'fo1',
      question,
      statements: [statements[0], statements[1], statements[2]],
      falseIndex: index,
      correction: asString(correctionRaw).trim()
    }
  }
}

/** Ham kaydı güvenli FalseOneItem'e çevirir (geçersizse null). */
export function normalizeFalseOneItem(raw: unknown, index = 0): FalseOneItem | null {
  const rec = (raw ?? {}) as Record<string, unknown>
  const verdict = verifyFalseOneItem(rec.statements ?? rec.options, rec.falseIndex ?? rec.answer, rec.correction ?? rec.fix, {
    id: typeof rec.id === 'string' ? rec.id : `fo${index + 1}`,
    question: rec.question
  })
  return verdict.item
}

/**
 * Havuzdaki bir kaydı, konumları KARMA olacak biçimde öğeye çevirir.
 * `rotation` yanlışın hangi harfe düşeceğini belirler (0/1/2) — üretim
 * sırasında döndürülür, böylece yanlış hep C'de durmaz.
 */
export function falseOneItemFromSeed(seed: FalseOneSeed, index: number, rotation: number): FalseOneItem | null {
  const [category, statements, falseIndex, correction] = seed
  const shift = ((Math.round(rotation) || 0) % FALSE_ONE_STATEMENT_COUNT + FALSE_ONE_STATEMENT_COUNT) % FALSE_ONE_STATEMENT_COUNT
  const target = (falseIndex + shift) % FALSE_ONE_STATEMENT_COUNT
  const rotated: string[] = ['', '', '']
  rotated[target] = statements[falseIndex]
  // yanlış olmayan iki ifade kalan konumlara kendi sırasıyla yerleşir
  const others = statements.filter((_s, i) => i !== falseIndex)
  let cursor = 0
  for (let i = 0; i < FALSE_ONE_STATEMENT_COUNT; i++) {
    if (i === target) continue
    rotated[i] = others[cursor]
    cursor += 1
  }
  void category
  const verdict = verifyFalseOneItem(rotated, target, correction, { id: `fo${index + 1}` })
  return verdict.item
}

/** Zorluk → havuz süzgeci (Ultra daha teknik konuları öne alır). */
export function falseOneSeedsFor(difficulty: Difficulty | string): FalseOneSeed[] {
  const tier = (['easy', 'medium', 'hard', 'ultra'] as Difficulty[]).includes(difficulty as Difficulty)
    ? (difficulty as Difficulty)
    : 'medium'
  const matching = FALSE_ONE_SEEDS.filter((seed) => seed[4].includes(tier))
  return matching.length >= 6 ? matching : FALSE_ONE_SEEDS.slice()
}

/**
 * Yerel üretim: `count` adet doğrulanmış öğe. Aynı videoda AYNI ifade kümesi
 * tekrar etmez, `avoid` listesindeki (Kullanıldı geçmişi + Pin) kümeler
 * atlanır ve yanlışın konumu DENGELİ dağıtılır (her konum yaklaşık eşit).
 */
export function generateFalseOneItems(
  count: number,
  difficulty: Difficulty | string,
  avoid: Iterable<string> = [],
  seed = 1
): FalseOneItem[] {
  const want = Math.max(0, Math.min(12, Math.round(count) || 0))
  if (want === 0) return []
  const pool = falseOneSeedsFor(difficulty)
  const blocked = new Set([...avoid].map((k) => falseOneSignatureKey(k)))
  const rand = seededRandom(seed * 31 + 5)
  // havuzu deterministik karıştır (Fisher–Yates)
  const bag = pool.slice()
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = bag[i]
    bag[i] = bag[j]
    bag[j] = tmp
  }
  const out: FalseOneItem[] = []
  const usedSignatures = new Set<string>()
  const rotations = [0, 1, 2]
  let rotationCursor = Math.floor(rand() * rotations.length)
  for (const poolSeed of bag) {
    if (out.length >= want) break
    const signature = falseOneSeedSignature(poolSeed)
    if (usedSignatures.has(signature) || blocked.has(signature)) continue
    const item = falseOneItemFromSeed(poolSeed, out.length, rotations[rotationCursor % rotations.length])
    rotationCursor += 1
    if (!item) continue
    usedSignatures.add(signature)
    out.push(item)
  }
  return out
}

/** Bir ifade kümesinin imzası (tekrar/kullanıldı denetimi için). */
export function falseOneSeedSignature(seedItem: FalseOneSeed): string {
  const statements = [...seedItem[1]].map((s) => asString(s).trim().toLocaleLowerCase('tr-TR')).sort()
  return statements.join('|')
}

/** İmza anahtarı normalize (kullanıcıdan gelen ham metin için). */
export function falseOneSignatureKey(raw: unknown): string {
  const parts = asString(raw)
    .split('|')
    .map((s) => s.trim().toLocaleLowerCase('tr-TR'))
    .filter(Boolean)
    .sort()
  return parts.join('|')
}

/** Ham öğeden imza (store'daki Kullanıldı geçmişi için). */
export function falseOneItemSignature(item: unknown): string {
  const rec = (item ?? {}) as Record<string, unknown>
  const statements = asArray<unknown>(rec.statements).map((s) => asString(s).trim().toLocaleLowerCase('tr-TR')).sort()
  return statements.join('|')
}

/**
 * Dosya satırından öğe kurar: A/B/C sütunları + "Yanlış" sütunu (harf ya da
 * 0 tabanlı indeks) + "Düzeltme" sütunu.
 */
export function falseOneItemFromRow(
  statements: [unknown, unknown, unknown],
  falseRaw: unknown,
  correctionRaw: unknown,
  index = 0
): { item: FalseOneItem | null; reason: string } {
  const list = [asString(statements[0]).trim(), asString(statements[1]).trim(), asString(statements[2]).trim()]
  const letter = asString(falseRaw).trim().toLocaleUpperCase('tr-TR')
  let falseIndex = Number.NaN
  if (/^[ABCÇ]$/.test(letter)) falseIndex = letter === 'A' ? 0 : letter === 'B' ? 1 : 2
  else if (/^[123]$/.test(letter)) falseIndex = Number(letter) - 1
  else if (/^[012]$/.test(asString(falseRaw).trim())) falseIndex = Number(asString(falseRaw).trim())
  if (!Number.isFinite(falseIndex)) {
    return { item: null, reason: `Yanlış ifade sütunu A/B/C ya da 1/2/3 olmalı ("${asString(falseRaw).trim() || 'boş'}" verildi)` }
  }
  const verdict = verifyFalseOneItem(list, falseIndex, correctionRaw, { id: `fo${index + 1}` })
  return { item: verdict.item, reason: verdict.reason }
}
