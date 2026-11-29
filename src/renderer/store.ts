import { create } from 'zustand'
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
  TemplateId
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

/** Şablon başına seslendirme metinleri (altyazısız; TTS + SFX miksajı için) */
export function voiceItemsFor(state: Pick<StudioState, 'template' | 'quiz' | 'crossword' | 'duel' | 'order' | 'shell' | 'clue'>): Array<{ key: string; kind: 'question' | 'answer'; text: string }> {
  const items: Array<{ key: string; kind: 'question' | 'answer'; text: string }> = []
  if (state.template === 'quiz') {
    state.quiz.questions.forEach((q, i) => {
      const key = `q${i + 1}`
      items.push({ key, kind: 'question', text: q.question })
      const correct = q.options.find((o) => o.correct)
      items.push({ key, kind: 'answer', text: `Doğru cevap: ${correct?.text ?? ''}.${q.explanation ? ` ${q.explanation}` : ''}` })
    })
  } else if (state.template === 'crossword') {
    const prepared = prepareCrossword(state.crossword)
    prepared.clues.forEach((c, i) => {
      const key = `c${i + 1}`
      items.push({ key, kind: 'question', text: c.clue })
      items.push({ key, kind: 'answer', text: `Cevap: ${c.answer}.` })
    })
  } else if (state.template === 'duel') {
    state.duel.items.forEach((d, i) => {
      const key = `d${i + 1}`
      const winner = d.compare === 'higher' ? (d.a.value >= d.b.value ? d.a : d.b) : d.a.value <= d.b.value ? d.a : d.b
      items.push({ key, kind: 'question', text: d.question })
      items.push({ key, kind: 'answer', text: `Cevap: ${winner.label}, ${winner.display}.` })
    })
  } else if (state.template === 'order') {
    state.order.items.forEach((o, i) => {
      const key = `o${i + 1}`
      const sorted = [...o.entries].sort((a, b) => a.rank - b.rank)
      items.push({ key, kind: 'question', text: o.prompt })
      items.push({
        key,
        kind: 'answer',
        text: `Doğru sıra: ${sorted.map((e, j) => `${j + 1}: ${e.label}, ${e.display}`).join('. ')}.`
      })
    })
  } else if (state.template === 'shell') {
    state.shell.rounds.forEach((r, i) => {
      const key = `s${i + 1}`
      const moves = shellMoves(r)
      let ball = shellBallStart(r)
      for (const m of moves) {
        if (ball === m.a) ball = m.b
        else if (ball === m.b) ball = m.a
      }
      items.push({ key, kind: 'question', text: `${r.label}. Topu gözden kaçırma, topu takip et.` })
      items.push({ key, kind: 'answer', text: `Top ${ball + 1} numaralı bardaktaydı.` })
    })
  } else {
    state.clue.items.forEach((k, i) => {
      const key = `k${i + 1}`
      items.push({ key, kind: 'question', text: k.hint })
      items.push({ key, kind: 'answer', text: `Cevap: ${k.name}.` })
    })
  }
  return items.filter((it) => it.text.trim().length > 0)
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
    const next: AppSettings = {
      ...cur,
      ...patch,
      theme: { ...cur.theme, ...(patch.theme ?? {}) },
      voice: { ...cur.voice, ...(patch.voice ?? {}) },
      render: { ...cur.render, ...(patch.render ?? {}) }
    }
    set({ settings: next })
    window.studio.settings.patch(patch).catch(() => undefined)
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
        language: 'tr',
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
        voice: settings.voice.engine === 'gemini' ? settings.voice.geminiVoice : settings.voice.edgeVoice,
        rate: settings.voice.rate,
        volume: settings.voice.volume,
        apiKey: settings.apiKey || undefined,
        model: settings.geminiModel,
        items
      })
      const map: Record<string, { kind: 'question' | 'answer'; file: string; durationSeconds: number }> = {}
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
      const made = pack.files.filter((f) => f.file).length
      set({
        synth: {
          status: pack.ok ? 'done' : 'error',
          message: pack.ok
            ? `${made} ses dosyası üretildi.${pack.warnings.length ? ` Uyarı: ${pack.warnings[0]}` : ''}`
            : pack.warnings.join(' | ') || 'Ses üretilemedi.'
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
