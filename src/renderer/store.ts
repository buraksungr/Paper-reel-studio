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
  PassaparolaRound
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
import { makeShellContent, shellWinningSlot } from '@shared/shell'
import { ruleLabel, sanitizeRounds } from '@shared/passaparola'
import { normalizeContent, sanitizeSettings } from '@shared/normalize'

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
   * Şablon başına düzenlenmiş sunucu scripti (anahtar → metin).
   * Boş/olmayan her satır TTS'te otomatik üretilen metnin YERİNE geçer.
   */
  scriptByTemplate: Partial<Record<TemplateId, Record<string, string>>>
  safeZone: boolean
  difficulty: Difficulty
  lastGen: { topic: string; count: number } | null
  generating: boolean
  generateError: string | null
  genNotice: string | null
  render: RenderUiState
  outputDir: string | null
  toast: string | null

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
  setDifficulty: (d: Difficulty) => void
  generateShellLocal: (rounds: number, difficulty: Difficulty) => void
  regenerate: () => Promise<void>
  setOutputDir: (dir: string | null) => void
  notify: (msg: string | null) => void
  generate: (topic: string, count: number) => Promise<void>
  synthesize: () => Promise<void>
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

type SlotsOnly = Pick<StudioState, keyof ContentSlots | 'template'>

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
  return normalizeContent(state.template, raw) as AnyProjectContent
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
export type VoiceItemKind = 'question' | 'answer' | 'cta'

export function voiceItemsFor(
  state: Pick<StudioState, 'template' | 'settings'> &
    ContentSlots & { scriptByTemplate?: Partial<Record<TemplateId, Record<string, string>>> }
): Array<{ key: string; kind: VoiceItemKind; text: string }> {
  const lang = state.settings?.language ?? 'tr'
  const H = hostLines(lang)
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
      const readOptions = opts.map((o, j) => `${LETTERS[j] ?? String(j + 1)}: ${o?.text ?? ''}.`).join(' '
      )
      push(`${base}-question`, 'question', `${q?.question ?? ''} ${readOptions}`)
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      const correct = opts.find((o) => o?.correct)
      push(
        `${base}-answer`,
        'answer',
        `${i === 0 ? H.answerFirst : H.answerNext}: ${correct?.text ?? ''}.${q?.explanation ? ` ${q.explanation}` : ''}`
      )
    })
  } else if (state.template === 'crossword') {
    const prepared = prepareCrossword(state.crossword)
    asArray<CrosswordClue>(prepared?.clues).forEach((c, i) => {
      const base = `c${i + 1}`
      push(`${base}-question`, 'question', c?.clue ?? '')
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      push(`${base}-answer`, 'answer', `${H.crossAnswer}: ${c?.answer ?? ''}.`)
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
      push(`${base}-answer`, 'answer', `${H.duelAnswer}: ${winner?.label ?? ''}, ${winner?.display ?? ''}.`)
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
        `${H.orderAnswer}: ${sorted.map((e, j) => `${j + 1}: ${e?.label ?? ''}, ${e?.display ?? ''}`).join('. ')}.`
      )
    })
  } else if (state.template === 'shell') {
    const rounds = asArray<ShellRound>(state.shell?.rounds)
    // Bardakta Top: konum adlarıyla (Sol/Orta/Sağ) — numara yok.
    // Kazanan konum TEK gerçeklik kaynağından: slots.indexOf(ballCup).
    rounds.forEach((r, i) => {
      const base = `s${i + 1}`
      push(`${base}-question`, 'question', H.shellAsk)
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      push(`${base}-answer`, 'answer', H.shellAnswerAt(shellWinningSlot(r)))
    })
  } else if (state.template === 'arrowword') {
    sanitizeArrowEntries(state.arrowword).forEach((e: ArrowEntry, i: number) => {
      const base = `a${i + 1}`
      push(`${base}-question`, 'question', e?.clue ?? '')
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      push(`${base}-answer`, 'answer', `${H.arrowAnswer}: ${e?.answer ?? ''}.`)
    })
  } else if (state.template === 'passaparola') {
    const rounds = sanitizeRounds(state.passaparola, state.settings?.language ?? 'tr')
    rounds.forEach((r: PassaparolaRound, i: number) => {
      const base = `p${i + 1}`
      // Sunucu her turda harfi ve tanımı okur: "B harfiyle başlar: …"
      push(`${base}-question`, 'question', `${ruleLabel(r, lang)}: ${r?.clue ?? ''}`)
      if (i === 0) push(`${base}-cta`, 'cta', H.passCta)
      push(`${base}-answer`, 'answer', `${H.passAnswer}: ${r?.answer ?? ''}.`)
    })
  } else {
    asArray<ClueItem>(state.clue?.items).forEach((k, i) => {
      const base = `k${i + 1}`
      push(`${base}-question`, 'question', k?.hint ?? '')
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      push(`${base}-answer`, 'answer', `${H.clueAnswer}: ${k?.name ?? ''}.`)
    })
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

export const useStudio = create<StudioState>((set, get) => ({
  loaded: false,
  settings: clone(DEFAULT_SETTINGS),
  template: 'quiz',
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
  scriptByTemplate: {},
  safeZone: true,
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
  setDifficulty: (difficulty) => set({ difficulty }),
  generateShellLocal: (rounds, difficulty) => {
    const seedBase = Date.now() % 99991
    const content = makeShellContent(rounds, difficulty, seedBase, get().shell.title)
    set(
      bumpPatch('shell', {
        shell: { ...content, audio: {} },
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
    set({ generating: true, generateError: null, genNotice: null, lastGen: { topic, count } })
    try {
      const res = await window.studio.content.generate({
        template,
        topic,
        count,
        language: get().settings.language,
        difficulty,
        nonce: Date.now() % 1000000
      })
      if (!res.ok || !res.content) {
        set({ generateError: res.error ?? 'İçerik üretilemedi.' })
        return
      }
      const c = normalizeContent(template, res.content)
      // İçerik YALNIZCA kendi şablonunun alanına yazılır (izolasyon)
      set(
        bumpPatch(template, {
          [slotFor(template)]: { ...(c as object), audio: {} }
        } as Partial<ContentSlots>)
      )
      set({ toast: 'İçerik üretildi ve editöre dolduruldu.' })
      if (get().settings.voice.enabled) await get().synthesize()
    } catch (err) {
      set({ generateError: err instanceof Error ? err.message : String(err) })
    } finally {
      // buton ASLA "Üretiliyor…" durumunda takılı kalmaz
      set({ generating: false, genNotice: null })
    }
  },

  synthesize: async () => {
    const state = get()
    // Üretim hangi şablon için başlatıldıysa sonuç YALNIZCA ona yazılır;
    // kullanıcı bu arada şablon değiştirirse başka şablona sızma olmaz.
    const targetTemplate = state.template
    const items = voiceItemsFor(state)
    if (items.length === 0) return
    const { settings } = state
    set(setSynth(targetTemplate, { status: 'working', message: `Seslendirme üretiliyor (0/${items.length})…` }))
    try {
      const pack = await window.studio.audio.synthPack({
        engine: settings.voice.engine,
        language: settings.language,
        voice: settings.voice.engine === 'gemini' ? settings.voice.geminiVoice : settings.voice.edgeVoice,
        rate: settings.voice.rate,
        volume: settings.voice.volume,
        apiKey: settings.apiKey || undefined,
        model: settings.geminiModel,
        items
      })
      const map: Record<string, { kind: VoiceItemKind; file: string; durationSeconds: number }> = {}
      for (const f of pack.files) {
        if (f.file) map[f.key] = { kind: f.kind, file: f.file, durationSeconds: f.durationSeconds }
      }
      const slot = slotFor(targetTemplate)
      const current = get()[slot] as { audio?: unknown }
      set(
        bumpPatch(targetTemplate, {
          [slot]: { ...(current as object), audio: map }
        } as Partial<ContentSlots>)
      )
      set(
        setSynth(targetTemplate, {
          status: pack.ok ? 'done' : 'error',
          message: pack.summary ?? (pack.ok ? 'Ses dosyaları üretildi.' : pack.warnings[0] ?? 'Ses üretilemedi.')
        })
      )
    } catch (err) {
      set(
        setSynth(targetTemplate, {
          status: 'error',
          message: err instanceof Error ? err.message : String(err)
        })
      )
    }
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
    set({ render: { active: true, percent: 0, phase: 'preparing', message: 'Hazırlanıyor…', outputPath: null, error: null } })
    const res = await window.studio.render.start({
      template: state.template,
      content: clone(contentFor(state)),
      lang: state.settings.language,
      channel: channelFor(state.settings.language, state.settings.channelTr, state.settings.channelEn),
      theme: state.settings.theme,
      render: state.settings.render,
      voice: state.settings.voice,
      outputDir: state.outputDir ?? undefined
    })
    if (!res.ok) {
      set({
        render: {
          active: false,
          percent: 100,
          phase: 'error',
          message: res.error ?? 'Render başarısız.',
          outputPath: null,
          error: res.error ?? null
        }
      })
    }
  },

  cancelExport: async () => {
    await window.studio.render.cancel()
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

/** Aktif şablonun TTS durumu (sağ panel bunu gösterir). */
export function synthFor(state: Pick<StudioState, 'template' | 'synthByTemplate'>): SynthUiState {
  return state.synthByTemplate?.[state.template] ?? IDLE_SYNTH
}
