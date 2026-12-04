/**
 * Eşleştir (match) — sağ sütun karıştırma kuralları.
 *
 * Kabul kriterleri:
 *   • 4 çift; her sol öğenin TEK doğru eşi vardır
 *   • Sağ sütun öyle karıştırılır ki HİÇBİR öğe kendi eşinin TAM KARŞISINDA
 *     başlamaz (yerinde sabit kalan indeks yok — "derangement")
 *   • Karışık sıra İÇERİKTE saklanır: önizleme ve MP4 aynı dizilimi oynatır
 */
import type { MatchItem, MatchPair } from './types'

export const MATCH_TEMPLATE = 'match' as const
export const MATCH_PAIRS = 4

export function pairText(p: unknown): MatchPair {
  const rec = (p ?? {}) as Record<string, unknown>
  return {
    left: String(rec.left ?? '').trim().slice(0, 34),
    right: String(rec.right ?? '').trim().slice(0, 34)
  }
}

/** Sağ sütun sırası geçerli mi? (0..n-1 permütasyonu + sabit nokta yok) */
export function isValidRightOrder(order: unknown, size = MATCH_PAIRS): boolean {
  if (!Array.isArray(order)) return false
  const nums = order.map((v) => Number(v))
  if (nums.length !== size) return false
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n >= size)) return false
  if (new Set(nums).size !== size) return false
  // hiçbir öğe kendi karşısında başlamamalı
  return nums.every((n, i) => n !== i)
}

/** Sabit noktası olmayan permütasyon (derangement) üretir */
export function derangement(size = MATCH_PAIRS, seed = Date.now()): number[] {
  const n = Math.max(2, Math.floor(size))
  let s = Math.abs(Math.floor(seed)) % 2147483647 || 1
  const next = () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
  for (let attempt = 0; attempt < 80; attempt++) {
    const order = Array.from({ length: n }, (_, i) => i)
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1))
      const tmp = order[i]
      order[i] = order[j]
      order[j] = tmp
    }
    if (order.every((v, i) => v !== i)) return order
  }
  // garantili yedek: döndürme (rotate) her zaman sabit noktasızdır
  return Array.from({ length: n }, (_, i) => (i + 1) % n)
}

/** Sol öğenin doğru eşi sağ sütunda hangi satırda görünüyor? */
export function rightSlotForPair(item: { rightOrder?: number[] }, pairIndex: number): number {
  const order = Array.isArray(item.rightOrder) ? item.rightOrder : derangement()
  const at = order.indexOf(pairIndex)
  return at < 0 ? pairIndex : at
}

/** Sağ sütunun ekrandaki metinleri (karışık sırayla) */
export function rightColumn(item: MatchItem): string[] {
  const order = isValidRightOrder(item.rightOrder, item.pairs.length) ? item.rightOrder : derangement(item.pairs.length)
  return order.map((pairIndex) => pairText(item.pairs[pairIndex]).right)
}

/** Ham kayıttan geçerli MatchItem üretir (4 çift tamamlanamazsa null) */
export function normalizeMatchItem(raw: Record<string, unknown>, index: number): MatchItem | null {
  const category = String(raw.category ?? '').trim().slice(0, 34) || 'Eşleştir'
  const rawPairs = Array.isArray(raw.pairs) ? (raw.pairs as unknown[]) : []
  // Tablo içe aktarmada "Sol 1..4 / Sağ 1..4" sütunları da desteklenir
  const flat: MatchPair[] = []
  for (let i = 1; i <= MATCH_PAIRS; i++) {
    const left = String(raw[`left${i}`] ?? '').trim()
    const right = String(raw[`right${i}`] ?? '').trim()
    if (left && right) flat.push({ left: left.slice(0, 34), right: right.slice(0, 34) })
  }
  const pairs = rawPairs.map(pairText).filter((p) => p.left && p.right)
  const chosen = (pairs.length >= MATCH_PAIRS ? pairs : flat).slice(0, MATCH_PAIRS)
  if (chosen.length !== MATCH_PAIRS) return null
  if (chosen.some((p) => !p.left || !p.right)) return null
  // her sol öğe ve her sağ öğe TEK olmalı (belirsiz eşleşme kabul edilmez)
  const lefts = new Set(chosen.map((p) => p.left.toLocaleLowerCase('tr-TR')))
  const rights = new Set(chosen.map((p) => p.right.toLocaleLowerCase('tr-TR')))
  if (lefts.size !== MATCH_PAIRS || rights.size !== MATCH_PAIRS) return null
  const order = isValidRightOrder(raw.rightOrder, MATCH_PAIRS)
    ? (raw.rightOrder as number[])
    : derangement(MATCH_PAIRS, index * 104729 + chosen[0].left.length * 17 + 5)
  return {
    id: String(raw.id ?? `ma-${index + 1}-${chosen[0].left.length}`),
    category,
    pairs: chosen as [MatchPair, MatchPair, MatchPair, MatchPair],
    rightOrder: order
  }
}
