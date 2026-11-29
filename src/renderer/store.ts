import { create } from 'zustand'
import { channelFor, hostLines } from '@shared/i18n'
import { defaultEdgeVoice } from '@shared/voices'
import type {
  AppSettings,
  AnyProjectContent,
  Difficulty,
  ClueProjectContent,
  CrosswordProjectContent,
  DuelProjectContent,
  OrderProjectContent,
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
  ClueItem
} from '@shared/types'
import {
  DEFAULT_SETTINGS,
  SAMPLE_CLUE,
  SAMPLE_CROSSWORD,
  SAMPLE_DUEL,
  SAMPLE_ORDER,
  SAMPLE_QUIZ,
  SAMPLE_SHELL
} from '@shared/demo'
import { asArray } from '@shared/safe'
import { prepareCrossword } from '@shared/puzzle'
import { makeShellContent, shellBallStart, shellMoves } from '@shared/shell'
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

interface StudioState {
  loaded: boolean
  settings: AppSettings
  template: TemplateId
  themeMode: ThemeMode
  quiz: QuizProjectContent
  crossword: CrosswordProjectContent
  duel: DuelProjectContent
  order: OrderProjectContent
  shell: ShellProjectContent
  clue: ClueProjectContent
  safeZone: boolean
  difficulty: Difficulty
  lastGen: { topic: string; count: number } | null
  generating: boolean
  generateError: string | null
  genNotice: string | null
  synth: SynthUiState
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

export function contentFor(state: Pick<StudioState, 'template' | 'quiz' | 'crossword' | 'duel' | 'order' | 'shell' | 'clue'>): AnyProjectContent {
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
 * - Çoktan seçmeli: soru + TÜM şıklar bir yarışma sunucusu gibi okunur
 *   ("…? A: Cezve. B: Tencere…").
 * - Diğer şablonlar: ipucu/seçenekler doğal biçimde okunur.
 * - Beğen/takip et çağrısı (CTA) YALNIZCA BİR KEZ konuşulur:
 *   çok sorulu şablonlarda 1. soruda geri sayım bitip cevap açıklanmadan
 *   hemen önce; Bardakta Top'ta videonun en başında, ilk karıştırmadan önce.
 * - Anahtarlar zaman çizelgesinin beklediği biçimdedir: `q1-question`,
 *   `q1-cta`, `q1-answer` (faz süreleri gerçek klip sürelerinden hesaplanır).
 * - Altyazı YOKTUR; metinler yalnızca seslendirme içindir.
 */
export type VoiceItemKind = 'question' | 'answer' | 'cta'

export function voiceItemsFor(
  state: Pick<StudioState, 'template' | 'settings' | 'quiz' | 'crossword' | 'duel' | 'order' | 'shell' | 'clue'>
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
      const readOptions = opts.map((o, j) => `${LETTERS[j] ?? String(j + 1)}: ${o?.text ?? ''}.`).join(' ')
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
      push(`${base}-question`, 'question', `${d?.question ?? ''} A: ${a?.label ?? ''}. B: ${b?.label ?? ''}.`)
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
    // Bardakta Top: CTA videonun EN BAŞINDA (ilk karıştırmadan önce), bir kez
    if (rounds.length > 0) push('s1-cta', 'cta', H.shellCta)
    rounds.forEach((r, i) => {
      const base = `s${i + 1}`
      const moves = shellMoves(r)
      let ball = shellBallStart(r)
      for (const m of moves) {
        if (ball === m.a) ball = m.b
        else if (ball === m.b) ball = m.a
      }
      push(`${base}-question`, 'question', `${r?.label ?? ''}. ${H.shellRound}`)
      push(`${base}-answer`, 'answer', `${H.shellWas}: ${ball + 1}.`)
    })
  } else {
    asArray<ClueItem>(state.clue?.items).forEach((k, i) => {
      const base = `k${i + 1}`
      push(`${base}-question`, 'question', k?.hint ?? '')
      if (i === 0) push(`${base}-cta`, 'cta', H.cta)
      push(`${base}-answer`, 'answer', `${H.clueAnswer}: ${k?.name ?? ''}.`)
    })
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
  safeZone: true,
  difficulty: 'medium',
  lastGen: null,
  generating: false,
  generateError: null,
  genNotice: null,
  synth: { status: 'idle', message: '' },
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

  setTemplate: (template) => set({ template }),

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
    // Dil modu değişince ücretsiz Edge sesi de o dilin Neural sesine geçer:
    // ses ile metin dili asla ayrışmaz (TR modda en-US, EN modda tr-TR kalmaz).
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

  setQuiz: (quiz) => set({ quiz }),
  setCrossword: (crossword) => set({ crossword }),
  setDuel: (duel) => set({ duel }),
  setOrder: (order) => set({ order }),
  setShell: (shell) => set({ shell }),
  setClue: (clue) => set({ clue }),
  setSafeZone: (safeZone) => set({ safeZone }),
  setDifficulty: (difficulty) => set({ difficulty }),
  generateShellLocal: (rounds, difficulty) => {
    const seedBase = Date.now() % 99991
    const content = makeShellContent(rounds, difficulty, seedBase, get().shell.title)
    set({ shell: { ...content, audio: {} }, toast: 'Yeni koreografi üretildi (yerel, API çağrısı yok).' })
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
      if (template === 'quiz') set({ quiz: { ...(c as QuizProjectContent), audio: {} } })
      else if (template === 'crossword') set({ crossword: { ...(c as CrosswordProjectContent), audio: {} } })
      else if (template === 'duel') set({ duel: { ...(c as DuelProjectContent), audio: {} } })
      else if (template === 'order') set({ order: { ...(c as OrderProjectContent), audio: {} } })
      else if (template === 'shell') set({ shell: { ...(c as ShellProjectContent), audio: {} } })
      else set({ clue: { ...(c as ClueProjectContent), audio: {} } })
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
    const items = voiceItemsFor(state)
    if (items.length === 0) return
    const { settings } = state
    set({ synth: { status: 'working', message: `Seslendirme üretiliyor (0/${items.length})…` } })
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
      const t = get().template
      if (t === 'quiz') set({ quiz: { ...get().quiz, audio: map } })
      else if (t === 'crossword') set({ crossword: { ...get().crossword, audio: map } })
      else if (t === 'duel') set({ duel: { ...get().duel, audio: map } })
      else if (t === 'order') set({ order: { ...get().order, audio: map } })
      else if (t === 'shell') set({ shell: { ...get().shell, audio: map } })
      else set({ clue: { ...get().clue, audio: map } })
      set({
        synth: {
          status: pack.ok ? 'done' : 'error',
          message: pack.summary ?? (pack.ok ? 'Ses dosyaları üretildi.' : pack.warnings[0] ?? 'Ses üretilemedi.')
        }
      })
    } catch (err) {
      set({ synth: { status: 'error', message: err instanceof Error ? err.message : String(err) } })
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
