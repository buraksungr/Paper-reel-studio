/**
 * Deterministik rastgele sayı üreticileri (PRNG) — TEK kaynak.
 *
 * `mulberry32` v1.6.0'a kadar `shared/shell.ts` (Bardakta Top) içindeydi.
 * Bardakta Top şablonu KALDIRILDI ama üreteç şablondan bağımsız olarak
 * kullanılmaya devam ediyor (Ünlüyü Tanı yakın-kesit tohumu), bu yüzden
 * buraya taşındı. Davranış birebir aynıdır: aynı tohum → aynı dizi.
 */

/** mulberry32 — küçük, deterministik PRNG (0 ≤ x < 1) */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
