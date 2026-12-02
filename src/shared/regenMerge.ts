/**
 * v1.2.0 — YENİDEN ÜRETİM BİRLEŞTİRME (pin koruması).
 *
 * Sabitlenen (pin) öğeler KONUM ve NESNE olarak birebir korunur; yalnızca
 * pinlenmemiş yuvalar taze üretimle doldurulur. Taze liste yetersizse eski
 * pinlenmemiş öğe yerinde kalır (içerik kaybı yok); fazlası atılır.
 */

export interface IdLike {
  id: string
}

export interface ComposeResult<T> {
  items: T[]
  /** Taze listeden tüketilen öğe sayısı */
  consumed: number
  /** Yerinde korunan pin sayısı */
  pinnedKept: number
}

export function composeRegenerated<T extends IdLike>(current: T[], pinnedIds: string[], fresh: T[]): ComposeResult<T> {
  const pins = new Set(pinnedIds)
  const queue = [...fresh]
  let consumed = 0
  let pinnedKept = 0
  const items = current.map((item) => {
    if (pins.has(item.id)) {
      pinnedKept++
      return item
    }
    const next = queue.shift()
    if (next) {
      consumed++
      return next
    }
    return item
  })
  return { items, consumed, pinnedKept }
}

/** Pin listesini budar: yalnızca mevcut öğelerde olan id'ler kalır. */
export function prunePins(pinnedIds: string[], currentIds: string[]): string[] {
  const ids = new Set(currentIds)
  return pinnedIds.filter((id) => ids.has(id))
}
