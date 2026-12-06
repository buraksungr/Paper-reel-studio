/**
 * v1.6.0 — MİNİ SUDOKU (4×4): YEREL ÜRETİCİ + TEK ÇÖZÜM KANITI.
 *
 * TAMAMEN YERELDİR (₺0): yapay zekâ YOK, internet YOK.
 *
 * ÜRETİM AKIŞI:
 *   1) Geçerli bir TAM ızgara kurulur (temel desen + rakam/satır/sütun
 *      permütasyonları) → her satır, her sütun ve her 2×2 kutu 1-4 içerir.
 *   2) Hücreler rastgele sırayla SİLİNİR; her silme adımı `countSolutions()`
 *      ile denetlenir. Çözüm sayısı 1'den fazlaya çıkıyorsa silme GERİ ALINIR.
 *   3) Hedef ipucu sayısına inildiğinde bulmaca hazırdır ve çözümünün TEK
 *      olduğu KANITLANMIŞTIR.
 *
 * Yani ekrana giden her bulmaca kodda doğrulanmıştır; belirsiz (çok çözümlü)
 * bulmaca üretilemez. Deterministiktir: aynı tohum → aynı bulmacalar.
 *
 * Zorluk yalnızca İPUCU SAYISINI değiştirir (Kolay çok ipucu, Ultra az).
 * Bu şablonda öğe SESLENDİRMESİ YOKTUR (kavram cümlesi + kapanış hariç).
 */
import type { Difficulty, SudokuItem } from './types'
import { seededRandom } from './sequence'
import { asArray, asNumber } from './safe'

/** Izgara kenarı (4×4). */
export const SUDOKU_SIZE = 4
/** Toplam hücre sayısı. */
export const SUDOKU_CELLS = SUDOKU_SIZE * SUDOKU_SIZE
/** Kutu (2×2) kenarı. */
export const SUDOKU_BOX = 2
/** Rakamlar 1..4 (0 = boş). */
export const SUDOKU_DIGITS = [1, 2, 3, 4]

/** Video: hücrelerin tek tek dolma süresi (saniye). */
export const SUDOKU_FILL_SECONDS = 0.34
/** Video: ızgara tamamlandıktan sonra yeşile dönmeden önceki bekleme (saniye). */
export const SUDOKU_SETTLE_SECONDS = 0.5

/** Geçerli temel ızgara (satır satır). */
const BASE_GRID: readonly number[] = [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1]

/** Hücrenin kutu indeksi (0..3). */
export function sudokuBoxOf(index: number): number {
  const row = Math.floor(index / SUDOKU_SIZE)
  const col = index % SUDOKU_SIZE
  return Math.floor(row / SUDOKU_BOX) * SUDOKU_BOX + Math.floor(col / SUDOKU_BOX)
}

/** Hücrenin satır/sütun indeksi. */
export function sudokuRowOf(index: number): number {
  return Math.floor(index / SUDOKU_SIZE)
}
export function sudokuColOf(index: number): number {
  return index % SUDOKU_SIZE
}

/** Ham diziyi 16 hücrelik güvenli ızgaraya çevirir (geçersiz hücre → 0). */
export function sanitizeSudokuGrid(raw: unknown): number[] {
  const list = asArray<unknown>(raw).slice(0, SUDOKU_CELLS)
  const grid: number[] = []
  for (let i = 0; i < SUDOKU_CELLS; i++) {
    const n = Math.round(asNumber(list[i], 0))
    grid.push(n >= 1 && n <= SUDOKU_SIZE ? n : 0)
  }
  return grid
}

/** Verilen (kısmi) ızgara sudoku kurallarına uyuyor mu? (çakışma yok) */
export function isValidSudokuGrid(grid: number[]): boolean {
  const xs = sanitizeSudokuGrid(grid)
  const seen = [new Set<number>(), new Set<number>(), new Set<number>(), new Set<number>()]
  const cols = [new Set<number>(), new Set<number>(), new Set<number>(), new Set<number>()]
  const boxes = [new Set<number>(), new Set<number>(), new Set<number>(), new Set<number>()]
  for (let i = 0; i < SUDOKU_CELLS; i++) {
    const v = xs[i]
    if (v === 0) continue
    const row = sudokuRowOf(i)
    const col = sudokuColOf(i)
    const box = sudokuBoxOf(i)
    if (seen[row].has(v) || cols[col].has(v) || boxes[box].has(v)) return false
    seen[row].add(v)
    cols[col].add(v)
    boxes[box].add(v)
  }
  return true
}

/** Izgara TAMAMEN dolu ve kurallara uygun mu? */
export function isCompleteSudokuGrid(grid: number[]): boolean {
  const xs = sanitizeSudokuGrid(grid)
  if (xs.some((v) => v === 0)) return false
  if (!isValidSudokuGrid(xs)) return false
  for (let row = 0; row < SUDOKU_SIZE; row++) {
    const set = new Set<number>()
    for (let col = 0; col < SUDOKU_SIZE; col++) set.add(xs[row * SUDOKU_SIZE + col])
    if (set.size !== SUDOKU_SIZE) return false
  }
  return true
}

/* ------------------------------------------------------------------ */
/* ÇÖZÜCÜ                                                              */
/* ------------------------------------------------------------------ */

/**
 * Çözüm sayar; `limit`'e ulaşınca durur (teklik kanıtı için limit=2 yeter).
 * Backtracking + satır/sütun/kutu maskeleri: 4×4 için mikrosaniyeler.
 */
export function countSolutions(grid: number[], limit = 2): number {
  const puzzle = sanitizeSudokuGrid(grid)
  if (!isValidSudokuGrid(puzzle)) return 0
  const rowMask = [0, 0, 0, 0]
  const colMask = [0, 0, 0, 0]
  const boxMask = [0, 0, 0, 0]
  const cells = puzzle.slice()
  for (let i = 0; i < SUDOKU_CELLS; i++) {
    const v = cells[i]
    if (v === 0) continue
    const bit = 1 << v
    rowMask[sudokuRowOf(i)] |= bit
    colMask[sudokuColOf(i)] |= bit
    boxMask[sudokuBoxOf(i)] |= bit
  }
  let count = 0
  const walk = (index: number): boolean => {
    if (index >= SUDOKU_CELLS) {
      count++
      return count >= limit // true = erken dur
    }
    if (cells[index] !== 0) return walk(index + 1)
    const row = sudokuRowOf(index)
    const col = sudokuColOf(index)
    const box = sudokuBoxOf(index)
    const blocked = rowMask[row] | colMask[col] | boxMask[box]
    for (const digit of SUDOKU_DIGITS) {
      const bit = 1 << digit
      if (blocked & bit) continue
      cells[index] = digit
      rowMask[row] |= bit
      colMask[col] |= bit
      boxMask[box] |= bit
      if (walk(index + 1)) return true
      cells[index] = 0
      rowMask[row] &= ~bit
      colMask[col] &= ~bit
      boxMask[box] &= ~bit
    }
    return false
  }
  walk(0)
  return count
}

/** Tek çözüm varsa o çözümü döner, yoksa null. */
export function solveSudoku(grid: number[]): number[] | null {
  const puzzle = sanitizeSudokuGrid(grid)
  if (countSolutions(puzzle, 2) !== 1) return null
  const rowMask = [0, 0, 0, 0]
  const colMask = [0, 0, 0, 0]
  const boxMask = [0, 0, 0, 0]
  const cells = puzzle.slice()
  for (let i = 0; i < SUDOKU_CELLS; i++) {
    const v = cells[i]
    if (v === 0) continue
    const bit = 1 << v
    rowMask[sudokuRowOf(i)] |= bit
    colMask[sudokuColOf(i)] |= bit
    boxMask[sudokuBoxOf(i)] |= bit
  }
  let found: number[] | null = null
  const walk = (index: number): boolean => {
    if (index >= SUDOKU_CELLS) {
      found = cells.slice()
      return true
    }
    if (cells[index] !== 0) return walk(index + 1)
    const row = sudokuRowOf(index)
    const col = sudokuColOf(index)
    const box = sudokuBoxOf(index)
    const blocked = rowMask[row] | colMask[col] | boxMask[box]
    for (const digit of SUDOKU_DIGITS) {
      const bit = 1 << digit
      if (blocked & bit) continue
      cells[index] = digit
      rowMask[row] |= bit
      colMask[col] |= bit
      boxMask[box] |= bit
      if (walk(index + 1)) return true
      cells[index] = 0
      rowMask[row] &= ~bit
      colMask[col] &= ~bit
      boxMask[box] &= ~bit
    }
    return false
  }
  walk(0)
  return found
}

/* ------------------------------------------------------------------ */
/* ÜRETİCİ                                                             */
/* ------------------------------------------------------------------ */

/** Geçerli bir TAM ızgara kurar (temel desen + permütasyonlar). */
export function makeSudokuSolution(rand: () => number): number[] {
  // rakam permütasyonu
  const digits = SUDOKU_DIGITS.slice()
  for (let i = digits.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = digits[i]
    digits[i] = digits[j]
    digits[j] = tmp
  }
  // satır bantları (0-1 ve 2-3) kendi içinde ve aralarında yer değiştirebilir
  const bands = [0, 1]
  if (rand() < 0.5) bands.reverse()
  const bandSwap = [rand() < 0.5, rand() < 0.5]
  // sütun yığınları
  const stacks = [0, 1]
  if (rand() < 0.5) stacks.reverse()
  const stackSwap = [rand() < 0.5, rand() < 0.5]

  const grid: number[] = new Array(SUDOKU_CELLS).fill(0)
  for (let row = 0; row < SUDOKU_SIZE; row++) {
    const band = bands[Math.floor(row / SUDOKU_BOX)]
    const inBand = bandSwap[band] ? SUDOKU_BOX - 1 - (row % SUDOKU_BOX) : row % SUDOKU_BOX
    const sourceRow = band * SUDOKU_BOX + inBand
    for (let col = 0; col < SUDOKU_SIZE; col++) {
      const stack = stacks[Math.floor(col / SUDOKU_BOX)]
      const inStack = stackSwap[stack] ? SUDOKU_BOX - 1 - (col % SUDOKU_BOX) : col % SUDOKU_BOX
      const sourceCol = stack * SUDOKU_BOX + inStack
      grid[row * SUDOKU_SIZE + col] = digits[BASE_GRID[sourceRow * SUDOKU_SIZE + sourceCol] - 1]
    }
  }
  return grid
}

/** Zorluk → ipucu sayısı (4×4'te tek çözüm için en az 4 ipucu gerekir). */
export function sudokuGivensFor(difficulty: Difficulty | string): number {
  switch (difficulty) {
    case 'easy':
      return 9
    case 'medium':
      return 8
    case 'hard':
      return 7
    case 'ultra':
      return 6
    default:
      return 8
  }
}

/** Minimum ipucu (bunun altına inilirse bulmaca belirsizleşir). */
export const SUDOKU_MIN_GIVENS = 4

export interface SudokuVerdict {
  ok: boolean
  reason: string
  puzzle: number[]
  solution: number[]
}

/**
 * Bulmacayı DOĞRULAR: kurallara uygun olmalı, ÇÖZÜMÜ TEK olmalı ve dosyadan
 * gelen çözüm (varsa) kodda bulunan çözümle birebir örtüşmeli.
 */
export function verifySudokuItem(puzzleRaw: unknown, solutionRaw: unknown = null): SudokuVerdict {
  const puzzle = sanitizeSudokuGrid(puzzleRaw)
  const givens = puzzle.filter((v) => v !== 0).length
  if (givens < SUDOKU_MIN_GIVENS) {
    return { ok: false, reason: `En az ${SUDOKU_MIN_GIVENS} ipucu gerekir (${givens} verildi)`, puzzle, solution: [] }
  }
  if (givens >= SUDOKU_CELLS) {
    return { ok: false, reason: 'Bulmacada boş hücre kalmamış', puzzle, solution: [] }
  }
  if (!isValidSudokuGrid(puzzle)) {
    return { ok: false, reason: 'İpuçları sudoku kurallarını çiğniyor (satır/sütun/kutu çakışması)', puzzle, solution: [] }
  }
  const solutions = countSolutions(puzzle, 2)
  if (solutions === 0) {
    return { ok: false, reason: 'Çözümsüz bulmaca', puzzle, solution: [] }
  }
  if (solutions > 1) {
    return { ok: false, reason: 'Belirsiz bulmaca: birden fazla çözümü var', puzzle, solution: [] }
  }
  const solution = solveSudoku(puzzle) ?? []
  const given = sanitizeSudokuGrid(solutionRaw)
  if (solutionRaw !== null && solutionRaw !== undefined && asArray<unknown>(solutionRaw).length > 0) {
    if (given.join(',') !== solution.join(',')) {
      return { ok: false, reason: 'Dosyadaki çözüm doğru çözümle örtüşmüyor', puzzle, solution }
    }
  }
  return { ok: true, reason: '', puzzle, solution }
}

/**
 * `count` adet TEK ÇÖZÜMLÜ bulmaca üretir. Aynı videoda bulmaca TEKRAR ETMEZ
 * (imza kümesi) ve `avoid` listesindeki (Kullanıldı geçmişi + Pin) bulmacalar atlanır.
 */
export function generateSudokuItems(
  count: number,
  difficulty: Difficulty | string,
  avoid: Iterable<string> = [],
  seed = 1
): SudokuItem[] {
  const want = Math.max(0, Math.min(12, Math.round(count) || 0))
  if (want === 0) return []
  const givens = sudokuGivensFor(difficulty)
  const blocked = new Set([...avoid].map((k) => String(k).replace(/\s+/g, '')))
  const seen = new Set<string>()
  const rand = seededRandom(seed * 104729 + 7)
  const out: SudokuItem[] = []

  for (let guard = 0; guard < want * 40 && out.length < want; guard++) {
    const solution = makeSudokuSolution(rand)
    const puzzle = digHoles(solution, givens, rand)
    if (!puzzle) continue
    const signature = puzzle.join('')
    if (seen.has(signature) || blocked.has(signature)) continue
    const verdict = verifySudokuItem(puzzle)
    if (!verdict.ok) continue
    seen.add(signature)
    out.push({
      id: `sd${out.length + 1}`,
      puzzle: verdict.puzzle,
      solution: verdict.solution,
      givens: verdict.puzzle.filter((v) => v !== 0).length
    })
  }
  return out
}

/**
 * Tam ızgaradan hücre siler; her adımda TEK ÇÖZÜM korunur.
 * Hedef ipucu sayısına inilemezse (belirsizlik engeli) ulaşılabilen en düşük ipucu sayısıyla döner.
 */
function digHoles(solution: number[], targetGivens: number, rand: () => number): number[] | null {
  const puzzle = solution.slice()
  const order = Array.from({ length: SUDOKU_CELLS }, (_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = order[i]
    order[i] = order[j]
    order[j] = tmp
  }
  let givens = SUDOKU_CELLS
  const goal = Math.max(SUDOKU_MIN_GIVENS, Math.min(SUDOKU_CELLS - 1, Math.round(targetGivens)))
  for (const index of order) {
    if (givens <= goal) break
    const backup = puzzle[index]
    if (backup === 0) continue
    puzzle[index] = 0
    if (countSolutions(puzzle, 2) !== 1) {
      puzzle[index] = backup // silme bulmacayı belirsizleştirdi → geri al
      continue
    }
    givens--
  }
  return givens <= goal + 2 ? puzzle : null
}

/** Ham kaydı güvenli SudokuItem'e çevirir (geçersizse null). */
export function normalizeSudokuItem(raw: unknown, index = 0): SudokuItem | null {
  const rec = (raw ?? {}) as Record<string, unknown>
  const puzzleSource = Array.isArray(rec.puzzle) ? rec.puzzle : Array.isArray(rec.grid) ? rec.grid : Array.isArray(rec.cells) ? rec.cells : null
  if (!puzzleSource) return null
  const verdict = verifySudokuItem(puzzleSource, rec.solution ?? null)
  if (!verdict.ok) return null
  return {
    id: typeof rec.id === 'string' && rec.id.trim() ? rec.id : `sd${index + 1}`,
    puzzle: verdict.puzzle,
    solution: verdict.solution,
    givens: verdict.puzzle.filter((v) => v !== 0).length
  }
}

/**
 * Hücre metnini sayıya çevirir: 1-4 değer, `0 . - – — ? x X * _` ve boş hücre
 * işaretleri 0, tanınamayan metin 0 (ısrarcı değil — ızgara denetimi ayrıca
 * kuralları ve tek çözümü doğrular).
 */
function sudokuCellFromToken(token: unknown): number {
  const text = String(token ?? '').trim()
  if (!text) return 0
  if (/^[1-9]$/.test(text)) return Number(text)
  const digits = text.replace(/[^0-9]/g, '')
  return /^[1-9]$/.test(digits) ? Number(digits) : 0
}

/**
 * Metin/ızgara hücresini 16 hücrelik listeye çözer. Hatalı biçimde `null`
 * döner (sessizce yanlış ızgara üretmez).
 *
 * Kabul edilen biçimler:
 *   • dizi: `[4,0,0,1,…]` (16 öğe)
 *   • ayraçlı metin: `0 2 0 1 3 0 0 2 …` (boşluk / virgül / noktalı virgül / |)
 *   • bitişik metin: `42310014…` ya da boş yerine `.`/`-`/`?`/`x`: `4.31..14…`
 */
export function parseSudokuCells(raw: unknown): number[] | null {
  if (Array.isArray(raw)) {
    return raw.length === SUDOKU_CELLS ? sanitizeSudokuGrid(raw) : null
  }
  const text = String(raw ?? '').trim()
  if (!text) return null
  const tokens = text.split(/[\s,;|]+/).filter((t) => t.length > 0)
  if (tokens.length === SUDOKU_CELLS) return sanitizeSudokuGrid(tokens.map(sudokuCellFromToken))
  const flat = Array.from(text.replace(/[\s,;|]/g, ''))
  if (flat.length === SUDOKU_CELLS) return sanitizeSudokuGrid(flat.map(sudokuCellFromToken))
  return null
}

/**
 * Dosya satırından bulmaca kurar. Biçim: 16 hücre, satır satır; boş hücre
 * için `0`, `-`, `.` ya da boş bırakılabilir. Çözüm sütunu varsa DOĞRULANIR.
 */
export function sudokuItemFromRow(
  puzzleRaw: unknown,
  solutionRaw: unknown = '',
  index = 0
): { item: SudokuItem | null; reason: string } {
  const puzzle = parseSudokuCells(puzzleRaw)
  if (!puzzle) {
    return { item: null, reason: `Bulmaca tam ${SUDOKU_CELLS} hücre olmalı (boşluk ya da . - ? x ile)` }
  }
  const solutionText = String(solutionRaw ?? '').trim()
  if (solutionText && !parseSudokuCells(solutionText)) {
    return { item: null, reason: `Çözüm sütunu tam ${SUDOKU_CELLS} hücre olmalı` }
  }
  const verdict = verifySudokuItem(puzzle, solutionText ? parseSudokuCells(solutionText) : null)
  if (!verdict.ok) return { item: null, reason: verdict.reason }
  return {
    item: {
      id: `sd${index + 1}`,
      puzzle: verdict.puzzle,
      solution: verdict.solution,
      givens: verdict.puzzle.filter((v) => v !== 0).length
    },
    reason: ''
  }
}

/** Hücrenin videoda kaçıncı sırada dolacağı (satır satır, boşlar). */
export function sudokuFillOrder(puzzle: number[]): number[] {
  const xs = sanitizeSudokuGrid(puzzle)
  const order: number[] = []
  for (let i = 0; i < SUDOKU_CELLS; i++) {
    if (xs[i] === 0) order.push(i)
  }
  return order
}
