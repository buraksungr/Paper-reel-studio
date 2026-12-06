/**
 * v1.5.0 — ŞABLON KAYIT DEFTERİ (TEK kaynak).
 *
 * Yedi yeni şablonun kimliği, adları, varsayılan başlığı, varsayılan öğe
 * sayısı, audio anahtarı öneki, öğe listesi anahtarı, dosya adı gövdesi ve
 * üretim kaynağı (AI / yerel) burada tanımlıdır. Böylece store, RightPanel,
 * timeline, parça bölme, Template Yükle ve render aynı değerleri paylaşır;
 * yeni bir şablon eklemek tek bir satır gerektirir.
 */
import type { TemplateId } from './types'

export type GenSource = 'ai' | 'local'

export interface TemplateMeta {
  id: TemplateId
  /** Şablon seçicisindeki TR ad */
  nameTr: string
  /** Şablon seçicisindeki EN ad */
  nameEn: string
  /** Kısa açıklama (seçici alt metni) */
  descTr: string
  descEn: string
  /** Varsayılan başlık — dosya adından ASLA türetilmez */
  titleTr: string
  titleEn: string
  /** Açılış kartındaki format etiketi (örn. "ATASÖZÜ TAMAMLA") */
  formatTr: string
  formatEn: string
  /** Varsayılan öğe sayısı (kullanıcı değiştirebilir) */
  defaultCount: number
  minCount: number
  maxCount: number
  /** Öğe sayacı etiketi */
  countLabelTr: string
  countLabelEn: string
  /** Audio anahtarı öneki: `${prefix}1-question`, `${prefix}1-answer`, `${prefix}1-cta` */
  audioPrefix: string
  /** İçerikteki öğe listesi alanı */
  itemsKey: string
  /** Dışa aktarma dosya adı gövdesi */
  fileStem: string
  /** Remotion kompozisyon kimliği */
  compositionId: string
  /** Üretim kaynağı: AI mı, tamamen yerel mi */
  source: GenSource
}

export const TEMPLATE_META: Record<TemplateId, TemplateMeta> = {
  /* -------- mevcut 8 şablon (davranışları DEĞİŞMEDİ) -------- */
  quiz: {
    id: 'quiz', nameTr: 'Çoktan Seçmeli', nameEn: 'Multiple Choice',
    descTr: 'Soru, sıralı şıklar, geri sayım, yeşil doğru cevap.',
    descEn: 'Question, ordered options, countdown, green correct answer.',
    titleTr: 'KAHVE BİLGİSİ', titleEn: 'COFFEE TRIVIA',
    formatTr: 'ÇOKTAN SEÇMELİ', formatEn: 'MULTIPLE CHOICE',
    defaultCount: 4, minCount: 1, maxCount: 12,
    countLabelTr: 'Öğe sayısı', countLabelEn: 'Item count',
    audioPrefix: 'q', itemsKey: 'questions', fileStem: 'Yarisma', compositionId: 'QuizReel', source: 'ai'
  },
  crossword: {
    id: 'crossword', nameTr: 'Kare Bulmaca', nameEn: 'Crossword',
    descTr: 'Numaralı ızgara, ipuçları, harfler tek tek.',
    descEn: 'Numbered grid, clues, letters one by one.',
    titleTr: 'KAHVE KÖŞESİ', titleEn: 'COFFEE CORNER',
    formatTr: 'KARE BULMACA', formatEn: 'CROSSWORD',
    defaultCount: 6, minCount: 3, maxCount: 12,
    countLabelTr: 'Kelime sayısı', countLabelEn: 'Word count',
    audioPrefix: 'c', itemsKey: 'clues', fileStem: 'Bulmaca', compositionId: 'CrosswordReel', source: 'ai'
  },
  duel: {
    id: 'duel', nameTr: 'İkili Düello', nameEn: 'Head to Head',
    descTr: 'İki kart, VS rozeti, değerler açılır.',
    descEn: 'Two cards, VS badge, values revealed.',
    titleTr: 'HANGİSİ DAHA FAZLA?', titleEn: 'WHICH IS MORE?',
    formatTr: 'İKİLİ DÜELLO', formatEn: 'HEAD TO HEAD',
    defaultCount: 4, minCount: 1, maxCount: 12,
    countLabelTr: 'Öğe sayısı', countLabelEn: 'Item count',
    audioPrefix: 'd', itemsKey: 'items', fileStem: 'Duello', compositionId: 'DuelReel', source: 'ai'
  },
  order: {
    id: 'order', nameTr: 'Kronolojik Sıra', nameEn: 'Chronological Order',
    descTr: '4 şerit karışık gelir, doğru sıraya akar.',
    descEn: '4 strips arrive mixed, flow into order.',
    titleTr: 'ESKİDEN YENİYE SIRALA', titleEn: 'ORDER OLD TO NEW',
    formatTr: 'KRONOLOJİK SIRA', formatEn: 'CHRONOLOGY',
    defaultCount: 3, minCount: 1, maxCount: 12,
    countLabelTr: 'Öğe sayısı', countLabelEn: 'Item count',
    audioPrefix: 'o', itemsKey: 'items', fileStem: 'Siralama', compositionId: 'OrderReel', source: 'ai'
  },
  shell: {
    id: 'shell', nameTr: 'Bardakta Top', nameEn: 'Shell Game',
    descTr: '3 kademeli karıştırma, finalde açılış.',
    descEn: '3-speed shuffle, reveal at the end.',
    titleTr: 'TOP HANGİ BARDAKTA?', titleEn: 'WHICH CUP?',
    formatTr: 'BARDAKTA TOP', formatEn: 'SHELL GAME',
    defaultCount: 3, minCount: 1, maxCount: 3,
    countLabelTr: 'Tur sayısı', countLabelEn: 'Round count',
    audioPrefix: 's', itemsKey: 'rounds', fileStem: 'Bardakta-Top', compositionId: 'ShellReel', source: 'local'
  },
  clue: {
    id: 'clue', nameTr: 'Ünlüyü Tanı', nameEn: 'Guess the Celebrity',
    descTr: 'Fotoğraf efekti, ipucu, isim açılışı.',
    descEn: 'Photo effect, clue, name reveal.',
    titleTr: 'ÜNLÜYÜ TANI', titleEn: 'GUESS THE CELEBRITY',
    formatTr: 'ÜNLÜYÜ TANI', formatEn: 'GUESS THE CELEBRITY',
    defaultCount: 4, minCount: 1, maxCount: 12,
    countLabelTr: 'Kupür sayısı', countLabelEn: 'Clipping count',
    audioPrefix: 'k', itemsKey: 'items', fileStem: 'Unluyu-Tani', compositionId: 'ClueReel', source: 'ai'
  },
  arrowword: {
    id: 'arrowword', nameTr: 'Çengel Bulmaca', nameEn: 'Arrowword',
    descTr: 'Gazete bulmaca sayfası: ipuçları ızgara içinde, oklarla.',
    descEn: 'Newspaper puzzle page: clues inside the grid with arrows.',
    titleTr: 'ÇENGEL BULMACA', titleEn: 'ARROWWORD',
    formatTr: 'ÇENGEL BULMACA', formatEn: 'ARROWWORD',
    defaultCount: 6, minCount: 3, maxCount: 10,
    countLabelTr: 'Kelime sayısı', countLabelEn: 'Word count',
    audioPrefix: 'a', itemsKey: 'entries', fileStem: 'Cengel-Bulmaca', compositionId: 'ArrowwordReel', source: 'ai'
  },
  passaparola: {
    id: 'passaparola', nameTr: 'Bilgi Çarkı', nameEn: 'Word Wheel',
    descTr: 'Tam alfabe çarkı (TR 28 / EN 26 harf), tanım, geri sayım, yeşil harf.',
    descEn: 'Full alphabet wheel (TR 28 / EN 26), clue, countdown, green letter.',
    titleTr: 'BİLGİ ÇARKI', titleEn: 'WORD WHEEL',
    formatTr: 'BİLGİ ÇARKI', formatEn: 'WORD WHEEL',
    defaultCount: 7, minCount: 4, maxCount: 28,
    countLabelTr: 'Tur (harf) sayısı', countLabelEn: 'Round (letter) count',
    audioPrefix: 'p', itemsKey: 'rounds', fileStem: 'Bilgi-Carki', compositionId: 'PassaparolaReel', source: 'ai'
  },

  /* -------- v1.5.0: yedi yeni şablon -------- */
  proverb: {
    id: 'proverb', nameTr: 'Atasözü Tamamla', nameEn: 'Finish the Proverb',
    descTr: 'Yarım atasözü/deyim, eksik harfler tek tek açılır, kelime tamamlanır.',
    descEn: 'Half a proverb, missing letters open one by one, word completes.',
    titleTr: 'ATASÖZÜ TAMAMLA', titleEn: 'FINISH THE PROVERB',
    formatTr: 'ATASÖZÜ TAMAMLA', formatEn: 'FINISH THE PROVERB',
    defaultCount: 5, minCount: 1, maxCount: 12,
    countLabelTr: 'Atasözü sayısı', countLabelEn: 'Proverb count',
    audioPrefix: 'pv', itemsKey: 'items', fileStem: 'Atasozu-Tamamla', compositionId: 'ProverbReel', source: 'ai'
  },
  myth: {
    id: 'myth', nameTr: 'Mit mi Gerçek mi', nameEn: 'Myth or Fact',
    descTr: 'Kısa iddia, geri sayım, büyük GERÇEK/MİT damgası, tek cümle açıklama.',
    descEn: 'Short claim, countdown, big FACT/MYTH stamp, one-line explanation.',
    titleTr: 'MİT Mİ GERÇEK Mİ?', titleEn: 'MYTH OR FACT?',
    formatTr: 'MİT Mİ GERÇEK Mİ?', formatEn: 'MYTH OR FACT?',
    defaultCount: 8, minCount: 1, maxCount: 14,
    countLabelTr: 'İddia sayısı', countLabelEn: 'Claim count',
    audioPrefix: 'my', itemsKey: 'items', fileStem: 'Mit-mi-Gercek-mi', compositionId: 'MythReel', source: 'ai'
  },
  odd: {
    id: 'odd', nameTr: 'Farklı Olanı Bul', nameEn: 'Find the Odd One',
    descTr: '2×2 dört kart, üçü aynı grupta; farklı olan kırmızı çarpı alır.',
    descEn: '2×2 four cards, three share a group; the odd one gets a red cross.',
    titleTr: 'FARKLI OLANI BUL', titleEn: 'FIND THE ODD ONE',
    formatTr: 'FARKLI OLANI BUL', formatEn: 'ODD ONE OUT',
    defaultCount: 5, minCount: 1, maxCount: 12,
    countLabelTr: 'Set sayısı', countLabelEn: 'Set count',
    audioPrefix: 'od', itemsKey: 'items', fileStem: 'Farkli-Olani-Bul', compositionId: 'OddReel', source: 'ai'
  },
  math: {
    id: 'math', nameTr: 'Hızlı İşlem', nameEn: 'Quick Math',
    descTr: 'Matematik işlemi, geri sayım, yeşil sonuç. Tamamen yerel üretim.',
    descEn: 'Math expression, countdown, green result. Fully local generation.',
    titleTr: 'HIZLI İŞLEM', titleEn: 'QUICK MATH',
    formatTr: 'HIZLI İŞLEM', formatEn: 'QUICK MATH',
    defaultCount: 8, minCount: 1, maxCount: 15,
    countLabelTr: 'İşlem sayısı', countLabelEn: 'Problem count',
    audioPrefix: 'mt', itemsKey: 'items', fileStem: 'Hizli-Islem', compositionId: 'MathReel', source: 'local'
  },
  anagram: {
    id: 'anagram', nameTr: 'Karışık Harfler', nameEn: 'Scrambled Letters',
    descTr: 'Kategori ipucu + karışık harf karoları, doğru sıraya kayar.',
    descEn: 'Category hint + scrambled letter tiles, slide into place.',
    titleTr: 'KARIŞIK HARFLER', titleEn: 'SCRAMBLED LETTERS',
    formatTr: 'KARIŞIK HARFLER', formatEn: 'SCRAMBLED LETTERS',
    defaultCount: 5, minCount: 1, maxCount: 12,
    countLabelTr: 'Kelime sayısı', countLabelEn: 'Word count',
    audioPrefix: 'an', itemsKey: 'items', fileStem: 'Karistik-Harfler', compositionId: 'AnagramReel', source: 'ai'
  },
  match: {
    id: 'match', nameTr: 'Eşleştir', nameEn: 'Match Them',
    descTr: 'Sol 4 öğe, sağ karışık 4 eş; çizgiler sırayla çizilir (1 set = 1 soru).',
    descEn: '4 left items, 4 shuffled right; lines draw in order (1 set = 1 question).',
    titleTr: 'EŞLEŞTİR', titleEn: 'MATCH THEM',
    formatTr: 'EŞLEŞTİR', formatEn: 'MATCH THEM',
    defaultCount: 3, minCount: 1, maxCount: 8,
    countLabelTr: 'Set sayısı', countLabelEn: 'Set count',
    audioPrefix: 'ma', itemsKey: 'items', fileStem: 'Eslestir', compositionId: 'MatchReel', source: 'ai'
  },
  flag: {
    id: 'flag', nameTr: 'Ülkeyi Bil', nameEn: 'Guess the Country',
    descTr: 'Bayrak gizli başlar; kıta, nüfus, para, dil gibi ipuçları sırayla damgalanır, ülke adı açılır.',
    descEn: 'The flag stays hidden; clues (continent, population, currency, language) stamp in one by one, then the country reveals.',
    titleTr: 'ÜLKEYİ BİL', titleEn: 'GUESS THE COUNTRY',
    formatTr: 'ÜLKEYİ BİL', formatEn: 'GUESS THE COUNTRY',
    defaultCount: 5, minCount: 1, maxCount: 12,
    countLabelTr: 'Ülke sayısı', countLabelEn: 'Country count',
    audioPrefix: 'fl', itemsKey: 'items', fileStem: 'Ulkeyi-Bil', compositionId: 'FlagReel', source: 'local'
  }
}

/** v1.5.0 eklenen şablonlar (sıra = seçicideki sıra) */
export const NEW_TEMPLATE_IDS: TemplateId[] = ['proverb', 'myth', 'odd', 'math', 'anagram', 'match', 'flag']

/** Yerel (API/internet gerektirmeyen) şablonlar */
export function isLocalTemplate(id: TemplateId | string): boolean {
  return TEMPLATE_META[id as TemplateId]?.source === 'local'
}

export function metaFor(id: TemplateId | string, lang?: string): TemplateMeta {
  return TEMPLATE_META[id as TemplateId] ?? TEMPLATE_META.quiz
}

export function templateName(id: TemplateId | string, lang?: string): string {
  const m = metaFor(id, lang)
  return lang === 'en' ? m.nameEn : m.nameTr
}

export function templateTitle(id: TemplateId | string, lang?: string): string {
  const m = metaFor(id, lang)
  return (lang === 'en' ? m.titleEn : m.titleTr).toLocaleUpperCase(lang === 'en' ? 'en-US' : 'tr-TR')
}

export function templateFormatLabel(id: TemplateId | string, lang?: string): string {
  const m = metaFor(id, lang)
  return lang === 'en' ? m.formatEn : m.formatTr
}

export function defaultCountFor(id: TemplateId | string): number {
  return metaFor(id).defaultCount
}

export function audioPrefixFor(id: TemplateId | string): string {
  return metaFor(id).audioPrefix
}

export function itemsKeyForTemplate(id: TemplateId | string): string {
  return metaFor(id).itemsKey
}

/** Şablon → dosya adı gövdesi (parts.FILE_STEM ile aynı değerler) */
export function fileStemFor(id: TemplateId | string): string {
  return metaFor(id).fileStem
}

/** Şablon → Remotion kompozisyon kimliği */
export function compositionIdFor(id: TemplateId | string): string {
  return metaFor(id).compositionId
}
