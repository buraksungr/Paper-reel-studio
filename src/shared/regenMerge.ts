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

export interface ComposeOptions {
  /**
   * v1.3.1: HEDEF UZUNLUK — birleştirme sonucu kaç öğe olmalı? Verilmezse
   * mevcut liste uzunluğu korunur. Kök neden fixi: önceki sürümde sonuç
   * DAİMA mevcut listenin uzunluğundaydı; 28 taze öğe, 4 öğelik eski listede
   * 4'e sıkışıyordu. Fazla öğe sondan (pinli olmayanlar) kırpılır, eksikse
   * taze kuyruktan eklenir.
   */
  targetCount?: number
}

export function composeRegenerated<T extends IdLike>(
  current: T[],
  pinnedIds: string[],
  fresh: T[],
  opts: ComposeOptions = {}
): ComposeResult<T> {
  const pins = new Set(pinnedIds)
  const queue = [...fresh]
  let consumed = 0
  let pinnedKept = 0
  const items: T[] = current.map((item) => {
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
  // Eksikse taze kuyruktan EKLE (liste hedefe kadar büyür)
  const target = Math.max(opts.targetCount ?? items.length, pinnedKept)
  while (items.length < target && queue.length > 0) {
    items.push(queue.shift() as T)
    consumed++
  }
  // Fazlaysa sondan pinli OLMAYANları kırp
  for (let i = items.length - 1; i >= 0 && items.length > target; i--) {
    if (!pins.has(items[i].id)) items.splice(i, 1)
  }
  return { items, consumed, pinnedKept }
}

/** Pin listesini budar: yalnızca mevcut öğelerde olan id'ler kalır. */
export function prunePins(pinnedIds: string[], currentIds: string[]): string[] {
  const ids = new Set(currentIds)
  return pinnedIds.filter((id) => ids.has(id))
}
