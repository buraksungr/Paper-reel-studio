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
  question: ['soru', 'soru metni', 'question', 'q', 'sual', 'sorular', 'cumle'],
  clue: ['ipucu', 'ipucu metni', 'clue', 'hint', 'tanim', 'definition', 'aciklama soru'],
  answer: ['cevap', 'yanit', 'answer', 'cozum', 'cevap kelimesi', 'dogru cevap', 'dogru yanit', 'cevap metni'],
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
  /* ---- v1.5.2: ÇOKTAN SEÇMELİ dosya düzeni (Soru, A..D, Cevap, Doğru Şık…) ---- */
  // Ayrı şık sütunları: "A"/"Şık A"/"Seçenek A" (katlanmış: 'a', 'sik a'…)
  optA: ['a', 'sik a', 'sikka', 'secenek a', 'option a', 'choice a'],
  optB: ['b', 'sik b', 'sikb', 'secenek b', 'option b', 'choice b'],
  optC: ['c', 'sik c', 'sikc', 'secenek c', 'option c', 'choice c'],
  optD: ['d', 'sik d', 'sikd', 'secenek d', 'option d', 'choice d'],
  // "Yanlış 1..3" biçimi: Cevap doğru şık, Yanlış N'ler çeldiriciler
  wrong1: ['yanlis 1', 'yanlis1', 'yanlış 1', 'yanlis a', 'wrong 1', 'distractor 1'],
  wrong2: ['yanlis 2', 'yanlis2', 'yanlış 2', 'yanlis b', 'wrong 2', 'distractor 2'],
  wrong3: ['yanlis 3', 'yanlis3', 'yanlış 3', 'yanlis c', 'wrong 3', 'distractor 3'],
  // "Doğru Şık": A-D harfi VEYA şık metni olabilir
  correctOption: ['dogru sik', 'dogru secenek', 'dogru sik metni', 'correct option', 'correct answer letter', 'dogru cevap harfi'],
  // Quiz açıklaması (Bilgi Notu) — myth 'note' alanından bağımsız canonical
  explanation: ['bilgi notu', 'aciklama', 'explanation', 'not', 'ek bilgi', 'bilgi'],
  // Açık şablon sütunu: "Çoktan Seçmeli", "quiz"… (katlanmış eşleşme)
  template: ['sablon', 'template', 'format', 'sablon adi', 'template name', 'oyun', 'oyun turu'],
  // Ülkeyi Bil: kod VEYA ülke adı (ikisi de resolveCountry ile çözülür)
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
  // v1.5.2: tümü boş satırlar atlanır (Excel'in sondaki hayalet satırları)
  return rows.filter((r) => r.some((c) => c !== ''))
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

/**
 * v1.5.2: "Doğru Şık"/"Cevap" hücresinden şık indeksi çözer.
 * Önce METİN eşleşmesi (katlanmış), sonra HARF (A-D, "Şık B" dahil).
 * Bulunamazsa -1 (çağıran ilk şıkka düşer).
 */
export function optionIndexFromValue(value: string, options: string[]): number {
  const v = foldTr(String(value ?? '').trim())
  if (!v) return -1
  const byText = options.findIndex((o) => foldTr(o) === v)
  if (byText >= 0) return byText
  const letterMatch = v.match(/^(?:sik\s+|secenek\s+|option\s+)?([a-d])$/)
  if (letterMatch) {
    const idx = letterMatch[1].charCodeAt(0) - 97
    if (idx < options.length) return idx
  }
  return -1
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

/**
 * v1.5.2: dosyadaki "Şablon" sütunu değeri → TemplateId.
 * Katlanmış (büyük/küçük harf + Türkçe karakter duyarsız) eşleşme:
 * kimlik ("quiz"), TR ad ("Çoktan Seçmeli"), EN ad ("Multiple Choice") ve
 * yaygın takma adlar kabul edilir. Tanınmayan değer null döner (sezgiye düşülür).
 */
const TEMPLATE_ALIASES: Record<string, TemplateId> = (() => {
  const out: Record<string, TemplateId> = {}
  const extra: Record<TemplateId, string[]> = {
    quiz: ['coktan secmeli', 'coktansecmeli', 'test', 'soru cevap', 'multiple choice', 'quiz'],
    crossword: ['kare bulmaca', 'bulmaca', 'crossword'],
    duel: ['ikili duello', 'duello', 'head to head', 'duel'],
    order: ['kronolojik sira', 'siralama', 'order old to new', 'order', 'sort'],
    shell: ['bardakta top', 'shell', 'bul karayi'],
    clue: ['unluyu tani', 'gazete kupuru', 'guess the celebrity', 'celebrity'],
    arrowword: ['cengel bulmaca', 'cengel', 'arrowword'],
    passaparola: ['bilgi carki', 'wheel', 'word wheel', 'passaparola'],
    proverb: ['atasozu tamamla', 'atasozu', 'deyim', 'finish the proverb', 'proverb'],
    myth: ['mit mi gercek mi', 'mit gercek', 'myth or fact', 'myth', 'fact check'],
    odd: ['farkli olani bul', 'farkli olan', 'find the odd one', 'odd one out'],
    math: ['hizli islem', 'matematik', 'quick math', 'math'],
    anagram: ['karisik harfler', 'anagram', 'scrambled letters'],
    match: ['eslestir', 'eslestirme', 'match them', 'matching'],
    // v1.5.4: "Ülkeyi Bil" (eski ad: Bayrak Tanı) — eski adlar da tanınır
    flag: ['ulkeyi bil', 'ulke bil', 'ulke', 'guess the country', 'country', 'bayrak tani', 'bayrak', 'guess the flag', 'flag']
  }
  for (const m of Object.values(TEMPLATE_META)) {
    out[foldTr(m.id)] = m.id
    out[foldTr(m.nameTr)] = m.id
    out[foldTr(m.nameEn)] = m.id
    for (const a of extra[m.id] ?? []) out[foldTr(a)] = m.id
  }
  return out
})()

export function resolveTemplateAlias(raw: unknown): TemplateId | null {
  const key = foldTr(String(raw ?? '').replace(/\s+/g, ' ').trim())
  return key ? TEMPLATE_ALIASES[key] ?? null : null
}

/** Sütun haritası + mevcut şablondan hedef şablonu seçer. */
export function detectTemplate(cols: Record<string, number>, current: TemplateId): TemplateId | null {
  const has = (...f: string[]) => f.every((x) => cols[x] !== undefined)
  // v1.5.2: ayrı şık sütunları (A/B/C/D, Şık A-D, Yanlış 1-3, Doğru Şık)
  const hasOptionCols = has('optA', 'optB') && (has('optC') || has('optD') || has('correctOption') || has('answer'))
  const hasWrongCols = has('answer', 'wrong1')
  const quizLike = has('question') && (has('options') || hasOptionCols || hasWrongCols || has('correctOption'))
  // v1.5.2: YALNIZCA "Soru + Cevap" → şıklar üretilerek quiz taslağı kurulur
  // (İpucu/Yön/Harf gibi bulmaca işaretleri YOKSA ve aktif şablon bulmaca değilse)
  const quizBare =
    has('question', 'answer') &&
    !has('clue') && !has('direction') && !has('letter') && !has('name') &&
    current !== 'crossword' && current !== 'arrowword' && current !== 'passaparola' && current !== 'clue'
  const requirements: Array<[TemplateId, boolean]> = [
    ['order', has('prompt', 'label', 'year')],
    // v1.5.2: şık sütunları olan dosya DÜELLO sanılmaz (A/B değer sütunlarıyla çakışma)
    ['quiz', quizLike],
    ['duel', has('question', 'valueA', 'valueB') && !has('optC') && !has('optD') && !has('correctOption') && !has('wrong1')],
    ['quiz', has('question', 'options')],
    ['quiz', quizBare],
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
  const rows = matrix.slice(1)
  // v1.5.2: dosyada "Şablon" sütunu varsa SÖZ HAKKI ONUN (ilk dolu hücre);
  // yoksa/yorumlanamıyorsa sütun sezgisine düşülür.
  let explicit: TemplateId | null = null
  if (cols.template !== undefined) {
    for (const r of rows) {
      const v = cell(r, cols, 'template')
      if (v) {
        explicit = resolveTemplateAlias(v)
        break
      }
    }
  }
  const template = explicit ?? detectTemplate(cols, opts.current)
  if (!template) return null
  // Bardakta Top yerel/deterministiktir — içe aktarma desteklenmez
  if (template === 'shell') return null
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
          // v1.5.2: soru metni geniş yedek zinciri (İpucu/Tanım/İddia/İşlem/Kelime/Ad Soyad)
          const question =
            cell(r, cols, 'question') ||
            cell(r, cols, 'clue') ||
            cell(r, cols, 'claim') ||
            cell(r, cols, 'proverb') ||
            cell(r, cols, 'expression') ||
            cell(r, cols, 'word') ||
            cell(r, cols, 'name')
          const answerText = cell(r, cols, 'answer')
          // 1) ŞIKLAR: pipe sütunu → ayrı A-D sütunları → Cevap + Yanlış 1-3
          let options = splitOptions(cell(r, cols, 'options'))
          let answerIsOption = false
          if (options.length < 2) {
            const abcd = ['optA', 'optB', 'optC', 'optD'].map((f) => cell(r, cols, f)).filter(Boolean)
            if (abcd.length >= 2) options = abcd.slice(0, 4)
          }
          if (options.length < 2 && answerText) {
            const wrongs = ['wrong1', 'wrong2', 'wrong3'].map((f) => cell(r, cols, f)).filter(Boolean)
            if (wrongs.length >= 1) {
              options = [answerText, ...wrongs].slice(0, 4)
            } else {
              // YALNIZCA Soru+Cevap: doğru şık korunur, düzenlenebilir yer tutucular eklenir
              options = [answerText, 'Şık 2', 'Şık 3', 'Şık 4']
            }
            answerIsOption = true
          }
          if (!question || options.length < 2) {
            skipped++
            return
          }
          // 2) DOĞRU ŞIK: "Doğru Şık" (harf VEYA metin) → "Cevap" metni → 0
          let correctIdx = -1
          const correctCell = cell(r, cols, 'correctOption')
          if (correctCell) correctIdx = optionIndexFromValue(correctCell, options)
          if (correctIdx < 0 && answerText && !answerIsOption) correctIdx = optionIndexFromValue(answerText, options)
          if (correctIdx < 0) correctIdx = 0
          questions.push({
            id: `q${i + 1}`,
            question,
            options: options.map((o, idx) => ({ text: o, correct: idx === correctIdx })),
            explanation: cell(r, cols, 'explanation')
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
          // v1.5.2: "Efekt" sütunu varsa okunur (nokta baskı/pikselli/yakın kesit)
          items.push({ id: `k${i + 1}`, hint, name, effect: effectLabelKey(cell(r, cols, 'effect')), photo: '' })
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

/* ------------------------------------------------------------------ */
/* v1.5.2: AÇIKLAYICI HATA RAPORU + SÜTUN BELGELERİ + ÖRNEK DOSYA       */
/* ------------------------------------------------------------------ */

/** Şablon → satır düzeyinde geçerlilik kuralları (hata mesajında gösterilir). */
const ROW_RULES: Partial<Record<TemplateId, string>> = {
  quiz: 'Çoktan Seçmeli: "Soru" + şıklar ("Şıklar" pipe’lı, ayrı A/B/C/D sütunları veya Cevap + Yanlış 1-3). En az 2 şık ve dolu soru gerekir.',
  crossword: 'Kare Bulmaca: "İpucu" + "Cevap" (tek kelime) dolu olmalı; "Yön" opsiyonel.',
  arrowword: 'Çengel Bulmaca: "İpucu" + "Cevap" dolu olmalı (Çengel şablonu seçiliyken).',
  duel: 'İkili Düello: "Soru" + "A Değer" + "B Değer" SAYI olmalı (örn. 120 / 95).',
  order: 'Kronolojik Sıra: "Komut" + "Etiket" + "Yıl" (sayı); aynı komuta tam 4 satır gerekir.',
  passaparola: 'Bilgi Çarkı: "Harf" + "İpucu" + "Cevap" dolu olmalı.',
  clue: 'Ünlüyü Tanı: "İpucu" + "Ad Soyad" dolu olmalı.',
  proverb: 'Atasözü Tamamla: yarım atasözü + eksik tek kelime ("Cevap") dolu olmalı.',
  myth: 'Mit mi Gerçek mi: "İddia" + geçerli "Karar" (Gerçek/Mit, Doğru/Yanlış, True/False) gerekir.',
  odd: 'Farklı Olanı Bul: "Kelimeler" tam 4 adet (pipe | ile) + "Farklı" 0-3 (veya kelimenin kendisi) olmalı.',
  math: 'Hızlı İşlem: "İşlem" pozitif tam sonuç vermeli (+ − × ÷, tam bölme); "Cevap" sütunu varsa sonuçla AYNI olmalı.',
  anagram: 'Karışık Harfler: "Kelime" 4-8 Türkçe harf olmalı (boşluk/rakam yok).',
  match: 'Eşleştir: Sol 1-4 + Sağ 1-4 sütunlarının HEPSİ dolu olmalı (satır başına 4 çift).',
  flag: 'Ülkeyi Bil: "Kod" (örn. tr) veya "Ülke" adı paketteki 178 ülkeden çözülmeli. İpuçları (kıta, nüfus, para, dil…) paketteki olgu tablosundan otomatik gelir; ayrı sütun GEREKMEZ.',
  shell: 'Bardakta Top yerel/deterministik üretilir — içe aktarma desteklenmez.'
}

/** Beklenen sütunların kısa özeti (hiç şablon sezilemediğinde gösterilir). */
const EXPECT_SUMMARY =
  'Beklenen sütunlar (örnek): Çoktan Seçmeli → Soru + A/B/C/D (veya "Şıklar" pipe’lı, veya Cevap + Yanlış 1-3); ' +
  'Kare/Çengel Bulmaca → İpucu + Cevap (+ Yön); Bilgi Çarkı → Harf + İpucu + Cevap; Ünlüyü Tanı → İpucu + Ad Soyad; ' +
  'İkili Düello → Soru + A Değer + B Değer; Kronolojik Sıra → Komut + Etiket + Yıl; ' +
  'Atasözü → Atasözü + Cevap; Mit → İddia + Karar; Farklı → Kelimeler + Farklı + Grup; İşlem → İşlem; ' +
  'Anagram → Kelime + Kategori; Eşleştir → Sol 1-4 + Sağ 1-4; Bayrak → Kod (veya Ülke).'

/**
 * v1.5.2: "Dosya çözümlenemedi" yerine AYRINTILI rapor: bulunan başlıklar,
 * tanınanlar, yok sayılanlar ve hangi sütunların beklendiği.
 * store.applyImportMatrix bu metni toast olarak gösterir.
 */
export function importFailureReport(matrix: RowsMatrix, current: TemplateId): string {
  if (!Array.isArray(matrix) || matrix.length === 0) return 'Dosya çözümlenemedi: dosya boş.'
  if (matrix.length < 2) {
    const dataRows = matrix.slice(1).filter((r) => r.some((c) => String(c ?? '').trim() !== ''))
    return dataRows.length === 0
      ? 'Dosya çözümlenemedi: başlık satırı bulundu ama HİÇBİR VERİ SATIRI yok.'
      : 'Dosya çözümlenemedi: en az bir BAŞLIK satırı ve bir VERİ satırı gerekir.'
  }
  const headerRaw = matrix[0].map((h) => String(h ?? '').trim())
  const header = headerRaw.filter(Boolean)
  if (header.length === 0) return 'Dosya çözümlenemedi: ilk satırda sütun adı (başlık) bulunamadı.'
  if (!matrix.slice(1).some((r) => r.some((c) => String(c ?? '').trim() !== ''))) {
    return 'Dosya çözümlenemedi: başlık satırı bulundu ama HİÇBİR VERİ SATIRI yok.'
  }
  const cols = mapHeaders(matrix[0])
  const mappedIdx = new Set(Object.values(cols))
  const recognized = headerRaw.filter((h, i) => h && mappedIdx.has(i))
  const unknown = headerRaw.filter((h, i) => h && !mappedIdx.has(i))
  let msg = `Dosya çözümlenemedi. Bulunan başlıklar: ${header.join(', ')}.`
  msg += recognized.length > 0 ? ` Tanınan: ${recognized.join(', ')}.` : ' Hiçbir başlık tanınmadı.'
  if (unknown.length > 0) msg += ` Yok sayılan (sorun değil): ${unknown.join(', ')}.`
  // açık Şablon sütunu var ama yorumlanamadı mı?
  let explicitRaw = ''
  if (cols.template !== undefined) {
    for (const r of matrix.slice(1)) {
      const v = cell(r, cols, 'template')
      if (v) {
        explicitRaw = v
        break
      }
    }
    if (explicitRaw && !resolveTemplateAlias(explicitRaw)) {
      msg += ` "Şablon" sütunu değeri tanınmadı: "${explicitRaw}".`
    }
  }
  const explicit = explicitRaw ? resolveTemplateAlias(explicitRaw) : null
  const template = explicit ?? detectTemplate(cols, current)
  if (!template) {
    msg += ` ${EXPECT_SUMMARY}`
  } else {
    const name = TEMPLATE_META[template]?.nameTr ?? template
    msg += ` Şablon "${name}" olarak seçildi ama HİÇBİR veri satırı geçerli değil. ${ROW_RULES[template] ?? ''}`
  }
  return msg.slice(0, 900)
}

/** Bir şablonun içe aktarmada kabul ettiği sütunlar (yardım metni + örnek dosya). */
export interface ImportColumnDoc {
  /** Örnek dosyada kullanılacak başlıklar (uygulamanın kendi kabul ettiği adlar) */
  sampleHeader: string[]
  /** Örnek veri satırları */
  sampleRows: string[][]
  /** Zorunlu sütunlar (yardım metni) */
  required: string
  /** Opsiyonel sütunlar (yardım metni) */
  optional: string
}

export const IMPORT_COLUMN_DOC: Partial<Record<TemplateId, ImportColumnDoc>> = {
  quiz: {
    sampleHeader: ['Soru', 'Şık A', 'Şık B', 'Şık C', 'Şık D', 'Doğru Şık', 'Bilgi Notu', 'Konu'],
    sampleRows: [
      ['Türk kahvesi hangi yüzyılda yaygınlaştı?', '14. yüzyıl', '15. yüzyıl', '16. yüzyıl', '17. yüzyıl', 'C', 'Kahve Osmanlı’ya 16. yüzyılda geldi.', 'Türk Kahvesi'],
      ['Hangisi bir kahve çeşididir?', 'Menengiç', 'Ihlamur', 'Kuşburnu', 'Adaçayı', 'A', 'Menengiç kahvesi antep fıstığından yapılır.', 'Türk Kahvesi']
    ],
    required: 'Soru + şıklar (Şık A-D veya "Şıklar" pipe’lı veya Cevap + Yanlış 1-3)',
    optional: 'Doğru Şık (A-D harfi veya şık metni), Cevap, Bilgi Notu, Kategori, Konu, Şablon'
  },
  crossword: {
    sampleHeader: ['İpucu', 'Cevap', 'Yön', 'Konu'],
    sampleRows: [
      ['Başkent', 'ANKARA', 'dikey', 'Şehirler'],
      ['Liman şehri', 'IZMIR', 'yatay', 'Şehirler']
    ],
    required: 'İpucu + Cevap (tek kelime)',
    optional: 'Yön (yatay/dikey), Kategori, Konu, Şablon'
  },
  arrowword: {
    sampleHeader: ['İpucu', 'Cevap', 'Yön', 'Konu'],
    sampleRows: [
      ['Sıcak içecek', 'KAHVE', 'sağa', 'İçecekler'],
      ['Fincan altlığı', 'TABAK', 'aşağı', 'İçecekler']
    ],
    required: 'İpucu + Cevap (Çengel şablonu seçiliyken)',
    optional: 'Yön, Kategori, Konu, Şablon'
  },
  duel: {
    sampleHeader: ['Soru', 'A Değer', 'B Değer', 'Konu'],
    sampleRows: [
      ['Hangisi daha fazla?', '120', '95', 'Sayılar'],
      ['Hangisi daha uzun?', '38', '42', 'Sayılar']
    ],
    required: 'Soru + A Değer + B Değer (sayı)',
    optional: 'Etiket, Konu, Şablon'
  },
  order: {
    sampleHeader: ['Komut', 'Etiket', 'Yıl', 'Konu'],
    sampleRows: [
      ['Kahve zincirlerini sırala', 'Kurukahveci', '1871', 'Kahve'],
      ['Kahve zincirlerini sırala', 'Nescafe', '1938', 'Kahve'],
      ['Kahve zincirlerini sırala', 'Starbucks', '1971', 'Kahve'],
      ['Kahve zincirlerini sırala', 'Third Wave', '2002', 'Kahve']
    ],
    required: 'Komut + Etiket + Yıl (aynı komuta tam 4 satır)',
    optional: 'Konu, Şablon'
  },
  passaparola: {
    sampleHeader: ['Harf', 'İpucu', 'Cevap', 'Konu'],
    sampleRows: [
      ['K', 'Sabah içeceği', 'KAHVE', 'Genel'],
      ['T', 'Fincan altlığı', 'TABAK', 'Genel']
    ],
    required: 'Harf + İpucu + Cevap',
    optional: 'Konu, Şablon'
  },
  clue: {
    sampleHeader: ['İpucu', 'Ad Soyad', 'Efekt', 'Konu'],
    sampleRows: [
      ['Ünlü kaleci', 'RÜŞTÜ REÇBER', 'pixel', 'Spor'],
      ['Oscar’lı yönetmen', 'NURİ BİLGE CEYLAN', 'halftone', 'Sinema']
    ],
    required: 'İpucu + Ad Soyad',
    optional: 'Efekt (halftone/pixel/zoom), Kategori, Konu, Şablon'
  },
  proverb: {
    sampleHeader: ['Atasözü', 'Cevap', 'Konu'],
    sampleRows: [
      ['Damlaya damlaya göl olur', 'GÖL', 'Atasözleri'],
      ['Ateş olmayan yerden duman çıkmaz', 'DUMAN', 'Atasözleri']
    ],
    required: 'Atasözü (eksik kelime yerine ___ yazılabilir; yoksa cevap kelimesi otomatik boşluğa çevrilir)',
    optional: 'Konu, Şablon'
  },
  myth: {
    sampleHeader: ['İddia', 'Karar', 'Açıklama', 'Konu'],
    sampleRows: [
      ['Kahve aşırı susuz bırakır.', 'Mit', 'Günlük tüketimde sıvı katkısı nötrdür.', 'Kahve'],
      ['Türk kahvesi telvesiyle servis edilir.', 'Gerçek', 'Telvesiyle sunulan tek kahve türüdür.', 'Kahve']
    ],
    required: 'İddia + Karar (Gerçek/Mit, Doğru/Yanlış, True/False)',
    optional: 'Açıklama (tek cümle), Konu, Şablon'
  },
  odd: {
    sampleHeader: ['Kelimeler', 'Farklı', 'Grup', 'Konu'],
    sampleRows: [
      ['Mozart | Bach | Chopin | Picasso', '3', 'Besteciler', 'Müzik'],
      ['Elma | Armut | Kiraz | Marul', 'Marul', 'Meyveler', 'Yiyecek']
    ],
    required: 'Kelimeler (tam 4, pipe | ile) + Farklı (0-3 indeksi veya kelimenin kendisi)',
    optional: 'Grup, Konu, Şablon'
  },
  math: {
    sampleHeader: ['İşlem', 'Cevap', 'Konu'],
    sampleRows: [
      ['12 + 9 = ?', '21', 'Matematik'],
      ['8 × 7', '56', 'Matematik']
    ],
    required: 'İşlem (pozitif tam sonuç; + − × ÷ ve parantez)',
    optional: 'Cevap (denetlenir; işlem sonucuyla çelişirse satır atlanır), Konu, Şablon'
  },
  anagram: {
    sampleHeader: ['Kelime', 'Kategori', 'Konu'],
    sampleRows: [
      ['KİTAP', 'Okunan nesne', 'Kelimeler'],
      ['CEZVE', 'Kahve aracı', 'Kelimeler']
    ],
    required: 'Kelime (4-8 Türkçe harf)',
    optional: 'Kategori (cevabı içermemeli), Konu, Şablon'
  },
  match: {
    sampleHeader: ['Kategori', 'Sol 1', 'Sağ 1', 'Sol 2', 'Sağ 2', 'Sol 3', 'Sağ 3', 'Sol 4', 'Sağ 4'],
    sampleRows: [
      ['Ülke — Başkent', 'Fransa', 'Paris', 'Japonya', 'Tokyo', 'Mısır', 'Kahire', 'Kanada', 'Ottawa']
    ],
    required: 'Sol 1-4 + Sağ 1-4 (satır başına tam 4 çift)',
    optional: 'Kategori, Konu, Şablon'
  },
  flag: {
    sampleHeader: ['Kod', 'Ülke', 'Konu'],
    sampleRows: [
      ['tr', 'Türkiye', 'Ülkeler'],
      ['jp', '', 'Ülkeler'],
      ['', 'Brezilya', 'Ülkeler']
    ],
    required: 'Kod (ISO alpha-2) veya Ülke adı',
    optional: 'Ülke (EN), Konu, Şablon — ipuçları paketteki olgu tablosundan gelir'
  }
}

/**
 * v1.5.2: "Örnek şablon indir" — uygulamanın KENDİ kabul ettiği sütun
 * adlarıyla dolu örnek CSV (UTF-8 BOM + noktalı virgül: Türkçe Excel uyumlu).
 * Bardakta Top yerel üretilir → null.
 */
export function sampleCsvFor(template: TemplateId): { filename: string; text: string } | null {
  const doc = IMPORT_COLUMN_DOC[template]
  if (!doc) return null
  const lines = [doc.sampleHeader, ...doc.sampleRows].map((row) => row.map(csvCell).join(';'))
  const stem = TEMPLATE_META[template]?.fileStem ?? 'Ornek'
  return { filename: `${stem}-ornek.csv`, text: `\uFEFF${lines.join('\r\n')}\r\n` }
}

function csvCell(v: string): string {
  const t = String(v ?? '')
  return /[;"\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}
