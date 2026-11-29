/**
 * Uygulama açıldığında gelen örnek içerikler.
 * Amaç: kullanıcı hiçbir ayar yapmadan "Önizle" diyebilsin ve estetiği görsün.
 */

import { normalizeAnswer } from './puzzle'
import type {
  AppSettings,
  ClueContent,
  CrosswordClue,
  CrosswordContent,
  DuelContent,
  OrderContent,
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
      explanation: 'Cevap: Cezve'
    },
    {
      id: 'q2',
      question: 'Bir fincan Türk kahvesi için ortalama kaç gram kahve kullanılır?',
      options: [{ text: '3 gram' }, { text: '5 gram' }, { text: '7 gram', correct: true }, { text: '12 gram' }],
      explanation: 'Cevap: 7 gram'
    },
    {
      id: 'q3',
      question: 'Türk kahvesi UNESCO listesine hangi yıl girdi?',
      options: [{ text: '2003' }, { text: '2008' }, { text: '2013', correct: true }, { text: '2019' }],
      explanation: 'Cevap: 2013'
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

export const DEFAULT_THEME: ThemeSettings = {
  background: COLORS.paper,
  fontColor: COLORS.ink
}

export const DEFAULT_SETTINGS: AppSettings = {
  apiKey: '',
  geminiModel: 'gemini-3.8-flash',
  language: 'tr',
  channelTr: 'CluePaperTR',
  channelEn: 'CluePaper',
  theme: DEFAULT_THEME,
  render: { ...DEFAULT_RENDER, fps: VIDEO.fps },
  voice: {
    enabled: true,
    engine: 'edge',
    edgeVoice: 'tr-TR-EmelNeural',
    geminiVoice: 'Sadaltager',
    rate: 1,
    volume: 1,
    sfxEnabled: true,
    sfxVolume: 0.55
  }
}

export const EDGE_VOICES = [
  { id: 'tr-TR-EmelNeural', label: 'Emel — kadın, sıcak (tr-TR)' },
  { id: 'tr-TR-AhmetNeural', label: 'Ahmet — erkek, net (tr-TR)' },
  { id: 'tr-TR-EmelNeural|pitch+50Hz', label: 'Emel — enerjik (perde +)' },
  { id: 'tr-TR-AhmetNeural|pitch+30Hz', label: 'Ahmet — sunucu tonu' }
]

/** İngilizce dil modu: ücretsiz Microsoft Neural EN sesleri */
export const EDGE_VOICES_EN = [
  { id: 'en-US-AvaNeural', label: 'Ava — female, warm (en-US)' },
  { id: 'en-US-AndrewNeural', label: 'Andrew — male, clear (en-US)' },
  { id: 'en-US-AvaNeural|pitch+40Hz', label: 'Ava — upbeat (pitch +)' },
  { id: 'en-US-AndrewNeural|pitch+30Hz', label: 'Andrew — host tone' }
]

/** Dil moduna göre ücretsiz Edge ses listesi */
export function edgeVoicesFor(language?: string) {
  return language === 'en' ? EDGE_VOICES_EN : EDGE_VOICES
}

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

export const GEMINI_CONTENT_MODELS = [
  { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash (varsayılan, ücretsiz kota)' },
  { id: 'gemini-3.8-flash-lite', label: 'gemini-3.8-flash-lite (en hafif)' },
  { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite' }
]

/** Gemini TTS için denenmiş ücretsiz model sırası */
export const GEMINI_TTS_MODELS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-2.5-flash-preview-tts']
