/**
 * v1.2.1 — CEVAP SIZINTISI DOĞRULAYICISI (Türkçe-duyarlı).
 *
 * Bir ipucu/soru metni, kendi cevabını (veya kök/çekim ekli biçimini, ya da
 * 4+ karakterlik doğrudan bir alt parçasını) İÇEREMEZ:
 *   cevap "TABAK", ipucu "Fincanı koyduğumuz küçük tabak"  → GEÇERSİZ.
 * Karşılaştırma toLocaleLowerCase('tr-TR') + diyakritik katlama ile yapılır;
 * ünsüz yumuşaması (k→ğ, p→b, t→d, ç→c) ve yaygın çekim ekleri gövde
 * karşılaştırmasında hesaba katılır.
 */

/** Küçült + diyakritikleri katla (ç→c, ğ→g, ı→i, ö→o, ş→s, ü→u) + noktalama at. */
export function foldTr(input: unknown): string {
  const raw = typeof input === 'string' ? input : ''
  const lower = raw.toLocaleLowerCase('tr-TR')
  return lower
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Türkçe yaygın çekim ekleri — gövde üretimi için uzun→kısa sırayla soyulur. */
const SUFFIXES = [
  'ların', 'lerin',
  'lar', 'ler',
  'nın', 'nin', 'nun', 'nün',
  'dan', 'den', 'tan', 'ten',
  'da', 'de', 'ta', 'te',
  'mız', 'miz', 'muz', 'müz',
  'ım', 'im', 'um', 'üm',
  'sız', 'siz',
  'ca', 'ce',
  'lık', 'lik', 'luk', 'lük',
  'tır', 'tir', 'tur', 'tür',
  'a', 'e', 'ı', 'i', 'u', 'ü'
]

/**
 * Bir kelimenin 4+ karakterli gövdeleri: tam (katlanmış) kelime + en dıştaki
 * çekim eki soyulmuş biçim.
 */
export function stemsOf(word: string): string[] {
  const folded = foldTr(word).replace(/\s/g, '')
  if (folded.length < 4) return []
  const out = new Set<string>([folded])
  for (const suf of SUFFIXES) {
    if (folded.length - suf.length >= 4 && folded.endsWith(suf)) {
      out.add(folded.slice(0, -suf.length))
      break
    }
  }
  return [...out]
}

/** Ünsüz yumuşaması alternatifi (son harf, katlanmış alanda): g→k, b→p, d→t. */
function softenVariants(stem: string): Set<string> {
  const out = new Set<string>([stem])
  if (stem.length >= 4) {
    const last = stem.slice(-1)
    if (last === 'g') out.add(stem.slice(0, -1) + 'k')
    if (last === 'b') out.add(stem.slice(0, -1) + 'p')
    if (last === 'd') out.add(stem.slice(0, -1) + 't')
  }
  return out
}

/**
 * Sızıntı denetimi: cevap (veya 4+ gövdesi) ipucu/soru metninin içinde
 * DOĞRUDAN geçiyorsa ya da ipucundaki bir kelimenin gövdesiyle çakışıyorsa
 * sızıntı vardır.
 */
export function findLeak(clueOrQuestion: unknown, answer: unknown): { leaked: boolean; stem?: string } {
  const ans = foldTr(answer).replace(/\s/g, '')
  const clue = foldTr(clueOrQuestion)
  if (!ans || ans.length < 4 || !clue) return { leaked: false }
  const compactClue = clue.replace(/\s/g, '')
  // 1) doğrudan alt dizi: ipucu cevabı birebir içeriyor
  if (compactClue.includes(ans)) return { leaked: true, stem: ans }
  // 2) kelime bazlı eşleşme
  const clueTokens = clue.split(' ').filter(Boolean)
  if (clueTokens.includes(ans)) return { leaked: true, stem: ans }
  // 3) gövde çakışması: cevap gövdeleri ↔ ipucu kelime gövdeleri (yumuşama dahil)
  const answerStems = new Set<string>()
  for (const token of foldTr(answer).split(' ').filter((t) => t.length >= 4)) {
    for (const stem of stemsOf(token)) {
      softenVariants(stem).forEach((v) => answerStems.add(v))
    }
  }
  for (const token of clueTokens) {
    if (token.length < 4) continue
    for (const stem of stemsOf(token)) {
      for (const v of softenVariants(stem)) {
        if (v.length >= 4 && answerStems.has(v)) return { leaked: true, stem: v }
      }
    }
  }
  return { leaked: false }
}

/** Prompt eki — model daha üretirken sızıntıyı yasaklar. */
export function leakRuleBlock(lang: 'tr' | 'en'): string {
  return lang === 'en'
    ? 'NO ANSWER LEAKAGE (v1.2.1): the clue/question text MUST NEVER contain the answer word, any root/inflected form of it, or any verbatim substring of it (4+ chars). Example of an INVALID clue for answer TABAK: "the small plate we put the cup on" (names the plate). Describe without naming.'
    : 'CEVAP SIZINTISI YASAK (v1.2.1): ipucu/soru metni cevap kelimesini, kökünü/çekimli biçimini veya 4+ karakterli birebir parçasını ASLA İÇERMEMELİ. Örn. cevap TABAK ise "Fincanı koyduğumuz küçük tabak" GEÇERSİZDİR. Cevabı adlandırmadan tanımla.'
}
