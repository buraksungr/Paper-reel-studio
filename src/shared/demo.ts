/**
 * Uygulama açıldığında gelen örnek içerikler.
 * Amaç: kullanıcı hiçbir ayar yapmadan "Önizle" diyebilsin ve estetiği görsün.
 */

import { normalizeAnswer } from './puzzle'
import type {
  AppSettings,
  ArrowwordContent,
  ClueContent,
  CrosswordClue,
  CrosswordContent,
  DuelContent,
  OrderContent,
  PassaparolaContent,
  QuizContent,
  ShellContent,
  ThemeSettings
} from './types'
import { COLORS, VIDEO } from './theme'
import { DEFAULT_RENDER } from './timeline'

export const SAMPLE_QUIZ: QuizContent = {
  title: 'KAHVE BİLGİSİ',
  questions: [
    {
      id: 'q1',
      question: 'Türk kahvesi geleneksel olarak hangi kapta pişirilir?',
      options: [
        { text: 'Cezve', correct: true },
        { text: 'Tencere' },
        { text: 'Sahan' },
        { text: 'Çaydanlık' }
      ],
      explanation: 'Bakır cezve, kahveyi kısık ateşte köpürtmek için kullanılır.'
    },
    {
      id: 'q2',
      question: 'Bir fincan Türk kahvesi için ortalama kaç gram kahve kullanılır?',
      options: [{ text: '3 gram' }, { text: '5 gram' }, { text: '7 gram', correct: true }, { text: '12 gram' }],
      explanation: 'Bu ölçü, tepeleme bir tatlı kaşığı kahveye denk gelir.'
    },
    {
      id: 'q3',
      question: 'Türk kahvesi UNESCO listesine hangi yıl girdi?',
      options: [{ text: '2003' }, { text: '2008' }, { text: '2013', correct: true }, { text: '2019' }],
      explanation: 'UNESCO bu geleneği Somut Olmayan Kültürel Miras listesine aldı.'
    }
  ]
}

const clue = (
  id: string,
  direction: 'across' | 'down',
  clueText: string,
  answer: string
): CrosswordClue => ({ id, direction, number: 0, clue: clueText, answer: normalizeAnswer(answer) })

export const SAMPLE_CROSSWORD: CrosswordContent = {
  title: 'KAHVE KÖŞESİ',
  cols: 9,
  rows: 9,
  clues: [
    clue('c1', 'across', 'Türk kahvesinin bakır demliği', 'CEZVE'),
    clue('c2', 'down', 'Sabahın ilk fincanı', 'KAHVE'),
    clue('c3', 'across', 'Kahve içerken yanında ikram edilir', 'LOKUM'),
    clue('c4', 'down', 'Fincanın üstündeki kabarcıklı tabaka', 'KÖPÜK'),
    clue('c5', 'across', 'Kahve telvesinden fal bakılır', 'FAL'),
    clue('c6', 'down', 'Kahvenin demlenmeden önceki hâli', 'TELVE'),
    clue('c7', 'across', 'Fincanı koyduğumuz küçük tabak', 'TABAK'),
    clue('c8', 'down', 'Kahveye atılan tatlandırıcı', 'ŞEKER')
  ]
}

export const SAMPLE_DUEL: DuelContent = {
  title: 'HANGİSİ DAHA FAZLA?',
  items: [
    {
      id: 'd1',
      question: 'Hangisinde daha fazla kafein var?',
      compare: 'higher',
      a: { label: 'Espresso (tek shot)', value: 63, display: '63 mg' },
      b: { label: 'Filtre kahve (1 fincan)', value: 95, display: '95 mg' }
    },
    {
      id: 'd2',
      question: 'Hangisi daha eski bir içecek?',
      compare: 'lower',
      a: { label: 'Çay', value: -2700, display: 'MÖ 2700' },
      b: { label: 'Kahve', value: 850, display: 'MS 850' }
    },
    {
      id: 'd3',
      question: 'Hangi ülke daha fazla kahve tüketiyor (kişi başı/yıl)?',
      compare: 'higher',
      a: { label: 'Finlandiya', value: 12, display: '12 kg' },
      b: { label: 'Türkiye', value: 1.1, display: '1,1 kg' }
    }
  ]
}

export const SAMPLE_ORDER: OrderContent = {
  title: 'ESKİDEN YENİYE SIRALA',
  items: [
    {
      id: 'o1',
      prompt: 'Bu kahve demleme yöntemlerini eskiden yeniye sırala',
      entries: [
        { id: 'e1', label: 'Türk kahvesi (cezve)', display: '1500’ler', rank: 1 },
        { id: 'e2', label: 'Espresso makinesi', display: '1884', rank: 3 },
        { id: 'e3', label: 'French press', display: '1929', rank: 4 },
        { id: 'e4', label: 'Filtre kahve (kağıt)', display: '1908', rank: 2 }
      ]
    },
    {
      id: 'o2',
      prompt: 'Kahve zincirlerini kuruluş yılına göre sırala',
      entries: [
        { id: 'e5', label: 'Kurukahveci Mehmet Efendi', display: '1871', rank: 1 },
        { id: 'e6', label: 'Starbucks', display: '1971', rank: 3 },
        { id: 'e7', label: 'Nescafé', display: '1938', rank: 2 },
        { id: 'e8', label: 'Third wave akımı', display: '2002', rank: 4 }
      ]
    }
  ]
}

export const SAMPLE_SHELL: ShellContent = {
  title: 'TOP HANGİ BARDAKTA?',
  rounds: [
    { id: 'r1', label: '1. TUR — YAVAŞ', speed: 'slow', swaps: 3, seed: 7 },
    { id: 'r2', label: '2. TUR — ORTA', speed: 'medium', swaps: 5, seed: 21 },
    { id: 'r3', label: 'FİNAL — ÇOK HIZLI', speed: 'fast', swaps: 8, seed: 42 }
  ]
}

export const SAMPLE_CLUE: ClueContent = {
  title: 'ÜNLÜYÜ TANI',
  items: [
    {
      id: 'k1',
      hint: 'Modern Türkiye’nin kurucusu, Anıtkabir’de yatıyor.',
      name: 'MUSTAFA KEMAL ATATÜRK',
      effect: 'halftone',
      photo: ''
    },
    {
      id: 'k2',
      hint: 'Kırmızıgül denince akla gelen ilk sahne ismi.',
      name: 'BARIŞ MANÇO',
      effect: 'pixel',
      photo: ''
    }
  ]
}

export const SAMPLE_ARROWWORD: ArrowwordContent = {
  title: 'ÇENGEL BULMACA',
  dateline: 'PAZAR BULMACA SAYFASI',
  photo: '',
  photoEntryId: '',
  entries: [
    { id: 'a1', clue: 'Kahvenin bakır demliği', answer: 'CEZVE', direction: 'right' },
    { id: 'a2', clue: 'Kahve yanında ikram edilir', answer: 'LOKUM', direction: 'down' },
    { id: 'a3', clue: 'Telvesinden bakılır', answer: 'FAL', direction: 'right' },
    { id: 'a4', clue: 'Kahveye atılan tatlandırıcı', answer: 'ŞEKER', direction: 'down' },
    { id: 'a5', clue: 'Kahvenin içildiği küçük kap', answer: 'FİNCAN', direction: 'right' },
    { id: 'a6', clue: 'Falda çıkanların anlattığı', answer: 'YORUM', direction: 'down' }
  ]
}

export const SAMPLE_PASSAPAROLA: PassaparolaContent = {
  title: 'BİLGİ ÇARKI',
  wheelSize: 7,
  rounds: [
    { id: 'p1', letter: 'C', rule: 'starts', clue: 'Türk kahvesinin pişirildiği bakır kap', answer: 'CEZVE' },
    { id: 'p2', letter: 'K', rule: 'starts', clue: 'Sabahın ilk fincanı, dünya içeceği', answer: 'KAHVE' },
    { id: 'p3', letter: 'L', rule: 'starts', clue: 'Kahvenin yanında ikram edilen tatlı', answer: 'LOKUM' },
    { id: 'p4', letter: 'T', rule: 'starts', clue: 'Fincanın altındaki küçük tabak', answer: 'TABAK' },
    { id: 'p5', letter: 'F', rule: 'starts', clue: 'Kahve telvesinden bakılan gelecek yorumu', answer: 'FAL' },
    { id: 'p6', letter: 'Ş', rule: 'starts', clue: 'Kahveye katılan tatlandırıcı', answer: 'ŞEKER' },
    { id: 'p7', letter: 'D', rule: 'starts', clue: 'Kahve çekirdeğini öğüten araç', answer: 'DEĞİRMEN' }
  ]
}

export const DEFAULT_THEME: ThemeSettings = {
  background: COLORS.paper,
  fontColor: COLORS.ink
}

export const DEFAULT_SETTINGS: AppSettings = {
  apiKey: '',
  // Ücretsiz katman varsayılanı (GEMINI_TEXT_MODEL_CHAIN[0] ile aynı)
  geminiModel: 'gemini-3.8-flash',
  language: 'tr',
  channelTr: 'CluePaperTR',
  channelEn: 'CluePaper',
  theme: DEFAULT_THEME,
  render: { ...DEFAULT_RENDER, fps: VIDEO.fps },
  voice: {
    enabled: true,
    // Edge TTS YALNIZCA kullanıcı elle seçerse kullanılır; varsayılan Gemini.
    engine: 'gemini',
    edgeVoice: 'tr-TR-EmelNeural',
    geminiVoice: 'Sadaltager',
    rate: 1,
    volume: 1,
    sfxEnabled: true,
    sfxVolume: 0.55,
    // v1.0.5: iki konumlu ses modu — varsayılan "Seslendirme + SFX"
    sfxOnly: false
  }
}

export {
  EDGE_VOICES,
  EDGE_VOICES_EN,
  EDGE_VOICE_FEMALE,
  EDGE_VOICE_MALE,
  EDGE_VOICE_FEMALE_EN,
  EDGE_VOICE_MALE_EN,
  defaultEdgeVoice,
  edgeVoicesFor,
  voiceMatchesLanguage
} from './voices'

export const GEMINI_VOICES = [
  { id: 'Sadaltager', label: 'Sadaltager — varsayılan, net sunucu' },
  { id: 'Kore', label: 'Kore — sıcak, dengeli' },
  { id: 'Puck', label: 'Puck — canlı, neşeli' },
  { id: 'Charon', label: 'Charon — derin, sunucu' },
  { id: 'Fenrir', label: 'Fenrir — güçlü' },
  { id: 'Aoede', label: 'Aoede — yumuşak' },
  { id: 'Leda', label: 'Leda — genç' },
  { id: 'Orus', label: 'Orus — kararlı' },
  { id: 'Zephyr', label: 'Zephyr — parlak' }
]

/**
 * Ayarlar'da listelenen ÜCRETSİZ metin modelleri (içerik üretimi).
 * 2026 ücretsiz katmanı: 3.8-flash (varsayılan) → 3.5-flash-lite → 3.6-flash
 * → 3.1-flash-lite; eski anahtarlar için 2.5/2.0 zinciri yedek olarak kalır.
 */
export const GEMINI_CONTENT_MODELS = [
  { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash (varsayılan, ücretsiz kota)' },
  { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (en hafif)' },
  { id: 'gemini-3.6-flash', label: 'gemini-3.6-flash' },
  { id: 'gemini-3.1-flash-lite', label: 'gemini-3.1-flash-lite' },
  { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash (eski anahtarlar için)' },
  { id: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite (eski anahtarlar için)' }
]

/**
 * Metin üretiminde denenen ÜCRETSIZ Gemini model zinciri (öncelik sırasıyla).
 * Üstteki model 503/429/404 veya boş yanıt verirse kısa bekleme + retry
 * sonrası bir alttaki modele inilir; Edge TTS'e ASLA düşülmez.
 */
export const GEMINI_TEXT_MODEL_CHAIN = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-1.5-flash',
  'gemini-1.5-flash-8b'
]

/**
 * Gemini TTS için ücretsiz ses modeli zinciri (öncelik sırasıyla).
 * Hepsi gerçekten yanıt vermezse kullanıcıya net bilgi verilir ve tekrar
 * deneme seçeneği sunulur (Edge TTS'e otomatik geçiş YOKTUR).
 */
export const GEMINI_TTS_MODELS = [
  'gemini-3.8-flash-tts',
  'gemini-3.8-flash-lite-tts',
  'gemini-3.1-flash-tts-preview',
  'gemini-2.5-flash-preview-tts'
]

/**
 * Gerçekten AUDIO üreten bir Gemini TTS modeli mi?
 * Metin-only modeller (gemini-2.5-flash, gemini-3.8-flash…) TTS zincirine
 * SIZAMAZ: `responseModalities:["AUDIO"]` ile 400 hatası verip ücretsiz
 * kotayı boşa harcarlardı.
 */
export function isGeminiTtsModel(id: unknown): boolean {
  const model = String(id ?? '').trim()
  if (!model) return false
  return GEMINI_TTS_MODELS.includes(model) || /(^|[-.])tts([-./]|$)/i.test(model)
}

/** Ayarlar'da saklanan varsayılan Gemini metin modeli (ücretsiz katman) */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash'
