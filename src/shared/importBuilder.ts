/**
 * v1.3.0 — SPREADSHEET İÇE AKTARMA İNŞAACISI (xlsx/xls/csv satırlarından
 * şablon içeriği). Saf paylaşılan modül: başlık eşleme, şablon sezme,
 * satır→öğe kurulumu. Bozuk/boş satırlar sessizce atlanır (sayacı raporlanır).
 * Parser (xlsx lib) renderer tarafında; bu modül yalnızca satır matrisi alır
 * (Node testlerinde de koşar).
 */
import type { AnyProjectContent, TemplateId } from './types'
import { foldTr } from './leakCheck'
// v1.5.0: yeni şablonların yerel doğrulama/üretim yardımcıları
import { evaluateExpression, spokenForExpression, verifyMathPair } from './mathGen'
import { isValidAnagramWord, scrambleWord, trUpperWord } from './anagram'
import { derangement } from './matching'
import { flagAssetPath, resolveCountry } from './flags'
import { effectLabelKey } from './clueEffects'
import { TEMPLATE_META } from './templateMeta'

export type RowsMatrix = string[][]

/** Kanonik alan → kabul edilen başlık adları (katlanmış karşılaştırılır). */
const HEADER_SYNONYMS: Record<string, string[]> = {
  question: ['soru', 'soru metni', 'question', 'q', 'sual', 'sorular'],
  clue: ['ipucu', 'ipucu metni', 'clue', 'hint', 'tanim', 'definition', 'aciklama soru'],
  answer: ['cevap', 'yanit', 'answer', 'cozum', 'cevap kelimesi'],
  options: ['siklar', 'options', 'choices', 'secenekler', 'siklar pipe'],
  direction: ['yon', 'direction', 'yonu', 'yönü'],
  letter: ['harf', 'letter'],
  title: ['kategori', 'baslik', 'title', 'category'],
  /**
   * v1.4.1: "Konu" sütunu GİRİŞ KONUSU (açılış kartı) alanını besler —
   * dosya adı artık hiçbir alanda başlık/konu olarak kullanılmaz.
   * Eşleşme foldTr ile büyük/küçük harf ve Türkçe karakter duyarsızdır
   * (Konu, KONU, konu). Sütun yoksa konu BOŞ bırakılır (hata değil).
   */
  topic: ['konu', 'topic', 'konu basligi', 'giris konusu', 'intro topic', 'video konusu'],
  year: ['yil', 'year', 'tarih', 'deger', 'value', 'yil degeri'],
  label: ['etiket', 'label', 'oge', 'madde'],
  name: ['unlu', 'ad soyad', 'name', 'kisi', 'isim'],
  prompt: ['komut', 'prompt', 'gorev', 'siralama komutu', 'sort prompt'],
  valueA: ['a deger', 'a_deger', 'deger a', 'value a', 'a'],
  valueB: ['b deger', 'b_deger', 'deger b', 'value b', 'b'],
  /* ---- v1.5.0: yedi yeni şablonun sütun adları ---- */
  // Atasözü Tamamla: "prompt" (yarım atasözü) + "answer" sütunları yeterli
  proverb: ['atasozu', 'atasözü', 'deyim', 'proverb', 'yarim atasozu'],
  // Mit mi Gerçek mi: iddia + karar + not
  claim: ['iddia', 'claim', 'cumle', 'onerme'],
  verdict: ['karar', 'verdict', 'sonuc', 'gercek mi', 'dogru mu'],
  note: ['aciklama', 'note', 'not', 'ek bilgi', 'explanation'],
  // Farklı Olanı Bul: 4 kelime (pipe ile) + farklı indeks + grup adı
  words: ['kelimeler', 'words', 'dort kelime', 'secenekler kelimeler'],
  oddIndex: ['farkli', 'farkli olan', 'odd', 'oddindex', 'tek kelime'],
  group: ['grup', 'group', 'grup adi'],
  // Hızlı İşlem: işlem metni (cevap KODDA hesaplanır; sütun varsa denetlenir)
  expression: ['islem', 'expression', 'matematik', 'hesap', 'islem metni'],
  // Karışık Harfler: kelime + kategori (karışım uygulama üretir)
  word: ['kelime', 'word', 'cevap kelime', 'gizli kelime'],
  category: ['kategori', 'category', 'tur', 'cesit'],
  // Eşleştir: düz left1..4 / right1..4 sütunları
  left1: ['sol1', 'sol 1', 'left1', 'left 1'],
  left2: ['sol2', 'sol 2', 'left2', 'left 2'],
  left3: ['sol3', 'sol 3', 'left3', 'left 3'],
  left4: ['sol4', 'sol 4', 'left4', 'left 4'],
  right1: ['sag1', 'sag 1', 'right1', 'right 1'],
  right2: ['sag2', 'sag 2', 'right2', 'right 2'],
  right3: ['sag3', 'sag 3', 'right3', 'right 3'],
  right4: ['sag4', 'sag 4', 'right4', 'right 4'],
  // Bayrak Tanı: kod VEYA ülke adı (ikisi de resolveCountry ile çözülür)
  code: ['kod', 'code', 'ulke kodu', 'iso', 'iso kodu'],
  country: ['ulke', 'country', 'ulke adi'],
  countryEn: ['ulke en', 'country en', 'ingilizce ulke', 'ulkeler en'],
  effect: ['efekt', 'effect', 'efekt turu']
}

/** Başlık satırını kanonik alanlara eşler (bulunamayan alanlar yok sayılır). */
export function mapHeaders(header: string[]): Record<string, number> {
  const out: Record<string, number> = {}
  header.forEach((raw, idx) => {
    const folded = foldTr(raw).replace(/\s+/g, ' ')
    if (!folded) return
    for (const [field, syns] of Object.entries(HEADER_SYNONYMS)) {
      if (out[field] !== undefined) continue
      if (syns.includes(folded)) out[field] = idx
    }
  })
  return out
}

/**
 * CSV/TSV/ayraç-sezgili metin ayrıştırıcı (tırnak ve kaçış destekli).
 * Ayraç adayları: ; , \t — satır başına en çok ayrışanı kazanır.
 */
export function parseDelimited(text: string): RowsMatrix {
  const clean = text.replace(/^\uFEFF/, '')
  const lines = clean.split(/\r\n|\n|\r/).filter((l) => l.trim().length > 0)
  if (lines.length === 0) return []
  const counts = [';', ',', '\t'].map((d) => (lines[0].split(d).length - 1) + (lines[1] ? lines[1].split(d).length - 1 : 0))
  const delim = [';', ',', '\t'][counts.indexOf(Math.max(...counts))]
  const rows: string[][] = []
  for (const line of lines) {
    const cells: string[] = []
    let cur = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (inQuotes) {
        if (ch === '"') {
          if (line[i + 1] === '"') {
            cur += '"'
            i++
          } else inQuotes = false
        } else cur += ch
      } else if (ch === '"') inQuotes = true
      else if (ch === delim) {
        cells.push(cur.trim())
        cur = ''
      } else cur += ch
    }
    cells.push(cur.trim())
    rows.push(cells)
  }
  return rows
}

const cell = (row: string[], cols: Record<string, number>, field: string): string => {
  const idx = cols[field]
  return idx === undefined ? '' : (row[idx] ?? '').trim()
}

const DIR_ACROSS = ['yatay', 'across', 'y', 'a', 'horizontal']
const DIR_DOWN = ['dikey', 'down', 'd', 'v', 'vertical']

function splitOptions(raw: string): string[] {
  return raw
    .split(/\s*\|\s*|\s*;\s*|\s*\/\s*/g)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4)
}

export interface BuildOutcome {
  template: TemplateId
  content: AnyProjectContent
  /**
   * v1.4.1: dosyadaki "Konu" sütunundan ilk dolu değer (yoksa '').
   * Çağıran bunu introTopic'e yazar; dosya adı ASLA kullanılmaz.
   */
  topic: string
  /** Atlanmış (boş/bozuk) satır sayısı */
  skipped: number
  /** Kabul edilen satır sayısı */
  accepted: number
}

/**
 * v1.4.1: şablon varsayılan başlıkları — içe aktarımda dosya adı yerine
 * bunlar kullanılır (SAMPLE_* içerikleriyle aynı başlıklar).
 */
export const DEFAULT_TITLE: Partial<Record<TemplateId, string>> = Object.fromEntries(
  // v1.5.0: başlıklar artık TEK KAYNAKTAN (TEMPLATE_META.titleTr) gelir
  Object.values(TEMPLATE_META).map((m) => [m.id, m.titleTr])
) as Partial<Record<TemplateId, string>>

/** Sütun haritası + mevcut şablondan hedef şablonu seçer. */
export function detectTemplate(cols: Record<string, number>, current: TemplateId): TemplateId | null {
  const has = (...f: string[]) => f.every((x) => cols[x] !== undefined)
  const requirements: Array<[TemplateId, boolean]> = [
    ['order', has('prompt', 'label', 'year')],
    ['duel', has('question', 'valueA', 'valueB')],
    ['quiz', has('question', 'options')],
    // v1.5.0: yeni şablonlar — AYIRT EDİCİ sütunları olanlar önce denenir
    ['math', has('expression')],
    ['match', has('left1', 'right1')],
    ['myth', has('claim')],
    ['odd', has('words')],
    ['flag', has('code') || (current === 'flag' && has('country'))],
    ['anagram', has('word') && (current === 'anagram' || !has('clue', 'answer'))],
    ['proverb', has('proverb') || (has('prompt', 'answer') && !has('label'))],
    ['clue', has('name') && (has('clue') || has('question'))],
    ['passaparola', has('letter', 'answer') && (has('clue') || has('question'))],
    ['arrowword', current === 'arrowword' && has('answer') && (has('clue') || has('question'))],
    ['crossword', has('answer', 'direction') && (has('clue') || has('question'))],
    ['crossword', has('answer') && (has('clue') || has('question'))]
  ]
  // 1) aktif şablonun gereksinimi karşılanıyorsa onu koru
  for (const [tpl, okReq] of requirements) {
    if (okReq && tpl === current) return tpl
  }
  // 2) değilse sezilen ilk şablon
  for (const [tpl, okReq] of requirements) {
    if (okReq) return tpl
  }
  return null
}

/** Satır matrisinden şablon içeriği üretir (normalizasyon çağıranda yapılır). */
export function buildFromRows(matrix: RowsMatrix, opts: { current: TemplateId; titleFallback: string }): BuildOutcome | null {
  if (matrix.length < 2) return null
  const cols = mapHeaders(matrix[0])
  const template = detectTemplate(cols, opts.current)
  if (!template) return null
  const rows = matrix.slice(1)
  let title = ''
  for (const r of rows) {
    const t = cell(r, cols, 'title')
    if (t) {
      title = t
      break
    }
  }
  // v1.4.1: dosya adı başlık olarak KULLANILMAZ (titleFallback kaldırıldı) —
  // başlık satırı yoksa şablonun kendi varsayılan başlığı yazılır
  if (!title) title = DEFAULT_TITLE[template] ?? 'REEL'
  // v1.4.1: "Konu" sütunundan ilk dolu değer → Giriş Konusu (introTopic)
  let topic = ''
  for (const r of rows) {
    const t = cell(r, cols, 'topic')
    if (t) {
      topic = t
      break
    }
  }

  let skipped = 0
  const content: AnyProjectContent = (() => {
    switch (template) {
      case 'quiz': {
        const questions: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const question = cell(r, cols, 'question') || cell(r, cols, 'clue')
          const options = splitOptions(cell(r, cols, 'options'))
          const correctText = foldTr(cell(r, cols, 'answer'))
          if (!question || options.length < 2) {
            skipped++
            return
          }
          let correctIdx = options.findIndex((o) => foldTr(o) === correctText)
          if (correctIdx < 0) correctIdx = 0
          questions.push({
            id: `q${i + 1}`,
            question,
            options: options.map((o, idx) => ({ text: o, correct: idx === correctIdx })),
            explanation: ''
          })
        })
        return { title: title.toUpperCase(), questions } as unknown as AnyProjectContent
      }
      case 'crossword':
      case 'arrowword': {
        const clues: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const clue = cell(r, cols, 'clue') || cell(r, cols, 'question')
          const answer = cell(r, cols, 'answer')
          if (!clue || !answer) {
            skipped++
            return
          }
          const dirRaw = foldTr(cell(r, cols, 'direction'))
          const direction =
            cols.direction === undefined
              ? i % 2 === 0
                ? 'across'
                : 'down'
              : DIR_DOWN.includes(dirRaw)
                ? 'down'
                : DIR_ACROSS.includes(dirRaw)
                  ? 'across'
                  : i % 2 === 0
                    ? 'across'
                    : 'down'
          clues.push({ id: `${template === 'crossword' ? 'c' : 'a'}${i + 1}`, direction, number: 0, clue, answer })
        })
        if (template === 'arrowword') {
          return { title: title.toUpperCase(), dateline: '', photo: '', photoEntryId: '', entries: clues } as unknown as AnyProjectContent
        }
        return { title: title.toUpperCase(), cols: 9, rows: 9, clues } as unknown as AnyProjectContent
      }
      case 'passaparola': {
        const rounds: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const clue = cell(r, cols, 'clue') || cell(r, cols, 'question')
          const answer = cell(r, cols, 'answer')
          if (!clue || !answer) {
            skipped++
            return
          }
          rounds.push({ id: `p${i + 1}`, letter: cell(r, cols, 'letter'), rule: 'starts', clue, answer })
        })
        // v1.3.1: 28 satırlık dosya → 28 tur (kırpma yok); wheelSize tur sayısına eşit
        return { title: title.toUpperCase(), wheelSize: Math.max(1, Math.min(28, rounds.length || 1)), rounds } as unknown as AnyProjectContent
      }
      case 'clue': {
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const hint = cell(r, cols, 'clue') || cell(r, cols, 'question')
          const name = cell(r, cols, 'name') || cell(r, cols, 'answer')
          if (!hint || !name) {
            skipped++
            return
          }
          items.push({ id: `k${i + 1}`, hint, name, effect: 'halftone', photo: '' })
        })
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      case 'duel': {
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const question = cell(r, cols, 'question') || cell(r, cols, 'clue')
          const av = Number(cell(r, cols, 'valueA'))
          const bv = Number(cell(r, cols, 'valueB'))
          if (!question || !Number.isFinite(av) || !Number.isFinite(bv)) {
            skipped++
            return
          }
          items.push({
            id: `d${i + 1}`,
            question,
            compare: 'higher',
            a: { label: cell(r, cols, 'label') || 'A', value: av, display: String(av) },
            b: { label: cell(r, cols, 'label') ? `${cell(r, cols, 'label')} B` : 'B', value: bv, display: String(bv) }
          })
        })
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      case 'order': {
        const groups = new Map<string, Array<{ label: string; year: number }>>()
        rows.forEach((r) => {
          const prompt = cell(r, cols, 'prompt')
          const label = cell(r, cols, 'label')
          const year = Number(cell(r, cols, 'year'))
          if (!prompt || !label || !Number.isFinite(year)) {
            skipped++
            return
          }
          const list = groups.get(prompt) ?? []
          list.push({ label, year })
          groups.set(prompt, list)
        })
        const items: Array<Record<string, unknown>> = []
        let gi = 0
        for (const [prompt, list] of groups) {
          if (list.length !== 4) {
            skipped += list.length
            continue
          }
          gi++
          const sorted = [...list].sort((a, b) => a.year - b.year)
          items.push({
            id: `o${gi}`,
            prompt,
            entries: list.map((e, idx) => ({
              id: `e${gi}-${idx + 1}`,
              label: e.label,
              display: String(e.year),
              rank: sorted.findIndex((s) => s.label === e.label) + 1
            }))
          })
        }
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      /* ---------------- v1.5.0: yedi yeni şablon ---------------- */
      case 'proverb': {
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const raw = cell(r, cols, 'proverb') || cell(r, cols, 'prompt') || cell(r, cols, 'clue') || cell(r, cols, 'question')
          const answer = cell(r, cols, 'answer')
          if (!raw || !answer) {
            skipped++
            return
          }
          // boşluk yoksa cevap kelimesini "___" ile değiştir (bulunamazsa satır atlanır)
          let prompt = raw
          if (!/_{2,}/.test(prompt)) {
            const esc = answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            const re = new RegExp(`\\b${esc}\\b`, 'iu')
            if (!re.test(prompt)) {
              skipped++
              return
            }
            prompt = prompt.replace(re, '___')
          }
          items.push({ id: `pv${i + 1}`, prompt, answer: answer.toLocaleUpperCase('tr-TR') })
        })
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      case 'myth': {
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const claim = cell(r, cols, 'claim') || cell(r, cols, 'question') || cell(r, cols, 'clue')
          const verdictRaw = foldTr(cell(r, cols, 'verdict') || cell(r, cols, 'answer'))
          if (!claim || !verdictRaw) {
            skipped++
            return
          }
          const isTrue = ['gercek', 'true', 'dogru', 'evet', '1', 'fact'].includes(verdictRaw)
          const isMyth = ['mit', 'myth', 'yanlis', 'false', 'hayir', '0'].includes(verdictRaw)
          if (!isTrue && !isMyth) {
            skipped++
            return
          }
          items.push({ id: `my${i + 1}`, claim, verdict: isTrue ? 'true' : 'myth', note: cell(r, cols, 'note') })
        })
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      case 'odd': {
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const words = splitOptions(cell(r, cols, 'words'))
          const oddRaw = cell(r, cols, 'oddIndex')
          const oddIdx = Number(oddRaw)
          if (words.length !== 4 || !Number.isFinite(oddIdx) || oddIdx < 0 || oddIdx > 3) {
            skipped++
            return
          }
          items.push({ id: `od${i + 1}`, words, oddIndex: Math.trunc(oddIdx), group: cell(r, cols, 'group') || cell(r, cols, 'title') })
        })
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      case 'math': {
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const expression = cell(r, cols, 'expression') || cell(r, cols, 'question')
          if (!expression) {
            skipped++
            return
          }
          // cevap KODDA hesaplanır; dosyadaki "Cevap" sütunu yalnızca DENETLENİR
          const value = evaluateExpression(expression)
          if (value === null || !verifyMathPair(expression, value)) {
            skipped++
            return
          }
          const stated = cell(r, cols, 'answer')
          if (stated && Number(stated) !== value) {
            skipped++
            return
          }
          items.push({ id: `mt${i + 1}`, expression, answer: value, spoken: spokenForExpression(expression) })
        })
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      case 'anagram': {
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const word = trUpperWord(cell(r, cols, 'word') || cell(r, cols, 'answer'))
          const category = cell(r, cols, 'category') || cell(r, cols, 'title')
          if (!isValidAnagramWord(word)) {
            skipped++
            return
          }
          // karışımı UYGULAMA üretir: satır başına deterministik tohum
          items.push({ id: `an${i + 1}`, word, category, scrambled: scrambleWord(word, i + 1) })
        })
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      case 'match': {
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const pairs: Array<{ left: string; right: string }> = []
          for (const n of [1, 2, 3, 4] as const) {
            const left = cell(r, cols, `left${n}`)
            const right = cell(r, cols, `right${n}`)
            if (left && right) pairs.push({ left, right })
          }
          if (pairs.length !== 4) {
            skipped++
            return
          }
          items.push({
            id: `ma${i + 1}`,
            category: cell(r, cols, 'category') || title,
            pairs,
            rightOrder: derangement(4, i + 1)
          })
        })
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      case 'flag': {
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          // kod VEYA ülke adı: ikisi de resolveCountry ile çözülür
          const hit = resolveCountry(cell(r, cols, 'code')) ?? resolveCountry(cell(r, cols, 'country')) ?? resolveCountry(cell(r, cols, 'countryEn'))
          if (!hit) {
            skipped++
            return
          }
          const effectRaw = foldTr(cell(r, cols, 'effect'))
          items.push({
            id: `fl${i + 1}`,
            code: hit.code,
            country: cell(r, cols, 'country') || hit.country,
            countryEn: cell(r, cols, 'countryEn') || hit.countryEn,
            effect: effectLabelKey(effectRaw),
            photo: flagAssetPath(hit.code)
          })
        })
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      default:
        return null as unknown as AnyProjectContent
    }
  })()
  if (!content) return null
  const accepted = rows.length - skipped
  if (accepted <= 0) return null
  return { template, content, topic, skipped, accepted }
}
