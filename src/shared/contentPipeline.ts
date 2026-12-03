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
import type { DuelItem } from './types'
import type { AnyProjectContent, TemplateId } from './types'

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

  /* 3b) v1.2.1: CEVAP SIZINTISI — ipucu/soru kendi cevabını (kök/çekim/alt
      parça) içeriyorsa öğe REDDEDİLİR (editöre/önizlemeye asla ulaşmaz) */
  {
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
