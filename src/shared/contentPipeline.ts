/**
 * v1.2.0 — ORTAK DOĞRULAMA KATMANI (sağlayıcıdan bağımsız).
 *
 * Gemini / Groq / OpenRouter / Cloudflare fark etmeksizin HER yanıt,
 * normalizer'dan sonra bu katmandan geçer:
 *   1) Bilgi Çarkı: kesin "harfle başlar" + otomatik onarım (sanitizeRounds —
 *      Türkçe Ç Ş İ Ö Ü, Ğ→G; çakışan harfte tur düşer).
 *   2) İkili Düello: yön/kural/değer tutarlılığı (validateDuelItems).
 *   3) Bulmacalar: cevap normalizasyonu (normalizeAnswer — büyük harf,
 *      boşluksuz; tam-ad tercihi prompt + ızgara kapısıyla birlikte işler).
 *   4) Dedup: avoidKeys (kullanılmış + sabitlenmiş + listelenmiş) ile
 *      neredeyse-aynı öğeler düşürülür.
 */
import { sanitizeRounds } from './passaparola'
import { validateDuelItems } from './duelValidation'
import { normalizeAnswer } from './puzzle'
import { matchesAny, normalizeKey } from './contentHistory'
import { findLeak } from './leakCheck'
import { extractItems, rawItems, withItems } from './contentItems'
import { isValidAnagramWord, isValidScramble, normalizeAnagramItem, sameMultiset, scrambleWord, trUpperWord, categoryLeaksAnswer } from './anagram'
import { derangement, isValidRightOrder, normalizeMatchItem, MATCH_PAIRS } from './matching'
import { canonicalExpression, evaluateExpression, isValidMathResult } from './mathGen'
/* v1.6.0: altı yeni şablonun normalizasyon/doğrulama fonksiyonları (TEK kaynak) */
import { normalizeSequenceItem, sequenceSpoken, verifySequence } from './sequence'
import { normalizeRankItem, rankItemSignature, verifyRankItem } from './rank'
import { categoryLeak, normalizeWordleItem, verifyWordleItem } from './wordle'
import { normalizeSudokuItem, verifySudokuItem } from './sudoku'
import { MAP_MIN_COVERAGE, normalizeMapItem } from './mapGame'
import { mapShapeCoverage, hasMapShape } from './mapShapes'
import { falseOneItemSignature, normalizeFalseOneItem, verifyFalseOneItem } from './falseOne'
import { resolveCountry } from './flags'
import type { DuelItem } from './types'
import type { AnyProjectContent, TemplateId } from './types'

/**
 * v1.6.0: doğrulaması KENDİ modüllerinde yapılan altı yerel şablon.
 * Bu şablonlarda cevap zaten ekranda olmak zorundadır (dizi cevabı sayıdır,
 * sudoku çözümü ızgaranın kendisidir, kelime tahmininde tahminler görünür,
 * haritada ülke adı açılır, yanlış-hangisinde üç ifade de okunur) — bu yüzden
 * genel "cevap sızıntısı" denetimi uygulanmaz; onun yerine her şablonun kendi
 * kod içi doğrulayıcısı (3c) çalışır.
 */
const V16_TEMPLATES: TemplateId[] = ['sequence', 'rank', 'wordle', 'sudoku', 'map', 'falseone']

export interface PipelineOptions {
  lang?: 'tr' | 'en'
  /** Yasaklı öğe anahtarları (normalizeKey çıktısı) */
  avoidKeys?: string[]
}

export interface PipelineResult {
  content: AnyProjectContent
  /** Düşürülen öğelerin görüntü metinleri */
  dropped: string[]
  /** Onarım rapor özeti (örn. 'letter G→R', 'compare higher→lower') */
  repaired: string[]
}

type AnyRec = Record<string, unknown>

export function runValidationLayer(
  template: TemplateId | string,
  content: AnyProjectContent,
  opts: PipelineOptions = {}
): PipelineResult {
  const lang = opts.lang === 'en' ? 'en' : 'tr'
  const dropped: string[] = []
  const repaired: string[] = []
  let out = content

  /* 1) Bilgi Çarkı — kesin harfle başlar + otomatik harf onarımı */
  if (template === 'passaparola') {
    const before = rawItems('passaparola', out) as Array<{ id?: string; letter?: string; clue?: string; answer?: string }>
    const fixed = sanitizeRounds({ rounds: before }, lang) as unknown as AnyRec[]
    before.forEach((b, i) => {
      const f = fixed[i]
      if (!f) {
        dropped.push(String(b.clue ?? ''))
      } else if (String(f.letter) !== String(b.letter ?? '').toLocaleUpperCase(lang === 'en' ? 'en-US' : 'tr-TR')) {
        repaired.push(`letter ${String(b.letter ?? '?')}→${String(f.letter)}`)
      }
    })
    out = withItems('passaparola', out, fixed)
  }

  /* 2) İkili Düello — yön/kural/değer tutarlılığı */
  if (template === 'duel') {
    const items = rawItems('duel', out) as unknown as DuelItem[]
    const res = validateDuelItems(items)
    res.issues.forEach((iss) => {
      if (iss.action === 'dropped') dropped.push(items[iss.index]?.question ?? '')
      else repaired.push(iss.action)
    })
    out = withItems('duel', out, res.items as unknown as AnyRec[])
  }

  /* 3) Bulmacalar — cevap alanını ortak normalizasyondan geçir */
  if (template === 'crossword' || template === 'arrowword') {
    const rows = rawItems(template, out) as Array<{ answer?: string }>
    out = withItems(
      template,
      out,
      rows.map((r) => ({ ...r, answer: normalizeAnswer(String(r.answer ?? '')) })) as AnyRec[]
    )
  }

  /* 3a) v1.5.0: yeni şablonlara özgü tutarlılık denetimleri + onarımlar */
  if (template === 'proverb') {
    const rows = rawItems(template, out) as AnyRec[]
    const kept: AnyRec[] = []
    rows.forEach((r) => {
      const prompt = String(r.prompt ?? '')
      const answer = String(r.answer ?? '').trim()
      const blanks = prompt.split('___').length - 1
      if (blanks !== 1 || !answer || /\s/.test(answer)) {
        dropped.push(`${prompt} [boşluk/kelime kuralı]`)
        return
      }
      if (prompt.toLocaleLowerCase('tr-TR').includes(answer.toLocaleLowerCase('tr-TR'))) {
        dropped.push(`${prompt} [cevap sızıyor]`)
        return
      }
      kept.push(r)
    })
    out = withItems(template, out, dedupeByKey(kept, (r) => String(r.prompt ?? ''), dropped, 'tekrar'))
  }

  if (template === 'myth') {
    const rows = rawItems(template, out) as AnyRec[]
    const valid = rows.filter((r) => {
      const ok = r.verdict === 'true' || r.verdict === 'myth'
      if (!ok) dropped.push(String(r.claim ?? '') + ' [karar geçersiz]')
      else if (!String(r.note ?? '').trim()) dropped.push(String(r.claim ?? '') + ' [açıklama yok]')
      return ok && Boolean(String(r.note ?? '').trim())
    })
    const unique = dedupeByKey(valid, (r) => String(r.claim ?? ''), dropped, 'tekrar')
    // ~50/50 denge: kararları ardışık diz (içerik DEĞİŞMEZ, yalnızca sıra)
    const balanced = interleaveVerdicts(unique)
    if (balanced.some((r, i) => r !== unique[i])) repaired.push('verdict order balanced')
    const truthy = balanced.filter((r) => r.verdict === 'true').length
    const mythy = balanced.length - truthy
    if (balanced.length > 1 && Math.abs(truthy - mythy) > Math.ceil(balanced.length / 2)) {
      repaired.push(`verdict balance ${truthy}/${mythy}`)
    }
    out = withItems(template, out, balanced)
  }

  if (template === 'odd') {
    const rows = rawItems(template, out) as AnyRec[]
    const kept: AnyRec[] = []
    rows.forEach((r) => {
      const words = Array.isArray(r.words) ? r.words.map((w) => String(w ?? '').trim()).filter(Boolean) : []
      const idx = Number(r.oddIndex)
      const uniq = new Set(words.map((w) => w.toLocaleLowerCase('tr-TR'))).size === words.length
      if (words.length !== 4 || !uniq || !Number.isInteger(idx) || idx < 0 || idx > 3 || !String(r.group ?? '').trim()) {
        dropped.push(`${words.join(' / ')} [4 kelime + tek farklı kuralı]`)
        return
      }
      kept.push(r)
    })
    out = withItems(template, out, dedupeByKey(kept, (r) => (Array.isArray(r.words) ? r.words.map((w) => String(w).toLocaleLowerCase('tr-TR')).sort().join('|') : ''), dropped, 'tekrar'))
  }

  if (template === 'math') {
    const rows = rawItems(template, out) as AnyRec[]
    const kept: AnyRec[] = []
    rows.forEach((r) => {
      const expression = String(r.expression ?? '')
      const computed = evaluateExpression(expression)
      // sonuç her zaman KODDA doğrulanır; pozitif tam sayı değilse düşer
      if (!isValidMathResult(computed)) {
        dropped.push(`${expression} [sonuç doğrulanamadı]`)
        return
      }
      if (Number(r.answer) !== computed) repaired.push(`math ${String(r.answer ?? '?')}→${computed}`)
      kept.push({ ...r, answer: computed, expression: `${canonicalExpression(expression)} = ?` })
    })
    out = withItems(template, out, dedupeByKey(kept, (r) => canonicalExpression(String(r.expression ?? '')).replace(/\s+/g, ''), dropped, 'tekrar işlem'))
  }

  if (template === 'anagram') {
    const rows = rawItems(template, out) as AnyRec[]
    const kept: AnyRec[] = []
    rows.forEach((r, i) => {
      const word = trUpperWord(String(r.word ?? ''))
      if (!isValidAnagramWord(word)) {
        dropped.push(`${String(r.word ?? '')} [4–8 harf kuralı]`)
        return
      }
      if (sameMultiset(word, String(r.scrambled ?? '')) && isValidScramble(word, String(r.scrambled ?? ''))) {
        // geçerli: karışık dizilim korunur (önizleme ile MP4 aynı oynatır)
        kept.push(normalizeAnagramItem(r, i) as unknown as AnyRec)
        return
      }
      repaired.push(`scramble ${word}`)
      kept.push({ ...r, word, scrambled: scrambleWord(word, i * 7919 + word.length * 31 + 13) })
    })
    // kategori cevabı sızdırıyorsa ipucu temizlenir (öğe düşmez)
    const cleaned = kept.map((r) => {
      const category = String(r.category ?? '')
      if (categoryLeaksAnswer(category, String(r.word ?? ''))) {
        repaired.push(`category leak ${category}`)
        return { ...r, category: 'Kelime' }
      }
      return r
    })
    out = withItems(template, out, dedupeByKey(cleaned, (r) => trUpperWord(String(r.word ?? '')), dropped, 'tekrar kelime'))
  }

  if (template === 'match') {
    const rows = rawItems(template, out) as AnyRec[]
    const kept: AnyRec[] = []
    rows.forEach((r, i) => {
      const fixed = normalizeMatchItem(r, i)
      if (!fixed) {
        dropped.push(`${String(r.category ?? '')} [4 benzersiz çift gerekli]`)
        return
      }
      if (!isValidRightOrder(r.rightOrder, MATCH_PAIRS)) repaired.push(`right order ${String(r.category ?? '')}`)
      else if (String(r.rightOrder) !== String(fixed.rightOrder)) repaired.push(`right order ${String(r.category ?? '')}`)
      kept.push(fixed as unknown as AnyRec)
    })
    out = withItems(template, out, dedupeByKey(kept, (r) => Array.isArray(r.pairs) ? (r.pairs as Array<{ left?: unknown }>).map((pp) => String(pp.left ?? '').toLocaleLowerCase('tr-TR')).sort().join('|') : '', dropped, 'tekrar set'))
  }

  if (template === 'flag') {
    const rows = rawItems(template, out) as AnyRec[]
    const kept: AnyRec[] = []
    rows.forEach((r) => {
      const code = String(r.code ?? '').toLocaleLowerCase('en-US')
      const country = String(r.country ?? '').trim()
      if (!code || !country) {
        dropped.push(`${country || code} [ülke çözümlenemedi]`)
        return
      }
      kept.push({ ...r, code, effect: r.effect === 'pixel' || r.effect === 'zoom' ? r.effect : 'halftone' })
    })
    // aynı ülke iki kez gelemez (Kullanıldı filtresiyle birlikte çalışır)
    out = withItems(template, out, dedupeByKey(kept, (r) => String(r.code ?? ''), dropped, 'tekrar ülke'))
  }

  /* 3c) v1.6.0: ALTI YENİ ŞABLON — her öğe KODDA doğrulanır.
      Ortak ilke: türetilmiş alanlar (devam sayısı, sıra, tahmin renkleri,
      sudoku çözümü, yanlışın indeksi) dosyadan/AI'dan geldiği gibi KABUL
      EDİLMEZ; yeniden hesaplanır. Doğrulanamayan öğe GEREKÇESİYLE düşer. */
  if (V16_TEMPLATES.includes(template as TemplateId)) {
    const rows = rawItems(template, out) as AnyRec[]
    const kept: AnyRec[] = []
    rows.forEach((r, i) => {
      switch (template as TemplateId) {
        case 'sequence': {
          const fixed = normalizeSequenceItem(r, i, lang)
          if (!fixed) {
            dropped.push(`${Array.isArray(r.numbers) ? (r.numbers as unknown[]).join(', ') : ''} [dizi doğrulanamadı]`)
            return
          }
          const verdict = verifySequence(fixed.numbers)
          if (!verdict.ok || verdict.answer === null) {
            dropped.push(`${fixed.numbers.join(', ')} [${verdict.reason || 'belirsiz dizi'}]`)
            return
          }
          if (Number(r.answer) !== verdict.answer) repaired.push(`sequence ${String(r.answer ?? '?')}→${verdict.answer}`)
          kept.push({ ...fixed, answer: verdict.answer, rule: verdict.families.join(' · '), spoken: sequenceSpoken(fixed.numbers, lang) } as unknown as AnyRec)
          return
        }
        case 'rank': {
          const fixed = normalizeRankItem(r, i)
          if (!fixed) {
            dropped.push(`${String(r.prompt ?? '')} [sıralama doğrulanamadı]`)
            return
          }
          const verdict = verifyRankItem(
            fixed.prompt,
            fixed.direction,
            fixed.entries.map((e) => ({ label: e.label, value: e.value, display: e.display }))
          )
          if (!verdict.ok) {
            dropped.push(`${fixed.prompt} [${verdict.reason}]`)
            return
          }
          // dosyadaki rank değerine asla güvenilmez → kodda hesaplanan yazılır
          if (verdict.entries.some((e, ei) => Number((fixed.entries[ei] as { rank?: unknown })?.rank) !== e.rank)) {
            repaired.push(`rank order ${fixed.prompt}`)
          }
          kept.push({ ...fixed, entries: verdict.entries } as unknown as AnyRec)
          return
        }
        case 'wordle': {
          const guesses = Array.isArray(r.guesses)
            ? (r.guesses as Array<{ word?: unknown }>).map((g) => String(g?.word ?? ''))
            : []
          const fixed = normalizeWordleItem(r, i)
          if (!fixed) {
            dropped.push(`${String(r.answer ?? '')} [kelime/tahmin doğrulanamadı]`)
            return
          }
          const verdict = verifyWordleItem(fixed.answer, fixed.guesses.map((g) => g.word), fixed.category, i)
          if (!verdict.ok || !verdict.item) {
            dropped.push(`${fixed.answer} [${verdict.reason}]`)
            return
          }
          // kategori cevabı sızdırıyorsa ipucu temizlenir (öğe düşmez)
          let category = verdict.item.category
          if (categoryLeak(category, verdict.item.answer)) {
            repaired.push(`wordle category leak ${category}`)
            category = ''
          }
          if (guesses.length !== verdict.item.guesses.length) repaired.push(`wordle marks ${verdict.item.answer}`)
          kept.push({ ...verdict.item, category } as unknown as AnyRec)
          return
        }
        case 'sudoku': {
          const fixed = normalizeSudokuItem(r, i)
          if (!fixed) {
            dropped.push(`${Array.isArray(r.puzzle) ? (r.puzzle as unknown[]).join('') : ''} [ızgara doğrulanamadı]`)
            return
          }
          const verdict = verifySudokuItem(fixed.puzzle, fixed.solution)
          if (!verdict.ok) {
            dropped.push(`${verdict.puzzle.join('')} [${verdict.reason}]`)
            return
          }
          if (verdict.solution.join('') !== fixed.solution.join('')) repaired.push('sudoku solution recomputed')
          kept.push({
            id: fixed.id,
            puzzle: verdict.puzzle,
            solution: verdict.solution,
            givens: verdict.puzzle.filter((v) => v !== 0).length
          } as unknown as AnyRec)
          return
        }
        case 'map': {
          const fixed = normalizeMapItem(r, i)
          const hit = resolveCountry(String(r.code ?? '')) ?? resolveCountry(String(r.country ?? ''))
          if (!fixed || !hit) {
            dropped.push(`${String(r.country ?? r.code ?? '')} [ülke çözümlenemedi]`)
            return
          }
          if (!hasMapShape(hit.code)) {
            dropped.push(`${hit.country} [siluet verisi yok]`)
            return
          }
          if (mapShapeCoverage(hit.code) < MAP_MIN_COVERAGE) {
            dropped.push(`${hit.country} [siluet tanınmayacak kadar ince]`)
            return
          }
          kept.push({ id: fixed.id, code: hit.code, country: hit.country, countryEn: hit.countryEn } as unknown as AnyRec)
          return
        }
        case 'falseone': {
          const fixed = normalizeFalseOneItem(r, i)
          if (!fixed) {
            dropped.push(`${Array.isArray(r.statements) ? (r.statements as unknown[]).join(' / ') : ''} [ifadeler doğrulanamadı]`)
            return
          }
          const verdict = verifyFalseOneItem(fixed.statements, fixed.falseIndex, fixed.correction, { id: fixed.id })
          if (!verdict.ok || !verdict.item) {
            dropped.push(`${fixed.statements.join(' / ')} [${verdict.reason}]`)
            return
          }
          kept.push(verdict.item as unknown as AnyRec)
          return
        }
        default:
          return
      }
    })
    // tekrar denetimi: şablonun kendi imzası (dizi/sıralama/kelime/ızgara/ülke/ifadeler)
    const signatureOf = (r: AnyRec): string => {
      switch (template as TemplateId) {
        case 'sequence':
          return (Array.isArray(r.numbers) ? (r.numbers as unknown[]).map((n) => String(n)).join(',') : '')
        case 'sudoku':
          return (Array.isArray(r.puzzle) ? (r.puzzle as unknown[]).map((n) => String(n)).join('') : '')
        case 'wordle':
          return String(r.answer ?? '').toLocaleUpperCase('tr-TR')
        case 'map':
          return String(r.code ?? '').toLocaleLowerCase('en-US')
        case 'rank':
          return rankItemSignature(r)
        case 'falseone':
          return falseOneItemSignature(r)
        default:
          return ''
      }
    }
    const dedupeReason =
      template === 'map' ? 'tekrar ülke' : template === 'wordle' ? 'tekrar kelime' : template === 'sudoku' ? 'tekrar ızgara' : 'tekrar'
    out = withItems(template, out, dedupeByKey(kept, signatureOf, dropped, dedupeReason))
  }

  /* 3b) v1.2.1: CEVAP SIZINTISI — ipucu/soru kendi cevabını (kök/çekim/alt
      parça) içeriyorsa öğe REDDEDİLİR (editöre/önizlemeye asla ulaşmaz).
      v1.5.0: bazı şablonlarda cevap ZATEN ekranda olmak zorundadır
      (Farklı Olanı Bul: dört kelime görünür; Eşleştir: sol sütun görünür;
      Ülkeyi Bil: cevap ülke adıdır; Hızlı İşlem: cevap sayıdır). Bu
      şablonlarda sızıntı denetimi uygulanmaz — kendi kuralları yukarıdadır. */
  const LEAK_EXEMPT: TemplateId[] = ['odd', 'match', 'flag', 'math', ...V16_TEMPLATES]
  if (!LEAK_EXEMPT.includes(template as TemplateId)) {
    const rows = rawItems(template, out)
    const view = extractItems(template, out)
    const kept: AnyRec[] = []
    rows.forEach((row, i) => {
      const v = view[i]
      const leak = v?.answer ? findLeak(v.text, v.answer) : { leaked: false }
      if (leak.leaked) {
        dropped.push(`${v?.text ?? ''} [sızıntı: ${leak.stem ?? ''}]`)
        return
      }
      kept.push(row)
    })
    out = withItems(template, out, kept)
  }

  /* 4) Dedup — kullanılmış / sabitlenmiş / listelenmiş öğelerle çakışma */
  const avoid = opts.avoidKeys ?? []
  if (avoid.length > 0) {
    const rows = rawItems(template, out)
    const view = extractItems(template, out)
    const kept: AnyRec[] = []
    rows.forEach((row, i) => {
      const v = view[i]
      const key = normalizeKey(`${v?.text ?? ''} ${v?.answer ?? ''}`, lang)
      const solo = normalizeKey(v?.text ?? '', lang)
      if (matchesAny(key, avoid) || (solo && matchesAny(solo, avoid))) {
        dropped.push(v?.text ?? '')
        return
      }
      kept.push(row)
    })
    out = withItems(template, out, kept)
  }

  return { content: out, dropped, repaired }
}

/* ------------------------------------------------------------------ */
/* v1.5.0 yardımcıları                                                 */
/* ------------------------------------------------------------------ */

/** Aynı anahtarı taşıyan öğeleri düşürür (rapor + liste) */
function dedupeByKey(rows: AnyRec[], keyOf: (row: AnyRec) => string, dropped: string[], reason: string): AnyRec[] {
  const seen = new Set<string>()
  const out: AnyRec[] = []
  rows.forEach((row) => {
    const key = String(keyOf(row) ?? '').trim().toLocaleLowerCase('tr-TR')
    if (!key) {
      out.push(row)
      return
    }
    if (seen.has(key)) {
      dropped.push(`${String(row.text ?? row.prompt ?? row.claim ?? row.word ?? row.country ?? key)} [${reason}]`)
      return
    }
    seen.add(key)
    out.push(row)
  })
  return out
}

/**
 * Mit/Gerçek kararlarını dengeli sıraya dizer: gerçek ve mitler ardışık
 * dizilir (içerik değişmez, yalnızca sunum sırası). Böylece video boyunca
 * aynı karar üst üste yığılmaz.
 */
function interleaveVerdicts(rows: AnyRec[]): AnyRec[] {
  const truthy = rows.filter((r) => r.verdict === 'true')
  const mythy = rows.filter((r) => r.verdict === 'myth')
  const out: AnyRec[] = []
  let i = 0
  let j = 0
  // uzun listeye önce başla ki denge bozulmasın
  let useTruth = truthy.length >= mythy.length
  while (i < truthy.length || j < mythy.length) {
    if (useTruth && i < truthy.length) out.push(truthy[i++])
    else if (!useTruth && j < mythy.length) out.push(mythy[j++])
    else if (i < truthy.length) out.push(truthy[i++])
    else out.push(mythy[j++])
    useTruth = !useTruth
  }
  return out
}

void derangement
