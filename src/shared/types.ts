/**
 * Paper Reel Studio — paylaşılan tipler.
 * Bu dosya hem Electron main process, hem renderer (UI), hem de Remotion
 * kompozisyonları tarafından kullanılır. Bu yüzden hiçbir Node/DOM API'sine
 * bağımlı olmamalıdır.
 */

/* ------------------------------------------------------------------ */
/* Tema                                                                */
/* ------------------------------------------------------------------ */

export interface ThemeSettings {
  /** Videonun zemini (özelleştirilebilir). */
  background: string
  /** Video yazı rengi (zemin üstündeki başlık/etiket/metinler). */
  fontColor: string
}

/* ------------------------------------------------------------------ */
/* Yarışma (Çoktan Seçmeli)                                            */
/* ------------------------------------------------------------------ */

export interface QuizOption {
  /** Görünen metin, örn. "İstanbul" */
  text: string
  /** Doğru şık mı? */
  correct?: boolean
}

export interface QuizQuestion {
  id: string
  /** Soru metni (Türkçe) */
  question: string
  /** 4 şık (A, B, C, D). Tam olarak 1 tanesi doğru olmalı. */
  options: QuizOption[]
  /** Cevap açıklaması — seslendirmede ve cevap ekranında kullanılır. */
  explanation?: string
}

export interface QuizContent {
  /** Video üst başlığı (kategori/rozet), örn. "KAHVE BİLGİSİ" */
  title: string
  questions: QuizQuestion[]
}

/* ------------------------------------------------------------------ */
/* Kare Bulmaca (Crossword)                                            */
/* ------------------------------------------------------------------ */

export interface CrosswordClue {
  /** "Across" için satır, "Down" için sütun */
  id: string
  direction: 'across' | 'down'
  /** Izgaradaki numara (1'den başlar, her başlangıç karesinde artar) */
  number: number
  /** İpucu metni (Türkçe, altyazısız) */
  clue: string
  /** Büyük harfle yazılmış cevap. Türkçe karakter desteklenir. */
  answer: string
}

export interface CrosswordContent {
  title: string
  /** Kaç sütun (genişlik). 1080px tuvale sığacak şekilde 7–11 önerilir. */
  cols: number
  rows: number
  clues: CrosswordClue[]
}

/* ------------------------------------------------------------------ */
/* Genel proje                                                         */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* İkili Düello                                                        */
/* ------------------------------------------------------------------ */

export interface DuelSide {
  /** Kart üstü etiket, örn. "Fil" */
  label: string
  /** Karşılaştırma için sayısal değer */
  value: number
  /** Videoda açılacak gösterim, örn. "7 yıl" veya "1938" */
  display: string
}

export interface DuelItem {
  id: string
  /** "Hangisi daha uzun yaşar?" */
  question: string
  /** higher: büyük değer kazanır, lower: küçük değer kazanır */
  compare: 'higher' | 'lower'
  a: DuelSide
  b: DuelSide
}

export interface DuelContent {
  title: string
  items: DuelItem[]
}

/* ------------------------------------------------------------------ */
/* Kronolojik / Büyüklük Sıralaması                                    */
/* ------------------------------------------------------------------ */

export interface OrderEntry {
  id: string
  label: string
  /** Sağ tarafta açılacak değer, örn. "1938" */
  display: string
  /** 1'den başlayan doğru sıra */
  rank: number
}

export interface OrderItem {
  id: string
  /** "Eskiden yeniye sırala" */
  prompt: string
  /** Editördeki/görüntüdeki karışık sıra = dizi sırası */
  entries: OrderEntry[]
}

export interface OrderContent {
  title: string
  items: OrderItem[]
}

/* ------------------------------------------------------------------ */
/* Bardakta Top                                                        */
/* ------------------------------------------------------------------ */

export type ShellSpeed = 'slow' | 'medium' | 'fast'

export interface ShellRound {
  id: string
  /** "1. Tur — Yavaş" */
  label: string
  speed: ShellSpeed
  /** Yer değiştirme (swap) sayısı */
  swaps: number
  /** Deterministik karıştırma tohumu */
  seed: number
}

export interface ShellContent {
  title: string
  rounds: ShellRound[]
}

/* ------------------------------------------------------------------ */
/* Gazete Kupürü: Ünlüyü Tanı                                          */
/* ------------------------------------------------------------------ */

export type ClueEffect = 'halftone' | 'pixel' | 'zoom'

export interface ClueItem {
  id: string
  /** Tek satırlık ipucu */
  hint: string
  /** Ünlünün adı */
  name: string
  effect: ClueEffect
  /** public/ altındaki yol, örn. "photos/123.jpg" — kullanıcı yükler */
  photo: string
}

export interface ClueContent {
  title: string
  items: ClueItem[]
}

export type TemplateId = 'quiz' | 'crossword' | 'duel' | 'order' | 'shell' | 'clue'

export interface VoiceSettings {
  enabled: boolean
  /** "gemini" = Google AI Studio TTS, "edge" = ücretsiz edge-tts */
  engine: 'gemini' | 'edge'
  /** edge-tts ses adı */
  edgeVoice: string
  /** Gemini TTS ses adı, örn. "Kore" */
  geminiVoice: string
  rate: number
  volume: number
  sfxEnabled: boolean
  sfxVolume: number
}

export interface RenderSettings {
  fps: number
  /** Soru/ipucu ekranda kalma süresi (sn) */
  introSeconds: number
  /** Geri sayım süresi (sn) */
  countdownSeconds: number
  /** Cevap/çözüm gösterim süresi (sn) */
  revealSeconds: number
}

export interface ProjectSettings {
  theme: ThemeSettings
  voice: VoiceSettings
  render: RenderSettings
}

export interface SyncedAudio {
  /** "question" | "answer" | "cta" (tek seferlik beğen/takip et çağrısı) */
  kind: 'question' | 'answer' | 'cta'
  /** public/ altındaki yol, örn. "audio/quiz-q1-question.mp3" */
  file: string
  /** saniye */
  durationSeconds: number
}

export interface QuizProjectContent extends QuizContent {
  /** içerik üretiminde kullanılan kategori */
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface CrosswordProjectContent extends CrosswordContent {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface DuelProjectContent extends DuelContent {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface OrderProjectContent extends OrderContent {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface ShellProjectContent extends ShellContent {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export interface ClueProjectContent extends ClueContent {
  topic?: string
  audio?: Record<string, SyncedAudio>
}

export type AnyProjectContent =
  | QuizProjectContent
  | CrosswordProjectContent
  | DuelProjectContent
  | OrderProjectContent
  | ShellProjectContent
  | ClueProjectContent

/* ------------------------------------------------------------------ */
/* Değerlendirme (bulmaca doğrulama)                                   */
/* ------------------------------------------------------------------ */

export interface PlacedEntry {
  id: string
  direction: 'across' | 'down'
  number: number
  clue: string
  answer: string
  row: number
  col: number
  /** Kesişen harflerin çakışıp çakışmadığı kontrolü sonucu */
  valid: boolean
}

export interface CrosswordValidation {
  ok: boolean
  /** Şık yerleşim için kullanılacak satır/sütun boyutu */
  rows: number
  cols: number
  /** Izgaraya yerleşmiş kelimeler (ok ise dolu) */
  entries: PlacedEntry[]
  /** Yerleşemeyen ipuçları */
  unplaced: string[]
  /** Kesişim hatası olan ipuçları */
  conflicts: string[]
  /** Serbest kalan kare sayısı (görsel kalite göstergesi) */
  emptyCells: number
}

/* ------------------------------------------------------------------ */
/* Render işi                                                          */
/* ------------------------------------------------------------------ */

export type RenderPhase = 'preparing' | 'audio' | 'bundling' | 'rendering' | 'muxing' | 'done' | 'error'

export interface RenderProgressEvent {
  phase: RenderPhase
  /** 0–100 */
  percent: number
  message: string
  /** Tamamlanınca dolu */
  outputPath?: string
  error?: string
}

/* ------------------------------------------------------------------ */
/* API'ler                                                             */
/* ------------------------------------------------------------------ */

export type Language = 'tr' | 'en'

export interface AppSettings {
  apiKey: string
  voice: VoiceSettings
  theme: ThemeSettings
  render: RenderSettings
  geminiModel: string
  lastExportDir?: string
  /** Video/içerik/seslendirme dili + kanal markası */
  language: Language
  channelTr: string
  channelEn: string
}

/** Kısmi ayar güncellemesi (iç içe alanlar da kısmi olabilir). */
export interface SettingsPatch {
  apiKey?: string
  geminiModel?: string
  lastExportDir?: string
  language?: Language
  channelTr?: string
  channelEn?: string
  theme?: Partial<ThemeSettings>
  voice?: Partial<VoiceSettings>
  render?: Partial<RenderSettings>
}

export type Difficulty = 'easy' | 'medium' | 'hard' | 'ultra'

export interface GenerateContentRequest {
  template: TemplateId
  topic: string
  /** kaç soru / kaç kelime */
  count: number
  language: string
  /** Zorluk seviyesi (prompt'u şekillendirir) */
  difficulty?: Difficulty
  /** Her üretimde farklı içerik için nonce */
  nonce?: number
}

export interface GenerateContentResult {
  ok: boolean
  content?: AnyProjectContent
  error?: string
  raw?: string
}

export interface VoiceRequest {
  engine: 'gemini' | 'edge'
  voice: string
  rate: number
  volume: number
  /** Sesin okunacağı metin */
  text: string
  /** Kaydedilecek dosya adı (public/audio/ altına) */
  fileName: string
  /** Seslendirme dili (TR/EN) — Edge yedeğinde doğru locale seçimi için */
  language?: Language
  apiKey?: string
  model?: string
}

export interface GeneratedAudio {
  ok: boolean
  file?: string
  durationSeconds?: number
  error?: string
  engine?: 'gemini' | 'edge' | 'sapi'
  voice?: string
  /** İstenen motor başarısız olup yedek motor kullanıldı mı? */
  fallbackUsed?: boolean
}

export interface SynthPack {
  ok: boolean
  /** Kullanıcıya gösterilecek temiz özet (ham hata yığını değil) */
  summary?: string
  files: Array<{ key: string; file: string; durationSeconds: number; kind: 'question' | 'answer' | 'cta'; engine?: string }>
  warnings: string[]
}
