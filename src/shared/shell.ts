/**
 * Bardakta Top — deterministik karıştırma motoru.
 * Aynı seed her zaman aynı hareket dizisini üretir; böylece canlı önizleme,
 * MP4 render ve editördeki "hareket listesi" birebir aynıdır.
 */
import type { ShellRound, ShellSpeed } from './types'
import { SHELL_SWAP_SECONDS } from './timeline'

/** mulberry32 — küçük, deterministik PRNG */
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

export interface ShellMove {
  /** Takas edilen iki bardak indeksi (0..2) */
  a: number
  b: number
  /** Karıştırma penceresi başlangıcına göre saniye cinsinden zaman */
  at: number
  /** Takas animasyon süresi (sn) */
  dur: number
}

export function shellSwapDuration(speed: ShellSpeed): number {
  return Math.min(0.5, (SHELL_SWAP_SECONDS[speed] ?? 0.6) * 0.72)
}

/** Tur için takas dizisi üretir (ardışık aynı çift tekrarı yok). */
export function shellMoves(round: ShellRound): ShellMove[] {
  const rnd = mulberry32(round.seed * 7919 + round.swaps * 131)
  const per = SHELL_SWAP_SECONDS[round.speed] ?? 0.6
  const dur = shellSwapDuration(round.speed)
  const moves: ShellMove[] = []
  let lastKey = ''
  for (let i = 0; i < Math.max(1, round.swaps); i++) {
    let a = 0
    let b = 0
    let guard = 0
    do {
      a = Math.floor(rnd() * 3)
      b = Math.floor(rnd() * 3)
      guard++
    } while ((a === b || `${Math.min(a, b)}-${Math.max(a, b)}` === lastKey) && guard < 24)
    if (a === b) b = (a + 1) % 3
    lastKey = `${Math.min(a, b)}-${Math.max(a, b)}`
    moves.push({ a, b, at: i * per + 0.2, dur })
  }
  return moves
}

/**
 * Verilen anda her bardağın slot'unu ve topun slot'unu döndürür.
 * `elapsed` = karıştırma penceresinin başından itibaren saniye.
 */
export function shellStateAt(
  moves: ShellMove[],
  elapsed: number,
  ballStart: number
): { cupSlot: [number, number, number]; ballSlot: number } {
  const cupSlot: [number, number, number] = [0, 1, 2]
  let ballSlot = ballStart
  for (const m of moves) {
    if (elapsed >= m.at + m.dur) {
      const tmp = cupSlot[m.a]
      cupSlot[m.a] = cupSlot[m.b]
      cupSlot[m.b] = tmp
      if (ballSlot === m.a) ballSlot = m.b
      else if (ballSlot === m.b) ballSlot = m.a
    }
  }
  return { cupSlot, ballSlot }
}

/** Topun başlangıç slot'u (seed'e göre deterministik) */
export function shellBallStart(round: ShellRound): number {
  return Math.floor(mulberry32(round.seed * 31 + 7)() * 3)
}

/* ------------------------------------------------------------------ */
/* Yerel koreografi üretimi (Gemini gerektirmez)                       */
/* ------------------------------------------------------------------ */

import type { Difficulty, ShellProjectContent } from './types'

/** Zorluk → tur başına hız ve swap planı (1–3 tur). */
export const SHELL_DIFFICULTY_PLAN: Record<Difficulty | string, Array<{ speed: ShellSpeed; swaps: number }>> = {
  easy: [
    { speed: 'slow', swaps: 3 },
    { speed: 'slow', swaps: 4 },
    { speed: 'medium', swaps: 5 }
  ],
  medium: [
    { speed: 'slow', swaps: 3 },
    { speed: 'medium', swaps: 5 },
    { speed: 'fast', swaps: 6 }
  ],
  hard: [
    { speed: 'medium', swaps: 4 },
    { speed: 'fast', swaps: 6 },
    { speed: 'fast', swaps: 8 }
  ],
  ultra: [
    { speed: 'fast', swaps: 6 },
    { speed: 'fast', swaps: 8 },
    { speed: 'fast', swaps: 10 }
  ]
}

/**
 * Yeni seed ile anında deterministik koreografi üretir.
 * API çağrısı YOKTUR; aynı seed her zaman aynı hareketleri verir.
 */
export function makeShellContent(
  rounds: number,
  difficulty: Difficulty | string,
  seedBase: number,
  title?: string
): ShellProjectContent {
  const plan = SHELL_DIFFICULTY_PLAN[difficulty] ?? SHELL_DIFFICULTY_PLAN.medium
  const n = Math.min(3, Math.max(1, Math.round(rounds) || 1))
  return {
    title: (title || 'TOP HANGİ BARDAKTA?').trim(),
    rounds: Array.from({ length: n }, (_, i) => {
      const p = plan[i] ?? plan[plan.length - 1]
      return {
        id: `r${seedBase}-${i}`,
        label: `${i + 1}. TUR`,
        speed: p.speed,
        swaps: p.swaps,
        seed: ((seedBase + i * 977) % 99991) + 1
      }
    })
  }
}
