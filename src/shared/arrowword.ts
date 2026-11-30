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
import { applyPlacement, boundsOf, buildCrossword, canPlace, normalizeAnswer, type Grid } from './puzzle'
import type { ArrowDirection, ArrowEntry, ArrowwordContent, CrosswordClue, PlacedEntry } from './types'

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
  /** Okun bağlandığı cevap hücresi (fotoğraf cevabının İLK harfi) */
  targetRow: number
  targetCol: number
  arrowGlyph: string
  /** v1.0.5: fotoğrafın cevapladığı kelime (rotasyonda bu turda çerçeve parlar) */
  entryId: string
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
/* v1.0.5: FOTOĞRAF ÇAPALI YERLEŞİM (photo-first seeded placement)     */
/* ------------------------------------------------------------------ */

/**
 * Fotoğraf karesi artık GERÇEK bir bulmaca parçasıdır:
 *  1) Fotoğraf bloğu (2×2 veya 2×3) sol üstte fiziksel hücreler olarak ayrılır.
 *  2) Fotoğraf cevabı (çapa kelime) bloğun sağ/alt kenarına, OK yönünde
 *     yerleştirilir (→ veya ↓: okun bağlandığı ilk harf hücresi).
 *  3) Diğer TÜM kelimeler çapa kelimenin harfleriyle gerçekten kesişecek
 *     şekilde yerleştirilir — fotoğraf cevabı asla izole kalmaz.
 */

export interface SeededAnchorResult {
  entries: PlacedEntry[]
  rows: number
  cols: number
  unplaced: string[]
  anchor: { row: number; col: number; direction: 'across' | 'down' }
}

/**
 * Çapa kelimeyi SABİT konuma yerleştirip diğerlerini kesişimlerle çevresine
 * örer. Fotoğraf hücreleri '#' bekçisiyle rezerve edilir: hiçbir kelime o
 * alana giremez veya dik komşu olarak yapışamaz. Negatif koordinatlar
 * reddedilir (fotoğraf her zaman sol üstte kalır).
 */
function attemptPlacementSeeded(
  clues: CrosswordClue[],
  anchor: { id: string; row: number; col: number; direction: 'across' | 'down' },
  photoCells: Set<string>
): { grid: Grid; placements: Array<{ clue: CrosswordClue; placement: { row: number; col: number; direction: 'across' | 'down' } }>; failed: CrosswordClue[] } | null {
  const grid: Grid = new Map()
  for (const k of photoCells) grid.set(k, { letter: '#', across: true, down: true, crossings: 0 })
  const placements: Array<{ clue: CrosswordClue; placement: { row: number; col: number; direction: 'across' | 'down' } }> = []
  const failed: CrosswordClue[] = []
  const anchorClue = clues.find((c) => c.id === anchor.id)
  if (!anchorClue) return null
  applyPlacement(grid, anchorClue.answer, { row: anchor.row, col: anchor.col, direction: anchor.direction })
  placements.push({ clue: anchorClue, placement: { row: anchor.row, col: anchor.col, direction: anchor.direction } })

  for (const clue of clues) {
    if (clue.id === anchor.id) continue
    let best: { placement: { row: number; col: number; direction: 'across' | 'down' }; score: number } | null = null
    for (const [k, cell] of grid.entries()) {
      if (cell.letter === '#') continue
      for (let i = 0; i < clue.answer.length; i++) {
        if (clue.answer[i] !== cell.letter) continue
        const [r, c] = k.split(':').map(Number)
        for (const direction of ['across', 'down'] as const) {
          if (direction === 'across' && cell.across) continue
          if (direction === 'down' && cell.down) continue
          const row = direction === 'down' ? r - i : r
          const col = direction === 'across' ? c - i : c
          // Fotoğraf sol üstte kalmalı: negatif koordinat yasak
          if (row < 0 || col < 0) continue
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
          if (direction === clue.direction) score += 4
          // Çapa kelimeyle kesişim ekstra değerli: fotoğraf cevabı izole kalmaz
          if (intersectsPlacement({ row, col, direction, len: clue.answer.length }, anchor, anchorClue.answer.length)) score += 140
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

/** İki yerleşim (biri çapa) geometrik olarak kesişiyor mu? */
function intersectsPlacement(
  a: { row: number; col: number; direction: 'across' | 'down'; len: number },
  b: { row: number; col: number; direction: 'across' | 'down' },
  bLen: number
): boolean {
  if (a.direction === b.direction) return false
  const h = a.direction === 'across' ? a : { ...b, len: bLen }
  const v = a.direction === 'across' ? { ...b, len: bLen } : a
  const hCol1 = h.col + h.len - 1
  const vRow1 = v.row + v.len - 1
  return v.col >= h.col && v.col <= hCol1 && h.row >= v.row && h.row <= vRow1
}

/** Fotoğraf bloğu hücre anahtarları (bekçi hücreler). */
function photoCellKeys(rows: number, cols: number): Set<string> {
  const out = new Set<string>()
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.add(`${r}:${c}`)
  return out
}

/**
 * Çapa + fotoğraf bloğu için en iyi yerleşimi seçer: yön varyantları ×
 * çapa yönü (→ sağ kenardan / ↓ alt kenardan) kombinasyonları deterministik
 * olarak denenir. Çapanın EN AZ bir kesişimi yoksa kombinasyon elenir
 * (fotoğraf cevabı asla izole kalmaz).
 */
function bestAnchorPlacement(entries: ArrowEntry[], anchorEntry: ArrowEntry, photoRows: number, photoCols: number): SeededAnchorResult | null {
  const photoCells = photoCellKeys(photoRows, photoCols)
  let best: { result: SeededAnchorResult; score: number } | null = null
  const anchorDirs: Array<'across' | 'down'> = ['across', 'down']
  for (let variant = 0; variant < LAYOUT_VARIANTS; variant++) {
    for (const dir of anchorDirs) {
      const clues = cluesFor(entries, variant)
      const anchor: { id: string; row: number; col: number; direction: 'across' | 'down' } =
        dir === 'across'
          ? { id: anchorEntry.id, row: photoRows - 1, col: photoCols, direction: 'across' }
          : { id: anchorEntry.id, row: photoRows, col: photoCols - 1, direction: 'down' }
      const attempt = attemptPlacementSeeded(clues, anchor, photoCells)
      if (!attempt) continue
      const { grid, placements, failed } = attempt
      const anchorClue = clues.find((c) => c.id === anchorEntry.id)
      if (!anchorClue) continue
      const anchorCross = placements
        .filter((pl) => pl.clue.id !== anchorEntry.id)
        .filter((pl) => intersectsPlacement({ row: pl.placement.row, col: pl.placement.col, direction: pl.placement.direction, len: pl.clue.answer.length }, anchor, anchorClue.answer.length))
        .length
      const { maxR, maxC } = boundsOf(grid)
      const rows = maxR + 1
      const cols = maxC + 1
      if (entries.length > 1 && anchorCross === 0) continue
      const score =
        placements.length * 200 +
        anchorCross * 240 -
        Math.abs(cols - 6.5) * 30 -
        Math.abs(rows - 7.5) * 14 -
        rows * cols * 1.6 -
        failed.length * 260
      if (!best || score > best.score) {
        // Numaralandırma: satır-major; ÇAPA her zaman 1 numaradır
        const starts = Array.from(
          new Map(placements.map((pl) => [`${pl.placement.row}:${pl.placement.col}`, { row: pl.placement.row, col: pl.placement.col }])).values()
        ).sort((a, b) => {
          const aAnchor = a.row === anchor.row && a.col === anchor.col ? 1 : 0
          const bAnchor = b.row === anchor.row && b.col === anchor.col ? 1 : 0
          if (aAnchor !== bAnchor) return bAnchor - aAnchor
          return a.row - b.row || a.col - b.col
        })
        const numberFor = new Map<string, number>()
        starts.forEach((st, i) => numberFor.set(`${st.row}:${st.col}`, i + 1))
        const placedEntries: PlacedEntry[] = placements.map(({ clue, placement }) => ({
          id: clue.id,
          direction: placement.direction,
          number: numberFor.get(`${placement.row}:${placement.col}`) ?? 0,
          clue: clue.clue,
          answer: clue.answer,
          row: placement.row,
          col: placement.col,
          valid: true
        }))
        best = {
          result: {
            entries: placedEntries,
            rows,
            cols,
            unplaced: failed.map((f) => f.clue || f.answer),
            anchor: { row: anchor.row, col: anchor.col, direction: dir }
          },
          score
        }
      }
    }
  }
  return best ? best.result : null
}

/** Fotoğraf bloğu genişliği: uzun cevaplar 2×3, diğerleri 2×2 kare kullanır. */
export function photoBoxCols(answerLength: number): number {
  return answerLength >= 7 ? 3 : 2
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
  // v1.0.5: "Fotoğraf Kullan" anahtarı (photoEnabled) — kapalıysa sol üstte
  // HİÇBİR çerçeve ayrılmaz; o hücreler normal ızgaraya katılır. Açıkken
  // görsel boşsa klasik gazete bulmacasındaki gibi yer tutucu desen gösterilir.
  const withPhoto = opts.withPhoto ?? (content?.photoEnabled ?? true)
  const empty: ArrowwordLayout = {
    rows: 0,
    cols: 0,
    letters: [],
    clues: [],
    order: [],
    unplaced: entries.map((e) => e.clue)
  }
  if (entries.length === 0) return empty

  const byId = new Map(entries.map((e) => [e.id, e]))
  // Fotoğraf cevabı = çapa kelime (editörde seçilen, yoksa ilk kelime)
  const photoLinkId = asString((content as { photoEntryId?: unknown })?.photoEntryId).trim()
  const anchorEntry = (photoLinkId ? entries.find((e) => e.id === photoLinkId) : undefined) ?? entries[0]

  // 1) Yerleşim. v1.0.5: fotoğraf etkinse ÖNCE fotoğraf bloğu + çapa kelime
  // yerleştirilir (çapa, bloğun sağ/alt kenarından okla çıkar), diğer tüm
  // kelimeler çapayla gerçekten kesişir. Fotoğraf kapalıysa/çapa yerleşemezse
  // klasik kompakt yerleşime düşülür (deterministik, test edilmiş motor).
  let seeded: SeededAnchorResult | null = null
  let seededPhotoCols = PHOTO_COLS
  if (withPhoto && anchorEntry) {
    seededPhotoCols = photoBoxCols(anchorEntry.answer.length)
    seeded = bestAnchorPlacement(entries, anchorEntry, PHOTO_ROWS, seededPhotoCols)
  }
  const validation = seeded ?? bestCompactPlacement(entries)
  const placed = validation.entries
  if (placed.length === 0) return empty

  // Yalnızca eski (çapasız) yolda harfler fotoğrafın altına kayar
  const photoOffset = withPhoto && !seeded ? PHOTO_ROWS : 0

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

  // 3) Fotoğraf kutusu (sol üst) — ızgaranın FİZİKSEL parçası. Çapa kelime
  // bloğun hemen sağından (→) veya altından (↓) başlar; ok bu kenardan çıkar.
  const occupied = new Set<string>(letterMap.keys())
  let photo: ArrowPhotoBox | undefined
  const photoCols = seeded ? seededPhotoCols : PHOTO_COLS
  if (withPhoto) {
    photo = {
      row: 0,
      col: 0,
      rows: PHOTO_ROWS,
      cols: photoCols,
      targetRow: seeded ? seeded.anchor.row : 0,
      targetCol: seeded ? seeded.anchor.col : 0,
      arrowGlyph: seeded
        ? seeded.anchor.direction === 'across'
          ? ARROW_GLYPH.right
          : ARROW_GLYPH.down
        : ARROW_GLYPH.down,
      entryId: anchorEntry?.id ?? ''
    }
    for (let r = 0; r < PHOTO_ROWS; r++) {
      for (let c = 0; c < photoCols; c++) occupied.add(key(r, c))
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
      const base = { row: startRow - delta.dr, col: startCol - delta.dc }
      if (base.row >= 0 && base.col >= 0 && !occupied.has(key(base.row, base.col))) {
        chosen = base
      } else {
        // v1.0.5: fotoğraf bloğuna/cepheye düşmesin — en yakın boş hücreyi tara
        let nearest: { row: number; col: number } | null = null
        let bestD = Infinity
        for (let r = 0; r <= startRow + 4; r++) {
          for (let c = 0; c <= startCol + 4; c++) {
            if (occupied.has(key(r, c))) continue
            const d = Math.abs(r - startRow) + Math.abs(c - startCol)
            if (d < bestD) {
              bestD = d
              nearest = { row: r, col: c }
            }
          }
        }
        chosen = nearest ?? base
      }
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

  // 5) Yedek yol (çapa yerleşemedi): fotoğraf oku sonradan ilk kelimeye bağlanır
  if (photo && !seeded && order.length > 0) {
    const target = (photoLinkId ? order.find((o) => o.id === photoLinkId) : undefined) ?? order[0]
    photo.targetRow = target.row
    photo.targetCol = target.col
    photo.entryId = target.id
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
