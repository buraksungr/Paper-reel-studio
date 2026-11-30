/**
 * Çengel Bulmaca (Arrowword) motoru — gazete bulmaca sayfası estetiği.
 *
 * Klasik çengel bulmacada ipuçları ızgaranın İÇİNDEKİ kutucuklarda yazar ve
 * her kutucuktan cevap hücrelerine doğru bir ok çıkar. Bu modül:
 *
 *  1) Kelimeleri kesişim kurallarıyla yerleştirir (puzzle.ts motoru yeniden
 *     kullanılır → deterministik, test edilmiş yerleşim).
 *  2) Her kelime için ızgara içinde bir İPUCU HÜCRESİ seçer (cevabın hemen
 *     öncesi tercih edilir; doluysa sonu, o da doluysa en yakın boş komşu).
 *  3) İpucu hücresinden cevap hücrelerine bakan ok yönünü hesaplar
 *     (→ ↓ ← ↑ ve çapraz/kırık oklar).
 *  4) Sol üstte isteğe bağlı FOTOĞRAF karesi ayırır; fotoğraf yoksa o alan
 *     bulmacaya dahil edilir (kaydırma yapılmaz).
 *
 * Çıktı tamamen deterministiktir: aynı içerik → aynı ızgara. Böylece canlı
 * önizleme ile MP4 çıktısı birebir aynı görünür.
 */

import { asArray, asNumber, asString } from './safe'
import { buildCrossword, normalizeAnswer } from './puzzle'
import type { ArrowDirection, ArrowEntry, ArrowwordContent, CrosswordClue } from './types'

/* ------------------------------------------------------------------ */
/* Tipler                                                              */
/* ------------------------------------------------------------------ */

export interface ArrowLetterCell {
  row: number
  col: number
  letter: string
  /** Bu hücreyi kullanan kelime(ler) — kesişimlerde birden fazla */
  entries: string[]
  /** Kare numarası (gazete bulmacasındaki gibi) */
  number: number | null
}

export interface ArrowClueCell {
  /** Bağlı olduğu kelime */
  id: string
  row: number
  col: number
  clue: string
  answer: string
  /** Ok sembolü: ipucu hücresinden cevap hücrelerine (→ ↓ ↘ …) */
  arrowGlyph: string
  /** Cevabın ilk hücresi */
  targetRow: number
  targetCol: number
  /** Cevap hücrelerinin ilerleme yönü */
  direction: ArrowDirection
  /** Kelime sırası (1'den başlar) */
  number: number
}

export interface ArrowPhotoBox {
  row: number
  col: number
  rows: number
  cols: number
  /** Okun bağlandığı cevap hücresi (ilk kelime) */
  targetRow: number
  targetCol: number
  arrowGlyph: string
}

export interface ArrowwordLayout {
  rows: number
  cols: number
  letters: ArrowLetterCell[]
  clues: ArrowClueCell[]
  photo?: ArrowPhotoBox
  /** Yerleşemeyen ipuçları (editörde uyarı olarak gösterilir) */
  unplaced: string[]
  /** Video sırasına göre çözülecek kelimeler (her biri bir "öğe") */
  order: Array<{
    id: string
    clue: string
    answer: string
    direction: ArrowDirection
    row: number
    col: number
    clueRow: number
    clueCol: number
    arrowGlyph: string
    number: number
    /** Cevap hücrelerinin mutlak koordinatları (ok yönünde sıralı) */
    cells: Array<{ row: number; col: number; letter: string }>
  }>
}

/* ------------------------------------------------------------------ */
/* Yardımcılar                                                         */
/* ------------------------------------------------------------------ */

const key = (r: number, c: number) => `${r}:${c}`

/** Ok yönü → hücre adımları */
export function arrowDelta(dir: ArrowDirection): { dr: number; dc: number } {
  switch (dir) {
    case 'right':
      return { dr: 0, dc: 1 }
    case 'left':
      return { dr: 0, dc: -1 }
    case 'down':
      return { dr: 1, dc: 0 }
    default:
      return { dr: -1, dc: 0 }
  }
}

/** Ok sembolleri (ana yönler + çaprazlar) */
export const ARROW_GLYPH: Record<string, string> = {
  right: '→',
  left: '←',
  down: '↓',
  up: '↑',
  'down-right': '↘',
  'down-left': '↙',
  'up-right': '↗',
  'up-left': '↖'
}

/** İki hücre arasındaki yön (ok çizimi için) */
export function arrowBetween(fromRow: number, fromCol: number, toRow: number, toCol: number): string {
  const dr = Math.sign(toRow - fromRow)
  const dc = Math.sign(toCol - fromCol)
  if (dr === 0 && dc > 0) return ARROW_GLYPH.right
  if (dr === 0 && dc < 0) return ARROW_GLYPH.left
  if (dr > 0 && dc === 0) return ARROW_GLYPH.down
  if (dr < 0 && dc === 0) return ARROW_GLYPH.up
  if (dr > 0 && dc > 0) return ARROW_GLYPH['down-right']
  if (dr > 0 && dc < 0) return ARROW_GLYPH['down-left']
  if (dr < 0 && dc > 0) return ARROW_GLYPH['up-right']
  return ARROW_GLYPH['up-left']
}

function toCrosswordDirection(dir: ArrowDirection): 'across' | 'down' {
  return dir === 'down' || dir === 'up' ? 'down' : 'across'
}

/** Giriş içeriğini güvenli şemaya çeker (yarım/bozuk veri çökme üretmez). */
export function sanitizeArrowEntries(content: unknown): ArrowEntry[] {
  const raw = asArray<Record<string, unknown>>((content as { entries?: unknown })?.entries)
  const out: ArrowEntry[] = []
  const seen = new Set<string>()
  raw.forEach((r, i) => {
    const answer = normalizeAnswer(asString(r?.answer))
    const clue = asString(r?.clue).trim()
    if (answer.length < 2 || !clue) return
    const dirRaw = asString(r?.direction, 'right')
    const direction: ArrowDirection =
      dirRaw === 'down' || dirRaw === 'left' || dirRaw === 'up' ? (dirRaw as ArrowDirection) : 'right'
    const id = asString(r?.id, `a${i + 1}`) || `a${i + 1}`
    const uid = seen.has(id) ? `${id}-${i}` : id
    seen.add(uid)
    out.push({ id: uid, clue, answer, direction })
  })
  return out.slice(0, 10)
}

/* ------------------------------------------------------------------ */
/* Kompakt yerleşim seçimi                                             */
/* ------------------------------------------------------------------ */

const flip = (d: 'across' | 'down'): 'across' | 'down' => (d === 'across' ? 'down' : 'across')

function cluesFor(entries: ArrowEntry[], variant: number): CrosswordClue[] {
  return entries.map((e, i) => {
    let dir = toCrosswordDirection(e.direction)
    switch (variant) {
      case 1:
        if (i % 2 === 1) dir = flip(dir)
        break
      case 2:
        if (i % 2 === 0) dir = flip(dir)
        break
      case 3:
        dir = i % 3 === 0 ? 'across' : 'down'
        break
      case 4:
        dir = i % 3 === 0 ? 'down' : 'across'
        break
      case 5:
        dir = i % 4 === 0 || i % 4 === 3 ? 'across' : 'down'
        break
      case 6:
        dir = i % 4 === 1 || i % 4 === 2 ? 'across' : 'down'
        break
      case 7:
        // Yarısı yatay yarısı dikey (çengel bulmacanın klasik dengesi)
        dir = i < Math.ceil(entries.length / 2) ? 'across' : 'down'
        break
      default:
        break
    }
    return { id: e.id, direction: dir, number: 0, clue: e.clue, answer: e.answer }
  })
}

/** Denenen yön varyantı sayısı (deterministik; hepsi aynı girdiden üretilir) */
const LAYOUT_VARIANTS = 8

/**
 * Yerleşim varyantları arasından en kompakt olanı seçer.
 * Skor: çok yerleşen kelime + dar sütun sayısı + küçük alan (deterministik;
 * eşitlikte ilk varyant kazanır).
 */
function bestCompactPlacement(entries: ArrowEntry[]): ReturnType<typeof buildCrossword> {
  let best: ReturnType<typeof buildCrossword> | null = null
  let bestScore = -Infinity
  for (let variant = 0; variant < LAYOUT_VARIANTS; variant++) {
    const v = buildCrossword(cluesFor(entries, variant))
    if (!v.entries.length) continue
    const cols = Math.max(1, v.cols)
    const rows = Math.max(1, v.rows)
    const score =
      v.entries.length * 200 -
      Math.abs(cols - 6.5) * 30 -
      Math.abs(rows - 7.5) * 14 -
      cols * rows * 1.6 -
      v.unplaced.length * 220
    if (score > bestScore) {
      bestScore = score
      best = v
    }
  }
  return best ?? buildCrossword(cluesFor(entries, 0))
}

/* ------------------------------------------------------------------ */
/* Ana yerleşim                                                        */
/* ------------------------------------------------------------------ */

const PHOTO_ROWS = 2
const PHOTO_COLS = 2

/**
 * Çengel bulmaca ızgarasını kurar.
 * @param content başlık + fotoğraf + ipucu/cevap listesi
 * @param opts.maxCols hedeflenen azami sütun sayısı (mobil okunabilirlik)
 */
export function buildArrowword(
  content: ArrowwordContent | undefined,
  opts: { maxCols?: number; withPhoto?: boolean } = {}
): ArrowwordLayout {
  const entries = sanitizeArrowEntries(content)
  // Fotoğraf karesi VARSAYILAN OLARAK her zaman ayrılır: görsel boşsa klasik
  // gazete bulmacasındaki gibi yer tutucu (tarama desenli) kutu gösterilir.
  const withPhoto = opts.withPhoto ?? true
  const empty: ArrowwordLayout = {
    rows: 0,
    cols: 0,
    letters: [],
    clues: [],
    order: [],
    unplaced: entries.map((e) => e.clue)
  }
  if (entries.length === 0) return empty

  // 1) Kelimeleri kesişimlerle yerleştir (kare bulmaca motoru).
  // Çengel bulmaca 9:16 ekranda OKUNAKLI olmalı: bu yüzden yön dağılımının
  // birkaç deterministik varyantı denenir ve en kompakt (dar sütun, az alan,
  // çok yerleşen kelime) ızgara seçilir. Hedef ~5-7 sütun × 6-8 satır.
  const validation = bestCompactPlacement(entries)
  const placed = validation.entries
  if (placed.length === 0) return empty

  const byId = new Map(entries.map((e) => [e.id, e]))
  const photoOffset = withPhoto ? PHOTO_ROWS : 0

  // 2) Harf hücreleri (fotoğraf varsa ızgara fotoğrafın altına kayar)
  const letterMap = new Map<string, ArrowLetterCell>()
  for (const p of placed) {
    const across = p.direction === 'across'
    for (let i = 0; i < p.answer.length; i++) {
      const r = p.row + photoOffset + (across ? 0 : i)
      const c = p.col + (across ? i : 0)
      const k = key(r, c)
      const existing = letterMap.get(k)
      if (existing) {
        if (!existing.entries.includes(p.id)) existing.entries.push(p.id)
      } else {
        letterMap.set(k, { row: r, col: c, letter: p.answer[i], entries: [p.id], number: null })
      }
    }
    const startK = key(p.row + photoOffset, p.col)
    const startCell = letterMap.get(startK)
    if (startCell && startCell.number === null) startCell.number = p.number
  }

  // 3) Fotoğraf kutusu (sol üst) — yalnızca fotoğraf varsa ayrılır
  const occupied = new Set<string>(letterMap.keys())
  let photo: ArrowPhotoBox | undefined
  if (withPhoto) {
    photo = {
      row: 0,
      col: 0,
      rows: PHOTO_ROWS,
      cols: PHOTO_COLS,
      targetRow: 0,
      targetCol: 0,
      arrowGlyph: ARROW_GLYPH.down
    }
    for (let r = 0; r < PHOTO_ROWS; r++) {
      for (let c = 0; c < PHOTO_COLS; c++) occupied.add(key(r, c))
    }
  }

  // 4) Her kelime için ipucu hücresi seç (cevabın hemen öncesi tercih edilir)
  const clueCells: ArrowClueCell[] = []
  const order: ArrowwordLayout['order'] = []
  const sortedPlaced = [...placed].sort((a, b) => a.number - b.number || a.row - b.row || a.col - b.col)

  for (const p of sortedPlaced) {
    const entry = byId.get(p.id)
    if (!entry) continue
    const across = p.direction === 'across'
    const dir: ArrowDirection = entry.direction === 'left' && across ? 'left' : entry.direction === 'up' && !across ? 'up' : across ? 'right' : 'down'
    const delta = arrowDelta(dir)
    const startRow = p.row + photoOffset
    const startCol = p.col
    const endRow = startRow + delta.dr * (p.answer.length - 1)
    const endCol = startCol + delta.dc * (p.answer.length - 1)

    // Aday ipucu hücreleri: önce cevap yönünün tersi, sonra sonu, sonra komşular
    const candidates: Array<{ row: number; col: number }> = [
      { row: startRow - delta.dr, col: startCol - delta.dc },
      { row: endRow + delta.dr, col: endCol + delta.dc },
      { row: startRow - (across ? 1 : 0), col: startCol - (across ? 0 : 1) },
      { row: startRow + (across ? 1 : 0), col: startCol + (across ? 0 : 1) },
      { row: endRow - (across ? 1 : 0), col: endCol - (across ? 0 : 1) },
      { row: endRow + (across ? 1 : 0), col: endCol + (across ? 0 : 1) }
    ]
    let chosen: { row: number; col: number } | null = null
    for (const cand of candidates) {
      if (cand.row < 0 || cand.col < 0) continue
      if (occupied.has(key(cand.row, cand.col))) continue
      chosen = cand
      break
    }
    if (!chosen) {
      // Izgara dışında da yer yoksa ızgarayı bir satır/sütun büyüt
      chosen = { row: startRow - delta.dr, col: startCol - delta.dc }
    }
    occupied.add(key(chosen.row, chosen.col))

    const arrowGlyph = arrowBetween(chosen.row, chosen.col, startRow, startCol)
    clueCells.push({
      id: p.id,
      row: chosen.row,
      col: chosen.col,
      clue: entry.clue,
      answer: p.answer,
      arrowGlyph,
      targetRow: startRow,
      targetCol: startCol,
      direction: dir,
      number: p.number
    })

    const cells: Array<{ row: number; col: number; letter: string }> = []
    for (let i = 0; i < p.answer.length; i++) {
      cells.push({
        row: startRow + delta.dr * i,
        col: startCol + delta.dc * i,
        letter: p.answer[i]
      })
    }
    order.push({
      id: p.id,
      clue: entry.clue,
      answer: p.answer,
      direction: dir,
      row: startRow,
      col: startCol,
      clueRow: chosen.row,
      clueCol: chosen.col,
      arrowGlyph,
      number: p.number,
      cells
    })
  }

  // 5) Fotoğraf oku, editörde seçilen kelimeye (yoksa ilk kelimeye) bağlanır
  if (photo && order.length > 0) {
    const linkId = asString((content as { photoEntryId?: unknown })?.photoEntryId).trim()
    const target = (linkId ? order.find((o) => o.id === linkId) : undefined) ?? order[0]
    photo.targetRow = target.row
    photo.targetCol = target.col
    photo.arrowGlyph = arrowBetween(photo.row + photo.rows - 1, photo.col + photo.cols - 1, photo.targetRow, photo.targetCol)
  }

  // 6) Sınırlar (negatif koordinatlar kaydırılır)
  const allRows: number[] = []
  const allCols: number[] = []
  for (const c of letterMap.values()) {
    allRows.push(c.row)
    allCols.push(c.col)
  }
  for (const c of clueCells) {
    allRows.push(c.row)
    allCols.push(c.col)
  }
  if (photo) {
    allRows.push(0, photo.row + photo.rows - 1)
    allCols.push(0, photo.col + photo.cols - 1)
  }
  const minRow = Math.min(0, ...allRows)
  const minCol = Math.min(0, ...allCols)
  const shift = (v: number, min: number) => v - min

  const letters = Array.from(letterMap.values()).map((c) => ({
    ...c,
    row: shift(c.row, minRow),
    col: shift(c.col, minCol)
  }))
  const shiftedClues = clueCells.map((c) => ({
    ...c,
    row: shift(c.row, minRow),
    col: shift(c.col, minCol),
    targetRow: shift(c.targetRow, minRow),
    targetCol: shift(c.targetCol, minCol)
  }))
  const shiftedOrder = order.map((o) => ({
    ...o,
    row: shift(o.row, minRow),
    col: shift(o.col, minCol),
    clueRow: shift(o.clueRow, minRow),
    clueCol: shift(o.clueCol, minCol),
    cells: o.cells.map((cell) => ({ ...cell, row: shift(cell.row, minRow), col: shift(cell.col, minCol) }))
  }))
  const shiftedPhoto = photo
    ? {
        ...photo,
        row: shift(photo.row, minRow),
        col: shift(photo.col, minCol),
        targetRow: shift(photo.targetRow, minRow),
        targetCol: shift(photo.targetCol, minCol)
      }
    : undefined

  const rows = Math.max(1, ...letters.map((l) => l.row + 1), ...shiftedClues.map((c) => c.row + 1), shiftedPhoto ? shiftedPhoto.row + shiftedPhoto.rows : 1)
  const cols = Math.max(1, ...letters.map((l) => l.col + 1), ...shiftedClues.map((c) => c.col + 1), shiftedPhoto ? shiftedPhoto.col + shiftedPhoto.cols : 1)

  letters.sort((a, b) => a.row - b.row || a.col - b.col)
  shiftedClues.sort((a, b) => a.number - b.number)
  shiftedOrder.sort((a, b) => a.number - b.number)

  return {
    rows,
    cols,
    letters,
    clues: shiftedClues,
    photo: shiftedPhoto,
    order: shiftedOrder,
    unplaced: validation.unplaced
  }
}

/** Izgara hücre boyutu (1080×1920 tuvalinde mobil okunabilirlik). */
export function arrowCellSize(layout: ArrowwordLayout, maxWidth: number, maxHeight: number): number {
  const rows = Math.max(1, asNumber(layout?.rows, 1))
  const cols = Math.max(1, asNumber(layout?.cols, 1))
  return Math.max(52, Math.floor(Math.min(maxWidth / cols, maxHeight / rows)))
}

/** Bir hücrenin hangi ipucu hücresi olduğunu döner (yoksa undefined). */
export function clueAt(layout: ArrowwordLayout, row: number, col: number): ArrowClueCell | undefined {
  return asArray<ArrowClueCell>(layout?.clues).find((c) => c?.row === row && c?.col === col)
}

/** Bir hücrenin harf hücresi olup olmadığını döner. */
export function letterAt(layout: ArrowwordLayout, row: number, col: number): ArrowLetterCell | undefined {
  return asArray<ArrowLetterCell>(layout?.letters).find((c) => c?.row === row && c?.col === col)
}
