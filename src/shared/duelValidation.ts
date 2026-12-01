/**
 * v1.0.7 — DÜELLO SORU/KURAL OTOMATİK DOĞRULAMASI.
 *
 * Üretilen her düello öğesi üç yönden çapraz denetlenir:
 *   1) Soru metninin ima ettiği yön ("daha fazla / daha az", "more / fewer"…)
 *   2) Aktif kazanma kuralı (`compare`: higher/lower — "BÜYÜK/KÜÇÜK KAZANIR")
 *   3) A ve B'nin gerçek sayısal değerleri (kazanan bunlardan TÜRETİLİR)
 *
 * Çelişki varsa programatik olarak ONARILIR:
 *   - Soru "daha fazla/büyük" derken kural 'lower' ise → kural 'higher'a
 *     çevrilir (değerler olgudur; kural soruya hizalanır) ve kazanan taraf
 *     kendiliğinden doğru değere döner.
 *   - Değerler eşit/geçersiz ise öğe DÜŞÜRÜLÜR (kazananı olmayan tur preview
 *     veya export'a ASLA ulaşmaz).
 *   - Yön belirsizse (iki aileden de eşleşme var ya da hiç yok) kurala
 *     dokunulmaz.
 *
 * Deterministiktir; normalizeDuelContent içinde balanceDuelSides'dan ÖNCE
 * çalışır → hem Gemini üretiminde hem kayıtlı proje yüklemede etkilidir.
 */
import type { DuelItem } from './types'

/** "Büyük değer kazanır" ima eden TR/EN kalıplar (küçük harfe çevrilerek aranır) */
const HIGHER_PATTERNS = [
  'daha fazla', 'daha çok', 'daha büyük', 'daha uzun', 'daha ağır', 'daha yüksek',
  'daha hızlı', 'daha sıcak', 'daha güçlü', 'daha pahalı', 'daha geniş', 'daha derin',
  'daha kalabalık', 'daha yaşlı', 'daha büyük', 'en fazla', 'en çok', 'en büyük',
  'daha fazla kafein', 'kaç kat fazla', 'hangi ülke daha fazla',
  'more', 'higher', 'larger', 'bigger', 'greater', 'longer', 'heavier', 'taller',
  'faster', 'hotter', 'older', 'deeper', 'wider', 'most', 'highest', 'biggest'
]

/** "Küçük değer kazanır" ima eden TR/EN kalıplar */
const LOWER_PATTERNS = [
  'daha az', 'daha küçük', 'daha kısa', 'daha hafif', 'daha düşük', 'daha yavaş',
  'daha soğuk', 'daha ucuz', 'daha dar', 'daha eski', 'daha erken', 'daha genç',
  'daha yakın', 'en az', 'en küçük', 'en eski', 'en kısa',
  'fewer', 'less', 'lower', 'smaller', 'shorter', 'lighter', 'slower', 'colder',
  'cheaper', 'earlier', 'younger', 'least', 'lowest', 'smallest'
]

export type DuelDirection = 'higher' | 'lower' | null

/** Soru metninin ima ettiği karşılaştırma yönü (belirsizse null). */
export function impliedDirection(question: string): DuelDirection {
  const q = String(question ?? '').toLocaleLowerCase('tr')
  let higher = false
  let lower = false
  for (const p of HIGHER_PATTERNS) if (q.includes(p)) { higher = true; break }
  for (const p of LOWER_PATTERNS) if (q.includes(p)) { lower = true; break }
  if (higher && lower) return null // çelişkili/ikili ifade → kurala dokunma
  if (higher) return 'higher'
  if (lower) return 'lower'
  return null
}

export type DuelIssueKind = 'direction-conflict' | 'invalid-values' | 'equal-values'

export interface DuelIssue {
  /** Girdideki öğe indeksi */
  index: number
  kind: DuelIssueKind
  /** Yapılan onarımın özeti (dropped öğelerde 'dropped') */
  action: string
}

export interface DuelValidationResult {
  /** Onarılmış, geçerli öğeler (girdi sırası korunur) */
  items: DuelItem[]
  /** Denetim raporu (UI/log için) */
  issues: DuelIssue[]
}

/**
 * Düello öğelerini doğrular/onarır. SADE, deterministik ve veri kaybı
 * olmadan: a/b çiftine dokunmaz; yalnızca `compare` kuralını soruya hizalar
 * veya kazananı belirsiz (değerler eşit/geçersiz) öğeleri düşürür.
 */
export function validateDuelItems(items: DuelItem[]): DuelValidationResult {
  const out: DuelItem[] = []
  const issues: DuelIssue[] = []
  items.forEach((item, index) => {
    const av = Number(item?.a?.value)
    const bv = Number(item?.b?.value)
    if (!Number.isFinite(av) || !Number.isFinite(bv)) {
      issues.push({ index, kind: 'invalid-values', action: 'dropped' })
      return
    }
    if (av === bv) {
      // Kazananı belirlenemeyen tur imkânsızdır → asla önizleme/export'a gitmez
      issues.push({ index, kind: 'equal-values', action: 'dropped' })
      return
    }
    const implied = impliedDirection(item.question)
    const compare: 'higher' | 'lower' = item.compare === 'lower' ? 'lower' : 'higher'
    if (implied !== null && implied !== compare) {
      // KURAL onarılır: değerler olgudur, soru yönü kullanıcıya verilen sözdür.
      issues.push({ index, kind: 'direction-conflict', action: `compare: ${compare} → ${implied}` })
      out.push({ ...item, compare: implied })
      return
    }
    out.push({ ...item })
  })
  return { items: out, issues }
}
