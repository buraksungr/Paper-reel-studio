import { create } from 'zustand'
import { channelFor, hostLines } from '@shared/i18n'
import { defaultEdgeVoice } from '@shared/voices'
import type { AppSettings, AnyProjectContent, Difficulty, ArrowwordProjectContent, ClueProjectContent, CrosswordProjectContent, DuelProjectContent, OrderProjectContent, PassaparolaProjectContent, QuizProjectContent, RenderProgressEvent, SettingsPatch, ShellProjectContent, TemplateId, QuizQuestion, QuizOption, CrosswordClue, DuelItem, OrderItem, OrderEntry, ShellRound, ClueItem, ArrowEntry, PassaparolaRound, ProverbProjectContent, MythProjectContent, OddProjectContent, MathProjectContent, AnagramProjectContent, MatchProjectContent, FlagProjectContent, ProverbItem, MythItem, OddItem, MathItem, AnagramItem, MatchItem, FlagItem, SequenceProjectContent, RankProjectContent, WordleProjectContent, SudokuProjectContent, MapProjectContent, FalseOneProjectContent, SequenceItem, RankItem, RankEntry, WordleItem, SudokuItem, MapItem, FalseOneItem, SyncedAudio, VoiceClipKind, ElementOffsets, VoiceLock } from '@shared/types'
import { TEMPLATE_IDS } from '@shared/types'
import {
  DEFAULT_SETTINGS,
  SAMPLE_ANAGRAM,
  SAMPLE_ARROWWORD,
  SAMPLE_CLUE,
  SAMPLE_FLAG,
  SAMPLE_CROSSWORD,
  SAMPLE_DUEL,
  SAMPLE_MATCH,
  SAMPLE_MATH,
  SAMPLE_MYTH,
  SAMPLE_ODD,
  SAMPLE_ORDER,
  SAMPLE_PASSAPAROLA,
  SAMPLE_PROVERB,
  SAMPLE_QUIZ,
  SAMPLE_SHELL,
  // v1.6.0 — altı yeni şablon
  SAMPLE_SEQUENCE,
  SAMPLE_RANK,
  SAMPLE_WORDLE,
  SAMPLE_SUDOKU,
  SAMPLE_MAP,
  SAMPLE_FALSE_ONE
} from '@shared/demo'
import { asArray } from '@shared/safe'
import { prepareCrossword } from '@shared/puzzle'
import { sanitizeArrowEntries } from '@shared/arrowword'
import { makeShellContent, shellRoundChain } from '@shared/shell'
import { generateMathItems, numberToEnglish, numberToTurkish, spokenForExpression } from '@shared/mathGen'
import { generateFlagItems, resolveCountry } from '@shared/flags'
/* v1.6.0 — altı yeni şablonun ÜRETİCİLERİ (hepsi yerel: API/internet YOK, ₺0) */
import { generateSequenceItems } from '@shared/sequence'
import { generateRankItems, rankItemSignature, rankOrder } from '@shared/rank'
import { generateWordleItems, wordleUpper } from '@shared/wordle'
import { generateSudokuItems } from '@shared/sudoku'
import { generateMapItems } from '@shared/mapGame'
import { generateFalseOneItems, falseOneItemSignature } from '@shared/falseOne'
import { clampCountryClues, countryClueSpeechText, countryCluesFor } from '@shared/countryClues'
import { fallbackProverbItems } from '@shared/proverbs'
import { TEMPLATE_META, defaultCountFor, isLocalTemplate } from '@shared/templateMeta'
import { answerLine, pairPhrase, sentenceCase } from '@shared/script'
import { CONCEPT_AUDIO_KEY, conceptLineEnabled, conceptSpeechText } from '@shared/concept'
import { scriptLineLabel } from './scriptLabels'
import { parseApiKeys } from '@shared/apiKeys'
import { MAX_WHEEL_SIZE, alphabetFor, ruleLabel, sanitizeRounds } from '@shared/passaparola'
import { normalizeContent, sanitizeSettings, titleCaseTopic } from '@shared/normalize'
import { canSplitPassaparola, splitPassaparola } from '@shared/passaparolaParts'
import { FILE_STEM, MAX_PARTS, canSplitContent, partBridgeSpeechText, recommendedPartCount, splitContent } from '@shared/parts'
import { entryMatchesItem, matchesAny, mergeUsedBatch, normalizeKey, usedKeysFor, type UsedEntry } from '@shared/contentHistory'
import { buildFromRows, importFailureReport, type RowsMatrix } from '@shared/importBuilder'
import { findLeak } from '@shared/leakCheck'
import { extractItems, rawItems, withItems } from '@shared/contentItems'
import { composeRegenerated, prunePins } from '@shared/regenMerge'
import { runValidationLayer as runValidationLayerShared } from '@shared/contentPipeline'

export type ThemeMode = 'light' | 'dark'

export interface RenderUiState {
  active: boolean
  percent: number
  phase: string | null
  message: string
  outputPath: string | null
  error: string | null
}

export interface SynthUiState {
  status: 'idle' | 'working' | 'done' | 'error'
  message: string
  /**
   * v1.0.4: klip başına GERÇEK hata nedeni (HTTP kodu + model + anahtar #).
   * Sunucu Scripti panelindeki ⚠ rozetinin altında/tooltip'inde gösterilir.
   */
  clipErrors?: Record<string, string>
  /** v1.0.4: üretimde kullanılan farklı anahtar sayısı + modeller (özet) */
  usedKeys?: number
  usedModels?: string[]
  /**
   * v1.5.3: kota bitti → üretim durduruldu. Eksikler saklandı;
   * "Kaldığı yerden devam et" aynı ses kilidiyle yalnız eksikleri üretir.
   */
  quotaStopped?: boolean
  /** v1.5.3: ses kilidiyle uyuşmayan (farklı ses/modelle üretilmiş) klipler */
  mismatchedKeys?: string[]
}

/** Şablon başına TTS durumu — mesajlar şablonlar arasında TAŞINMAZ. */
export type SynthByTemplate = Record<TemplateId, SynthUiState>

/** Şablon başına içerik revizyonu — Player/ErrorBoundary key'i için. */
export type RevisionByTemplate = Record<TemplateId, number>

const IDLE_SYNTH: SynthUiState = { status: 'idle', message: '' }

function emptySynthMap(): SynthByTemplate {
  const out = {} as SynthByTemplate
  for (const id of TEMPLATE_IDS) out[id] = { ...IDLE_SYNTH }
  return out
}

function emptyRevisionMap(): RevisionByTemplate {
  const out = {} as RevisionByTemplate
  for (const id of TEMPLATE_IDS) out[id] = 0
  return out
}

/** Şablon verilerinin tutulduğu alan adları (izolasyon anahtarları). */
export interface ContentSlots {
  quiz: QuizProjectContent
  crossword: CrosswordProjectContent
  duel: DuelProjectContent
  order: OrderProjectContent
  shell: ShellProjectContent
  clue: ClueProjectContent
  arrowword: ArrowwordProjectContent
  passaparola: PassaparolaProjectContent
  /* v1.5.0 — yedi yeni şablon (kendi yuvasında izole) */
  proverb: ProverbProjectContent
  myth: MythProjectContent
  odd: OddProjectContent
  math: MathProjectContent
  anagram: AnagramProjectContent
  match: MatchProjectContent
  flag: FlagProjectContent
  /* v1.6.0 — altı yeni şablon (kendi yuvasında izole) */
  sequence: SequenceProjectContent
  rank: RankProjectContent
  wordle: WordleProjectContent
  sudoku: SudokuProjectContent
  map: MapProjectContent
  falseone: FalseOneProjectContent
}

interface StudioState extends ContentSlots {
  loaded: boolean
  settings: AppSettings
  template: TemplateId
  themeMode: ThemeMode
  /** Şablon başına seslendirme durumu (izole) */
  synthByTemplate: SynthByTemplate
  /** Şablon başına içerik revizyonu (Player key'i;ErrorBoundary sıfırlama) */
  revisionByTemplate: RevisionByTemplate
  /** Şablon değiştiğinde artar → tüm önizleme sesleri durdurulur */
  audioEpoch: number
  /**
   * Şu anda tek başına üretilen klip anahtarı (satır bazlı "↻" düğmesi
   * çalışırken yalnızca o satır meşgul görünür). Toplu üretimde null.
   */
  synthBusyKey: string | null
  /**
   * Şablon başına düzenlenmiş sunucu scripti (anahtar → metin).
   * Boş/olmayan her satır TTS'te otomatik üretilen metnin YERİNE geçer.
   */
  scriptByTemplate: Partial<Record<TemplateId, Record<string, string>>>
  safeZone: boolean
  /**
   * v1.4.0: GENEL parça sayısı (1..10) — tüm şablonlarda geçerli.
   * 1 → bölmeden tek MP4; >1 → "Tümünü dışa aktar" parçaları sırayla üretir.
   * (v1.0.7 passaparolaSplit 'single'|'split' alanının genelleştirilmiş hâli.)
   */
  partCount: number
  /** v1.4.0: bölünmüş modda önizlemede gösterilen parça (1..partCount) */
  previewPart: number
  /** v1.0.7: kapak fotoğrafı (PNG) dışa aktarma durumu */
  cover: { busy: boolean; message: string; error: string | null; outputPath: string | null }
  difficulty: Difficulty
  lastGen: { topic: string; count: number } | null
  generating: boolean
  generateError: string | null
  genNotice: string | null
  render: RenderUiState
  outputDir: string | null
  toast: string | null
  /** v1.2.0: şablon → sabitlenmiş (pin) öğe id'leri (localStorage kalıcı) */
  pins: Record<string, string[]>
  /**
   * v1.5.3 SES KİLİDİ: şablon (proje) → motor+model+ses+dil kilidi.
   * localStorage'da kalıcıdır: uygulama kapatılıp açılsa, parçalar ayrı
   * ayrı dışa aktarılsa bile aynı kilit kullanılır.
   */
  voiceLocks: Partial<Record<TemplateId, VoiceLock>>
  /** v1.2.0: "Kullanıldı" geçmişi (localStorage kalıcı, cap'li) */
  usedHistory: UsedEntry[]
  /** v1.2.0: oturum içi yuvarlanan son üretim metinleri (anti-tekrar) */
  recentTexts: Record<string, string[]>
  /** v1.3.1: ikinci sayaç (wheelSize) kullanıcı tarafından elle değişti mi? */
  wheelMetaTouched: boolean
  /** v1.3.1: ikinci sayacı üretim sayısıyla senkronla (elle değildikse 1) */
  syncWheelMeta: (countValue: number) => void

  init: () => Promise<void>
  setTemplate: (t: TemplateId) => void
  setThemeMode: (m: ThemeMode) => void
  patchSettings: (patch: SettingsPatch) => void
  setQuiz: (q: QuizProjectContent) => void
  setCrossword: (c: CrosswordProjectContent) => void
  setDuel: (d: DuelProjectContent) => void
  setOrder: (o: OrderProjectContent) => void
  setShell: (s: ShellProjectContent) => void
  setClue: (c: ClueProjectContent) => void
  setArrowword: (a: ArrowwordProjectContent) => void
  setPassaparola: (p: PassaparolaProjectContent) => void
  /* v1.5.0: yeni şablon editörleri */
  /** v1.5.0: aktif şablonun içerik yuvasını genel olarak yamalar (intro alanları). */
  patchContent: (patch: { title?: string; introTopic?: string; introDifficulty?: Difficulty }) => void
  /**
   * v1.5.1: hata sınırındaki "Ayarları sıfırla (verilerimi koru)" eylemi.
   * İçerik yuvalarını/geçici UI durumunu fabrika örneklerine döndürür;
   * KULLANICI VERİSİ (settings, API anahtarı, pins, usedHistory, recentTexts,
   * tema) AYNEN korunur — hiçbir localStorage kaydı silinmez.
   */
  crashReset: () => void
  setProverb: (c: ProverbProjectContent) => void
  setMyth: (c: MythProjectContent) => void
  setOdd: (c: OddProjectContent) => void
  setMath: (c: MathProjectContent) => void
  setAnagram: (c: AnagramProjectContent) => void
  setMatch: (c: MatchProjectContent) => void
  setFlag: (c: FlagProjectContent) => void
  /* v1.6.0 — altı yeni şablonun setter'ları */
  setSequence: (c: SequenceProjectContent) => void
  setRank: (c: RankProjectContent) => void
  setWordle: (c: WordleProjectContent) => void
  setSudoku: (c: SudokuProjectContent) => void
  setMap: (c: MapProjectContent) => void
  setFalseOne: (c: FalseOneProjectContent) => void
  /**
   * v1.5.0: YEREL üretim (API/internet yok) — Hızlı İşlem ve Ülkeyi Bil.
   * Atasözü için de yerel YEDEK liste bu yoldan doldurulur (AI hata verirse).
   */
  generateLocal: (count: number, difficulty: Difficulty) => void
  setScriptLine: (key: string, text: string) => void
  resetScript: () => void
  setSafeZone: (v: boolean) => void
  /** v1.1.0: Nesne Taşıma Modu (önizleme tuvali) */
  layoutEdit: boolean
  setLayoutEdit: (v: boolean) => void
  /** Sürüklenen öğenin (x, y) kaymasını yazar (ayarlarla kalıcı) */
  setElementOffset: (id: string, x: number, y: number) => void
  /** Aktif şablonun özel konumlarını varsayılana döndürür */
  resetLayoutOffsets: () => void
  /** v1.4.0: parça sayısını ayarla — öğe sayısını aşarsa makul değere indirir + uyarır */
  setPartCount: (parts: number) => void
  setPreviewPart: (part: number) => void
  /** v1.0.7: kapak fotoğrafını (temiz açılış karesi) PNG dışa aktar */
  exportCover: () => Promise<void>
  /** v1.0.7: ses üretimini durdur (kısmi sonuçlar korunur) */
  cancelSynth: () => Promise<void>
  setDifficulty: (d: Difficulty) => void
  generateShellLocal: (rounds: number, difficulty: Difficulty) => void
  regenerate: () => Promise<void>
  setOutputDir: (dir: string | null) => void
  notify: (msg: string | null) => void
  generate: (topic: string, count: number) => Promise<void>
  /** v1.2.0: öğeyi sabitle/bırak — yeniden üretimde yerinde korunur */
  togglePin: (id: string) => void
  /** v1.2.0: aktif şablondaki tüm pinleri bırak */
  clearPins: () => void
  /** v1.2.0: öğeyi elle "Kullanıldı" yap / geçmişten çıkar */
  toggleUsed: (text: string, answer?: string) => void
  /** v1.2.0: kullanım geçmişini tamamen temizle */
  clearHistory: () => void
  /** v1.2.0: aktif içeriği geçmişe işle (export tamamlayınca çağrılır) */
  markUsedNow: () => void
  /** v1.3.0: çözümlenmiş satır matrisinden şablon içeriği kurar */
  applyImportMatrix: (matrix: RowsMatrix, titleFallback?: string) => Promise<void>
  synthesize: () => Promise<void>
  /** v1.0.3: YALNIZCA bu klibi yeniden üret ("↻ Bu klibi yenile") */
  synthesizeClip: (key: string) => Promise<void>
  /** v1.0.3: yalnızca üretilememiş klipleri tamamla ("Eksikleri Tamamla") */
  synthesizeMissing: () => Promise<void>
  /**
   * v1.5.3: ayarlardaki YENİ ses/model tüm projeye uygulansın — kilit
   * sıfırlanır, tüm klipler yeni sesle yeniden üretilir (uyarı düğmesi).
   */
  applyVoiceSettingsToProject: () => Promise<void>
  /** v1.5.3: kilitle uyuşmayan (karışık sesli) klipleri tek tıkla düzelt */
  synthesizeMismatched: () => Promise<void>
  applyProgress: (ev: RenderProgressEvent) => void
  startExport: () => Promise<void>
  cancelExport: () => Promise<void>
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

/**
 * v1.5.0 — Atasözü seslendirmesi: yarım atasözü OKUNUR, "___" yerine kısa
 * duraklama gelir (TTS üç alt çizgiyi hecelemesin). Cevap kelimesi metinde
 * ZATEN geçmez (normalizer + doğrulama katmanı bunu garanti eder).
 */
function proverbSpoken(prompt: unknown): string {
  const text = String(prompt ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return ''
  return `${text.replace(/_{2,}/g, '…').replace(/\s+([.,;!?…])/g, '$1').trim()}?`
}

/** Kısa ekran metnini tek noktalı ses cümlesine çevirir (dolgu EKLENMEZ). */
function endClaim(text: unknown): string {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (!clean) return ''
  return /[.!?…]$/.test(clean) ? clean : `${clean}.`
}

/**
 * v1.5.0: Difficulty → yerel üretim havuzu etiketi.
 * Hızlı İşlem ve Ülkeyi Bil zorluk metnini (Kolay/Orta/Zor/Ultra Zor)
 * kendi havuz seçicilerinde kullanır.
 */
function difficultyLabelTr(difficulty: Difficulty | string): string {
  switch (difficulty) {
    case 'easy':
      return 'kolay'
    case 'hard':
      return 'zor'
    case 'ultra':
      return 'ultra zor'
    default:
      return 'orta'
  }
}

const THEME_KEY = 'prs:theme-mode'

function readThemeMode(): ThemeMode {
  try {
    const v = localStorage.getItem(THEME_KEY)
    if (v === 'dark' || v === 'light') return v
  } catch {
    /* yoksay */
  }
  return 'light'
}

type SlotsOnly = Pick<StudioState, keyof ContentSlots | 'template'> &
  Partial<Pick<StudioState, 'partCount' | 'previewPart' | 'settings'>>

/** İçerik yuvalarını state'ten ayıklar (contentFor/setPartCount ortak kullanımı) */
function slotPick(s: StudioState): ContentSlots {
  return {
    quiz: s.quiz,
    crossword: s.crossword,
    duel: s.duel,
    order: s.order,
    shell: s.shell,
    clue: s.clue,
    arrowword: s.arrowword,
    passaparola: s.passaparola,
    proverb: s.proverb,
    myth: s.myth,
    odd: s.odd,
    math: s.math,
    anagram: s.anagram,
    match: s.match,
    flag: s.flag,
    // v1.6.0 — altı yeni şablon
    sequence: s.sequence,
    rank: s.rank,
    wordle: s.wordle,
    sudoku: s.sudoku,
    map: s.map,
    falseone: s.falseone
  }
}

/**
 * v1.5.1 (React #185 düzeltmesi): aktif şablonun HAM yuva nesnesini döndürür.
 * Referans DURAGANDIR: yalnızca ilgili setter yuvayı değiştirdiğinde yenilenir.
 * Zustand seçicilerinde (useSyncExternalStore getSnapshot) normalizeContent
 * gibi HER ÇAĞRIDA yeni nesne üreten fonksiyonlar sonsuz döngü yaratır;
 * seçicilerde daima bu fonksiyon kullanılır, contentFor yalnızca render
 * gövdesinde/eylemlerde (normalize gerekiyorsa) çağrılır.
 */
export function rawSlotFor(state: SlotsOnly): AnyProjectContent {
  switch (state.template) {
      case 'quiz':
        return state.quiz
      case 'crossword':
        return state.crossword
      case 'duel':
        return state.duel
      case 'order':
        return state.order
      case 'shell':
        return state.shell
      case 'arrowword':
        return state.arrowword
      case 'passaparola':
        return state.passaparola
      case 'clue':
        return state.clue
      // v1.5.0 — yedi yeni şablon
      case 'proverb':
        return state.proverb
      case 'myth':
        return state.myth
      case 'odd':
        return state.odd
      case 'math':
        return state.math
      case 'anagram':
        return state.anagram
      case 'match':
        return state.match
      case 'flag':
        return state.flag
      // v1.6.0 — altı yeni şablon
      case 'sequence':
        return state.sequence
      case 'rank':
        return state.rank
      case 'wordle':
        return state.wordle
      case 'sudoku':
        return state.sudoku
      case 'map':
        return state.map
      case 'falseone':
        return state.falseone
      default:
        return state.quiz
  }
}

export function contentFor(state: SlotsOnly): AnyProjectContent {
  const raw = rawSlotFor(state)
  // Eski/bozuk şema kalıntılarına karşı her çıkışta varsayılan şemaya normalize et
  const normalized = normalizeContent(state.template, raw) as AnyProjectContent
  // v1.4.0: GENEL parçalı çıktı — önizleme VE export seçili parça üzerinden
  // çalışır. Ara parçalar köprü kapanışlı (partNext), son parça tam kapanışlı.
  // Bilgi Çarkı + 2 parça → v1.0.7 splitPassaparola birebir (splitContent yönlendirir).
  const parts = Math.max(1, Math.min(MAX_PARTS, Math.round(state.partCount ?? 1) || 1))
  if (parts > 1 && canSplitContent(state.template, normalized, parts)) {
    const part = splitContent(state.template, normalized, Math.max(1, Math.min(parts, Math.round(state.previewPart ?? 1) || 1)), parts, state.settings?.language ?? 'tr')
    if (part) return part.content
  }
  return normalized
}

/**
 * Şablon başına seslendirme metinleri — SUNUCU (host) ağzıyla.
 *
 * - Çoktan seçmeli: soru + TÜM şıklar bir yarışma sunucusu gibi okunur.
 * - İkili Düello: soru + doğal düello kalıbı ("A mı, yoksa B mi?").
 * - Bilgi Çarkı: harf + yönlendirme + tanım ("B harfiyle başlar: …").
 * - Beğen/takip et çağrısı (CTA) YALNIZCA BİR KEZ konuşulur.
 * - Anahtarlar zaman çizelgesinin beklediği biçimdedir: `q1-question`,
 *   `q1-cta`, `q1-answer`.
 */
/** Seslendirme satırı türü (shared/types ile aynı: question | answer | cta | outro) */
export type VoiceItemKind = VoiceClipKind

export function voiceItemsFor(
  state: Pick<StudioState, 'template' | 'settings'> &
    ContentSlots & { scriptByTemplate?: Partial<Record<TemplateId, Record<string, string>>>; partCount?: number }
): Array<{ key: string; kind: VoiceItemKind; text: string }> {
  const lang = state.settings?.language ?? 'tr'
  const en = lang === 'en'
  // v1.0.5: "Sadece SFX (Seslendirmesiz)" modunda TEK BİR TTS satırı bile
  // üretilmez — 0 API isteği, 0 kota. Video metin-otomatik sürelerle çalışır.
  if (state.settings?.voice?.sfxOnly === true) return []
  // CTA cümlesi kanal adıyla akıcı biçimde kurulur (v1.0.3)
  const channel = channelFor(lang, state.settings?.channelTr, state.settings?.channelEn)
  const H = hostLines(lang, channel)
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']
  const items: Array<{ key: string; kind: VoiceItemKind; text: string }> = []
  const push = (key: string, kind: VoiceItemKind, text: string) => {
    const clean = (text ?? '').replace(/\s+/g, ' ').trim()
    if (clean.length > 0) items.push({ key, kind, text: clean })
  }

  if (state.template === 'quiz') {
    asArray<QuizQuestion>(state.quiz?.questions).forEach((q, i) => {
      const base = `q${i + 1}`
      const opts = asArray<QuizOption>(q?.options)
      const readOptions = opts.map((o, j) => `${LETTERS[j] ?? String(j + 1)}: ${o?.text ?? ''}.`).join(' ')
      push(`${base}-question`, 'question', `${q?.question ?? ''} ${readOptions}`)
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      const correct = opts.find((o) => o?.correct)
      // v1.0.3: cevap YALNIZCA BİR KEZ okunur — `explanation` cevabı
      // tekrar ediyorsa ("Cevap: 7 gram") ASLA eklenmez.
      push(
        `${base}-answer`,
        'answer',
        answerLine({
          lead: i === 0 ? H.answerFirst : H.answerNext,
          answer: correct?.text ?? '',
          explanation: q?.explanation,
          lang
        })
      )
    })
  } else if (state.template === 'crossword') {
    const prepared = prepareCrossword(state.crossword)
    asArray<CrosswordClue>(prepared?.clues).forEach((c, i) => {
      const base = `c${i + 1}`
      push(`${base}-question`, 'question', c?.clue ?? '')
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      push(`${base}-answer`, 'answer', answerLine({ lead: H.crossAnswer, answer: c?.answer ?? '', lang }))
    })
  } else if (state.template === 'duel') {
    asArray<DuelItem>(state.duel?.items).forEach((d, i) => {
      const base = `d${i + 1}`
      const a = d?.a
      const b = d?.b
      const winner =
        d?.compare === 'higher'
          ? (a?.value ?? 0) >= (b?.value ?? 0)
            ? a
            : b
          : (a?.value ?? 0) <= (b?.value ?? 0)
            ? a
            : b
      // Sunucu seçenekleri doğal düello kalıbıyla okur:
      // TR "…? Ahmet mi, yoksa Gündüz mü?"  EN "…? Is it Ahmet, or Gündüz?"
      push(
        `${base}-question`,
        'question',
        `${d?.question ?? ''} ${H.duelChoices(a?.label ?? '', b?.label ?? '')}`
      )
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      // "Ahmet, Ahmet." diye tekrar olmasın: etiket + gösterim tekilleştirilir
      push(
        `${base}-answer`,
        'answer',
        answerLine({ lead: H.duelAnswer, answer: pairPhrase(winner?.label ?? '', winner?.display ?? ''), lang })
      )
    })
  } else if (state.template === 'order') {
    asArray<OrderItem>(state.order?.items).forEach((o, i) => {
      const base = `o${i + 1}`
      const entries = asArray<OrderEntry>(o?.entries)
      const mixed = entries.map((e, j) => `${LETTERS[j] ?? String(j + 1)}: ${e?.label ?? ''}.`).join(' ')
      push(`${base}-question`, 'question', `${o?.prompt ?? ''} ${mixed}`)
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      const sorted = [...entries].sort((x, y) => (x?.rank ?? 0) - (y?.rank ?? 0))
      push(
        `${base}-answer`,
        'answer',
        answerLine({
          lead: H.orderAnswer,
          answer: sorted.map((e, j) => `${j + 1}: ${pairPhrase(e?.label ?? '', e?.display ?? '')}`).join('. '),
          lang
        })
      )
    })
  } else if (state.template === 'shell') {
    const rounds = asArray<ShellRound>(state.shell?.rounds)
    // Bardakta Top: konum adlarıyla (Sol/Orta/Sağ) — numara yok.
    // v1.0.5: kazanan konum TUR ZİNCİRİNDEN (turlar arası taşınan slotlar) —
    // videodaki açılışla %100 aynı: slots.indexOf(ballCup).
    const chain = shellRoundChain(state.shell)
    rounds.forEach((_r, i) => {
      const base = `s${i + 1}`
      push(`${base}-question`, 'question', H.shellAsk)
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      push(`${base}-answer`, 'answer', H.shellAnswerAt(chain[i]?.winningSlot ?? 1))
    })
  } else if (state.template === 'arrowword') {
    sanitizeArrowEntries(state.arrowword).forEach((e: ArrowEntry, i: number) => {
      const base = `a${i + 1}`
      push(`${base}-question`, 'question', e?.clue ?? '')
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      push(`${base}-answer`, 'answer', answerLine({ lead: H.arrowAnswer, answer: e?.answer ?? '', lang }))
    })
  } else if (state.template === 'passaparola') {
    // v1.4.1 SADELEŞTİRİLMİŞ BİLGİ ÇARKI SESLENDİRMESİ:
    //  - harf duyurusu ("F harfiyle başlar:") KONUŞULMAZ — çark ekranda,
    //    harf vurgusu görsel olarak zaten var; yalnızca tanım okunur
    //  - cevap "Doğru cevap: FOSİL." kalıbıyla değil, YALNIZCA kelime olarak
    //    ve NORMAL YAZIMLA okunur ("Fosil.") — TTS harf harf hecelemesin
    //  - ekran metinleri/görseller (ruleLabel kartı, geri sayım, yeşil harf)
    //    AYNI kaldı; kısalan klip süreleriyle video kendiliğinden kısalır
    const rounds = sanitizeRounds(state.passaparola, state.settings?.language ?? 'tr')
    rounds.forEach((r: PassaparolaRound, i: number) => {
      const base = `p${i + 1}`
      push(`${base}-question`, 'question', r?.clue ?? '')
      if (i === 0) push(`${base}-cta`, 'cta', H.passCta)
      push(`${base}-answer`, 'answer', answerLine({ lead: '', answer: sentenceCase(r?.answer ?? '', lang), lang }))
    })
  } else if (state.template === 'proverb') {
    // v1.5.0 ATASÖZÜ TAMAMLA: yarım atasözü okunur ("___" yerine kısa duraklama);
    // süre bitince YALNIZCA eksik kelime NORMAL YAZIMLA söylenir.
    // "Soru:", "Doğru cevap:" kalıbı YOKTUR; sabit dolgu/ek cümle yoktur.
    asArray<ProverbItem>(state.proverb?.items).forEach((r, i) => {
      const base = `pv${i + 1}`
      push(`${base}-question`, 'question', proverbSpoken(r?.prompt ?? ''))
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      push(`${base}-answer`, 'answer', answerLine({ lead: '', answer: sentenceCase(r?.answer ?? '', lang), lang }))
    })
  } else if (state.template === 'myth') {
    // v1.5.0 MİT Mİ GERÇEK Mİ: yalnızca iddia okunur; cevap SADECE
    // "Gerçek" ya da "Mit"tir. AÇIKLAMA SESLENDİRİLMEZ (yalnızca ekranda).
    asArray<MythItem>(state.myth?.items).forEach((r, i) => {
      const base = `my${i + 1}`
      push(`${base}-question`, 'question', endClaim(r?.claim ?? ''))
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      const verdict = r?.verdict === 'myth' ? (en ? 'Myth' : 'Mit') : en ? 'Fact' : 'Gerçek'
      push(`${base}-answer`, 'answer', `${verdict}.`)
    })
  } else if (state.template === 'odd') {
    // v1.5.0 FARKLI OLANI BUL: dört kelime sırayla KISA okunur; cevap
    // YALNIZCA farklı olan kelimedir (grup adı seslendirilmez).
    asArray<OddItem>(state.odd?.items).forEach((r, i) => {
      const base = `od${i + 1}`
      const words = asArray<string>(r?.words as unknown).map((w) => String(w ?? '').trim()).filter(Boolean)
      push(`${base}-question`, 'question', words.map((w) => `${w}.`).join(' '))
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      const oddIndex = Math.max(0, Math.min(words.length - 1, Number(r?.oddIndex ?? 0)))
      push(`${base}-answer`, 'answer', answerLine({ lead: '', answer: sentenceCase(words[oddIndex] ?? '', lang), lang }))
    })
  } else if (state.template === 'math') {
    // v1.5.0 HIZLI İŞLEM: işlem OKUNUŞUYLA söylenir ("on yedi çarpı altı");
    // cevap YALNIZCA sonuç sayısıdır (doğru Türkçe/İngilizce sayı okunuşu).
    asArray<MathItem>(state.math?.items).forEach((r, i) => {
      const base = `mt${i + 1}`
      const spoken = String(r?.spoken ?? '').trim() || spokenForExpression(String(r?.expression ?? ''), lang)
      push(`${base}-question`, 'question', `${spoken}?`)
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      const answer = Number(r?.answer ?? 0)
      push(`${base}-answer`, 'answer', `${en ? numberToEnglish(answer) : numberToTurkish(answer)}.`)
    })
  } else if (state.template === 'anagram') {
    // v1.5.0 KARIŞIK HARFLER: YALNIZCA kategori okunur; cevap SADECE kelimedir.
    asArray<AnagramItem>(state.anagram?.items).forEach((r, i) => {
      const base = `an${i + 1}`
      push(`${base}-question`, 'question', endClaim(r?.category ?? ''))
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      push(`${base}-answer`, 'answer', answerLine({ lead: '', answer: sentenceCase(r?.word ?? '', lang), lang }))
    })
  } else if (state.template === 'match') {
    // v1.5.0 EŞLEŞTİR: başta kategori + sol sütun okunur; cevap anında her
    // çift KISA biçimde söylenir ("Fransa, Paris."). Sağ sütun okunmaz.
    asArray<MatchItem>(state.match?.items).forEach((r, i) => {
      const base = `ma${i + 1}`
      const pairs = asArray<{ left?: string; right?: string }>(r?.pairs as unknown)
      const lefts = pairs.map((pp) => String(pp?.left ?? '').trim()).filter(Boolean)
      push(`${base}-question`, 'question', `${String(r?.category ?? '').trim()}. ${lefts.map((w) => `${w}.`).join(' ')}`)
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      const said = pairs
        .map((pp) => pairPhrase(String(pp?.left ?? ''), String(pp?.right ?? '')))
        .filter(Boolean)
        .map((line) => `${line}.`)
        .join(' ')
      push(`${base}-answer`, 'answer', said)
    })
  } else if (state.template === 'flag') {
    // v1.5.4 ÜLKEYİ BİL: ipuçları VARSAYILAN OLARAK KONUŞULMAZ — ekranda
    // sırayla damgalanır (Ünlü Tanı akışı). "İpuçlarını da seslendir" açıkken
    // tüm ipuçları TEK klipte sırayla okunur (`fl{n}-question`); zaman
    // çizelgesi soru fazını bu klibin gerçek süresine oturtur.
    // Cevap anında SADECE ülke adı söylenir.
    const clueVoice = state.settings?.voice?.flagClueVoice === true
    const clueCount = clampCountryClues(state.settings?.render?.countryClues)
    const clueDifficulty = String((state.flag as { introDifficulty?: string } | undefined)?.introDifficulty ?? 'medium')
    asArray<FlagItem>(state.flag?.items).forEach((r, i) => {
      const base = `fl${i + 1}`
      if (clueVoice) {
        const clues = countryCluesFor(r, clueDifficulty, en ? 'en' : 'tr', clueCount)
        push(`${base}-question`, 'question', countryClueSpeechText(clues, en ? 'en' : 'tr'))
      }
      if (i === 0) push(`${base}-cta`, 'cta', H.clueCta)
      const country = en ? String(r?.countryEn ?? r?.country ?? '') : String(r?.country ?? '')
      push(`${base}-answer`, 'answer', answerLine({ lead: '', answer: sentenceCase(country, lang), lang }))
    })
  } else if (state.template === 'sequence') {
    // v1.6.0 SIRADAKİ SAYI: dizi OKUNUŞUYLA söylenir ("iki, dört, altı"),
    // ardından kısa soru; cevap anında YALNIZCA sayı (doğru okunuşla).
    asArray<SequenceItem>(state.sequence?.items).forEach((r, i) => {
      const base = `sq${i + 1}`
      const numbers = asArray<unknown>(r?.numbers as unknown).map((n) => Number(n)).filter((n) => Number.isFinite(n))
      const say = (n: number) => (en ? numberToEnglish(n) : numberToTurkish(n))
      const spoken = String(r?.spoken ?? '').trim() || numbers.map(say).join(en ? ', ' : ', ')
      push(`${base}-question`, 'question', `${spoken}. ${H.sequenceAsk}`)
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      push(`${base}-answer`, 'answer', `${say(Number(r?.answer ?? 0))}.`)
    })
  } else if (state.template === 'rank') {
    // v1.6.0 BÜYÜKTEN KÜÇÜĞE SIRALA: yönerge + YÖN okunur; cevap anında doğru
    // sıra KODDA hesaplanmış hâliyle sayılır (satır adları sırayla).
    asArray<RankItem>(state.rank?.items).forEach((r, i) => {
      const base = `rk${i + 1}`
      const desc = String(r?.direction ?? 'desc') !== 'asc'
      push(`${base}-question`, 'question', `${String(r?.prompt ?? '').trim()} ${H.rankDirectionVoice(desc)}`)
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      const entries = asArray<RankEntry>(r?.entries as unknown)
      // doğru sıra KODDA hesaplanır (dosyadaki rank değerine güvenilmez)
      const ranks =
        rankOrder(
          entries.map((e) => Number(e?.value ?? 0)),
          desc ? 'desc' : 'asc'
        ) ?? entries.map((_, i) => i + 1)
      const ordered = entries
        .map((e, i) => ({ e, rank: ranks[i] ?? i + 1 }))
        .sort((a, b) => a.rank - b.rank)
      const said = ordered
        .map(({ e, rank }) => {
          const display = String(e?.display ?? '').trim()
          return `${rank}. ${String(e?.label ?? '').trim()}${display ? `, ${display}` : ''}.`
        })
        .join(' ')
      push(`${base}-answer`, 'answer', said)
    })
  } else if (state.template === 'wordle') {
    // v1.6.0 KELİME TAHMİNİ: ekrandaki hazır tahminler sırayla okunur (kategori
    // OKUNMAZ); cevap anında YALNIZCA kelime normal yazımla söylenir.
    asArray<WordleItem>(state.wordle?.items).forEach((r, i) => {
      const base = `wd${i + 1}`
      const guesses = asArray<{ word?: unknown }>(r?.guesses as unknown)
        .map((g) => sentenceCase(String(g?.word ?? ''), lang))
        .filter(Boolean)
      if (guesses.length) push(`${base}-question`, 'question', `${guesses.map((w) => `${w}.`).join(' ')} ${H.wordleAsk}`)
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      push(`${base}-answer`, 'answer', `${sentenceCase(String(r?.answer ?? ''), lang)}.`)
    })
  } else if (state.template === 'sudoku') {
    // v1.6.0 MİNİ SUDOKU: ÖĞE BAŞINA KONUŞMA YOKTUR — ızgara görseldir, süre
    // animasyondan hesaplanır. Yalnızca ilk öğede kısa çağrı (beğen/takip) ve
    // ortak kapanış üretilir; böylece kavram şeridi + kapanış da çalar.
    const rows = asArray<SudokuItem>(state.sudoku?.items)
    if (rows.length > 0) push('sd1-cta', 'cta', H.cta)
  } else if (state.template === 'map') {
    // v1.6.0 HARİTA TANI: Ülkeyi Bil ile AYNI akış — ipuçları varsayılan
    // olarak konuşulmaz ("İpuçlarını da seslendir" açıkken tek klipte okunur),
    // cevap anında YALNIZCA ülke adı söylenir.
    const clueVoice = state.settings?.voice?.flagClueVoice === true
    const clueCount = clampCountryClues(state.settings?.render?.countryClues)
    const clueDifficulty = String((state.map as { introDifficulty?: string } | undefined)?.introDifficulty ?? 'medium')
    asArray<MapItem>(state.map?.items).forEach((r, i) => {
      const base = `mp${i + 1}`
      if (clueVoice) {
        const clues = countryCluesFor(r, clueDifficulty, en ? 'en' : 'tr', clueCount)
        push(`${base}-question`, 'question', countryClueSpeechText(clues, en ? 'en' : 'tr'))
      }
      if (i === 0) push(`${base}-cta`, 'cta', H.clueCta)
      const country = en ? String(r?.countryEn ?? r?.country ?? '') : String(r?.country ?? '')
      push(`${base}-answer`, 'answer', answerLine({ lead: '', answer: sentenceCase(country, lang), lang }))
    })
  } else if (state.template === 'falseone') {
    // v1.6.0 YANLIŞ HANGİSİ?: üç ifade sırayla okunur; cevap anında YALNIZCA
    // harf söylenir ("C."). Düzeltme cümlesi SESLENDİRİLMEZ (yalnızca ekran).
    const LETTERS3 = ['A', 'B', 'C']
    asArray<FalseOneItem>(state.falseone?.items).forEach((r, i) => {
      const base = `fo${i + 1}`
      const statements = asArray<unknown>(r?.statements as unknown).map((x) => String(x ?? '').trim()).filter(Boolean)
      if (statements.length) {
        push(`${base}-question`, 'question', `${statements.map((x) => `${x}.`).join(' ')} ${H.falseOneAsk}`)
      }
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      const falseIndex = Math.max(0, Math.min(statements.length - 1, Math.round(Number(r?.falseIndex ?? 0))))
      push(`${base}-answer`, 'answer', H.falseOneAnswer(LETTERS3[falseIndex] ?? 'A'))
    })
  } else {
    // v1.4.0 ÜNLÜ TANI SESLENDİRME AKIŞI:
    //  - ipucu KONUŞULMAZ (k*-question klibi yok; görsel akış aynı kalır,
    //    süre otomatik okuma penceresinden gelir)
    //  - video başında YALNIZCA kısa çağrı: takip et + beğen (k1-cta)
    //  - cevap açılınca TAM AD SOYAD okunur ("Albert Einstein.")
    asArray<ClueItem>(state.clue?.items).forEach((k, i) => {
      const base = `k${i + 1}`
      if (i === 0) push(`${base}-cta`, 'cta', H.clueCta)
      push(`${base}-answer`, 'answer', answerLine({ lead: '', answer: k?.name ?? '', lang }))
    })
  }

  // v1.0.3: KAPANIŞ (OUTRO) sunucu anonsu — tüm şablonlarda tek ortak satır.
  // Kapanış ekranı ("NE KADAR BİLDİN?") artık sessiz değil; süre bu klibin
  // gerçek uzunluğuna (+0.4 sn) senkronlanır (shared/timeline outroFramesFor).
  // v1.4.0: Ünlü Tanı kapanışı kendi cümlesini kullanır ("Sen kaç tanesini bildin?")
  if (items.length > 0)
    push(
      'outro',
      'outro',
      state.template === 'clue' || state.template === 'flag' || state.template === 'map' ? H.clueOutro : H.outro
    )

  // v1.4.1: PARÇA SONU GEÇİŞ KONUŞMALARI — video 2+ parçaya bölünüyorsa
  // ara parçaların kapanışı kendi klibinden konuşulur ('outro-part2',
  // 'outro-part3', …). splitContent bu klipleri parçanın 'outro' anahtarına
  // eşler; süre zaman çizelgesine gerçek klip uzunluğuyla girer (önizleme=MP4).
  // Sadece SFX modunda bu satırlar da üretilmez (yukarıdaki erken return),
  // fakat ekrandaki geçiş metni video bileşenlerinde görünmeye devam eder.
  const partsN = Math.max(1, Math.min(MAX_PARTS, Math.round(state.partCount ?? 1) || 1))
  if (items.length > 0 && partsN > 1) {
    for (let p = 1; p < partsN; p++) {
      push(`outro-part${p + 1}`, 'outro', partBridgeSpeechText(p, partsN, lang))
    }
  }

  // v1.5.5: KAVRAM ŞERİDİ anonsu — giriş kartının (TopicCard) altındaki kısa
  // kanal konsepti. Şerit açıkken ve "kavram şeridini seslendir" seçiliyken TEK
  // bir `concept` klibi üretilir; klip varsa giriş süresi bu klibin GERÇEK
  // uzunluğuna uzar (shared/timeline `introFramesFor`) → önizleme = MP4.
  // Şerit kapanınca klip hiç üretilmez ve giriş süresi v1.5.4'teki gibi kalır.
  // Sadece SFX modunda yukarıdaki erken return bu satırı da engeller.
  // Boş içerik SESLENDİRİLMEZ (v1.0.3 kuralı korunur): öğe yoksa kavram klibi
  // de üretilmez — giriş kartı şeridi görsel olarak kalmaya devam eder.
  const hasContentItems = items.length > 0
  const renderSettings = state.settings?.render
  if (hasContentItems && conceptLineEnabled(renderSettings) && state.settings?.voice?.conceptVoice !== false) {
    const conceptText = conceptSpeechText({ lang, render: renderSettings })
    if (conceptText) items.unshift({ key: CONCEPT_AUDIO_KEY, kind: 'concept', text: conceptText })
  }

  // Kullanıcının düzenlediği sunucu scripti otomatik metnin yerine geçer
  const scripts = state.scriptByTemplate?.[state.template]
  if (scripts) {
    for (const it of items) {
      const edited = (scripts[it.key] ?? '').replace(/\s+/g, ' ').trim()
      if (edited) it.text = edited
    }
  }
  return items
}

/** Aktif şablonun ses haritası (content.audio). */
export function audioMapFor(state: SlotsOnly): Record<string, SyncedAudio> {
  const slot = slotFor(state.template)
  return ((state[slot] as { audio?: Record<string, SyncedAudio> } | undefined)?.audio ?? {}) as Record<
    string,
    SyncedAudio
  >
}

/** Bu klip hazır mı? (dosya var ve boş değil) */
export function isClipReady(state: SlotsOnly, key: string): boolean {
  const rec = audioMapFor(state)[key]
  return Boolean(rec && typeof rec.file === 'string' && rec.file.trim().length > 0)
}

/**
 * ÜRETİLEMEMİŞ klip anahtarları (v1.0.3).
 * Boş/başarısız TTS sonucu sessizce yutulmaz: bu liste hem arayüzdeki
 * "⚠ Üretilemedi" rozetini hem de "Eksikleri Tamamla" eylemini besler.
 */
export function missingVoiceKeysFor(
  state: Pick<StudioState, 'template' | 'settings'> & ContentSlots & {
    scriptByTemplate?: Partial<Record<TemplateId, Record<string, string>>>
  }
): string[] {
  const map = audioMapFor(state)
  return voiceItemsFor(state)
    .filter((it) => !(map[it.key]?.file ?? '').trim())
    .map((it) => it.key)
}

/** Eksik kliplerin kullanıcıya okunabilir adları ("2. Soru", "Kapanış (Outro)"). */
export function missingClipLabels(
  state: Pick<StudioState, 'template' | 'settings'> & ContentSlots & {
    scriptByTemplate?: Partial<Record<TemplateId, Record<string, string>>>
  },
  keys: string[]
): string[] {
  const en = (state.settings?.language ?? 'tr') === 'en'
  const byKey = new Map(voiceItemsFor(state).map((it) => [it.key, it.kind]))
  return keys.map((k) => scriptLineLabel(k, byKey.get(k) ?? 'answer', en))
}

/**
 * v1.1.0: sürükleme sırasında her hareket için IPC yazmamak adına konum
 * haritası 350 ms gecikmeyle (debounce) kalıcılaştırılır; uygulama kapanışında
 * bekleyen yazma flush edilir (beforeunload aşağıda).
 */
let layoutPersistTimer: ReturnType<typeof setTimeout> | null = null
let layoutPersistPending: Record<string, ElementOffsets> | null = null
function scheduleLayoutPersist(offsets: Record<string, ElementOffsets>): void {
  layoutPersistPending = offsets
  if (layoutPersistTimer) clearTimeout(layoutPersistTimer)
  layoutPersistTimer = setTimeout(() => {
    layoutPersistTimer = null
    const pending = layoutPersistPending
    layoutPersistPending = null
    if (pending) window.studio.settings.patch({ layoutOffsets: pending }).catch(() => undefined)
  }, 350)
}
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (layoutPersistTimer) clearTimeout(layoutPersistTimer)
    if (layoutPersistPending) window.studio.settings.patch({ layoutOffsets: layoutPersistPending }).catch(() => undefined)
  })
}

const PINS_KEY = 'prs-pins-v1'
const USED_KEY = 'prs-used-v1'
/** v1.5.3: ses kilitleri — yeniden açılışta da geçerli */
const VOICELOCKS_KEY = 'prs-voicelocks-v1'

function loadVoiceLocks(): Partial<Record<TemplateId, VoiceLock>> {
  try {
    const raw = localStorage.getItem(VOICELOCKS_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : null
    if (parsed && typeof parsed === 'object') {
      const out: Partial<Record<TemplateId, VoiceLock>> = {}
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        const rec = v as Partial<VoiceLock> | null
        if (
          rec &&
          (rec.engine === 'gemini' || rec.engine === 'edge') &&
          typeof rec.voice === 'string' &&
          typeof rec.model === 'string'
        ) {
          out[k as TemplateId] = {
            engine: rec.engine,
            model: rec.model,
            voice: rec.voice,
            language: rec.language === 'en' ? 'en' : 'tr',
            lockedAt: Number(rec.lockedAt) || Date.now()
          }
        }
      }
      return out
    }
  } catch {
    /* bozuk kayıt yok sayılır — kilitler yeniden kurulur */
  }
  return {}
}

function persistVoiceLocks(locks: Partial<Record<TemplateId, VoiceLock>>): void {
  try {
    localStorage.setItem(VOICELOCKS_KEY, JSON.stringify(locks))
  } catch {
    /* kota dolu olabilir — üretim akışı durmaz */
  }
}

/**
 * v1.5.3: kilitle uyuşmayan klipler — content.audio kayıtlarındaki
 * model/ses/motor bilgisi kilittekinden farklıysa klip "karışık sesli"dir.
 * (Eski sürümlerden gelen kayıtsız klipler uyuşmazlık SAYILMAZ.)
 */
export function mixedVoiceKeysFor(
  audio: Record<string, SyncedAudio> | undefined,
  lock: VoiceLock | null | undefined
): string[] {
  if (!lock || !audio) return []
  const out: string[] = []
  for (const [key, rec] of Object.entries(audio)) {
    if (!rec?.file) continue
    const modelDiff = Boolean(rec.model && lock.model && rec.model !== lock.model)
    const voiceDiff = Boolean(rec.voice && rec.voice !== lock.voice)
    const engineDiff = Boolean(rec.engine && rec.engine !== lock.engine)
    if (modelDiff || voiceDiff || engineDiff) out.push(key)
  }
  return out
}

function loadPins(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(PINS_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : null
    if (parsed && typeof parsed === 'object') {
      const out: Record<string, string[]> = {}
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (Array.isArray(v)) out[k] = v.filter((x): x is string => typeof x === 'string')
      }
      return out
    }
  } catch {
    /* bozuk kayıt yok sayılır */
  }
  return {}
}

function loadUsedHistory(): UsedEntry[] {
  try {
    const raw = localStorage.getItem(USED_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : null
    if (Array.isArray(parsed)) {
      return (parsed as Array<Record<string, unknown>>)
        .filter((e) => e && typeof e.key === 'string')
        .slice(0, 400)
        .map((e) => ({
          // v1.3.0: anahtarlar KAYNAKTAN (text/answer) yeniden katlanır —
          // eski sürümlerin diyakritik-koruyan anahtarları bile doğru eşleşir
          key: String(e.key),
          text: String(e.text ?? e.key),
          answer: typeof e.answer === 'string' ? e.answer : undefined,
          template: String(e.template ?? 'quiz'),
          topic: typeof e.topic === 'string' ? e.topic : undefined,
          usedAt: Number(e.usedAt) || Date.now(),
          count: Number(e.count) || 1
        }))
        .map((e) => {
          const keys = usedKeysFor(e.text, e.answer)
          return { ...e, key: keys.qKey || keys.aKey || e.key, qKey: keys.qKey, aKey: keys.aKey }
        })
    }
  } catch {
    /* bozuk kayıt yok sayılır */
  }
  return []
}

export const useStudio = create<StudioState>((set, get) => ({
  loaded: false,
  settings: clone(DEFAULT_SETTINGS),
  template: 'quiz',
  pins: loadPins(),
  usedHistory: loadUsedHistory(),
  voiceLocks: loadVoiceLocks(),
  recentTexts: {},
  wheelMetaTouched: false,
  themeMode: readThemeMode(),
  quiz: { ...clone(SAMPLE_QUIZ), audio: {} },
  crossword: { ...clone(SAMPLE_CROSSWORD), audio: {} },
  duel: { ...clone(SAMPLE_DUEL), audio: {} },
  order: { ...clone(SAMPLE_ORDER), audio: {} },
  shell: { ...clone(SAMPLE_SHELL), audio: {} },
  clue: { ...clone(SAMPLE_CLUE), audio: {} },
  arrowword: { ...clone(SAMPLE_ARROWWORD), audio: {} },
  passaparola: { ...clone(SAMPLE_PASSAPAROLA), audio: {} },
  // v1.5.0: yeni şablonlar örnek içerikle açılır (kullanıcı hiç ayar yapmadan önizleyebilir)
  proverb: { ...clone(SAMPLE_PROVERB), audio: {} },
  myth: { ...clone(SAMPLE_MYTH), audio: {} },
  odd: { ...clone(SAMPLE_ODD), audio: {} },
  math: { ...clone(SAMPLE_MATH), audio: {} },
  anagram: { ...clone(SAMPLE_ANAGRAM), audio: {} },
  match: { ...clone(SAMPLE_MATCH), audio: {} },
  flag: { ...clone(SAMPLE_FLAG), audio: {} },
  // v1.6.0: yeni şablonlar da örnek içerikle açılır (kullanıcı ayar yapmadan önizleyebilir)
  sequence: { ...clone(SAMPLE_SEQUENCE), audio: {} },
  rank: { ...clone(SAMPLE_RANK), audio: {} },
  wordle: { ...clone(SAMPLE_WORDLE), audio: {} },
  sudoku: { ...clone(SAMPLE_SUDOKU), audio: {} },
  map: { ...clone(SAMPLE_MAP), audio: {} },
  falseone: { ...clone(SAMPLE_FALSE_ONE), audio: {} },
  synthByTemplate: emptySynthMap(),
  revisionByTemplate: emptyRevisionMap(),
  audioEpoch: 0,
  synthBusyKey: null,
  scriptByTemplate: {},
  safeZone: true,
  layoutEdit: false,
  partCount: 1,
  previewPart: 1,
  cover: { busy: false, message: '', error: null, outputPath: null },
  difficulty: 'medium',
  lastGen: null,
  generating: false,
  generateError: null,
  genNotice: null,
  render: { active: false, percent: 0, phase: null, message: '', outputPath: null, error: null },
  outputDir: null,
  toast: null,

  init: async () => {
    try {
      const s = await window.studio.settings.get()
      const safe = sanitizeSettings(s, DEFAULT_SETTINGS)
      set({ settings: safe, loaded: true, outputDir: safe.lastExportDir ?? null })
    } catch {
      set({ loaded: true })
    }
    document.documentElement.dataset.theme = get().themeMode
    window.studio.render.onProgress((ev) => get().applyProgress(ev))
    window.studio.content.onNotice((msg) => set({ genNotice: msg }))
  },

  /**
   * Şablon geçişi: içerik/ses haritası/TTS durumu zaten şablon anahtarı altında
   * izole; burada ayrıca `audioEpoch` artırılır ki önizlemede çalan TÜM sesler
   * (Player, <audio>, Web Audio) anında dursun ve Player temiz mount olsun.
   */
  setTemplate: (template) => {
    const prev = get().template
    if (prev === template) return
    set((s) => ({
      template,
      audioEpoch: s.audioEpoch + 1,
      generateError: null,
      genNotice: null
    }))
    // v1.3.1: Bilgi Çarkı'na geçişte ikinci sayaç (elle değiştirilmediyse) 1'e
    // çekilir — üretim adediyle çakışıp tur sayısını düşüremez
    if (template === 'passaparola' && !get().wheelMetaTouched) {
      const pp = get().passaparola
      if (pp.wheelSize !== 1) set({ passaparola: { ...pp, wheelSize: 1 } })
    }
  },

  syncWheelMeta: (countValue) => {
    const s = get()
    // v1.3.1: yalnızca Bilgi Çarkı'nda ve kullanıcı elle dokunmadıysa;
    // 28 (tam alfabe) seçildiğinde ikinci sayaç 1'e oturur
    if (s.template !== 'passaparola' || s.wheelMetaTouched) return
    if (countValue !== MAX_WHEEL_SIZE && s.passaparola.wheelSize === 1) return
    if (s.passaparola.wheelSize !== 1) set({ passaparola: { ...s.passaparola, wheelSize: 1 } })
  },

  setThemeMode: (themeMode) => {
    try {
      localStorage.setItem(THEME_KEY, themeMode)
    } catch {
      /* yoksay */
    }
    document.documentElement.dataset.theme = themeMode
    set({ themeMode })
  },

  patchSettings: (patch) => {
    const cur = get().settings
    const voicePatch = { ...(patch.voice ?? {}) }
    // Dil modu değişince ücretsiz Edge sesi de o dilin Neural sesine geçer
    if (patch.language && patch.language !== cur.language) {
      const current = voicePatch.edgeVoice ?? cur.voice.edgeVoice ?? ''
      const matches = patch.language === 'en' ? /^en-/i.test(current) : /^tr-/i.test(current)
      if (!matches) voicePatch.edgeVoice = defaultEdgeVoice(patch.language)
    }
    const next: AppSettings = {
      ...cur,
      ...patch,
      theme: { ...cur.theme, ...(patch.theme ?? {}) },
      voice: { ...cur.voice, ...voicePatch },
      render: { ...cur.render, ...(patch.render ?? {}) }
    }
    set({ settings: next })
    window.studio.settings
      .patch({ ...patch, ...(Object.keys(voicePatch).length ? { voice: voicePatch } : {}) })
      .catch(() => undefined)
  },

  setQuiz: (quiz) => set(bumpPatch('quiz', { quiz })),
  setCrossword: (crossword) => set(bumpPatch('crossword', { crossword })),
  setDuel: (duel) => set(bumpPatch('duel', { duel })),
  setOrder: (order) => set(bumpPatch('order', { order })),
  setShell: (shell) => set(bumpPatch('shell', { shell })),
  setClue: (clue) => set(bumpPatch('clue', { clue })),
  setArrowword: (arrowword) => set(bumpPatch('arrowword', { arrowword })),
  setPassaparola: (passaparola) => set(bumpPatch('passaparola', { passaparola })),
  crashReset: () =>
    set({
      template: 'quiz',
      quiz: { ...clone(SAMPLE_QUIZ), audio: {} },
      crossword: { ...clone(SAMPLE_CROSSWORD), audio: {} },
      duel: { ...clone(SAMPLE_DUEL), audio: {} },
      order: { ...clone(SAMPLE_ORDER), audio: {} },
      shell: { ...clone(SAMPLE_SHELL), audio: {} },
      clue: { ...clone(SAMPLE_CLUE), audio: {} },
      arrowword: { ...clone(SAMPLE_ARROWWORD), audio: {} },
      passaparola: { ...clone(SAMPLE_PASSAPAROLA), audio: {} },
      proverb: { ...clone(SAMPLE_PROVERB), audio: {} },
      myth: { ...clone(SAMPLE_MYTH), audio: {} },
      odd: { ...clone(SAMPLE_ODD), audio: {} },
      math: { ...clone(SAMPLE_MATH), audio: {} },
      anagram: { ...clone(SAMPLE_ANAGRAM), audio: {} },
      match: { ...clone(SAMPLE_MATCH), audio: {} },
      flag: { ...clone(SAMPLE_FLAG), audio: {} },
      sequence: { ...clone(SAMPLE_SEQUENCE), audio: {} },
      rank: { ...clone(SAMPLE_RANK), audio: {} },
      wordle: { ...clone(SAMPLE_WORDLE), audio: {} },
      sudoku: { ...clone(SAMPLE_SUDOKU), audio: {} },
      map: { ...clone(SAMPLE_MAP), audio: {} },
      falseone: { ...clone(SAMPLE_FALSE_ONE), audio: {} },
      synthByTemplate: emptySynthMap(),
      revisionByTemplate: emptyRevisionMap(),
      scriptByTemplate: {},
      partCount: 1,
      previewPart: 1,
      wheelMetaTouched: false,
      difficulty: 'medium',
      lastGen: null,
      generating: false,
      generateError: null,
      genNotice: null,
      toast: null,
      cover: { busy: false, message: '', error: null, outputPath: null },
      render: { active: false, percent: 0, phase: null, message: '', outputPath: null, error: null }
      // settings, pins, usedHistory, recentTexts, themeMode BİLİNÇLİ olarak korunur
    }),

  /**
   * v1.5.0: aktif şablonun içerik yuvasına genel yama (başlık + intro kartı).
   * Her yuva KENDİ setter'ı üzerinden yazılır; başka şablonun verisi değişmez.
   */
  patchContent: (patch) => {
    const s = get() as SlotsOnly
    const cur = contentFor(s) as unknown as Record<string, unknown>
    const next = { ...cur }
    if (patch.title !== undefined) next.title = patch.title
    if (patch.introTopic !== undefined) next.introTopic = patch.introTopic
    if (patch.introDifficulty !== undefined) next.introDifficulty = patch.introDifficulty
    switch (s.template) {
      case 'quiz':
        get().setQuiz(next as unknown as QuizProjectContent)
        break
      case 'crossword':
        get().setCrossword(next as unknown as CrosswordProjectContent)
        break
      case 'duel':
        get().setDuel(next as unknown as DuelProjectContent)
        break
      case 'order':
        get().setOrder(next as unknown as OrderProjectContent)
        break
      case 'clue':
        get().setClue(next as unknown as ClueProjectContent)
        break
      case 'arrowword':
        get().setArrowword(next as unknown as ArrowwordProjectContent)
        break
      case 'passaparola':
        get().setPassaparola(next as unknown as PassaparolaProjectContent)
        break
      case 'proverb':
        get().setProverb(next as unknown as ProverbProjectContent)
        break
      case 'myth':
        get().setMyth(next as unknown as MythProjectContent)
        break
      case 'odd':
        get().setOdd(next as unknown as OddProjectContent)
        break
      case 'math':
        get().setMath(next as unknown as MathProjectContent)
        break
      case 'anagram':
        get().setAnagram(next as unknown as AnagramProjectContent)
        break
      case 'match':
        get().setMatch(next as unknown as MatchProjectContent)
        break
      case 'flag':
        get().setFlag(next as unknown as FlagProjectContent)
        break
      /* v1.6.0 — altı yeni şablon */
      case 'sequence':
        get().setSequence(next as unknown as SequenceProjectContent)
        break
      case 'rank':
        get().setRank(next as unknown as RankProjectContent)
        break
      case 'wordle':
        get().setWordle(next as unknown as WordleProjectContent)
        break
      case 'sudoku':
        get().setSudoku(next as unknown as SudokuProjectContent)
        break
      case 'map':
        get().setMap(next as unknown as MapProjectContent)
        break
      case 'falseone':
        get().setFalseOne(next as unknown as FalseOneProjectContent)
        break
    }
  },
  /* v1.5.0 — yeni şablon setter'ları (yalnızca kendi yuvasına yazar) */
  setProverb: (proverb) => set(bumpPatch('proverb', { proverb })),
  setMyth: (myth) => set(bumpPatch('myth', { myth })),
  setOdd: (odd) => set(bumpPatch('odd', { odd })),
  setMath: (math) => set(bumpPatch('math', { math })),
  setAnagram: (anagram) => set(bumpPatch('anagram', { anagram })),
  setMatch: (match) => set(bumpPatch('match', { match })),
  setFlag: (flag) => set(bumpPatch('flag', { flag })),
  /* v1.6.0 — yeni şablon setter'ları (yalnızca kendi yuvasına yazar) */
  setSequence: (sequence) => set(bumpPatch('sequence', { sequence })),
  setRank: (rank) => set(bumpPatch('rank', { rank })),
  setWordle: (wordle) => set(bumpPatch('wordle', { wordle })),
  setSudoku: (sudoku) => set(bumpPatch('sudoku', { sudoku })),
  setMap: (map) => set(bumpPatch('map', { map })),
  setFalseOne: (falseone) => set(bumpPatch('falseone', { falseone })),
  /**
   * Sunucu scripti satırını düzenler (yalnızca aktif şablon). Boş metin
   * satırı otomatik üretime geri döndürür.
   */
  setScriptLine: (key, text) =>
    set((s) => {
      const cur = { ...(s.scriptByTemplate[s.template] ?? {}) }
      if (text.trim()) cur[key] = text
      else delete cur[key]
      return { scriptByTemplate: { ...s.scriptByTemplate, [s.template]: cur } }
    }),
  resetScript: () =>
    set((s) => {
      const next = { ...s.scriptByTemplate }
      delete next[s.template]
      return { scriptByTemplate: next }
    }),
  setSafeZone: (safeZone) => set({ safeZone }),

  /* ------------------------- v1.1.0 aksiyonları ------------------------- */

  setLayoutEdit: (layoutEdit) => set({ layoutEdit }),
  setElementOffset: (id, x, y) => {
    const state = get()
    const tpl = state.template
    const cur = state.settings.layoutOffsets ?? {}
    const next: Record<string, ElementOffsets> = { ...cur, [tpl]: { ...(cur[tpl] ?? {}), [id]: { x, y } } }
    set({ settings: { ...state.settings, layoutOffsets: next } })
    scheduleLayoutPersist(next)
  },
  resetLayoutOffsets: () => {
    const state = get()
    const cur = { ...(state.settings.layoutOffsets ?? {}) }
    delete cur[state.template]
    set({ settings: { ...state.settings, layoutOffsets: cur } })
    scheduleLayoutPersist(cur)
    set({ toast: 'Nesne konumları varsayılan yerleşime sıfırlandı.' })
  },
  setDifficulty: (difficulty) => set({ difficulty }),
  generateShellLocal: (rounds, difficulty) => {
    const seedBase = Date.now() % 99991
    const content = makeShellContent(rounds, difficulty, seedBase, get().shell.title)
    // v1.0.5: giriş kartı — Bardakta Top yereldir, konu varsayılanı Görsel Takip
    const en = get().settings.language === 'en'
    set(
      bumpPatch('shell', {
        shell: {
          ...content,
          introTopic: content.introTopic || (en ? 'Visual Tracking' : 'Görsel Takip'),
          introDifficulty: difficulty,
          audio: {}
        },
        toast: 'Yeni koreografi üretildi (yerel, API çağrısı yok).'
      })
    )
  },
  /**
   * v1.5.0 — YEREL ÜRETİM (API/internet YOK, ₺0):
   *   • Hızlı İşlem  : işlemler kodda üretilir, sonuçlar kodda DOĞRULANIR
   *   • Ülkeyi Bil   : paket içi telifsiz bayrak + olgu kataloğundan seçilir
   *   • Atasözü      : AI zinciri tükenirse çevrimdışı 100+ atasözü listesi
   * Pin'ler yerinde korunur; seçilen sayı kadar öğe üretilir (eksik bırakılmaz).
   */
  generateLocal: (count, difficulty) => {
    const { template } = get()
    const lang = get().settings.language ?? 'tr'
    const en = lang === 'en'
    const current = contentFor(get() as SlotsOnly)
    const currentView = extractItems(template, current)
    const pinnedIds = prunePins(get().pins[template] ?? [], currentView.map((v) => v.id))
    const pinnedSet = new Set(pinnedIds)
    const pinnedRaw = (rawItems(template, current) as Array<Record<string, unknown> & { id: string }>).filter((row) =>
      pinnedSet.has(String(row.id ?? ''))
    )
    const pinnedView = currentView.filter((v) => pinnedSet.has(v.id))
    const want = Math.max(0, count - pinnedRaw.length)
    // tekrar önleme: Kullanıldı geçmişi + mevcut öğeler + oturum listesi
    const usedEntries = get().usedHistory
    const usedKeys = usedEntries.map((e) => e.key)
    // v1.6.0: Ülkeyi Bil ve Harita Tanı ülke KODUYLA tekrar önler
    const avoidCodes =
      template === 'flag' || template === 'map'
        ? [
            ...usedEntries.map((e) => e.key),
            ...usedEntries.map((e) => e.qKey),
            ...currentView.map((v) => v.text),
            ...(get().recentTexts[template] ?? [])
          ]
            .map((v) => resolveCountry(String(v))?.code ?? '')
            .filter(Boolean)
        : []
    /**
     * v1.6.0: imzayla tekrar önleyen şablonlar. Her üretici kendi imzasını
     * bekler (dizi → "2,4,6,8", sudoku → "12030…", kelime → büyük harfli
     * cevap, sıralama/yanlış-hangisi → sıralı parça imzası).
     */
    const avoidSignatures: string[] = (() => {
      const raw = rawItems(template, current)
      const rows = raw.map((row) => row as Record<string, unknown>)
      const fromView = [
        ...currentView.map((v) => `${v.text} ${v.answer ?? ''}`),
        ...(get().recentTexts[template] ?? [])
      ]
      switch (template) {
        case 'sequence':
          return [...rows.map((r) => asArray<unknown>(r.numbers).map((n) => String(n)).join(',')), ...fromView]
        case 'sudoku':
          return [...rows.map((r) => asArray<unknown>(r.puzzle).map((n) => String(n)).join('')), ...fromView]
        case 'wordle':
          return [
            ...rows.map((r) => wordleUpper(String(r.answer ?? ''))),
            ...fromView.map((v) => wordleUpper(v))
          ]
        case 'rank':
          return [...rows.map((r) => rankItemSignature(r)), ...usedKeys]
        case 'falseone':
          return [...rows.map((r) => falseOneItemSignature(r)), ...usedKeys]
        default:
          return usedKeys
      }
    })()
    const seed = Date.now() % 99991

    let freshRows: Array<Record<string, unknown> & { id: string }> = []
    let notice = ''
    if (template === 'math') {
      // zorluk → işlem türü/aralığı (kolay/orta/zor/ultra)
      const label = difficultyLabelTr(difficulty)
      const items: MathItem[] = generateMathItems(want, label, lang)
      freshRows = items as unknown as Array<Record<string, unknown> & { id: string }>
      notice = `Yerel üretim: ${items.length} işlem (API çağrısı yok).`
    } else if (template === 'flag') {
      const items: FlagItem[] = generateFlagItems(want, difficultyLabelTr(difficulty), avoidCodes, seed)
      freshRows = items as unknown as Array<Record<string, unknown> & { id: string }>
      notice =
        items.length < want
          ? `Katalog tükendi: ${items.length} benzersiz ülke üretildi (tekrar eden ülke eklenmedi).`
          : `Yerel üretim: ${items.length} ülke (paket içi bayrak + olgu tablosu, API çağrısı yok).`
    } else if (template === 'sequence') {
      // v1.6.0: sayı dizisi KODDA üretilir ve TÜM kural aileleriyle doğrulanır
      const items: SequenceItem[] = generateSequenceItems(want, difficulty, avoidSignatures, seed)
      freshRows = items as unknown as Array<Record<string, unknown> & { id: string }>
      notice =
        items.length < want
          ? `Yerel üretim: ${items.length} dizi üretildi (tek doğru devamı olmayan dizi eklenmedi).`
          : `Yerel üretim: ${items.length} sayı dizisi (kodda doğrulandı, API çağrısı yok).`
    } else if (template === 'rank') {
      // v1.6.0: sıra KODDA hesaplanır; yakın beraberlik içeren kayıt reddedilir
      const items: RankItem[] = generateRankItems(want, difficulty, avoidSignatures, seed)
      freshRows = items as unknown as Array<Record<string, unknown> & { id: string }>
      notice =
        items.length < want
          ? `Havuz tükendi: ${items.length} sıralama üretildi (belirsiz sıralama eklenmedi).`
          : `Yerel üretim: ${items.length} sıralama (sıra kodda hesaplandı, API çağrısı yok).`
    } else if (template === 'wordle') {
      // v1.6.0: tahminler cevap kelimeyi TEK ANLAMLI belirler; değilse reddedilir
      const items: WordleItem[] = generateWordleItems(want, difficulty, avoidSignatures, seed)
      freshRows = items as unknown as Array<Record<string, unknown> & { id: string }>
      notice =
        items.length < want
          ? `Sözlük tükendi: ${items.length} bulmaca üretildi (belirsiz tahmin zinciri eklenmedi).`
          : `Yerel üretim: ${items.length} kelime bulmacası (tahminler kodda çözüldü, API çağrısı yok).`
    } else if (template === 'sudoku') {
      // v1.6.0: her bulmacanın TEK çözümü olduğu kodda kanıtlanır
      const items: SudokuItem[] = generateSudokuItems(want, difficulty, avoidSignatures, seed)
      freshRows = items as unknown as Array<Record<string, unknown> & { id: string }>
      notice =
        items.length < want
          ? `Yerel üretim: ${items.length} bulmaca üretildi (çok çözümlü bulmaca eklenmedi).`
          : `Yerel üretim: ${items.length} mini sudoku (tek çözüm kodda kanıtlandı, API çağrısı yok).`
    } else if (template === 'map') {
      // v1.6.0: siluet pakete gömülüdür (world-atlas/Natural Earth, kamu malı)
      const items: MapItem[] = generateMapItems(want, difficulty, avoidCodes, seed)
      freshRows = items as unknown as Array<Record<string, unknown> & { id: string }>
      notice =
        items.length < want
          ? `Katalog tükendi: ${items.length} benzersiz ülke üretildi (tekrar eden ülke eklenmedi).`
          : `Yerel üretim: ${items.length} ülke silueti (paket içi harita verisi, API çağrısı yok).`
    } else if (template === 'falseone') {
      // v1.6.0: ifadeler elle denetlenmiş havuzdan gelir; yasaklı konu reddedilir
      const items: FalseOneItem[] = generateFalseOneItems(want, difficulty, avoidSignatures, seed)
      freshRows = items as unknown as Array<Record<string, unknown> & { id: string }>
      notice =
        items.length < want
          ? `Havuz tükendi: ${items.length} soru üretildi (tekrar eden kayıt eklenmedi).`
          : `Yerel üretim: ${items.length} yanlış-hangisi sorusu (denetlenmiş havuz, API çağrısı yok).`
    } else if (template === 'proverb') {
      const usedProverbs = new Set(
        [...usedKeys, ...currentView.map((v) => v.text), ...(get().recentTexts[template] ?? [])].map((v) =>
          normalizeKey(v)
        )
      )
      const items: ProverbItem[] = fallbackProverbItems(want, seed, usedProverbs)
      freshRows = items as unknown as Array<Record<string, unknown> & { id: string }>
      notice = `Çevrimdışı atasözü listesi kullanıldı: ${items.length} atasözü (API çağrısı yok).`
    } else {
      set({ toast: 'Bu şablon yerel üretim desteklemiyor — yapay zekâ ile üretin.' })
      return
    }

    // pinli öğeler konum/nesne olarak korunur; kalan yuvalar yerel üretimle dolar
    const composed = composeRegenerated(
      rawItems(template, current) as Array<Record<string, unknown> & { id: string }>,
      pinnedIds,
      freshRows,
      { targetCount: count }
    )
    const merged = withItems(template, current, composed.items)
    const c = normalizeContent(template, merged) as AnyProjectContent
    const topicRaw = (current as { introTopic?: string }).introTopic || ''
    set(
      bumpPatch(template, {
        [slotFor(template)]: {
          ...(c as object),
          // dosya adı/kullanıcı metni başlığa SIZMAZ: varsayılan başlık korunur
          title: (c as { title?: string }).title || TEMPLATE_META[template][en ? 'titleEn' : 'titleTr'],
          introTopic: topicRaw,
          introDifficulty: difficulty,
          audio: {}
        }
      } as Partial<ContentSlots>)
    )
    const texts = extractItems(template, c).map((v) => v.text)
    set({ recentTexts: { ...get().recentTexts, [template]: [...texts, ...(get().recentTexts[template] ?? [])].slice(0, 24) } })
    set({ toast: notice, lastGen: { topic: topicRaw, count }, generateError: null })
    void en
    void pinnedView
    void currentView
    if (get().settings.voice.enabled) void get().synthesize()
  },
  regenerate: async () => {
    const last = get().lastGen
    if (last) await get().generate(last.topic, last.count)
  },
  setOutputDir: (outputDir) => set({ outputDir }),
  notify: (toast) => set({ toast }),

  generate: async (topic, count) => {
    const { template, difficulty } = get()
    // v1.5.0: Hızlı İşlem + Ülkeyi Bil TAMAMEN YERELDİR (0 API çağrısı, ₺0).
    // v1.6.0: altı yeni şablon da yereldir → AI zincirine HİÇ girmez.
    // Atasözü de AI zinciri tükenirse çevrimdışı listeye düşer (aşağıda).
    if (isLocalTemplate(template) && template !== 'proverb') {
      get().generateLocal(count, difficulty)
      return
    }
    const current = contentFor(get() as SlotsOnly)
    const currentView = extractItems(template, current)
    const currentRaw = rawItems(template, current)
    // v1.2.0: pinler YERİNDE kalır — yalnızca pinlenmemiş yuvalar üretilir
    const pinnedIds = prunePins(get().pins[template] ?? [], currentView.map((v) => v.id))
    const pinnedSet = new Set(pinnedIds)
    const pinnedView = currentView.filter((v) => pinnedSet.has(v.id))
    const slots = Math.max(0, count - pinnedView.length)
    if (currentView.length > 0 && slots === 0) {
      set({ toast: 'Tüm öğeler sabitlenmiş — yeniden üretmek için en az bir pini bırakın.' })
      return
    }
    const usedEntries = get().usedHistory
    const usedKeys = usedEntries.map((e) => e.key)
    const itemKey = (v: { text: string; answer?: string }) => normalizeKey(`${v.text} ${v.answer ?? ''}`).trim()
    const qKeyOf = (v: { text: string; answer?: string }) => usedKeysFor(v.text, v.answer).qKey
    const aKeyOf = (v: { text: string; answer?: string }) => usedKeysFor(v.text, v.answer).aKey
    // v1.2.1: SERT istemci filtresi — Kullanıldı geçmişiyle soru VEYA cevap
    // tarafında eşleşen ya da kendi cevabını sızdıran öğe ASLA kabul edilmez
    const isBlocked = (v: { text: string; answer?: string }) =>
      usedEntries.some((e) => entryMatchesItem(e, qKeyOf(v), aKeyOf(v))) ||
      (v.answer ? findLeak(v.text, v.answer).leaked : false)
    const avoidBase = [
      ...usedKeys,
      ...usedEntries.map((e) => e.qKey).filter(Boolean),
      ...usedEntries.map((e) => e.aKey).filter(Boolean),
      ...currentView.map((v) => itemKey(v)).filter(Boolean),
      ...currentView.map((v) => normalizeKey(v.text)).filter(Boolean)
    ]
    const pinnedKeys = pinnedView.map((v) => itemKey(v)).filter(Boolean)
    set({ generating: true, generateError: null, genNotice: null, lastGen: { topic, count } })
    try {
      let avoidNow = avoidBase
      let want = slots || count
      let fresh: AnyProjectContent | null = null
      // v1.2.0: istemci tarafı dedup — kullanılmış/pinli ile çakışan yeni
      // öğeler, güvenli sınırda (2 yeniden deneme) otomatik yeniden üretilir
      for (let attempt = 0; ; attempt++) {
        const res = await window.studio.content.generate({
          template,
          topic,
          count: want,
          language: get().settings.language,
          difficulty,
          nonce: Date.now() % 1000000,
          avoid: avoidNow,
          recent: get().recentTexts[template] ?? []
        })
        if (!res.ok || !res.content) {
          // v1.5.0: Atasözü Tamamla — AI zinciri tükenirse ÇEVRIMDIŞI liste
          // devreye girer (internetsiz, ₺0): yayın asla kesilmez.
          if (template === 'proverb' && attempt === 0) {
            set({ generating: false, generateError: null })
            get().generateLocal(count, difficulty)
            return
          }
          set({ generateError: res.error ?? 'İçerik üretilemedi.' })
          return
        }
        fresh = normalizeContent(template, res.content)
        const view = extractItems(template, fresh)
        const guard = [...usedKeys, ...pinnedKeys]
        const dups = view
          .filter((v) => isBlocked(v) || (guard.length > 0 && matchesAny(itemKey(v), guard)))
          .map((v) => itemKey(v))
        // v1.5.0: AI eksik öğe döndürürse SESSİZCE KIRPILMAZ — eksik kadar
        // yeniden istenir (kısmi üretim/tamamlama). Bloke öğeler de yeniden
        // üretilir; güvenli sınır 3 denemedir, sonrasında yerel yedek devreye
        // girer (Atasözü) ya da kullanıcıya net uyarı gösterilir.
        const missing = Math.max(0, want - view.length)
        if ((dups.length === 0 && missing === 0) || attempt >= 3 || view.length === 0) {
          if (missing > 0 && attempt >= 3) {
            set({
              genNotice:
                template === 'proverb'
                  ? null
                  : `Yapay zekâ ${want} öğenin ${view.length} tanesini üretti; eksik ${missing} öğe için yeniden deneyin.`
            })
          }
          break
        }
        avoidNow = [...avoidNow, ...dups]
        want = Math.max(1, dups.length + missing)
      }
      // v1.5.0: Atasözü hâlâ eksikse çevrimdışı listeyle TAMAMLANIR
      if (template === 'proverb' && fresh) {
        const got = extractItems(template, fresh)
        const missing = Math.max(0, (slots || count) - got.length)
        if (missing > 0) {
          const usedProverbs = new Set([...avoidNow, ...got.map((v) => normalizeKey(v.text))])
          const filler = fallbackProverbItems(missing, Date.now() % 99991, usedProverbs)
          if (filler.length) {
            fresh = withItems(template, fresh, [
              ...rawItems(template, fresh),
              ...(filler as unknown as Array<Record<string, unknown>>)
            ])
            set({ genNotice: `${filler.length} atasözü çevrimdışı listeden tamamlandı (API çağrısı yok).` })
          }
        }
      }
      // v1.2.0: BİRLEŞTİRME — pinli öğeler konum/nesne olarak birebir korunur,
      // pinlenmemiş yuvalar taze üretimle dolar (eksikse eski öğe yerinde kalır)
      // v1.2.1: SERT FİLTRE — bloke/sızıntılı taze öğeler birleştirmeden ÖNCE
      // atılır; o yuvalarda eski içerik yerinde kalır (editöre sızıntı düşmez)
      const freshView = extractItems(template, fresh)
      const freshRaw = (rawItems(template, fresh) as Array<Record<string, unknown> & { id: string }>).filter(
        (_row, i) => !isBlocked(freshView[i] ?? { text: '', answer: '' })
      )
      const composed = composeRegenerated(
        currentRaw as Array<Record<string, unknown> & { id: string }>,
        pinnedIds,
        freshRaw,
        // v1.3.1 KÖK NEDEN FİXİ: sonuç uzunluğu SEÇİLEN sayıya eşitlenir
        // (eski listede sıkışma yok); pin sayısı hedeften büyükse pin kazanır
        { targetCount: count }
      )
      // v1.3.0 KÖK NEDEN FİXİ: taze üretim kısaysa compose ESKİ öğeyi yerinde
      // bırakıyordu — o öğe KULLANILMIŞ/sızıntılıysa yeniden görünüyordu.
      // Birleşme SONRASI pinli olmayan bloke öğeler listeden çıkarılır.
      const composedView = extractItems(template, withItems(template, fresh, composed.items))
      const pinnedSet2 = new Set(pinnedIds)
      const safeItems = composed.items.filter((row, i) => {
        const id = String((row as { id?: unknown }).id ?? '')
        if (pinnedSet2.has(id)) return true // pin kullanıcının bilinçli tercihi
        return !isBlocked(composedView[i] ?? { text: '', answer: '' })
      })
      const merged = withItems(template, fresh, safeItems)
      const c = merged
      // İçerik YALNIZCA kendi şablonunun alanına yazılır (izolasyon)
      // v1.0.5: giriş kartı (Konu & Zorluk) üretimden otomatik doldurulur
      set(
        bumpPatch(template, {
          [slotFor(template)]: {
            ...(c as object),
            // v1.0.6: intro kartı AI'nin DÜZELTTİĞİ temiz konuyu gösterir (displayTopic),
            // ham kullanıcı girdisini değil. Giriş Konusu alanından elle ezilebilir.
            introTopic:
              ((c as { displayTopic?: string }).displayTopic || '').trim() ||
              ((c as { introTopic?: string }).introTopic || '').trim() ||
              titleCaseTopic(topic) ||
              (c as { topic?: string }).topic ||
              '',
            introDifficulty: difficulty,
            audio: {}
          }
        } as Partial<ContentSlots>)
      )
      // v1.2.0: yuvarlanan oturum listesi (anti-tekrar tohumu)
      const freshTexts = extractItems(template, merged).map((v) => v.text)
      set({ recentTexts: { ...get().recentTexts, [template]: [...freshTexts, ...(get().recentTexts[template] ?? [])].slice(0, 24) } })
      const keptNote = composed.pinnedKept > 0 ? ` (${composed.pinnedKept} sabitli öğe korundu)` : ''
      set({ toast: `İçerik üretildi ve editöre dolduruldu.${keptNote}` })
      if (get().settings.voice.enabled) await get().synthesize()
    } catch (err) {
      set({ generateError: err instanceof Error ? err.message : String(err) })
    } finally {
      // buton ASLA "Üretiliyor…" durumunda takılı kalmaz
      set({ generating: false, genNotice: null })
    }
  },

  /**
   * v1.3.0: TEMPLATE YÜKLE — xlsx/xls/csv satırlarından şablon içeriği.
   * Pin'li öğeler yerinde korunur; Kullanıldı geçmişiyle çakışan ve kendi
   * cevabını sızdıran ithal satırlar ortak doğrulama katmanında düşer.
   */
  applyImportMatrix: async (matrix, _titleFallback) => {
    // v1.4.1: dosya adı (titleFallback) artık HİÇBİR alanda kullanılmaz —
    // başlık şablon varsayılanı, Giriş Konusu dosyadaki "Konu" sütunundan.
    const state = get()
    try {
      const built = buildFromRows(matrix, { current: state.template, titleFallback: '' })
      if (!built) {
        // v1.5.2: AYRINTILI rapor — bulunan/tanınan başlıklar + beklenen sütunlar
        set({ toast: importFailureReport(matrix, state.template) })
        return
      }
      const normalized = normalizeContent(built.template, built.content)
      const usedEntries = get().usedHistory
      const avoidKeys = [
        ...usedEntries.map((e) => e.qKey),
        ...usedEntries.map((e) => e.aKey),
        ...usedEntries.map((e) => e.key)
      ].filter(Boolean)
      const pipe = runValidationLayerShared(built.template, normalized, {
        lang: get().settings.language === 'en' ? 'en' : 'tr',
        avoidKeys
      })
      // Pin koruması: ithal öğeler pinlenmemiş yuvalara girer
      const current = contentFor(get() as SlotsOnly)
      const currentView = extractItems(built.template, current)
      const pinnedIds = prunePins(get().pins[built.template] ?? [], currentView.map((v) => v.id))
      const importedRaw = rawItems(built.template, pipe.content) as Array<Record<string, unknown> & { id: string }>
      const composed = composeRegenerated(
        rawItems(built.template, current) as Array<Record<string, unknown> & { id: string }>,
        pinnedIds,
        importedRaw,
        // v1.3.1: 28 satırlık dosya 28 öğelik listeye dönüşür (kırpma yok)
        { targetCount: pinnedIds.length + importedRaw.length }
      )
      const finalContent = withItems(built.template, pipe.content, composed.items)
      if (built.template !== state.template) set({ template: built.template })
      set(
        bumpPatch(built.template, {
          [slotFor(built.template)]: {
            ...(finalContent as object),
            // v1.4.1: Giriş Konusu yalnızca dosyadaki "Konu" sütunundan;
            // sütun yoksa BOŞ (kullanıcı kendisi girer) — dosya adı asla
            introTopic: built.topic || '',
            introDifficulty: get().difficulty,
            audio: {}
          }
        } as Partial<ContentSlots>)
      )
      // v1.3.1: Bilgi Çarkı'nda eksik harfleri kullanıcıya göster
      let missingNote = ''
      if (built.template === 'passaparola') {
        const alpha = alphabetFor(get().settings.language)
        const covered = new Set(extractItems('passaparola', finalContent).map((v) => normalizeKey(v.answer ?? '').charAt(0)))
        const missing = alpha.filter((l) => !covered.has(normalizeKey(l).charAt(0)))
        if (missing.length > 0) missingNote = ` · Eksik harfler: ${missing.join(' ')} (AI tamamlaması için Üret)`
      }
      // v1.6.0: atlanan satırlar SESSİZCE düşmez — gerekçeleri gösterilir
      const issueNote = built.issues && built.issues.length > 0 ? ` · ${built.issues.slice(0, 3).join(' ')}${built.issues.length > 3 ? ` (+${built.issues.length - 3} satır daha)` : ''}` : ''
      set({
        toast: `Template yüklendi: ${built.accepted} öğe (${built.template})${built.skipped > 0 ? `, ${built.skipped} bozuk/boş satır atlandı` : ''}${composed.pinnedKept > 0 ? `, ${composed.pinnedKept} sabitli öğe korundu` : ''}${missingNote}${issueNote}.`
      })
      if (get().settings.voice.enabled) await get().synthesize()
    } catch (err) {
      set({ toast: `Dosya okunamadı: ${err instanceof Error ? err.message : String(err)}` })
    }
  },

  /* ------------------------- v1.2.0 aksiyonları ------------------------- */

  togglePin: (id) => {
    const state = get()
    const t = state.template
    const cur = state.pins[t] ?? []
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
    const pins = { ...state.pins, [t]: next }
    set({ pins })
    try {
      localStorage.setItem(PINS_KEY, JSON.stringify(pins))
    } catch {
      /* depolama kapalıysa pinler oturumluk kalır */
    }
  },

  clearPins: () => {
    const state = get()
    const pins = { ...state.pins, [state.template]: [] }
    set({ pins, toast: 'Aktif şablondaki tüm sabitlemeler bırakıldı.' })
    try {
      localStorage.setItem(PINS_KEY, JSON.stringify(pins))
    } catch {
      /* yoksay */
    }
  },

  toggleUsed: (text, answer) => {
    const state = get()
    // v1.3.0: soru VE cevap TEK katlama kapısından (usedKeysFor) geçer
    const { qKey, aKey } = usedKeysFor(text, answer)
    const key = qKey || aKey
    if (!key) return
    const exists = state.usedHistory.some((e) => entryMatchesItem(e, qKey, aKey))
    const usedHistory = exists
      ? state.usedHistory.filter((e) => !entryMatchesItem(e, qKey, aKey))
      : mergeUsedBatch(state.usedHistory, [
          { key, qKey, aKey, text, answer: answer ?? '', template: state.template, topic: state.lastGen?.topic, usedAt: Date.now() }
        ])
    set({ usedHistory })
    try {
      localStorage.setItem(USED_KEY, JSON.stringify(usedHistory))
    } catch {
      /* yoksay */
    }
  },

  clearHistory: () => {
    set({ usedHistory: [], toast: 'Kullanım geçmişi temizlendi.' })
    try {
      localStorage.removeItem(USED_KEY)
    } catch {
      /* yoksay */
    }
  },

  markUsedNow: () => {
    const state = get()
    const items = extractItems(state.template, contentFor(state as SlotsOnly))
    if (items.length === 0) return
    const usedHistory = mergeUsedBatch(
      state.usedHistory,
      items.map((v) => {
        const keys = usedKeysFor(v.text, v.answer)
        return {
          key: keys.qKey || keys.aKey,
          qKey: keys.qKey,
          aKey: keys.aKey,
          text: v.text,
          answer: v.answer ?? '',
          template: state.template,
          topic: state.lastGen?.topic,
          usedAt: Date.now()
        }
      })
    ).filter((e) => e.key)
    set({ usedHistory })
    try {
      localStorage.setItem(USED_KEY, JSON.stringify(usedHistory))
    } catch {
      /* yoksay */
    }
  },

  synthesize: async () => {
    await synthKeys(get, set, null)
  },

  /** Tek klibi yeniden üret — tüm videoyu yeniden seslendirmez.
   *  v1.5.3: önbellek ATLANIR (gerçekten yeni üretim) ama SES KİLİDİ aynı:
   *  klip aynı ses + aynı model + aynı motorla yeniden üretilir. */
  synthesizeClip: async (key) => {
    if (!key) return
    await synthKeys(get, set, [key], { force: true })
  },

  /** Yalnızca eksik/üretilememiş klipleri üret. */
  synthesizeMissing: async () => {
    const state = get()
    const keys = missingVoiceKeysFor(state)
    const en = (state.settings?.language ?? 'tr') === 'en'
    if (keys.length === 0) {
      set(
        setSynth(state.template, {
          status: 'done',
          message: en ? 'All clips are ready — nothing missing.' : 'Tüm klipler hazır — eksik yok.'
        })
      )
      return
    }
    await synthKeys(get, set, keys)
  },

  /**
   * v1.5.3: "Tüm klipleri yeni sesle yeniden üret" — ayarlardaki yeni
   * ses/model tüm projeye uygulanır: kilit sıfırlanır, TAM liste yeni
   * ayarlarla üretilir ve yeni kilit ilk başarılı klipten kurulur.
   */
  applyVoiceSettingsToProject: async () => {
    const state = get()
    const targetTemplate = state.template
    const locks = { ...(state.voiceLocks ?? {}) }
    delete locks[targetTemplate]
    set({ voiceLocks: locks })
    persistVoiceLocks(locks)
    await synthKeys(get, set, null)
  },

  /** v1.5.3: karışık sesli klipleri kilitli sesle yeniden üret (tek tık). */
  synthesizeMismatched: async () => {
    const state = get()
    const lock = state.voiceLocks?.[state.template] ?? null
    const keys = mixedVoiceKeysFor(audioMapFor(state), lock)
    if (keys.length === 0) return
    await synthKeys(get, set, keys, { force: true })
  },

  applyProgress: (ev) => {
    set({
      render: {
        active: ev.phase !== 'done' && ev.phase !== 'error',
        percent: ev.percent,
        phase: ev.phase,
        message: ev.message,
        outputPath: ev.outputPath ?? null,
        error: ev.error ?? null
      }
    })
  },

  startExport: async () => {
    const state = get()
    const failRender = (msg: string) =>
      set({ render: { active: false, percent: 100, phase: 'error', message: msg, outputPath: null, error: msg } })
    const common = {
      lang: state.settings.language,
      channel: channelFor(state.settings.language, state.settings.channelTr, state.settings.channelEn),
      theme: state.settings.theme,
      render: state.settings.render,
      voice: state.settings.voice
    }

    // v1.4.0: GENEL PARÇALI DIŞA AKTARMA — "Tümünü dışa aktar": N MP4 sırayla,
    // aynı klasöre, sıralı dosya adlarıyla (…-Part1of4.mp4). Her parça kendi
    // önizleme zaman çizelgesi + ses miksiyle birebir aynı sürede render edilir.
    const wantParts = Math.max(1, Math.min(MAX_PARTS, Math.round(state.partCount) || 1))
    const whole = normalizeContent(state.template, clone(contentFor({ ...slotPick(state), template: state.template, partCount: 1 })))
    if (wantParts > 1 && canSplitContent(state.template, whole, wantParts)) {
      let dir = state.outputDir ?? undefined
      if (!dir) {
        const picked = await window.studio.render.pickOutputDir()
        if (!picked) {
          set({ render: { active: false, percent: 0, phase: null, message: 'Kayıt iptal edildi.', outputPath: null, error: null } })
          return
        }
        dir = picked
        set({ outputDir: picked })
      }
      const en = (state.settings?.language ?? 'tr') === 'en'
      for (let part = 1; part <= wantParts; part++) {
        const piece = splitContent(state.template, whole, part, wantParts, state.settings?.language ?? 'tr')
        if (!piece) {
          failRender(en ? `Part ${part} could not be prepared.` : `Bölüm ${part} hazırlanamadı.`)
          return
        }
        set({
          render: {
            active: true,
            percent: 0,
            phase: 'preparing',
            message: en ? `Preparing part ${part}/${wantParts}…` : `Bölüm ${part}/${wantParts} hazırlanıyor…`,
            outputPath: null,
            error: null
          }
        })
        const title = String((piece.content as { title?: string }).title || 'Reel')
        const res = await window.studio.render.start({
          template: state.template,
          content: clone(piece.content),
          ...common,
          outputDir: dir,
          fileName: `${FILE_STEM[state.template]}-${title}-Part${part}of${wantParts}`
        })
        if (!res.ok) {
          failRender(res.error ?? (en ? `Part ${part} render failed.` : `Bölüm ${part} render başarısız.`))
          return // bir parça başarısız/iptal → sonraki parçalara GEÇİLMEZ
        }
      }
      set({ toast: en ? `${wantParts} parts exported as MP4 (Part1of${wantParts} … Part${wantParts}of${wantParts}).` : `${wantParts} bölüm MP4 olarak kaydedildi (Part1of${wantParts} … Part${wantParts}of${wantParts}).` })
      // v1.2.0: export tamamlandı → öğeler otomatik "Kullanıldı" olur
      get().markUsedNow()
      return
    }

    set({ render: { active: true, percent: 0, phase: 'preparing', message: 'Hazırlanıyor…', outputPath: null, error: null } })
    const res = await window.studio.render.start({
      template: state.template,
      content: clone(contentFor(state)),
      ...common,
      outputDir: state.outputDir ?? undefined
    })
    if (!res.ok) {
      failRender(res.error ?? 'Render başarısız.')
      return
    }
    // v1.2.0: MP4 export tamamlandı → öğeler otomatik "Kullanıldı" olur
    get().markUsedNow()
  },

  cancelExport: async () => {
    await window.studio.render.cancel()
  },

  /* ------------------------- v1.0.7 aksiyonları ------------------------- */

  setPartCount: (parts) => {
    const s = get()
    const want = Math.max(1, Math.min(MAX_PARTS, Math.round(parts) || 1))
    const en = (s.settings?.language ?? 'tr') === 'en'
    const rec = recommendedPartCount(s.template, contentFor({ template: s.template, ...slotPick(s) }), want)
    if (rec < want) {
      set({
        partCount: rec,
        previewPart: 1,
        toast: en
          ? `Not enough items for ${want} parts — reduced to ${rec} (each part needs at least one item).`
          : `${want} parça için yeterli öğe yok — parça sayısı ${rec} değerine indirildi (her parçada en az 1 öğe olmalı).`
      })
      return
    }
    set({ partCount: want, previewPart: 1 })
  },
  setPreviewPart: (part) =>
    set((s) => ({ previewPart: Math.max(1, Math.min(Math.max(1, s.partCount), Math.round(part) || 1)) })),

  cancelSynth: async () => {
    try {
      await window.studio.audio.cancelSynth()
    } catch {
      /* iptal bildirimi zaten pack dönüşünde işlenir */
    }
  },

  exportCover: async () => {
    const state = get()
    set({ cover: { busy: true, message: 'Kapak karesi (PNG) işleniyor…', error: null, outputPath: null } })
    try {
      const res = await window.studio.cover.export({
        template: state.template,
        content: clone(contentFor(state)),
        lang: state.settings.language,
        channel: channelFor(state.settings.language, state.settings.channelTr, state.settings.channelEn),
        theme: state.settings.theme,
        render: state.settings.render,
        voice: state.settings.voice,
        outputDir: state.outputDir ?? undefined
      })
      if (res.ok && res.outputPath) {
        set({
          cover: { busy: false, message: 'Kapak fotoğrafı kaydedildi (1080×1920 PNG).', error: null, outputPath: res.outputPath },
          toast: 'Kapak fotoğrafı (PNG) kaydedildi.'
        })
      } else {
        set({ cover: { busy: false, message: '', error: res.error ?? 'Kapak fotoğrafı dışa aktarılamadı.', outputPath: null } })
      }
    } catch (err) {
      set({ cover: { busy: false, message: '', error: err instanceof Error ? err.message : String(err), outputPath: null } })
    }
  }
}))

/* ------------------------------------------------------------------ */
/* İzolasyon yardımcıları                                              */
/* ------------------------------------------------------------------ */

/** Şablon → state alanı adı */
export function slotFor(template: TemplateId): keyof ContentSlots {
  return (TEMPLATE_IDS as string[]).includes(template) ? (template as keyof ContentSlots) : 'quiz'
}

/**
 * İçerik/ses haritası güncellendiğinde ilgili şablonun REVİZYONUNU da artırır.
 * Revizyon, PreviewPanel'deki `<Player key>` ve hata kalkanı anahtarına girer:
 * içerik değişince önizleme temiz mount olur, yarım kalmış frame/ses sıfırlanır.
 */
function bumpPatch(template: TemplateId, patch: Partial<StudioState>): (s: StudioState) => Partial<StudioState> {
  return (s) => ({
    ...patch,
    revisionByTemplate: {
      ...s.revisionByTemplate,
      [template]: (s.revisionByTemplate?.[template] ?? 0) + 1
    }
  })
}

/**
 * TTS durumunu YALNIZCA ilgili şablon için günceller — "11/11 ses üretildi"
 * gibi mesajlar şablonlar arasında taşınmaz.
 */
function setSynth(template: TemplateId, state: SynthUiState): (s: StudioState) => Partial<StudioState> {
  return (s) => ({
    synthByTemplate: { ...s.synthByTemplate, [template]: state }
  })
}

/**
 * Ses paketini üretir ve sonucu YALNIZCA hedef şablonun `content.audio`
 * haritasına BİRLEŞTİREREK yazar (v1.0.3).
 *
 * - `keys === null` → tüm satırlar ("Seslendirmeyi Üret / Yenile")
 * - `keys` verilirse → yalnızca o satırlar ("↻ Bu klibi yenile",
 *   "Eksikleri Tamamla"); diğer klipler KORUNUR.
 * - Başarısız klip sessizce yutulmaz: `⚠ Üretilemedi` rozeti + eksik listesi
 *   ("X/Y klip üretildi, şu klipler eksik: 2. Soru, 3. Soru — 'Eksikleri
 *   Tamamla'ya basın") kullanıcıya gösterilir.
 */
async function synthKeys(
  get: () => StudioState,
  set: (partial: Partial<StudioState> | ((s: StudioState) => Partial<StudioState>)) => void,
  keys: string[] | null,
  opts?: { force?: boolean }
): Promise<void> {
  const state = get()
  // v1.0.5: Sadece SFX modunda TTS'e HİÇ çıkılmaz — düğme kullanıcıyı
  // bilgilendirir, 0 API isteği, 0 kota harcanır.
  if (state.settings?.voice?.sfxOnly === true) {
    const en0 = (state.settings?.language ?? 'tr') === 'en'
    set(
      setSynth(state.template, {
        status: 'done',
        message: en0
          ? 'SFX-only mode: no voiceover generated (0 TTS requests). Preview & MP4 export work with effects only.'
          : 'Sadece SFX modu: seslendirme üretilmez (0 TTS isteği). Önizleme ve MP4 yalnız efektlerle çalışır.'
      })
    )
    return
  }
  // Üretim hangi şablon için başlatıldıysa sonuç YALNIZCA ona yazılır;
  // kullanıcı bu arada şablon değiştirirse başka şablona sızma olmaz.
  const targetTemplate = state.template
  const all = voiceItemsFor(state)
  const wanted = keys && keys.length > 0 ? new Set(keys) : null
  const items = wanted ? all.filter((it) => wanted.has(it.key)) : all
  if (items.length === 0) return
  const { settings } = state
  const en = (settings?.language ?? 'tr') === 'en'
  const busyKey = items.length === 1 ? items[0].key : null
  set({ synthBusyKey: busyKey })
  set(
    setSynth(targetTemplate, {
      status: 'working',
      message: busyKey
        ? en
          ? `Regenerating clip: ${scriptLineLabel(busyKey, items[0].kind, en)}…`
          : `Klip yeniden üretiliyor: ${scriptLineLabel(busyKey, items[0].kind, en)}…`
        : en
          ? `Synthesizing voice (0/${items.length})…`
          : `Seslendirme üretiliyor (0/${items.length})…`
    })
  )
  // v1.5.3 SES KİLİTİ: projede kilit VARSA üretim ayarlardan DEĞİL
  // kilitten gider — parçalar/different zamanlar/yeniden açılış fark etmez,
  // hiçbir klip sessizce başka ses/model/motora geçmez.
  const lock = state.voiceLocks?.[targetTemplate] ?? null
  const engine: 'gemini' | 'edge' = lock?.engine ?? settings.voice.engine
  const voice = lock
    ? lock.voice
    : settings.voice.engine === 'gemini'
      ? settings.voice.geminiVoice
      : settings.voice.edgeVoice
  const language: 'tr' | 'en' = lock?.language ?? (settings.language === 'en' ? 'en' : 'tr')
  const model = lock?.model || settings.geminiModel
  try {
    const pack = await window.studio.audio.synthPack({
      engine,
      language,
      voice,
      rate: settings.voice.rate,
      volume: settings.voice.volume,
      apiKey: settings.apiKey || undefined,
      // v1.0.4: çok satırlı anahtar alanından havuz kurulur (rotasyon main'de)
      apiKeys: parseApiKeys(settings.apiKey),
      model,
      // kilitli model → zincir kapalı (yalnız aynı model, artan beklemeyle)
      modelLock: Boolean(lock?.model),
      // "↻ Bu klibi yenile" önbelleği atlar, gerçekten yeniden üretir
      force: opts?.force === true,
      items,
      onlyKeys: items.map((it) => it.key)
    })

    // v1.5.3: ilk başarılı üretim kilidi KURAR ve kalıcılaştırır
    if (pack.lock?.model) {
      const nextLock: VoiceLock = {
        engine: pack.lock.engine,
        model: pack.lock.model,
        voice: pack.lock.voice,
        language: pack.lock.language,
        lockedAt: lock?.lockedAt ?? Date.now()
      }
      const locks = { ...(get().voiceLocks ?? {}), [targetTemplate]: nextLock }
      set({ voiceLocks: locks })
      persistVoiceLocks(locks)
    }
    const activeLock = pack.lock?.model
      ? {
          engine: pack.lock.engine,
          model: pack.lock.model,
          voice: pack.lock.voice,
          language: pack.lock.language
        }
      : lock

    // VAR OLAN haritayla birleştir: kısmi üretimde diğer klipler silinmez.
    const slot = slotFor(targetTemplate)
    const current = get()[slot] as { audio?: Record<string, SyncedAudio> }
    const nextMap: Record<string, SyncedAudio> = { ...(current?.audio ?? {}) }
    for (const f of pack.files) {
      if (f.file) {
        // v1.5.3: klip başına model/ses/motor/dil KAYDI (karışık ses uyarısı)
        nextMap[f.key] = {
          kind: f.kind,
          file: f.file,
          durationSeconds: f.durationSeconds ?? 0,
          model: f.model ?? activeLock?.model,
          voice: f.voice ?? voice,
          engine: (f.engine as 'gemini' | 'edge' | undefined) ?? engine,
          language: f.language ?? language,
          cached: f.cached || undefined,
          durationWarning: f.durationWarning || undefined
        }
      } else if (f.status !== 'pending') delete nextMap[f.key]
      // 'pending' (kota durdurması) mevcut klibi SİLMEZ — üretilenler saklanır
    }
    set(
      bumpPatch(targetTemplate, {
        [slot]: { ...(current as object), audio: nextMap }
      } as Partial<ContentSlots>)
    )

    // v1.0.7: kullanıcı DURDUR dedi → kısmi sonuç korunur, durum 'done'a döner
    if (pack.cancelled) {
      const madeNow = pack.files.filter((f) => f.status === 'ok' && f.file).length
      set(
        setSynth(targetTemplate, {
          status: 'done',
          message: en
            ? `Stopped. ${madeNow} clip(s) generated before cancellation — partial results kept.`
            : `Durduruldu. İptalden önce ${madeNow} klip üretildi — kısmi sonuçlar korundu.`
        })
      )
      set({ synthBusyKey: null })
      return
    }

    // Eksikler hedef ŞABLON üzerinden hesaplanır (kullanıcı sekmeyi
    // değiştirmiş olsa bile rapor doğru kalır).
    const after = get()
    const targetState: Parameters<typeof voiceItemsFor>[0] =
      after.template === targetTemplate ? after : { ...after, template: targetTemplate }
    const targetItems = voiceItemsFor(targetState)
    const missing = targetItems.filter((it) => !(nextMap[it.key]?.file ?? '').trim())
    const total = targetItems.length
    const made = Math.max(0, total - missing.length)
    const missingLabels = missing.map((it) => scriptLineLabel(it.key, it.kind, en)).join(', ')
    const progressLine =
      missing.length === 0
        ? en
          ? `${made}/${total} clips ready.`
          : `${made}/${total} klip hazır.`
        : en
          ? `${made}/${total} clips generated, missing: ${missingLabels} — press "Complete Missing".`
          : `${made}/${total} klip üretildi, şu klipler eksik: ${missingLabels} — "Eksikleri Tamamla"ya basın.`
    // v1.0.4: klip başına gerçek hata nedeni (HTTP kodu + model + anahtar #)
    const clipErrors: Record<string, string> = {}
    for (const f2 of pack.files) {
      if (f2.status === 'failed') clipErrors[f2.key] = f2.errorDetail || f2.error || 'ses üretilemedi'
    }
    // Kaç anahtar/model kullanıldı (başarı özeti: "9/9 klip · 2 anahtar")
    const usedKeys = pack.usedKeys ?? 0
    const usedModels = pack.usedModels ?? []
    const usageLine = usedKeys > 1 ? ` · ${usedKeys} anahtar kullanıldı${usedModels.length ? ` (${usedModels.join(', ')})` : ''}` : ''
    // Hiç klip üretilemediyse motor zincirinin ayrıntılı özeti de gösterilir
    const message =
      made === 0
        ? `${pack.summary ?? ''} ${progressLine}`.trim()
        : `${progressLine}${missing.length === 0 ? usageLine : ''}`
    // v1.5.3 KOTA DURDURMASI: net durum — ne kadar üretildi, kaç klip eksik,
    // hangi motorun kotası bitti. Eksikler başka sesle DOLDURULMAZ.
    const mismatchedKeys = mixedVoiceKeysFor(nextMap, activeLock as VoiceLock | null)
    if (pack.quotaStopped) {
      const engineName = engine === 'gemini' ? 'Gemini TTS' : 'Edge TTS'
      const quotaMessage = en
        ? `${engineName} quota exhausted — production stopped. ${made}/${total} clips generated and kept, ${missing.length} clip(s) missing (${missingLabels || '—'}). Missing clips are NEVER filled with another voice; press “Continue from where it left off” to synthesize only the missing ones with the same voice lock.`
        : `${engineName} kotası bitti — üretim durduruldu. ${made}/${total} klip üretildi ve saklandı, ${missing.length} klip eksik (${missingLabels || '—'}). Eksik klipler BAŞKA SESLE DOLDURULMAZ; "Kaldığı yerden devam et" aynı ses kilidiyle yalnız eksikleri üretir.`
      set(
        setSynth(targetTemplate, {
          status: 'error',
          message: quotaMessage,
          clipErrors: Object.keys(clipErrors).length > 0 ? clipErrors : undefined,
          usedKeys,
          usedModels,
          quotaStopped: true,
          mismatchedKeys: mismatchedKeys.length > 0 ? mismatchedKeys : undefined
        })
      )
      return
    }
    set(
      setSynth(targetTemplate, {
        status: missing.length === 0 ? 'done' : 'error',
        message,
        clipErrors: Object.keys(clipErrors).length > 0 ? clipErrors : undefined,
        usedKeys,
        usedModels,
        quotaStopped: false,
        mismatchedKeys: mismatchedKeys.length > 0 ? mismatchedKeys : undefined
      })
    )
  } catch (err) {
    set(
      setSynth(targetTemplate, {
        status: 'error',
        message: err instanceof Error ? err.message : String(err)
      })
    )
  } finally {
    set({ synthBusyKey: null })
  }
}

/** Aktif şablonun TTS durumu (sağ panel bunu gösterir). */
export function synthFor(state: Pick<StudioState, 'template' | 'synthByTemplate'>): SynthUiState {
  return state.synthByTemplate?.[state.template] ?? IDLE_SYNTH
}
