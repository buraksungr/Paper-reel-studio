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
/* v1.6.0: altı yeni şablonun satır→öğe kurucuları + doğrulayıcıları */
import { sequenceItemFromRow } from './sequence'
import { rankEntriesFromRows, verifyRankItem, normalizeRankDirection } from './rank'
import { wordleItemFromRow } from './wordle'
import { sudokuItemFromRow } from './sudoku'
import { mapItemFromRow } from './mapGame'
import { falseOneItemFromRow } from './falseOne'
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
  /**
   * v1.6.0 — Büyükten Küçüğe'nin SAYISAL değer sütunu. "Değer" hem `year` hem
   * `value` olarak eşlenir (Kronolojik Sıra dosyaları bozulmasın diye); iki
   * şablonu ayıran işaret Gösterim/Yön sütunları ve hücre İÇERİĞİDİR.
   */
  value: ['deger', 'value', 'sayisal deger', 'sayi degeri', 'miktar', 'olcu', 'buyukluk'],
  label: ['etiket', 'label', 'oge', 'madde'],
  name: ['unlu', 'ad soyad', 'name', 'kisi', 'isim'],
  prompt: ['komut', 'prompt', 'gorev', 'siralama komutu', 'sort prompt', 'yonerge', 'yonerge metni', 'siralama yonergesi', 'talimat'],
  /**
   * v1.6.0 — İKİLİ DÜELLO sütun aileleri.
   * ÖNEMLİ: çıplak "A"/"B" başlıkları DEĞER değil, AD sütunudur (aName/bName).
   * Eski sürümde 'a' → valueA eşlendiği için içe aktarılan düellolarda kartlar
   * "A"/"B" kalıyor ve iki değer alanı aynı sayıyı alıyordu.
   */
  valueA: ['a deger', 'a_deger', 'deger a', 'value a', 'a degeri', 'a sayi', 'a number'],
  valueB: ['b deger', 'b_deger', 'deger b', 'value b', 'b degeri', 'b sayi', 'b number'],
  aName: ['a', 'a ad', 'a adi', 'a isim', 'a etiket', 'a baslik', 'a metin', 'a name', 'a label', 'a title', 'a text', 'a taraf'],
  bName: ['b', 'b ad', 'b adi', 'b isim', 'b etiket', 'b baslik', 'b metin', 'b name', 'b label', 'b title', 'b text', 'b taraf'],
  aDisplay: ['a gosterim', 'a gorunen', 'a deger metni', 'a display', 'a shown', 'a visible', 'a yazi'],
  bDisplay: ['b gosterim', 'b gorunen', 'b deger metni', 'b display', 'b shown', 'b visible', 'b yazi'],
  /* ---- v1.5.0: yedi yeni şablonun sütun adları ---- */
  // Atasözü Tamamla: "prompt" (yarım atasözü) + "answer" sütunları yeterli
  proverb: ['atasozu', 'atasözü', 'deyim', 'proverb', 'yarim atasozu'],
  // Mit mi Gerçek mi: iddia + karar + not
  claim: ['iddia', 'claim', 'cumle', 'onerme'],
  verdict: ['karar', 'verdict', 'sonuc', 'gercek mi', 'dogru mu'],
  note: ['aciklama', 'note', 'not', 'ek bilgi', 'explanation'],
  // Farklı Olanı Bul: 4 kelime (pipe ile) + farklı indeks + grup adı
  words: ['kelimeler', 'words', 'dort kelime', 'secenekler kelimeler'],
  oddIndex: ['farkli', 'farkli olan', 'odd', 'oddindex', 'tek kelime', 'yanlis', 'yanlis hangisi', 'yanlis ifade', 'wrong', 'false'],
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
  effect: ['efekt', 'effect', 'efekt turu'],
  /* ---- v1.6.0: altı yeni şablonun sütun adları ---- */
  // Sıradaki Sayı: dizi (pipe/virgül/boşluk ayracı) + isteğe bağlı Cevap (kodda denetlenir)
  numbers: ['dizi', 'sayi dizisi', 'sayilar', 'numbers', 'number sequence', 'sequence', 'sayi listesi'],
  // Büyükten Küçüğe: yönerge + satır adı + sayısal değer (+ gösterim, yön)
  display: ['gosterim', 'gorunum', 'display', 'deger metni', 'shown', 'visible value'],
  // Kelime Tahmini: cevap kelime + hazır tahminler (pipe/virgül) + kategori
  guesses: ['tahminler', 'tahmin', 'guesses', 'satirlar', 'rows', 'tahmin satirlari'],
  // Mini Sudoku: 16 hücrelik ızgara (boşlar 0 . - ? x) + isteğe bağlı çözüm
  puzzle: ['bulmaca', 'izgara', 'grid', 'puzzle', 'baslangic', 'baslangic izgarasi', 'verilenler'],
  solution: ['cozum', 'solution', 'tamamlanmis', 'tam izgara', 'cevap izgarasi'],
  // Yanlış Hangisi?: üç ifade + yanlışın işareti + düzeltme cümlesi
  statement1: ['ifade 1', 'ifade1', 'cumle 1', 'cumle1', 'statement 1', 'a ifadesi', 'secenek 1'],
  statement2: ['ifade 2', 'ifade2', 'cumle 2', 'cumle2', 'statement 2', 'b ifadesi', 'secenek 2'],
  statement3: ['ifade 3', 'ifade3', 'cumle 3', 'cumle3', 'statement 3', 'c ifadesi', 'secenek 3'],
  correction: ['duzeltme', 'dogrusu', 'correction', 'duzeltme cumlesi', 'gercek bilgi']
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

/**
 * v1.6.0: hücre metninden SAYI çözer. Türkçe biçimler kabul edilir:
 * "1.234", "1.234,5", "1,5", "120", "-3". Boşluklar yok sayılır.
 * Sayıya çevrilemiyorsa null (çağıran satırı GEREKÇESİYLE atlar).
 */
export function parseNumericCell(raw: string): number | null {
  const s = String(raw ?? '').trim().replace(/\s+/g, '').replace(/\u00a0/g, '')
  if (!s) return null
  const withThousands = /^[-+]?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(s)
  const commaDecimal = /^[-+]?\d+(?:,\d+)?$/.test(s)
  const dotDecimal = /^[-+]?\d+(?:\.\d+)?$/.test(s)
  if (!withThousands && !commaDecimal && !dotDecimal) return null
  const normalized = withThousands
    ? s.replace(/\./g, '').replace(',', '.')
    : commaDecimal
      ? s.replace(',', '.')
      : s
  const n = Number(normalized)
  return Number.isFinite(n) ? n : null
}

/**
 * v1.6.0: düello "Yön" hücresi → kazanan kuralı.
 * "Büyük"/"Büyük kazanır"/"higher"/"max" → higher; "Küçük"/"Küçük kazanır"/
 * "lower"/"min" → lower. Boş/tanınmayan → higher (varsayılan).
 */
export function duelCompareFromCell(raw: string): 'higher' | 'lower' {
  const v = foldTr(String(raw ?? '').replace(/\s+/g, ' ').trim())
  if (!v) return 'higher'
  const LOWER = ['kucuk', 'kucuk kazanir', 'kucuk olan', 'az', 'en az', 'dusuk', 'lower', 'less', 'smaller', 'min', 'minimum', 'early', 'erken', 'older']
  const HIGHER = ['buyuk', 'buyuk kazanir', 'buyuk olan', 'fazla', 'en fazla', 'yuksek', 'higher', 'more', 'greater', 'max', 'maximum', 'bigger', 'larger']
  if (LOWER.includes(v)) return 'lower'
  if (HIGHER.includes(v)) return 'higher'
  if (LOWER.some((k) => v.includes(k))) return 'lower'
  if (HIGHER.some((k) => v.includes(k))) return 'higher'
  return 'higher'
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
  /**
   * v1.6.0: atlanan satırların GEREKÇELERİ (satır numarasıyla). Sessiz düşüş
   * yok: kullanıcı nedenini görür (toast'ta ilk birkaçı gösterilir).
   */
  issues: string[]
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
    flag: ['ulkeyi bil', 'ulke bil', 'ulke', 'guess the country', 'country', 'bayrak tani', 'bayrak', 'guess the flag', 'flag'],
    /* v1.6.0 — altı yeni şablon (dosyadaki "Şablon" sütunu için takma adlar) */
    sequence: ['siradaki sayi', 'sayi dizisi', 'dizi', 'next number', 'number sequence', 'sequence'],
    rank: ['buyukten kucuge', 'buyukten kucuge sirala', 'kucukten buyuge', 'sirala', 'largest to smallest', 'rank', 'ranking'],
    wordle: ['kelime tahmini', 'kelime tahmin', 'bes harf', 'word guess', 'wordle'],
    sudoku: ['mini sudoku', 'sudoku 4x4', 'sudoku'],
    map: ['harita tani', 'harita', 'siluet', 'guess the map', 'map', 'country silhouette'],
    falseone: ['yanlis hangisi', 'yanlis hangisidir', 'hangisi yanlis', 'which one is wrong', 'false one', 'odd statement']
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

/**
 * Değer sütunu TARİH/YIL gibi mi görünüyor? Kronolojik Sıra ile Büyükten
 * Küçüğe aynı temel başlıkları paylaşır (Yönerge/Komut + Etiket + Değer/Yıl);
 * ayırt etmek için hücrelere bakılır: yıl biçimi (MÖ 1200, 1923, 4. yy) →
 * Kronolojik Sıra; birimli/ondalık/büyük sayılar (139.820 km, 1,5 milyon) →
 * Büyükten Küçüğe. `rows` verilmediğinde yalnızca başlıklara bakılır.
 */
const YEARISH = /^(m\.?\s?ö\.?|m\.?\s?s\.?|mö\.?|ms\.?|bce|ce|ad|bc)?\s*-?\s*\d{1,4}\s*(\.\s*yüzyıl|\.?\s*yuzyil|\.?\s*yy\.?|yıl|yil|sene)?\.?$/i
function valueCellsLookLikeYears(rows: RowsMatrix | undefined, cols: Record<string, number>): boolean {
  if (!rows || !rows.length) return false
  const idx = cols.year ?? cols.value
  if (idx === undefined) return false
  const cells = rows.map((r) => String(r?.[idx] ?? '').trim()).filter((c) => c.length > 0)
  if (cells.length < 2) return false
  const yearish = cells.filter((c) => YEARISH.test(c.replace(/\s+/g, ' ')))
  if (yearish.length / cells.length < 0.6) return false
  // 2100'den büyük ya da ondalıklı değerler yıl değil ölçüdür
  return cells.every((c) => {
    const digits = c.replace(/[^0-9]/g, '')
    return digits.length > 0 && Number(digits) <= 2100 && !/[.,]\d/.test(c)
  })
}

/** Sütun haritası + mevcut şablondan hedef şablonu seçer. */
export function detectTemplate(cols: Record<string, number>, current: TemplateId, rows?: RowsMatrix): TemplateId | null {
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
  // v1.6.0: A/B DEĞER sütunları çift olarak varsa dosya DÜELLODUR (quiz
  // şık sezgisinin önüne geçer); çıplak "A"/"B" ad sütunları da düello sayılır
  // ama yalnızca Soru ile birlikte.
  const duelStrong = has('valueA', 'valueB') && !has('optC') && !has('optD') && !has('correctOption')
  const requirements: Array<[TemplateId, boolean]> = [
    ['duel', duelStrong],
    /*
     * v1.6.0: Büyükten Küçüğe, Kronolojik Sıra'dan ÖNCE denenir. Ayırt edici
     * işaretler: Gösterim (Kronolojik Sıra gösterimi yıldan türetir, ayrı
     * sütunu yoktur), Yön (Kronolojik Sıra hep eskiden yeniye dizer) ya da
     * yıl biçiminde OLMAYAN değer hücreleri.
     */
    ['rank', has('prompt', 'label') && (has('display') || has('direction') || (has('value') && !valueCellsLookLikeYears(rows, cols)))],
    ['order', has('prompt', 'label', 'year')],
    // v1.5.2: şık sütunları olan dosya DÜELLO sanılmaz (A/B değer sütunlarıyla çakışma)
    ['quiz', quizLike],
    // v1.6.0: çıplak "A"/"B" başlıkları AD sütunudur → aName/bName de düello sayılır
    ['duel', has('question') && (has('valueA', 'valueB') || has('aName', 'bName')) && !has('optC') && !has('optD') && !has('correctOption') && !has('wrong1')],
    ['quiz', has('question', 'options')],
    ['quiz', quizBare],
    // v1.5.0: yeni şablonlar — AYIRT EDİCİ sütunları olanlar önce denenir
    ['math', has('expression')],
    ['match', has('left1', 'right1')],
    ['myth', has('claim')],
    ['odd', has('words')],
    ['flag', (has('code') || (current === 'flag' && has('country'))) && current !== 'map'],
    /* ---- v1.6.0: altı yeni şablon (ayırt edici sütunlar) ---- */
    ['sequence', has('numbers')],
    ['rank', current === 'rank' && has('prompt', 'label')],
    ['wordle', has('guesses') || (current === 'wordle' && has('word'))],
    ['sudoku', has('puzzle')],
    ['map', has('code') || (current === 'map' && has('country'))],
    ['falseone', has('statement1', 'statement2', 'statement3')],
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
  const template = explicit ?? detectTemplate(cols, opts.current, rows)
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
  /** v1.6.0: atlanan satırların gerekçeleri (sessiz düşüş yok) */
  const issues: string[] = []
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
          // v1.6.0: A/B AD sütunları (çıplak "A"/"B" başlıkları da buraya düşer)
          const aNameRaw = cell(r, cols, 'aName')
          const bNameRaw = cell(r, cols, 'bName')
          const aValueRaw = cell(r, cols, 'valueA')
          const bValueRaw = cell(r, cols, 'valueB')
          // Eski dosya biçimi (Soru + A + B, sayılar ad sütununda) desteklenir:
          // değer sütunu YOKSA ve ad hücresi sayıysa hücre değer sayılır.
          const aNum = aValueRaw !== '' ? parseNumericCell(aValueRaw) : parseNumericCell(aNameRaw)
          const bNum = bValueRaw !== '' ? parseNumericCell(bValueRaw) : parseNumericCell(bNameRaw)
          const aIsValueOnly = aValueRaw === '' && aNum !== null
          const bIsValueOnly = bValueRaw === '' && bNum !== null
          if (!question) {
            skipped++
            issues.push(`Satır ${i + 2}: "Soru" boş — düello öğesi kurulamadı.`)
            return
          }
          if (aNum === null || bNum === null) {
            skipped++
            const bad: string[] = []
            if (aNum === null) bad.push(aValueRaw !== '' ? `A Değer="${aValueRaw}"` : `A="${aNameRaw}"`)
            if (bNum === null) bad.push(bValueRaw !== '' ? `B Değer="${bValueRaw}"` : `B="${bNameRaw}"`)
            issues.push(
              `Satır ${i + 2}: ${bad.join(' ve ')} SAYI değil (örn. 120 / 95 / 1,5). Karşılaştırma sayısal yapılır; satır atlandı.`
            )
            return
          }
          if (aNum === bNum) {
            skipped++
            issues.push(`Satır ${i + 2}: A ve B değerleri eşit (${aNum}) — kazananı belirsiz, satır atlandı.`)
            return
          }
          const aLabel = aIsValueOnly ? '' : aNameRaw
          const bLabel = bIsValueOnly ? '' : bNameRaw
          const aDisplay = cell(r, cols, 'aDisplay') || (aIsValueOnly ? '' : aValueRaw) || String(aNum)
          const bDisplay = cell(r, cols, 'bDisplay') || (bIsValueOnly ? '' : bValueRaw) || String(bNum)
          items.push({
            id: `d${i + 1}`,
            question,
            compare: duelCompareFromCell(cell(r, cols, 'direction')),
            a: { label: aLabel || 'A', value: aNum, display: aDisplay },
            b: { label: bLabel || 'B', value: bNum, display: bDisplay }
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
      /* ---------------- v1.6.0: altı yeni şablon ---------------- */
      case 'sequence': {
        // Dizi dosyadan gelir; DEVAM SAYISI KODDA hesaplanır ve doğrulanır.
        // "Cevap" sütunu varsa yalnızca DENETLENİR (uyuşmazsa satır atlanır).
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const raw = cell(r, cols, 'numbers') || cell(r, cols, 'question') || cell(r, cols, 'prompt')
          if (!raw) {
            skipped++
            issues.push(`Satır ${i + 2}: "Dizi" sütunu boş — öğe kurulamadı.`)
            return
          }
          const stated = cell(r, cols, 'answer')
          const res = sequenceItemFromRow(raw, stated || null, items.length)
          if (!res.item) {
            skipped++
            issues.push(`Satır ${i + 2}: ${res.reason}.`)
            return
          }
          items.push(res.item as unknown as Record<string, unknown>)
        })
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      case 'rank': {
        // Kronolojik Sıra gibi SATIR GRUPLARI: aynı yönergeye 3-4 satır.
        // Sıra KODDA hesaplanır; yakın beraberlik içeren grup reddedilir.
        const groups = new Map<string, { direction: string; labels: string[]; values: string[]; displays: string[] }>()
        rows.forEach((r, i) => {
          const prompt = cell(r, cols, 'prompt') || cell(r, cols, 'question')
          const label = cell(r, cols, 'label') || cell(r, cols, 'name')
          const value = cell(r, cols, 'value') || cell(r, cols, 'year') || cell(r, cols, 'display')
          if (!prompt || !label || !value) {
            skipped++
            issues.push(`Satır ${i + 2}: Yönerge + Etiket + Değer dolu olmalı.`)
            return
          }
          const g = groups.get(prompt) ?? { direction: cell(r, cols, 'direction'), labels: [], values: [], displays: [] }
          if (!g.direction) g.direction = cell(r, cols, 'direction')
          g.labels.push(label)
          g.values.push(value)
          g.displays.push(cell(r, cols, 'display') || value)
          groups.set(prompt, g)
        })
        const items: Array<Record<string, unknown>> = []
        for (const [prompt, g] of groups) {
          const built = rankEntriesFromRows(g.labels, g.values, g.displays)
          if (!built.entries.length) {
            skipped += g.labels.length
            issues.push(`"${prompt}": ${built.reason} — grup atlandı.`)
            continue
          }
          const verdict = verifyRankItem(prompt, normalizeRankDirection(g.direction), built.entries)
          if (!verdict.ok) {
            skipped += g.labels.length
            issues.push(`"${prompt}": ${verdict.reason} — grup atlandı.`)
            continue
          }
          items.push({
            id: `rk${items.length + 1}`,
            prompt,
            direction: normalizeRankDirection(g.direction),
            entries: verdict.entries
          })
        }
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      case 'wordle': {
        // Cevap kelime + hazır tahminler. TAHMİNLERİN tutarlılığı ve kelimenin
        // sözlükte olması KODDA denetlenir; tutmayan satır GEREKÇESİYLE düşer.
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const answer = cell(r, cols, 'word') || cell(r, cols, 'answer')
          const guesses = cell(r, cols, 'guesses')
          if (!answer || !guesses) {
            skipped++
            issues.push(`Satır ${i + 2}: "Kelime" + "Tahminler" (pipe | ayracıyla) dolu olmalı.`)
            return
          }
          const res = wordleItemFromRow(answer, guesses, cell(r, cols, 'category'), items.length)
          if (!res.item) {
            skipped++
            issues.push(`Satır ${i + 2}: ${res.reason}.`)
            return
          }
          items.push(res.item as unknown as Record<string, unknown>)
        })
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      case 'sudoku': {
        // 16 hücrelik ızgara; ÇÖZÜM sütunu yoksa kod çözer ve TEK çözüm
        // olduğunu kanıtlar (çok çözümlü bulmaca reddedilir).
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const puzzle = cell(r, cols, 'puzzle')
          if (!puzzle) {
            skipped++
            issues.push(`Satır ${i + 2}: "Bulmaca" sütunu boş (16 hücre: 1-4, boşlar 0/. /-/?).`)
            return
          }
          const res = sudokuItemFromRow(puzzle, cell(r, cols, 'solution'), items.length)
          if (!res.item) {
            skipped++
            issues.push(`Satır ${i + 2}: ${res.reason}.`)
            return
          }
          items.push(res.item as unknown as Record<string, unknown>)
        })
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      case 'map': {
        // Kod VEYA ülke adı; siluetin pakette olması ve ekranda tanınabilir
        // olması (doluluk oranı) KODDA denetlenir.
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const raw = cell(r, cols, 'code') || cell(r, cols, 'country') || cell(r, cols, 'countryEn')
          if (!raw) {
            skipped++
            issues.push(`Satır ${i + 2}: "Kod" veya "Ülke" sütunu dolu olmalı.`)
            return
          }
          const res = mapItemFromRow(raw, items.length)
          if (!res.item) {
            skipped++
            issues.push(`Satır ${i + 2}: ${res.reason}.`)
            return
          }
          items.push(res.item as unknown as Record<string, unknown>)
        })
        return { title: title.toUpperCase(), items } as unknown as AnyProjectContent
      }
      case 'falseone': {
        // Üç ifade + yanlışın işareti (A/B/C ya da 1/2/3) + düzeltme cümlesi.
        // İfade uzunluğu, yasaklı konu ve yıl iddiaları KODDA denetlenir.
        const items: Array<Record<string, unknown>> = []
        rows.forEach((r, i) => {
          const a = cell(r, cols, 'statement1')
          const b = cell(r, cols, 'statement2')
          const c = cell(r, cols, 'statement3')
          const which = cell(r, cols, 'oddIndex')
          if (!a || !b || !c) {
            skipped++
            issues.push(`Satır ${i + 2}: İfade 1 + İfade 2 + İfade 3 dolu olmalı.`)
            return
          }
          const res = falseOneItemFromRow([a, b, c], which, cell(r, cols, 'correction') || cell(r, cols, 'note'), items.length)
          if (!res.item) {
            skipped++
            issues.push(`Satır ${i + 2}: ${res.reason}.`)
            return
          }
          items.push(res.item as unknown as Record<string, unknown>)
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
  return { template, content, topic, skipped, accepted, issues }
}

/* ------------------------------------------------------------------ */
/* v1.5.2: AÇIKLAYICI HATA RAPORU + SÜTUN BELGELERİ + ÖRNEK DOSYA       */
/* ------------------------------------------------------------------ */

/** Şablon → satır düzeyinde geçerlilik kuralları (hata mesajında gösterilir). */
const ROW_RULES: Partial<Record<TemplateId, string>> = {
  quiz: 'Çoktan Seçmeli: "Soru" + şıklar ("Şıklar" pipe’lı, ayrı A/B/C/D sütunları veya Cevap + Yanlış 1-3). En az 2 şık ve dolu soru gerekir.',
  crossword: 'Kare Bulmaca: "İpucu" + "Cevap" (tek kelime) dolu olmalı; "Yön" opsiyonel.',
  arrowword: 'Çengel Bulmaca: "İpucu" + "Cevap" dolu olmalı (Çengel şablonu seçiliyken).',
  duel: 'İkili Düello: "Soru" + "A Değer" + "B Değer" SAYI olmalı (örn. 120 / 95, "1,5" ve "1.234" kabul). Çıplak "A"/"B" başlıkları AD sütunudur; adlar yoksa kartlarda "A"/"B" yazar.',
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
  shell: 'Bardakta Top yerel/deterministik üretilir — içe aktarma desteklenmez.',
  /* v1.6.0 — altı yeni şablon */
  sequence: 'Sıradaki Sayı: "Dizi" en az 4 tam sayı içermeli (pipe/virgül/boşluk ayracı). Devam sayısı KODDA hesaplanır; birden fazla kurala uyan (belirsiz) dizi atlanır. "Cevap" sütunu varsa hesaplanan değerle AYNI olmalı.',
  rank: 'Büyükten Küçüğe: aynı "Yönerge"ye 3-4 satır ("Etiket" + sayısal "Değer"). Sıra KODDA hesaplanır; eşit/aşırı yakın değerler (belirsiz sıralama) grubu düşürür. "Yön" (Büyükten küçüğe / Küçükten büyüğe) ve "Gösterim" opsiyonel.',
  wordle: 'Kelime Tahmini: "Kelime" 5 harfli ve paket sözlüğünde olmalı; "Tahminler" 2-3 adet 5 harfli kelime (pipe | ayracıyla). Tahminler cevabı TEK ANLAMLI belirlemiyorsa satır atlanır. Kategori opsiyoneldir ve EKRANDA GÖSTERİLMEZ.',
  sudoku: 'Mini Sudoku: "Bulmaca" 16 hücre (1-4; boşlar 0, ., -, ? veya x). Çözüm sütunu yoksa kod çözer; TEK çözümü olmayan ya da kuralları çiğneyen ızgara atlanır.',
  map: 'Harita Tanı: "Kod" (örn. tr) veya "Ülke" adı paketteki 178 ülkeden çözülmeli ve silueti ekranda tanınabilir olmalı. İpuçları paketteki olgu tablosundan otomatik gelir; ayrı sütun GEREKMEZ.',
  falseone: 'Yanlış Hangisi?: "İfade 1-3" (her biri ≤10 kelime, birbirinden farklı) + "Yanlış" (A/B/C ya da 1/2/3) + "Düzeltme" (≤90 karakter). Yıl/tarih iddiası ve yasaklı konu (siyaset, din, sağlık tavsiyesi…) içeren satır atlanır.'
}

/** Beklenen sütunların kısa özeti (hiç şablon sezilemediğinde gösterilir). */
const EXPECT_SUMMARY =
  'Beklenen sütunlar (örnek): Çoktan Seçmeli → Soru + A/B/C/D (veya "Şıklar" pipe’lı, veya Cevap + Yanlış 1-3); ' +
  'Kare/Çengel Bulmaca → İpucu + Cevap (+ Yön); Bilgi Çarkı → Harf + İpucu + Cevap; Ünlüyü Tanı → İpucu + Ad Soyad; ' +
  'İkili Düello → Soru + A Değer + B Değer (+ A Ad / B Ad / A Gösterim / B Gösterim / Yön); ' +
  'Kronolojik Sıra → Komut + Etiket + Yıl; ' +
  'Atasözü → Atasözü + Cevap; Mit → İddia + Karar; Farklı → Kelimeler + Farklı + Grup; İşlem → İşlem; ' +
  'Anagram → Kelime + Kategori; Eşleştir → Sol 1-4 + Sağ 1-4; Ülkeyi Bil → Kod (veya Ülke); ' +
  'Sıradaki Sayı → Dizi (+ Cevap); Büyükten Küçüğe → Yönerge + Etiket + Değer (+ Yön); ' +
  'Kelime Tahmini → Kelime + Tahminler; Mini Sudoku → Bulmaca (+ Çözüm); Harita Tanı → Kod (veya Ülke); ' +
  'Yanlış Hangisi? → İfade 1-3 + Yanlış + Düzeltme.'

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
    sampleHeader: ['Soru', 'A Ad', 'B Ad', 'A Değer', 'B Değer', 'A Gösterim', 'B Gösterim', 'Yön', 'Konu'],
    sampleRows: [
      ['Hangisinde daha fazla kafein var?', 'Espresso', 'Filtre kahve', '63', '95', '63 mg', '95 mg', 'Büyük kazanır', 'Kahve'],
      ['Hangisi daha eski bir içecek?', 'Çay', 'Kahve', '-2700', '850', 'MÖ 2700', 'MS 850', 'Küçük kazanır', 'Kahve'],
      ['Hangi ülke kişi başı daha çok kahve içiyor?', 'Finlandiya', 'Türkiye', '12', '1,1', '12 kg', '1,1 kg', 'Büyük', 'Kahve'],
      ['Hangisi daha uzundur?', 'Nil Nehri', 'Amazon Nehri', '6650', '6400', '6.650 km', '6.400 km', 'Büyük kazanır', 'Coğrafya']
    ],
    required: 'Soru + A Değer + B Değer (sayı; "1,5" ve "1.234" kabul, eşit değerler atlanır)',
    optional: 'A Ad / B Ad (çıplak "A"/"B" başlıkları da AD sütunudur), A Gösterim / B Gösterim (yoksa sayının kendisi), Yön (Büyük/Küçük, "Büyük kazanır"…), Konu, Şablon'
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
  },
  /* ---------------- v1.6.0: altı yeni şablon ---------------- */
  sequence: {
    sampleHeader: ['Dizi', 'Cevap', 'Konu'],
    sampleRows: [
      ['2 | 4 | 6 | 8', '10', 'Sayı Dizileri'],
      ['3, 6, 12, 24', '', 'Sayı Dizileri'],
      ['1 4 9 16 25', '36', 'Sayı Dizileri']
    ],
    required: 'Dizi (en az 4 tam sayı; ayracı | , ; veya boşluk)',
    optional: 'Cevap (yazılırsa kodda hesaplanan değerle karşılaştırılır), Konu, Şablon — devam sayısı KODDA hesaplanır ve doğrulanır'
  },
  rank: {
    sampleHeader: ['Yönerge', 'Etiket', 'Değer', 'Gösterim', 'Yön', 'Konu'],
    sampleRows: [
      ['Bu ülkeleri nüfusuna göre sırala', 'Çin', '1410000000', '1,41 milyar', 'Büyükten küçüğe', 'Ülkeler'],
      ['Bu ülkeleri nüfusuna göre sırala', 'Hindistan', '1380000000', '1,38 milyar', 'Büyükten küçüğe', 'Ülkeler'],
      ['Bu ülkeleri nüfusuna göre sırala', 'Türkiye', '85300000', '85,3 milyon', 'Büyükten küçüğe', 'Ülkeler'],
      ['Bu gezegenleri Güneş’e uzaklığına göre sırala', 'Venüs', '108,2', '108,2 milyon km', 'Küçükten büyüğe', 'Uzay']
    ],
    required: 'Yönerge + Etiket + sayısal Değer (aynı yönergeye 3-4 satır)',
    optional: 'Gösterim (ekranda yazan metin; yoksa sayı), Yön (Büyükten küçüğe / Küçükten büyüğe), Konu, Şablon — doğru sıra KODDA hesaplanır'
  },
  wordle: {
    sampleHeader: ['Kelime', 'Tahminler', 'Kategori', 'Konu'],
    sampleRows: [
      ['KİTAP', 'SALON | BEYAZ', 'Okul', 'Kelimeler'],
      ['PENCERE', 'MORAL | KAPI ', 'Ev', 'Kelimeler']
    ],
    required: 'Kelime (5 Türkçe harf) + Tahminler (2-3 adet 5 harfli kelime, pipe | ayracıyla)',
    optional: 'Kategori (yalnızca editörde görünür, EKRANDA YOKTUR ve SESLENDİRİLMEZ), Konu, Şablon — renkler ve çözülebilirlik KODDA denetlenir'
  },
  sudoku: {
    sampleHeader: ['Bulmaca', 'Çözüm', 'Konu'],
    sampleRows: [
      ['1 2 0 0 3 0 0 0 0 0 2 1 0 0 0 3', '', 'Bulmaca'],
      ['0.3-0002??00', '1234341221434321', 'Bulmaca']
    ],
    required: 'Bulmaca (16 hücre: 1-4, boşlar 0 . - ? veya x)',
    optional: 'Çözüm (yazılırsa denetlenir; boşsa kod çözer), Konu, Şablon — TEK çözümü olmayan ızgara atlanır'
  },
  map: {
    sampleHeader: ['Kod', 'Ülke', 'Konu'],
    sampleRows: [
      ['tr', 'Türkiye', 'Ülkeler'],
      ['jp', '', 'Ülkeler'],
      ['', 'Norveç', 'Ülkeler']
    ],
    required: 'Kod (ISO alpha-2) veya Ülke adı',
    optional: 'Ülke (EN), Konu, Şablon — ipuçları ve siluet paketteki veriden gelir'
  },
  falseone: {
    sampleHeader: ['İfade 1', 'İfade 2', 'İfade 3', 'Yanlış', 'Düzeltme', 'Konu'],
    sampleRows: [
      ['Bal arıları dans ederek yön tarif eder.', 'Karıncalar kokuya iz bırakır.', 'Örümcekler böcektir.', 'C', 'Örümcekler böcek değil, örümcekgiller sınıfındandır.', 'Doğa'],
      ['Kavun bir meyvedir.', 'Domates bir sebzedir.', 'Havuç bir meyvedir.', 'C', 'Havuç sebzedir; meyve değil.', 'Mutfak']
    ],
    required: 'İfade 1 + İfade 2 + İfade 3 (her biri ≤10 kelime) + Yanlış (A/B/C ya da 1/2/3)',
    optional: 'Düzeltme (≤90 karakter; SESLENDİRİLMEZ, yalnızca ekranda), Konu, Şablon — yıl iddiası ve yasaklı konu içeren satır atlanır'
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
