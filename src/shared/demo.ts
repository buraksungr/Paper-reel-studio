/**
 * Uygulama açıldığında gelen örnek içerikler.
 * Amaç: kullanıcı hiçbir ayar yapmadan "Önizle" diyebilsin ve estetiği görsün.
 */

import { normalizeAnswer } from './puzzle'
import type {
  AppSettings,
  CrosswordClue,
  CrosswordContent,
  QuizContent,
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

export const DEFAULT_THEME: ThemeSettings = {
  background: COLORS.paper
}

export const DEFAULT_SETTINGS: AppSettings = {
  apiKey: '',
  geminiModel: 'gemini-2.5-flash',
  theme: DEFAULT_THEME,
  render: { ...DEFAULT_RENDER, fps: VIDEO.fps },
  voice: {
    enabled: true,
    engine: 'edge',
    edgeVoice: 'tr-TR-EmelNeural',
    geminiVoice: 'Kore',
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

export const GEMINI_VOICES = [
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
  { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash (hızlı)' },
  { id: 'gemini-2.5-pro', label: 'gemini-2.5-pro (yüksek kalite)' },
  { id: 'gemini-2.0-flash', label: 'gemini-2.0-flash' }
]
