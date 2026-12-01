/**
 * v1.0.6 — DÜELLO A/B DENGELEYİCİ (kod düzeyinde garanti).
 *
 * Gemini prompt'u karma kazananlar İSTER ama son garanti buradadır:
 *  - Kazananlar dengeli dağılır (5 soru → 2A-3B veya 3A-2B; 4 soru → 2A-2B).
 *  - Hiçbir taraf TÜM soruları kazanamaz.
 *  - 3 veya daha fazla ARDIŞIK aynı kazanan olamaz (maks. 2'li seri).
 *  - Çevirme atomiktir: a ↔ b (label/value/display birlikte) takas edilir,
 *    kazanan da kendiliğinden döner → veri kayması sıfır.
 *  - Deterministik ve idempotenttir: dengeli girdi değişmeden çıkar.
 *
 * Kazanan alanı şemada yoktur; `compare` + `value` çiftinden TÜRETİLİR
 * (higher → büyük değer kazanır, lower → küçük değer kazanır).
 */
import type { DuelItem } from './types'

/** Öğenin kazanan tarafı (compare + value'dan türetilir). Eşitlikte 'A'. */
export function duelWinner(item: DuelItem): 'A' | 'B' {
  const av = Number(item?.a?.value)
  const bv = Number(item?.b?.value)
  if (!Number.isFinite(av) || !Number.isFinite(bv) || av === bv) return 'A'
  const aWins = item.compare === 'lower' ? av < bv : av > bv
  return aWins ? 'A' : 'B'
}

/** Atomik çevirme: a ↔ b takası (label/value/display ÜÇLÜSÜ birlikte taşınır). */
export function swapDuelSides(item: DuelItem): DuelItem {
  return { ...item, a: { ...item.b }, b: { ...item.a } }
}

/** Dizide 3+ uzunlukta ardışık aynı kazanan var mı? */
function hasLongRun(w: ('A' | 'B')[]): boolean {
  for (let i = 2; i < w.length; i++) {
    if (w[i] === w[i - 1] && w[i - 1] === w[i - 2]) return true
  }
  return false
}

/**
 * Düello öğelerini dengeler. Yeni dizi döndürür (girdi değişmez).
 * n < 3 için dengeleme anlamsız → kopya döner.
 */
export function balanceDuelSides(items: DuelItem[]): DuelItem[] {
  const out = items.map((it) => ({ ...it, a: { ...it.a }, b: { ...it.b } }))
  const n = out.length
  if (n < 3) return out
  let w = out.map(duelWinner)
  const flip = (i: number) => {
    out[i] = swapDuelSides(out[i])
    w[i] = w[i] === 'A' ? 'B' : 'A'
  }
  const countA = () => w.reduce((c, x) => c + (x === 'A' ? 1 : 0), 0)

  const lo = Math.floor(n / 2)
  const hi = Math.ceil(n / 2)

  for (let pass = 0; pass < 12; pass++) {
    let changed = false

    // 1) Ardışık seri düzeltmesi: soldan sağa, 3'lü pencere görüldüğü an çevir
    for (let i = 2; i < n; i++) {
      if (w[i] === w[i - 1] && w[i - 1] === w[i - 2]) {
        flip(i)
        changed = true
      }
    }

    // 2) Sayı dengesi: hedef aralık [lo, hi]
    let guard = 0
    while (countA() > hi && guard++ < n * 2) {
      const idx = pickFlipIndex(w, 'A')
      flip(idx)
      changed = true
    }
    guard = 0
    while (countA() < lo && guard++ < n * 2) {
      const idx = pickFlipIndex(w, 'B')
      flip(idx)
      changed = true
    }

    if (!changed && !hasLongRun(w) && countA() >= lo && countA() <= hi) break
  }
  return out
}

/**
 * `from` tarafını kazananlar arasından çevrilecek deterministik indeks:
 * tercihen 3'lü seri OLUŞTURMAYAN ilk aday; yoksa ilk aday.
 */
function pickFlipIndex(w: ('A' | 'B')[], from: 'A' | 'B'): number {
  const candidates: number[] = []
  for (let i = 0; i < w.length; i++) if (w[i] === from) candidates.push(i)
  if (candidates.length === 0) return 0
  for (const i of candidates) {
    const sim = w.slice()
    sim[i] = i === 0 ? (from === 'A' ? 'B' : 'A') : from === 'A' ? 'B' : 'A'
    if (!hasLongRun(sim)) return i
  }
  return candidates[0]
}
