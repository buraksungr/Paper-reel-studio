/**
 * v1.6.0 — BÜYÜKTEN KÜÇÜĞE SIRALA: değerleri KODDA sıralayan yardımcı katman.
 *
 * Bu şablon "Kronolojik Sırala"nın (order) şerit animasyonunu BİREBİR kullanır;
 * burada yeni bir animasyon sistemi YOKTUR. Bu modül yalnızca:
 *   1) satırları normalize eder,
 *   2) doğru sırayı (rank) DEĞERLERDEN hesaplar — asla dosyadan alınmaz,
 *   3) yakın beraberlikleri (belirsiz sıralama) REDDEDER,
 *   4) içeriği order şablonunun beklediği biçime çevirir.
 *
 * Yönerge ("BÜYÜKTEN KÜÇÜĞE" / "KÜÇÜKTEN BÜYÜĞE") her satırda EKRANDA yazılıdır.
 */
import type { Difficulty, OrderContent, OrderEntry, OrderItem, RankContent, RankDirection, RankEntry, RankItem } from './types'
import { RANK_SEEDS, type RankSeed } from './rankData'
import { seededRandom } from './sequence'
import { asArray, asNumber, asString } from './safe'

/** Bir sıralama satırında en az/en çok kaç girdi olabilir. */
export const RANK_MIN_ENTRIES = 3
export const RANK_MAX_ENTRIES = 4
/** Etiket (solda görünen ad) en çok kaç karakter. */
export const RANK_LABEL_MAX = 34
/** Değer gösterimi (sağda açılan) en çok kaç karakter. */
export const RANK_DISPLAY_MAX = 18

/** İki değer bu orandan daha yakınsa sıra BELİRSİZ sayılır ve satır reddedilir. */
export const RANK_TIE_TOLERANCE = 0.005

export const RANK_DIRECTIONS: RankDirection[] = ['desc', 'asc']

export function normalizeRankDirection(raw: unknown): RankDirection {
  const s = asString(raw).trim().toLocaleLowerCase('tr-TR')
  if (s === 'asc' || s === 'artan' || s.includes('küçükten') || s.includes('ascending') || s.includes('smallest')) return 'asc'
  return 'desc'
}

/** Yönerge metni — videoda ve editörde birebir aynı kullanılır. */
export function rankDirectionLabel(direction: RankDirection, language = 'tr'): string {
  if (language === 'en') return direction === 'desc' ? 'LARGEST TO SMALLEST' : 'SMALLEST TO LARGEST'
  return direction === 'desc' ? 'BÜYÜKTEN KÜÇÜĞE' : 'KÜÇÜKTEN BÜYÜĞE'
}

/** Kısa rozet metni (durum şeridinde). */
export function rankDirectionChip(direction: RankDirection, language = 'tr'): string {
  return rankDirectionLabel(direction, language)
}

/**
 * Gösterim metninden SAYI çıkarır (yalnızca dosyadan gelen değerler için;
 * havuz kayıtlarında değer zaten sayıdır).
 *
 * Biçim kuralları (Türkçe önceliklidir):
 *   • "1.234.567" / "9.980.000" → nokta binlik ayracıdır → 1234567 / 9980000
 *   • "1,44" / "19,3" → virgül ondalık ayracıdır → 1.44 / 19.3
 *   • "1.234" → tek ayraç + 3 hane → binlik kabul edilir (TR biçimi) → 1234
 *   • "1,234.56" → virgül binlik, nokta ondalık (EN biçimi) → 1234.56
 *   • "384 bin", "1,44 milyar", "2,17 milyon km²" → çarpan uygulanır
 *   • "95 kg" → 95 (birim yok sayılır), "çok" → null (sayısal değil)
 */
export function parseRankValue(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
  let text = asString(raw)
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/[\u00a0\s]/g, '')
  if (!text) return null
  let negative = false
  if (text.startsWith('-')) {
    negative = true
    text = text.slice(1)
  } else if (text.startsWith('+')) {
    text = text.slice(1)
  }
  const match = text.match(/^(\d+(?:[.,]\d+)*)(.*)$/)
  if (!match) return null
  let numText = match[1]
  const rest = match[2]
  if (numText.includes('.') || numText.includes(',')) {
    const parts = numText.split(/[.,]/)
    const decimals = parts[parts.length - 1]
    if (parts.length === 2 && decimals.length !== 3) {
      // tek ayraç + 1-2 hane → ondalık ("19,3" / "1.5")
      numText = `${parts[0]}.${decimals}`
    } else if (parts.length > 2 && decimals.length <= 2) {
      // "1,234.56" → son ayraç ondalık, diğerleri binlik
      const whole = parts.slice(0, -1).join('')
      numText = `${whole}.${decimals}`
    } else {
      // tüm ayraçlar binlik
      numText = parts.join('')
    }
  }
  let value = Number(numText)
  if (!Number.isFinite(value)) return null
  const multiplier = rest.match(/^(?:trilyon|trillion|milyar|billion|milyon|million|bin|thousand|k(?![a-z]))/)
  if (multiplier) {
    const word = multiplier[0]
    if (word === 'trilyon' || word === 'trillion') value *= 1e12
    else if (word === 'milyar' || word === 'billion') value *= 1e9
    else if (word === 'milyon' || word === 'million') value *= 1e6
    else value *= 1e3
  }
  return negative ? -value : value
}

/** Değerlerden sırayı hesaplar (1 = ilk). Eşit/yakın değerler null döner. */
export function rankOrder(values: number[], direction: RankDirection): number[] | null {
  const xs = values.map((v) => Number(v))
  if (xs.length < 2 || xs.some((v) => !Number.isFinite(v))) return null
  const idx = xs.map((_, i) => i)
  idx.sort((a, b) => (direction === 'desc' ? xs[b] - xs[a] : xs[a] - xs[b]))
  const ranks = new Array<number>(xs.length)
  for (let pos = 0; pos < idx.length; pos++) ranks[idx[pos]] = pos + 1
  // BERABERLİK DENETİMİ: eşit ya da aşırı yakın değerler sıralamayı belirsizleştirir
  const sorted = idx.map((i) => xs[i])
  for (let i = 1; i < sorted.length; i++) {
    const gap = Math.abs(sorted[i - 1] - sorted[i])
    const scale = Math.max(Math.abs(sorted[i - 1]), Math.abs(sorted[i]), 1)
    if (gap <= scale * RANK_TIE_TOLERANCE) return null
  }
  return ranks
}

export interface RankEntryDraft {
  label: string
  value: number
  display: string
}

/** Ham satırlardan girdi taslağı kurar; gerekçeyle birlikte döner. */
export function rankEntriesFromRows(
  labels: unknown[],
  values: unknown[],
  displays: unknown[] = []
): { entries: RankEntryDraft[]; reason: string } {
  const ls = asArray<unknown>(labels)
  const vs = asArray<unknown>(values)
  const ds = asArray<unknown>(displays)
  const entries: RankEntryDraft[] = []
  for (let i = 0; i < ls.length; i++) {
    const label = asString(ls[i]).trim().slice(0, RANK_LABEL_MAX)
    if (!label) return { entries: [], reason: `${i + 1}. satırın adı boş` }
    const value = parseRankValue(vs[i])
    if (value === null) {
      return { entries: [], reason: `"${label}" için sayısal bir değer bulunamadı (${asString(vs[i]).trim() || 'boş'})` }
    }
    const rawDisplay = asString(ds[i]).trim()
    entries.push({ label, value, display: (rawDisplay || String(value)).slice(0, RANK_DISPLAY_MAX) })
  }
  if (entries.length < RANK_MIN_ENTRIES) {
    return { entries: [], reason: `En az ${RANK_MIN_ENTRIES} satır gerekir (${entries.length} verildi)` }
  }
  if (entries.length > RANK_MAX_ENTRIES) {
    return { entries: entries.slice(0, RANK_MAX_ENTRIES), reason: '' }
  }
  return { entries, reason: '' }
}

export interface RankVerdict {
  ok: boolean
  reason: string
  entries: RankEntry[]
}

/** Bir sıralama öğesini DOĞRULAR ve rank'leri kodda hesaplar. */
export function verifyRankItem(
  prompt: string,
  direction: RankDirection,
  drafts: RankEntryDraft[]
): RankVerdict {
  const text = asString(prompt).trim()
  if (!text) return { ok: false, reason: 'Yönerge (komut) boş', entries: [] }
  if (drafts.length < RANK_MIN_ENTRIES || drafts.length > RANK_MAX_ENTRIES) {
    return { ok: false, reason: `${RANK_MIN_ENTRIES}–${RANK_MAX_ENTRIES} satır gerekir (${drafts.length} verildi)`, entries: [] }
  }
  const labels = drafts.map((d) => d.label)
  if (new Set(labels.map((l) => l.toLocaleLowerCase('tr-TR'))).size !== labels.length) {
    return { ok: false, reason: 'Aynı ad birden fazla satırda geçiyor', entries: [] }
  }
  const ranks = rankOrder(
    drafts.map((d) => d.value),
    direction
  )
  if (!ranks) {
    return { ok: false, reason: 'Değerler birbirine çok yakın: sıra belirsiz', entries: [] }
  }
  return {
    ok: true,
    reason: '',
    entries: drafts.map((d, i) => ({
      id: `r${i + 1}`,
      label: d.label,
      value: d.value,
      display: d.display,
      rank: ranks[i]
    }))
  }
}

/** Ham kaydı güvenli RankItem'e çevirir (geçersizse null). */
export function normalizeRankItem(raw: unknown, index: number): RankItem | null {
  const rec = (raw ?? {}) as Record<string, unknown>
  const prompt = asString(rec.prompt || rec.question || rec.text).trim()
  const direction = normalizeRankDirection(rec.direction)
  const rawEntries = asArray<unknown>(rec.entries)
  const drafts: RankEntryDraft[] = rawEntries.map((e) => {
    const er = (e ?? {}) as Record<string, unknown>
    const value = parseRankValue(er.value)
    return {
      label: asString(er.label || er.name).trim().slice(0, RANK_LABEL_MAX),
      value: value === null ? asNumber(er.value, Number.NaN) : value,
      display: (asString(er.display).trim() || String(value ?? '')).slice(0, RANK_DISPLAY_MAX)
    }
  })
  if (drafts.some((d) => !d.label || !Number.isFinite(d.value))) return null
  const verdict = verifyRankItem(prompt, direction, drafts)
  if (!verdict.ok) return null
  return { id: typeof rec.id === 'string' && rec.id.trim() ? rec.id : `rk${index + 1}`, prompt, direction, entries: verdict.entries }
}

/** RankItem → OrderItem: order şablonunun şerit animasyonu birebir yeniden kullanılır. */
export function rankItemToOrderItem(item: RankItem, index = 0, language = 'tr'): OrderItem {
  const direction = item?.direction === 'asc' ? 'asc' : 'desc'
  const promptText = asString(item?.prompt).trim()
  const tag = rankDirectionLabel(direction, language)
  return {
    id: typeof item?.id === 'string' && item.id.trim() ? item.id : `rk${index + 1}`,
    /**
     * Yönerge EKRANDA: komut plakası soruyu gösterir, yön etiketi
     * ("BÜYÜKTEN KÜÇÜĞE" / "KÜÇÜKTEN BÜYÜĞE") alt durum şeridinde HER FAZDA
     * yazılı durur (`rankDirectionChip` → RankVideo `statusHint`). Plakada
     * aynı etiketi tekrarlamak gereksiz kalabalık yaratır.
     */
    prompt: promptText || tag,
    entries: asArray<RankEntry>(item?.entries).map((e, i) => {
      const entry: OrderEntry = {
        id: typeof e?.id === 'string' && e.id.trim() ? e.id : `r${i + 1}`,
        label: asString(e?.label).trim().slice(0, RANK_LABEL_MAX),
        display: (asString(e?.display).trim() || String(asNumber(e?.value, 0))).slice(0, RANK_DISPLAY_MAX),
        rank: Math.max(1, Math.round(asNumber(e?.rank, i + 1)))
      }
      return entry
    })
  }
}

/** RankContent → OrderContent (zaman çizelgesi + video için). */
export function rankToOrderContent(content: RankContent, language = 'tr'): OrderContent {
  const rec = (content ?? {}) as unknown as Record<string, unknown>
  return {
    title: asString(rec.title).trim(),
    items: asArray<RankItem>(rec.items).map((item, i) => rankItemToOrderItem(item, i, language))
  }
}

/**
 * İçeriği doğrular + onarır: geçersiz öğeler düşer, kalanların rank'leri
 * KODDA yeniden hesaplanır (dosyadaki rank değerine asla güvenilmez).
 */
export function validateRankItems(items: unknown[], language = 'tr'): { items: RankItem[]; dropped: string[] } {
  const out: RankItem[] = []
  const dropped: string[] = []
  const seen = new Set<string>()
  asArray<unknown>(items).forEach((raw, index) => {
    const item = normalizeRankItem(raw, index)
    if (!item) {
      dropped.push(`${index + 1}. satır`)
      return
    }
    const signature = `${item.direction}|${item.entries.map((e) => e.label.toLocaleLowerCase('tr-TR')).sort().join(',')}`
    if (seen.has(signature)) {
      dropped.push(`${index + 1}. satır (tekrar)`)
      return
    }
    seen.add(signature)
    out.push(item)
  })
  void language
  return { items: out, dropped }
}

/* ------------------------------------------------------------------ */
/* YEREL ÜRETİM (çevrimdışı veri kümesinden — ₺0, yapay zekâ YOK)       */
/* ------------------------------------------------------------------ */

/**
 * Zorluk → yönerge çeşitliliği. Sıralama şablonunda zorluk, havuzun
 * KAPSAMINI belirler: Kolay/Orta tüm havuzu kullanır, Zor/Ultra ölçü
 * birimleri daha teknik olan kümeleri (yoğunluk, erime noktası, sabitler,
 * okyanus derinliği, uzaklık) öne alır.
 */
export function rankSeedsFor(difficulty: Difficulty | string): RankSeed[] {
  const tier = asString(difficulty).trim().toLocaleLowerCase('tr-TR')
  const technical = new Set(['yoğunluk', 'erime noktası', 'değer', 'uzaklık', 'derinlik', 'kişi/km²', 'rakım'])
  if (tier === 'hard' || tier === 'ultra') {
    const preferred = RANK_SEEDS.filter((seed) => technical.has(seed[2]))
    if (preferred.length >= 6) return preferred
  }
  return RANK_SEEDS.slice()
}

/** Bir havuz kaydını doğrulanmış RankItem'e çevirir (geçersizse null). */
export function rankItemFromSeed(seed: RankSeed, index: number): RankItem | null {
  const [prompt, direction, unit, rows] = seed
  void unit
  const drafts = rows.map(([label, value, display]) => ({ label, value, display }))
  const verdict = verifyRankItem(prompt, direction, drafts)
  if (!verdict.ok) return null
  return { id: `rk${index + 1}`, prompt, direction, entries: verdict.entries }
}

/** Havuz kaydının imzası (tekrar/kullanıldı denetimi). */
export function rankSeedSignature(seed: RankSeed): string {
  const [prompt, direction, , rows] = seed
  return `${direction}|${prompt.toLocaleLowerCase('tr-TR')}|${rows.map((r) => r[0].toLocaleLowerCase('tr-TR')).sort().join(',')}`
}

/** Ham öğeden imza (store'daki Kullanıldı geçmişi için). */
export function rankItemSignature(item: unknown): string {
  const rec = (item ?? {}) as Record<string, unknown>
  const prompt = asString(rec.prompt).trim().toLocaleLowerCase('tr-TR')
  const labels = asArray<unknown>(rec.entries)
    .map((e) => asString((e as Record<string, unknown>)?.label).trim().toLocaleLowerCase('tr-TR'))
    .sort()
  return `${asString(rec.direction) || 'desc'}|${prompt}|${labels.join(',')}`
}

/**
 * Yerel üretim: `count` adet doğrulanmış sıralama. Sıra KODDA hesaplanır;
 * yakın beraberlik içeren kayıt REDDEDİLİR. Aynı videoda aynı küme tekrar
 * etmez, `avoid` (Kullanıldı geçmişi + Pin) atlanır, yönler çeşitlenir.
 */
export function generateRankItems(
  count: number,
  difficulty: Difficulty | string,
  avoid: Iterable<string> = [],
  seed = 1
): RankItem[] {
  const want = Math.max(0, Math.min(12, Math.round(count) || 0))
  if (want === 0) return []
  const pool = rankSeedsFor(difficulty)
  const blocked = new Set([...avoid].map((k) => asString(k).trim().toLocaleLowerCase('tr-TR')))
  const rand = seededRandom(seed * 7907 + 3)
  const bag = pool.slice()
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = bag[i]
    bag[i] = bag[j]
    bag[j] = tmp
  }
  const out: RankItem[] = []
  const used = new Set<string>()
  let lastDirection: RankDirection | null = null
  for (const poolSeed of bag) {
    if (out.length >= want) break
    const signature = rankSeedSignature(poolSeed)
    if (used.has(signature) || blocked.has(signature)) continue
    // yön çeşitliliği: aynı yön üç kez üst üste gelmesin
    if (lastDirection === poolSeed[1] && out.length >= 2) {
      const previousTwo = out.slice(-2).every((item) => item.direction === poolSeed[1])
      const alternative = bag.find((s) => s[1] !== poolSeed[1] && !used.has(rankSeedSignature(s)))
      if (previousTwo && alternative) continue
    }
    const item = rankItemFromSeed(poolSeed, out.length)
    if (!item) continue // belirsiz sıralama → reddedildi
    used.add(signature)
    lastDirection = item.direction
    out.push(item)
  }
  return out
}
