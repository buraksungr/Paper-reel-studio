import { create } from 'zustand'
import { channelFor, hostLines } from '@shared/i18n'
import { defaultEdgeVoice } from '@shared/voices'
import type {
  AppSettings,
  AnyProjectContent,
  Difficulty,
  ArrowwordProjectContent,
  ClueProjectContent,
  CrosswordProjectContent,
  DuelProjectContent,
  OrderProjectContent,
  PassaparolaProjectContent,
  QuizProjectContent,
  RenderProgressEvent,
  SettingsPatch,
  ShellProjectContent,
  TemplateId,
  QuizQuestion,
  QuizOption,
  CrosswordClue,
  DuelItem,
  OrderItem,
  OrderEntry,
  ShellRound,
  ClueItem,
  ArrowEntry,
  PassaparolaRound,
  SyncedAudio,
  VoiceClipKind,
  ElementOffsets
} from '@shared/types'
import { TEMPLATE_IDS } from '@shared/types'
import {
  DEFAULT_SETTINGS,
  SAMPLE_ARROWWORD,
  SAMPLE_CLUE,
  SAMPLE_CROSSWORD,
  SAMPLE_DUEL,
  SAMPLE_ORDER,
  SAMPLE_PASSAPAROLA,
  SAMPLE_QUIZ,
  SAMPLE_SHELL
} from '@shared/demo'
import { asArray } from '@shared/safe'
import { prepareCrossword } from '@shared/puzzle'
import { sanitizeArrowEntries } from '@shared/arrowword'
import { makeShellContent, shellRoundChain } from '@shared/shell'
import { answerLine, pairPhrase, sentenceCase } from '@shared/script'
import { scriptLineLabel } from './scriptLabels'
import { parseApiKeys } from '@shared/apiKeys'
import { MAX_WHEEL_SIZE, alphabetFor, ruleLabel, sanitizeRounds } from '@shared/passaparola'
import { normalizeContent, sanitizeSettings, titleCaseTopic } from '@shared/normalize'
import { canSplitPassaparola, splitPassaparola } from '@shared/passaparolaParts'
import { FILE_STEM, MAX_PARTS, canSplitContent, partBridgeSpeechText, recommendedPartCount, splitContent } from '@shared/parts'
import { entryMatchesItem, matchesAny, mergeUsedBatch, normalizeKey, usedKeysFor, type UsedEntry } from '@shared/contentHistory'
import { buildFromRows, type RowsMatrix } from '@shared/importBuilder'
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
  applyProgress: (ev: RenderProgressEvent) => void
  startExport: () => Promise<void>
  cancelExport: () => Promise<void>
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T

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
  return { quiz: s.quiz, crossword: s.crossword, duel: s.duel, order: s.order, shell: s.shell, clue: s.clue, arrowword: s.arrowword, passaparola: s.passaparola }
}

export function contentFor(state: SlotsOnly): AnyProjectContent {
  const raw: AnyProjectContent = (() => {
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
      default:
        return state.quiz
    }
  })()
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
  if (items.length > 0) push('outro', 'outro', state.template === 'clue' ? H.clueOutro : H.outro)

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
  regenerate: async () => {
    const last = get().lastGen
    if (last) await get().generate(last.topic, last.count)
  },
  setOutputDir: (outputDir) => set({ outputDir }),
  notify: (toast) => set({ toast }),

  generate: async (topic, count) => {
    const { template, difficulty } = get()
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
          set({ generateError: res.error ?? 'İçerik üretilemedi.' })
          return
        }
        fresh = normalizeContent(template, res.content)
        const view = extractItems(template, fresh)
        const guard = [...usedKeys, ...pinnedKeys]
        const dups = view
          .filter((v) => isBlocked(v) || (guard.length > 0 && matchesAny(itemKey(v), guard)))
          .map((v) => itemKey(v))
        if (dups.length === 0 || attempt >= 2 || view.length === 0) break
        avoidNow = [...avoidNow, ...dups]
        want = Math.max(1, dups.length)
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
        set({ toast: 'Dosya çözümlenemedi: tanınan başlık/satır yok (soru/ipucu + cevap gibi sütunlar gerekir).' })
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
      set({
        toast: `Template yüklendi: ${built.accepted} öğe (${built.template})${built.skipped > 0 ? `, ${built.skipped} bozuk/boş satır atlandı` : ''}${composed.pinnedKept > 0 ? `, ${composed.pinnedKept} sabitli öğe korundu` : ''}${missingNote}.`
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

  /** Tek klibi yeniden üret — tüm videoyu yeniden seslendirmez. */
  synthesizeClip: async (key) => {
    if (!key) return
    await synthKeys(get, set, [key])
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
  keys: string[] | null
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
  try {
    const pack = await window.studio.audio.synthPack({
      engine: settings.voice.engine,
      language: settings.language,
      voice: settings.voice.engine === 'gemini' ? settings.voice.geminiVoice : settings.voice.edgeVoice,
      rate: settings.voice.rate,
      volume: settings.voice.volume,
      apiKey: settings.apiKey || undefined,
      // v1.0.4: çok satırlı anahtar alanından havuz kurulur (rotasyon main'de)
      apiKeys: parseApiKeys(settings.apiKey),
      model: settings.geminiModel,
      items,
      onlyKeys: items.map((it) => it.key)
    })

    // VAR OLAN haritayla birleştir: kısmi üretimde diğer klipler silinmez.
    const slot = slotFor(targetTemplate)
    const current = get()[slot] as { audio?: Record<string, SyncedAudio> }
    const nextMap: Record<string, SyncedAudio> = { ...(current?.audio ?? {}) }
    for (const f of pack.files) {
      if (f.file) nextMap[f.key] = { kind: f.kind, file: f.file, durationSeconds: f.durationSeconds ?? 0 }
      else delete nextMap[f.key]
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
    set(
      setSynth(targetTemplate, {
        status: missing.length === 0 ? 'done' : 'error',
        message,
        clipErrors: Object.keys(clipErrors).length > 0 ? clipErrors : undefined,
        usedKeys,
        usedModels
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
