/**
 * Kare bulmaca motoru.
 *
 * AI'dan gelen ipucu + cevap listesini (pozisyon bilgisi olmadan) alır,
 * kelimeleri kesişim kurallarına uyarak ızgaraya yerleştirir, kare numaralarını
 * ekteki referans görseldeki gibi (satır-sütun sırasına göre) atar.
 *
 * Yerleştirme tamamen deterministiktir: aynı içerik her zaman aynı ızgarayı
 * üretir. Böylece önizleme ile MP4 çıktısı birbirinden ayrışmaz.
 */

import { asArray, asObject, asString } from './safe'
import type { CrosswordClue, CrosswordContent, CrosswordValidation, PlacedEntry } from './types'

export interface Cell {
  letter: string
  across: boolean
  down: boolean
  /** kaç kelime bu kareyi kullanıyor */
  crossings: number
}

export type Grid = Map<string, Cell>

const key = (r: number, c: number) => `${r}:${c}`

const LETTER_FIX: Array<[RegExp, string]> = [
  [/i/g, 'İ'],
  [/ı/g, 'I'],
  [/ç/g, 'Ç'],
  [/ğ/g, 'Ğ'],
  [/ö/g, 'Ö'],
  [/ş/g, 'Ş'],
  [/ü/g, 'Ü'],
  [/â/g, 'A']
]

/** Cevabı ızgara formatına getirir: büyük harf, sadece harfler. */
export function normalizeAnswer(input: string): string {
  let out = (input ?? '').trim()
  out = out.replace(/i/g, 'i')
  // Türkçe büyük harf dönüşümü (toLocaleUpperCase('tr') bazı ortamlarda yok)
  for (const [re, to] of LETTER_FIX) out = out.replace(re, to)
  out = out.toUpperCase()
  out = out.replace(/[^A-ZÇĞİÖŞÜ]/g, '')
  return out
}

export interface Placement {
  row: number
  col: number
  direction: 'across' | 'down'
}

/** Bir kelimenin geçerli biçimde yerleştirilip yerleştirilemeyeceğini test eder. */
export function canPlace(
  grid: Grid,
  answer: string,
  row: number,
  col: number,
  direction: 'across' | 'down'
): { ok: boolean; crossings: number } {
  const dr = direction === 'down' ? 1 : 0
  const dc = direction === 'across' ? 1 : 0

  // Baş ve sonun bir öncesi/sonrası boş olmalı
  const before = grid.get(key(row - dr, col - dc))
  const after = grid.get(key(row + dr * answer.length, col + dc * answer.length))
  if (before || after) return { ok: false, crossings: 0 }

  let crossings = 0
  for (let i = 0; i < answer.length; i++) {
    const r = row + dr * i
    const c = col + dc * i
    const cell = grid.get(key(r, c))
    if (cell) {
      if (cell.letter !== answer[i]) return { ok: false, crossings: 0 }
      // Aynı yönde üst üste binmek yasak
      if (direction === 'across' && cell.across) return { ok: false, crossings: 0 }
      if (direction === 'down' && cell.down) return { ok: false, crossings: 0 }
      crossings++
    } else {
      // Yeni kare: dik yönde komşuları boş olmalı (istenmeyen kelime oluşmasın)
      if (direction === 'across') {
        if (grid.get(key(r - 1, c)) || grid.get(key(r + 1, c))) return { ok: false, crossings: 0 }
      } else {
        if (grid.get(key(r, c - 1)) || grid.get(key(r, c + 1))) return { ok: false, crossings: 0 }
      }
    }
  }
  return { ok: true, crossings }
}

export function applyPlacement(
  grid: Grid,
  answer: string,
  placement: Placement
): void {
  const dr = placement.direction === 'down' ? 1 : 0
  const dc = placement.direction === 'across' ? 1 : 0
  for (let i = 0; i < answer.length; i++) {
    const r = placement.row + dr * i
    const c = placement.col + dc * i
    const k = key(r, c)
    const existing = grid.get(k)
    if (existing) {
      existing.crossings += 1
      if (placement.direction === 'across') existing.across = true
      else existing.down = true
    } else {
      grid.set(k, {
        letter: answer[i],
        across: placement.direction === 'across',
        down: placement.direction === 'down',
        crossings: 0
      })
    }
  }
}

export function boundsOf(grid: Grid) {
  let minR = Infinity
  let maxR = -Infinity
  let minC = Infinity
  let maxC = -Infinity
  for (const k of grid.keys()) {
    const [r, c] = k.split(':').map(Number)
    minR = Math.min(minR, r)
    maxR = Math.max(maxR, r)
    minC = Math.min(minC, c)
    maxC = Math.max(maxC, c)
  }
  if (!Number.isFinite(minR)) return { minR: 0, maxR: 0, minC: 0, maxC: 0 }
  return { minR, maxR, minC, maxC }
}

function scoreBounds(grid: Grid): number {
  const { minR, maxR, minC, maxC } = boundsOf(grid)
  const h = maxR - minR + 1
  const w = maxC - minC + 1
  // Kareye yakın ızgaralar ve küçük alan tercih edilir
  const fillBonus = 1 - Math.min(1, (h * w - grid.size) / 200)
  return h * w * (1.6 - fillBonus)
}

/**
 * Tek bir yerleştirme denemesi. Kelime sırası verildiği gibi denenir.
 */
function attemptPlacement(clues: CrosswordClue[]): {
  grid: Grid
  placements: Array<{ clue: CrosswordClue; placement: Placement }>
  failed: CrosswordClue[]
} {
  const grid: Grid = new Map()
  const placements: Array<{ clue: CrosswordClue; placement: Placement }> = []
  const failed: CrosswordClue[] = []
  if (clues.length === 0) return { grid, placements, failed }

  const first = clues[0]
  const firstDirection: 'across' | 'down' = first.direction === 'down' && first.answer.length > 7 ? 'down' : 'across'
  applyPlacement(grid, first.answer, { row: 0, col: 0, direction: firstDirection })
  placements.push({ clue: first, placement: { row: 0, col: 0, direction: firstDirection } })

  for (const clue of clues.slice(1)) {
    let best: { placement: Placement; score: number } | null = null
    for (const [k, cell] of grid.entries()) {
      for (let i = 0; i < clue.answer.length; i++) {
        if (clue.answer[i] !== cell.letter) continue
        const [r, c] = k.split(':').map(Number)
        for (const direction of ['across', 'down'] as const) {
          if (direction === 'across' && cell.across) continue
          if (direction === 'down' && cell.down) continue
          const row = direction === 'down' ? r - i : r
          const col = direction === 'across' ? c - i : c
          const res = canPlace(grid, clue.answer, row, col, direction)
          if (!res.ok) continue
          const { minR, maxR, minC, maxC } = boundsOf(grid)
          const nr0 = Math.min(minR, row)
          const nr1 = Math.max(maxR, row + (direction === 'down' ? clue.answer.length - 1 : 0))
          const nc0 = Math.min(minC, col)
          const nc1 = Math.max(maxC, col + (direction === 'across' ? clue.answer.length - 1 : 0))
          const h = nr1 - nr0 + 1
          const w = nc1 - nc0 + 1
          const area = h * w
          const aspect = Math.abs(h - w)
          const growth = area - (maxR - minR + 1) * (maxC - minC + 1)
          let score = res.crossings * 100 - growth * 0.9 - area * 0.15 - aspect * 2
          // Tercih edilen yön hafif bir bonus alır
          if (direction === clue.direction) score += 4
          if (!best || score > best.score) best = { placement: { row, col, direction }, score }
        }
      }
    }
    if (best) {
      applyPlacement(grid, clue.answer, best.placement)
      placements.push({ clue, placement: best.placement })
    } else {
      failed.push(clue)
    }
  }
  return { grid, placements, failed }
}

/**
 * Kelimeleri ızgaraya yerleştirir. Deterministik çoklu deneme (restart)
 * yaparak en derli toplu ve en çok kesişen yerleşimi seçer.
 */
export function buildCrossword(clues: CrosswordClue[]): CrosswordValidation {
  const usable = asArray<CrosswordClue>(clues)
    .map((c) => ({ ...asObject(c, { id: '', direction: 'across' as const, number: 0, clue: '', answer: '' }), answer: normalizeAnswer(asString(c?.answer)), clue: asString(c?.clue).trim() }))
    .filter((c) => c.answer.length >= 2)

  const skipped: string[] = []
  const normalized: CrosswordClue[] = []
  for (const c of usable) {
    if (c.answer.length > 14) {
      skipped.push(c.clue || c.answer)
      continue
    }
    normalized.push(c)
  }

  if (normalized.length === 0) {
    return { ok: false, rows: 0, cols: 0, entries: [], unplaced: skipped, conflicts: [], emptyCells: 0 }
  }

  // Deneme sıraları: deterministik ama çeşitli (seed'li karıştırma).
  const baseOrder = [...normalized].sort((a, b) => b.answer.length - a.answer.length)
  const orders: CrosswordClue[][] = [baseOrder]
  let seed = 20240611
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    return seed / 0x7fffffff
  }
  for (let n = 0; n < 24; n++) {
    const shuffled = [...baseOrder].sort((a, b) => b.answer.length - a.answer.length + (rand() - 0.5) * 4)
    orders.push(shuffled)
  }

  let bestResult: ReturnType<typeof attemptPlacement> | null = null
  let bestScore = -Infinity
  for (const order of orders) {
    const result = attemptPlacement(order)
    const placedCount = result.placements.length
    const crossings = countCrossings(result.placements)
    const { minR, maxR, minC, maxC } = boundsOf(result.grid)
    const h = maxR - minR + 1
    const w = maxC - minC + 1
    const area = h * w
    const fill = placedCount / Math.max(1, normalized.length)
    const score =
      fill * 1000 + crossings * 45 - area * 1.2 - Math.abs(h - w) * 6 + (h <= 11 && w <= 11 ? 60 : 0)
    if (score > bestScore) {
      bestScore = score
      bestResult = result
    }
    if (placedCount === normalized.length && result.failed.length === 0) {
      // Tam yerleşim: yalnızca çok daha iyi bir skor varsa devam et
      // v1.0.7: tam ad cevapları (FATIHTERIM gibi 10-12 harf) için sınır 12
      if (crossings >= Math.min(3, normalized.length - 1) && h <= 12 && w <= 12) {
        // yeterince iyi, kalan denemeleri atla
        const remainingBetter = false
        if (!remainingBetter) break
      }
    }
  }

  const result = bestResult ?? { grid: new Map(), placements: [], failed: normalized }
  const { grid, placements } = result
  const failedClues = result.failed

  // Normalize et
  const { minR, minC } = boundsOf(grid)
  const normalizedCells = new Map<string, Cell>()
  for (const [k, cell] of grid.entries()) {
    const [r, c] = k.split(':').map(Number)
    normalizedCells.set(key(r - minR, c - minC), cell)
  }
  const b = boundsOf(normalizedCells)
  const rows = b.maxR - b.minR + 1
  const cols = b.maxC - b.minC + 1

  const placedEntries: PlacedEntry[] = placements.map(({ clue, placement }) => ({
    id: clue.id,
    direction: placement.direction,
    number: 0,
    clue: clue.clue,
    answer: clue.answer,
    row: placement.row - minR,
    col: placement.col - minC,
    valid: true
  }))

  // Numaralandırma: satır-major, kare başlangıçlarında artan numara
  const uniqueStarts = Array.from(
    new Map(placedEntries.map((e) => [`${e.row}:${e.col}`, { row: e.row, col: e.col }])).values()
  ).sort((a, b2) => a.row - b2.row || a.col - b2.col)
  const numberFor = new Map<string, number>()
  uniqueStarts.forEach((s, i) => numberFor.set(`${s.row}:${s.col}`, i + 1))
  for (const e of placedEntries) e.number = numberFor.get(`${e.row}:${e.col}`) ?? 0

  // Kesişim doğrulaması
  const conflicts: string[] = []
  for (let i = 0; i < placedEntries.length; i++) {
    for (let j = i + 1; j < placedEntries.length; j++) {
      const a = placedEntries[i]
      const b2 = placedEntries[j]
      if (a.direction === b2.direction) continue
      const horiz = a.direction === 'across' ? a : b2
      const vert = a.direction === 'across' ? b2 : a
      if (
        verticalIntersects(horiz, vert) &&
        horiz.answer[vert.col - horiz.col] !== vert.answer[horiz.row - vert.row]
      ) {
        conflicts.push(`${a.clue} ⇄ ${b2.clue}`)
        a.valid = false
      }
    }
  }

  const unplaced = [...failedClues.map((c) => c.clue || c.answer), ...skipped]
  return {
    ok: unplaced.length === 0 && conflicts.length === 0 && placedEntries.length > 0,
    rows,
    cols,
    entries: placedEntries.sort((x, y) => x.number - y.number || (x.direction === 'across' ? -1 : 1)),
    unplaced,
    conflicts,
    emptyCells: rows * cols - grid.size
  }
}

function countCrossings(placements: Array<{ clue: CrosswordClue; placement: Placement }>): number {
  let count = 0
  for (let i = 0; i < placements.length; i++) {
    for (let j = i + 1; j < placements.length; j++) {
      const a = placements[i]
      const b = placements[j]
      if (a.placement.direction === b.placement.direction) continue
      const h = a.placement.direction === 'across' ? a : b
      const v = a.placement.direction === 'across' ? b : a
      const hCol1 = h.placement.col + h.clue.answer.length - 1
      const vRow1 = v.placement.row + v.clue.answer.length - 1
      if (
        v.placement.col >= h.placement.col &&
        v.placement.col <= hCol1 &&
        h.placement.row >= v.placement.row &&
        h.placement.row <= vRow1
      ) {
        count++
      }
    }
  }
  return count
}

function verticalIntersects(h: PlacedEntry, v: PlacedEntry): boolean {
  const hRow = h.row
  const hCol0 = h.col
  const hCol1 = h.col + h.answer.length - 1
  const vCol = v.col
  const vRow0 = v.row
  const vRow1 = v.row + v.answer.length - 1
  return vCol >= hCol0 && vCol <= hCol1 && hRow >= vRow0 && hRow <= vRow1
}

export interface CrosswordGrid {
  rows: number
  cols: number
  cells: Array<{
    row: number
    col: number
    letter: string
    number: number | null
    entries: string[]
  }>
}

/** Doğrulanmış bulmacadan çizilecek ızgarayı üretir. */
export function materializeGrid(validation: CrosswordValidation): CrosswordGrid {
  const cellMap = new Map<string, { letter: string; entries: string[]; number: number | null }>()

  for (const entry of validation.entries) {
    const dr = entry.direction === 'down' ? 1 : 0
    const dc = entry.direction === 'across' ? 1 : 0
    for (let i = 0; i < entry.answer.length; i++) {
      const r = entry.row + dr * i
      const c = entry.col + dc * i
      const k = key(r, c)
      const existing = cellMap.get(k)
      if (existing) {
        existing.entries.push(entry.id)
      } else {
        cellMap.set(k, { letter: entry.answer[i], entries: [entry.id], number: null })
      }
    }
    // Numara kare başına
    const startKey = key(entry.row, entry.col)
    const cell = cellMap.get(startKey)
    if (cell && cell.number === null) cell.number = entry.number
  }

  const cells: CrosswordGrid['cells'] = []
  for (const [k, v] of cellMap.entries()) {
    const [row, col] = k.split(':').map(Number)
    cells.push({ row, col, letter: v.letter, number: v.number, entries: v.entries })
  }
  cells.sort((a, b) => a.row - b.row || a.col - b.col)
  return { rows: validation.rows, cols: validation.cols, cells }
}

/** Metni ipucu listesi için kısaltır. */
export function clampClue(text: string, max = 90): string {
  const t = (text ?? '').trim()
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`
}

/** İçerik doğrulama: AI çıktısı eksik/hatalıysa editörü uyarır. */
export function validateCrosswordContent(content: CrosswordContent): string[] {
  const problems: string[] = []
  if (!content.title?.trim()) problems.push('Başlık boş.')
  if (!content.clues?.length) problems.push('Hiç ipucu yok.')
  const seen = new Set<string>()
  content.clues?.forEach((c, i) => {
    const answer = normalizeAnswer(c.answer)
    if (answer.length < 3) problems.push(`${i + 1}. ipucunun cevabı çok kısa ("${c.answer}").`)
    if (seen.has(answer)) problems.push(`Tekrarlanan cevap: "${c.answer}".`)
    seen.add(answer)
    if (!c.clue?.trim()) problems.push(`${i + 1}. ipucu metni boş.`)
  })
  const across = content.clues?.filter((c) => c.direction === 'across').length ?? 0
  const down = content.clues?.filter((c) => c.direction === 'down').length ?? 0
  if (across < 2) problems.push('En az 2 yatay (across) ipucu gerekli.')
  if (down < 2) problems.push('En az 2 dikey (down) ipucu gerekli.')
  return problems
}

/**
 * Bulmaca içeriğini video/önizleme için hazırlar.
 * Yerleşemeyen ipuçları zaman çizelgesinden ve ipucu listesinden çıkarılır;
 * böylece ekranda her zaman ızgarada gerçekten var olan kelimeler gösterilir.
 */
export function prepareCrossword(content: CrosswordContent): {
  validation: CrosswordValidation
  clues: CrosswordClue[]
  grid: CrosswordGrid
} {
  const safeClues = asArray<CrosswordClue>(content?.clues)
  const validation = buildCrossword(safeClues)
  const placeableIds = new Set(validation.entries.map((e) => e.id))
  const clues = safeClues
    .filter((c) => placeableIds.has(c.id))
    .map((c) => {
      const entry = validation.entries.find((e) => e.id === c.id)
      return { ...c, number: entry?.number ?? 0, direction: entry?.direction ?? c.direction }
    })
    .sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
  return { validation, clues, grid: materializeGrid(validation) }
}

/** Izgara boyutu (kare hücre) — 1080x1920 tuvaline sığacak şekilde. */
export function fittingCellSize(rows: number, cols: number, maxWidth: number, maxHeight: number): number {
  if (rows <= 0 || cols <= 0) return 60
  return Math.floor(Math.min(maxWidth / cols, maxHeight / rows))
}
